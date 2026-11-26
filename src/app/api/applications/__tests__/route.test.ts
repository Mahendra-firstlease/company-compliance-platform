import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "../route";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    service: {
      findFirst: vi.fn(),
      create: vi.fn(),
    },
    application: {
      create: vi.fn(),
    },
    notification: {
      create: vi.fn(),
    },
    user: {
      findMany: vi.fn().mockResolvedValue([]),
    },
  },
}));

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn().mockReturnValue({ success: true }),
  RATE_LIMIT_CONFIGS: { userApi: {} },
}));

import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";

describe("POST /api/applications (SEC-01 Hardening)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(getServerSession).mockResolvedValue(null);

    const req = new Request("http://localhost:3000/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceSlug: "gst-registration",
        serviceTitle: "GST Registration",
        customerName: "Asha",
        customerPhone: "9876543210",
        totalFee: 1,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("returns 404 for unknown serviceSlug instead of auto-creating a Service", async () => {
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: "usr_client_1", role: "CLIENT" },
    } as any);
    vi.mocked(prisma.service.findFirst).mockResolvedValue(null);

    const req = new Request("http://localhost:3000/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceSlug: "fake-service",
        serviceTitle: "Fake Service",
        customerName: "Asha",
        customerPhone: "9876543210",
        totalFee: 1,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(404);
    expect(prisma.service.create).not.toHaveBeenCalled();
  });

  it("forces PAYMENT_PENDING and authoritative DB fees for non-admin callers", async () => {
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: "usr_client_1", role: "CLIENT" },
    } as any);
    vi.mocked(prisma.service.findFirst).mockResolvedValue({
      id: "svc_gst",
      slug: "gst-registration",
      title: "GST Registration",
      governmentFee: 0,
      professionalFee: 2999,
      price: 2999,
    } as any);
    vi.mocked(prisma.application.create).mockImplementation(async ({ data }: any) => ({
      ...data,
      createdAt: new Date(),
    }));

    const req = new Request("http://localhost:3000/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceSlug: "gst-registration",
        serviceTitle: "GST Registration",
        status: "PAYMENT_CONFIRMED",
        customerName: "Test Bypass User",
        customerPhone: "9876543210",
        governmentFee: 0,
        professionalFee: 1,
        totalFee: 1,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    expect(prisma.application.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "usr_client_1",
          status: "PAYMENT_PENDING",
          totalFee: 2999,
          professionalFee: 2999,
        }),
      }),
    );
  });
});
