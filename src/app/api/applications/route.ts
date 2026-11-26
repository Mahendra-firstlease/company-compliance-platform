import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApplicationStatus } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { checkRateLimit, RATE_LIMIT_CONFIGS } from "@/lib/rate-limit";
import { createApplicationSchema } from "@/schemas/api-schemas";
import { handleApiError, handleValidationError } from "@/lib/api-response";
import {
  extractUploadedDocuments,
  formatApplicationDocuments,
  formatStoredUploadMetadata,
  mergeUploadedDocuments,
} from "@/lib/applications";

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const userId = (session.user as any).id as string;
    const userRole = (session.user as any).role as string;
    const isAdmin = userRole === "ADMIN";

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0] || "127.0.0.1";
    const rateLimit = checkRateLimit(
      `get_apps:${ip}`,
      RATE_LIMIT_CONFIGS.userApi,
    );

    if (!rateLimit.success) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Please wait a minute." },
        { status: 429 },
      );
    }

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(
      100,
      Math.max(1, parseInt(searchParams.get("limit") || "50", 10)),
    );
    const skip = (page - 1) * limit;

    // Regular users see ONLY their own applications; Admins/Execs see all applications
    const whereCondition = isAdmin ? {} : { userId };

    const applications = await prisma.application.findMany({
      where: whereCondition,
      take: limit,
      skip: skip,
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        userId: true,
        serviceId: true,
        serviceSlug: true,
        serviceTitle: true,
        status: true,
        customerName: true,
        customerPhone: true,
        address: true,
        formData: true,
        assignedExecutiveId: true,
        queryText: true,
        governmentFee: true,
        professionalFee: true,
        totalFee: true,
        createdAt: true,
        updatedAt: true,
        documents: {
          select: {
            id: true,
            applicationId: true,
            userId: true,
            docName: true,
            fileName: true,
            fileUrl: true,
            fileSize: true,
            fileType: true,
            status: true,
            createdAt: true,
          },
        },
        assignedExecutive: {
          select: {
            name: true,
          },
        },
        certificates: {
          select: {
            id: true,
            applicationId: true,
            userId: true,
            certificateName: true,
            certificateUrl: true,
            issuedDate: true,
          },
        },
      },
    });

    const formatted = applications.map((app) => {
      const savedUploads = formatStoredUploadMetadata(
        extractUploadedDocuments((app.formData as Record<string, unknown>) || {}),
      );
      return {
        ...app,
        query: app.queryText || undefined,
        assignedExecutive:
          app.assignedExecutive?.name || app.assignedExecutiveId || undefined,
        issuedCertificates: (app.certificates || []).map((certificate) => ({
          id: certificate.id,
          applicationId: certificate.applicationId,
          userId: certificate.userId,
          certificateName: certificate.certificateName,
          certificateUrl: certificate.certificateUrl,
          issuedDate: certificate.issuedDate.toISOString(),
        })),
        uploadedDocs: mergeUploadedDocuments(
          savedUploads,
          formatApplicationDocuments(
            app.documents,
            new Set((app.certificates || []).map((c) => c.certificateUrl).filter(Boolean)),
          ),
          new Set((app.certificates || []).map((c) => c.certificateUrl).filter(Boolean)),
        ),
      };
    });

    return NextResponse.json(formatted, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Failed to fetch applications.");
  }
}

export async function POST(request: Request) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0] || "127.0.0.1";
    const rateLimit = checkRateLimit(
      `post_app:${ip}`,
      RATE_LIMIT_CONFIGS.userApi,
    );

    if (!rateLimit.success) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Please try again later." },
        { status: 429 },
      );
    }

    const session = await getServerSession(authOptions);
    const callerId = (session?.user as any)?.id as string | undefined;
    const isCallerAdmin = (session?.user as any)?.role === "ADMIN";

    if (!session || !session.user || !callerId) {
      return NextResponse.json(
        { error: "Unauthorized: Authentication required." },
        { status: 401 },
      );
    }

    const body = await request.json();
    const validation = createApplicationSchema.safeParse(body);

    if (!validation.success) {
      return handleValidationError(validation.error);
    }

    const payload = validation.data;

    if (payload.userId && !isCallerAdmin && payload.userId !== callerId) {
      return NextResponse.json(
        { error: "Forbidden: You cannot create applications on behalf of another user." },
        { status: 403 },
      );
    }

    const finalUserId = isCallerAdmin && payload.userId ? payload.userId : callerId;

    const targetService = await prisma.service.findFirst({
      where: { slug: payload.serviceSlug },
    });

    if (!targetService) {
      return NextResponse.json(
        { error: "Requested compliance service was not found." },
        { status: 404 },
      );
    }

    const rawFormData =
      (payload as any).formData && typeof (payload as any).formData === "object"
        ? ((payload as any).formData as Record<string, any>)
        : {};

    const formDataPayload = {
      ...rawFormData,
      ...(payload.uploadedDocs ? { _uploadedDocs: payload.uploadedDocs } : {}),
    };

    // Only admins may specify a custom initial status; client filings always start as PAYMENT_PENDING
    // and are promoted to PAYMENT_CONFIRMED exclusively by /api/verify-payment after HMAC verification.
    const initialStatus: ApplicationStatus =
      isCallerAdmin && payload.status
        ? (payload.status as ApplicationStatus)
        : "PAYMENT_PENDING";

    // Save new client service application in MySQL Database using authoritative service pricing
    const newApp = await prisma.application.create({
      data: {
        id:
          payload.id ||
          `COMP-${targetService.id}0${Math.floor(1000 + Math.random() * 9000)}`,
        userId: finalUserId,
        serviceId: targetService.id,
        serviceSlug: targetService.slug,
        serviceTitle: targetService.title,
        status: initialStatus,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        address: payload.address || "",
        formData: formDataPayload,
        governmentFee: targetService.governmentFee,
        professionalFee: targetService.professionalFee,
        totalFee: targetService.price,
      },
    });

    // Project-Wide Notification Dispatcher (Client & Admin)
    try {
      if ((prisma as any).notification) {
        // 1. Client Notification
        await (prisma as any).notification.create({
          data: {
            userId: finalUserId,
            title: "Application Submitted",
            message: `Your ${newApp.serviceTitle} filing application (Ref: ${newApp.id}) has been created successfully.`,
            type: "INFO",
            link: `/applications/${newApp.serviceSlug}?id=${encodeURIComponent(newApp.id)}`,
          },
        });

        // 2. Admin Alert Notifications
        const adminUsers = await prisma.user.findMany({
          where: { role: "ADMIN" },
          select: { id: true },
        });

        for (const adm of adminUsers) {
          await (prisma as any).notification.create({
            data: {
              userId: adm.id,
              title: "New Application Submitted",
              message: `New ${newApp.serviceTitle} case filed by ${newApp.customerName} (Ref: ${newApp.id}).`,
              type: "URGENT",
              link: `/admin/applications`,
            },
          });
        }
      }
    } catch (notifErr) {
      console.warn("Notification creation deferred:", notifErr);
    }

    return NextResponse.json(newApp, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create application.");
  }
}
