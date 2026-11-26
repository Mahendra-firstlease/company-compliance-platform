import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "../route";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    application: {
      findUnique: vi.fn(),
    },
    payment: {
      update: vi.fn(),
    },
  },
}));

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";

describe("GET /api/invoices/[applicationId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(getServerSession).mockResolvedValue(null);
    const req = new Request("http://localhost:3000/api/invoices/app_1");
    const res = await GET(req, { params: Promise.resolve({ applicationId: "app_1" }) });
    expect(res.status).toBe(401);
  });

  it("returns 403 when a different client requests the invoice", async () => {
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: "usr_other", role: "CLIENT" },
    } as any);
    vi.mocked(prisma.application.findUnique).mockResolvedValue({
      id: "app_1",
      userId: "usr_owner",
      status: "PAYMENT_CONFIRMED",
      payments: [],
      user: { email: "owner@test.com", businessProfiles: [] },
    } as any);

    const req = new Request("http://localhost:3000/api/invoices/app_1");
    const res = await GET(req, { params: Promise.resolve({ applicationId: "app_1" }) });
    expect(res.status).toBe(403);
  });

  it("returns 400 when application payment is still pending", async () => {
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: "usr_owner", role: "CLIENT" },
    } as any);
    vi.mocked(prisma.application.findUnique).mockResolvedValue({
      id: "app_1",
      userId: "usr_owner",
      status: "PAYMENT_PENDING",
      payments: [],
      user: { email: "owner@test.com", businessProfiles: [] },
    } as any);

    const req = new Request("http://localhost:3000/api/invoices/app_1");
    const res = await GET(req, { params: Promise.resolve({ applicationId: "app_1" }) });
    expect(res.status).toBe(400);
  });

  it("returns 200 application/pdf for the application owner", async () => {
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: "usr_owner", role: "CLIENT" },
    } as any);
    vi.mocked(prisma.application.findUnique).mockResolvedValue({
      id: "app_paid",
      userId: "usr_owner",
      status: "PAYMENT_CONFIRMED",
      serviceTitle: "GST Registration",
      customerName: "Asha",
      customerPhone: "9876543210",
      address: "Mumbai",
      governmentFee: 0,
      professionalFee: 2999,
      totalFee: 2999,
      createdAt: new Date("2026-11-25T00:00:00Z"),
      payments: [
        {
          id: "pay_1",
          amount: 2999,
          invoiceNumber: "CPI-INV-2026-PAY001",
          transactionId: "pay_rzp_123",
          paymentMethod: "RAZORPAY",
          couponCode: null,
          discountAmount: 0,
          createdAt: new Date("2026-11-25T00:00:00Z"),
        },
      ],
      user: { email: "asha@test.com", businessProfiles: [] },
    } as any);

    const req = new Request("http://localhost:3000/api/invoices/app_paid");
    const res = await GET(req, { params: Promise.resolve({ applicationId: "app_paid" }) });
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(res.headers.get("Content-Disposition")).toContain("Invoice-CPI-INV-2026-PAY001.pdf");

    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(Buffer.from(bytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");
  });
});
