import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { checkRateLimit, RATE_LIMIT_CONFIGS } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/api-response";
import {
  extractUploadedDocuments,
  formatStoredUploadMetadata,
} from "@/lib/applications";

export async function GET(request: Request) {
  try {
    // 1. Session & Role Verification
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const userRole = (session.user as any)?.role || "CLIENT";
    if (userRole !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden: Admin privilege required." }, { status: 403 });
    }

    // 2. Rate Limiting
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "127.0.0.1";
    const rateLimit = checkRateLimit(`get_admin_docs:${ip}`, RATE_LIMIT_CONFIGS.userApi);

    if (!rateLimit.success) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Please wait a moment." },
        { status: 429 }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const filterType = searchParams.get("type") || "ALL";
    const userId = searchParams.get("userId") || undefined;
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(searchParams.get("limit") || "200", 10) || 200));
    const skip = (page - 1) * limit;
    const userFilter = userId ? { userId } : undefined;

    // 3. Fetch documents and legacy formData-backed application uploads in parallel with bounded select
    const [dbDocuments, dbApplications] = await Promise.all([
      prisma.document.findMany({
        where: userFilter,
        take: limit,
        skip,
        select: {
          id: true,
          applicationId: true,
          docName: true,
          fileName: true,
          fileUrl: true,
          fileSize: true,
          fileType: true,
          status: true,
          createdAt: true,
          application: {
            select: {
              id: true,
              serviceSlug: true,
              serviceTitle: true,
              customerName: true,
              customerPhone: true,
              status: true,
            },
          },
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      }),
      prisma.application.findMany({
        where: userFilter,
        take: limit,
        skip,
        select: {
          id: true,
          serviceSlug: true,
          serviceTitle: true,
          customerName: true,
          customerPhone: true,
          status: true,
          formData: true,
          updatedAt: true,
          user: {
            select: {
              email: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      }),
    ]);

    const documentList: any[] = [];
    const seenUrls = new Set<string>();

    dbDocuments.forEach((doc) => {
      if (doc.fileUrl) seenUrls.add(doc.fileUrl);
      documentList.push({
        id: doc.id,
        applicationId: doc.applicationId,
        applicationStatus: doc.application?.status || "DRAFT",
        serviceTitle: doc.application?.serviceTitle || "Statutory Service",
        serviceSlug: doc.application?.serviceSlug || "service",
        customerName: doc.application?.customerName || doc.user?.name || "Client User",
        customerPhone: doc.application?.customerPhone || "N/A",
        userEmail: doc.user?.email || "N/A",
        docName: doc.docName,
        fileName: doc.fileName,
        fileUrl: `/api/documents/${doc.id}`,
        viewUrl: `/api/documents/${doc.id}`,
        fileSize: doc.fileSize,
        fileType: doc.fileType,
        status: doc.status || "PENDING",
        createdAt: doc.createdAt,
      });
    });

    dbApplications.forEach((app) => {
      // Older applications stored upload metadata in formData before a Document
      // relation was created. Read that database data so admins can still review
      // every client's file, while avoiding duplicates for persisted records.
      const storedUploads = formatStoredUploadMetadata(
        extractUploadedDocuments((app.formData as Record<string, unknown>) || {}),
      );
      const docVerifications = ((app.formData as Record<string, any>)?._docVerification || {}) as Record<
        string,
        { status?: string }
      >;
      Object.entries(storedUploads).forEach(([docName, file]) => {
        if (!file.url || seenUrls.has(file.url)) return;

        seenUrls.add(file.url);
        const proxyViewUrl = `/api/download?url=${encodeURIComponent(file.url)}&filename=${encodeURIComponent(file.name)}&disposition=inline`;
        documentList.push({
          id: `stored-${app.id}-${docName}`,
          applicationId: app.id,
          applicationStatus: app.status,
          serviceTitle: app.serviceTitle,
          serviceSlug: app.serviceSlug,
          customerName: app.customerName,
          customerPhone: app.customerPhone,
          userEmail: app.user?.email || "N/A",
          docName,
          fileName: file.name,
          fileUrl: proxyViewUrl,
          viewUrl: proxyViewUrl,
          fileSize: file.size,
          fileType: file.type,
          status: docVerifications[docName]?.status || "PENDING_REVIEW",
          createdAt: app.updatedAt,
        });
      });
    });

    let filtered = documentList;
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (d) =>
          d.fileName.toLowerCase().includes(q) ||
          d.docName.toLowerCase().includes(q) ||
          d.customerName.toLowerCase().includes(q) ||
          d.applicationId.toLowerCase().includes(q)
      );
    }

    if (filterType !== "ALL") {
      filtered = filtered.filter(
        (d) => d.docName.toLowerCase().includes(filterType.toLowerCase()) || d.fileType.toLowerCase().includes(filterType.toLowerCase())
      );
    }

    return NextResponse.json(filtered, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Failed to fetch admin user documents.");
  }
}
