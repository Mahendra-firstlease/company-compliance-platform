import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-response";
import { buildInvoiceNumber, generateInvoicePdf } from "@/lib/invoice-pdf";
import { getPlatformSettings } from "@/lib/platform-settings";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ applicationId: string }> },
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { applicationId } = await params;
    const userId = (session.user as any)?.id as string;
    const userRole = (session.user as any)?.role as string;
    const isAdmin = userRole === "ADMIN";

    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        payments: {
          where: { status: "SUCCESS" },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
        user: {
          select: {
            email: true,
            businessProfiles: {
              take: 1,
            },
          },
        },
      },
    });

    if (!application) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }

    if (!isAdmin && application.userId !== userId) {
      return NextResponse.json(
        { error: "Forbidden: You do not have permission to access this invoice." },
        { status: 403 },
      );
    }

    const latestPayment = application.payments?.[0];
    if (application.status === "PAYMENT_PENDING" && !latestPayment) {
      return NextResponse.json(
        { error: "Invoice is available only after payment is confirmed." },
        { status: 400 },
      );
    }

    let invoiceNumber = latestPayment?.invoiceNumber;
    if (!invoiceNumber) {
      invoiceNumber = buildInvoiceNumber(
        latestPayment?.createdAt || application.createdAt,
        latestPayment?.id || application.id,
      );
      if (latestPayment) {
        await prisma.payment
          .update({
            where: { id: latestPayment.id },
            data: { invoiceNumber },
          })
          .catch(() => undefined);
      }
    }

    const platformSettings = await getPlatformSettings();

    const pdfBytes = await generateInvoicePdf({
      invoiceNumber,
      invoiceDate: latestPayment?.createdAt || application.createdAt,
      applicationId: application.id,
      serviceTitle: application.serviceTitle,
      customerName: application.customerName,
      customerEmail: application.user?.email || null,
      customerPhone: application.customerPhone,
      customerAddress: application.address,
      customerGstin:
        (application.user?.businessProfiles?.[0] as { gstin?: string | null } | undefined)
          ?.gstin || null,
      sellerName: platformSettings.company_legal_name,
      sellerGstin: platformSettings.company_gstin,
      sellerAddress: platformSettings.company_address,
      governmentFee: application.governmentFee,
      professionalFee: application.professionalFee,
      totalPaid: latestPayment?.amount ?? application.totalFee,
      discountAmount: latestPayment?.discountAmount ?? 0,
      couponCode: latestPayment?.couponCode ?? null,
      transactionId: latestPayment?.transactionId ?? null,
      paymentMethod: latestPayment?.paymentMethod ?? "RAZORPAY",
    });

    const { searchParams } = new URL(request.url);
    const disposition =
      searchParams.get("disposition") === "inline" ? "inline" : "attachment";

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${disposition}; filename="Invoice-${invoiceNumber}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to generate tax invoice.");
  }
}
