import { describe, expect, it } from "vitest";
import {
  buildInvoiceNumber,
  calculateInvoiceBreakdown,
  generateInvoicePdf,
} from "../invoice-pdf";

describe("invoice-pdf", () => {
  it("builds deterministic uppercase invoice numbers", () => {
    const inv = buildInvoiceNumber(new Date("2026-11-25T00:00:00Z"), "app_abc123");
    expect(inv).toBe("CPI-INV-2026-ABC123");
  });

  it("calculates Option 1 GST-inclusive breakdown on professional fees", () => {
    const res = calculateInvoiceBreakdown({
      governmentFee: 1000,
      professionalFee: 1999,
      totalPaid: 2999,
      discountAmount: 0,
    });

    expect(res.governmentFee).toBe(1000);
    expect(res.taxableProfessionalFee).toBe(1694.07);
    expect(res.cgst).toBe(152.47);
    expect(res.sgst).toBe(152.46);
    expect(res.totalPaid).toBe(2999);
    expect(
      Number(
        (res.governmentFee + res.taxableProfessionalFee + res.cgst + res.sgst).toFixed(2),
      ),
    ).toBe(2999);
  });

  it("generates a valid PDF byte buffer including coupon discount", async () => {
    const pdfBytes = await generateInvoicePdf({
      invoiceNumber: "CPI-INV-2026-TEST01",
      invoiceDate: "2026-11-25T10:00:00.000Z",
      applicationId: "COMP-gst-101",
      serviceTitle: "GST Registration",
      customerName: "Asha Enterprises",
      customerEmail: "asha@example.com",
      customerPhone: "9876543210",
      customerAddress: "Bengaluru, Karnataka",
      customerGstin: "29AABCA1234F1Z2",
      governmentFee: 0,
      professionalFee: 2999,
      totalPaid: 1999,
      discountAmount: 1000,
      couponCode: "STARTUP1000",
      transactionId: "pay_test_12345",
      paymentMethod: "RAZORPAY",
    });

    const header = Buffer.from(pdfBytes.slice(0, 5)).toString("ascii");
    expect(header).toBe("%PDF-");
    expect(pdfBytes.length).toBeGreaterThan(1000);
  });
});
