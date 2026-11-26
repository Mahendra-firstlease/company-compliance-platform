import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "../route";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    application: {
      findMany: vi.fn(),
    },
    coupon: {
      findMany: vi.fn(),
    },
    crmLead: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";

describe("GET /api/admin/analytics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 403 for non-admin users", async () => {
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: "usr_client", role: "CLIENT" },
    } as any);

    const req = new Request("http://localhost:3000/api/admin/analytics?range=6M");
    const res = await GET(req);
    expect(res.status).toBe(403);
  });

  it("returns zeroed metrics instead of fake data when DB has no rows", async () => {
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: "usr_admin", role: "ADMIN" },
    } as any);
    vi.mocked(prisma.application.findMany).mockResolvedValue([]);
    vi.mocked(prisma.coupon.findMany).mockResolvedValue([]);
    vi.mocked(prisma.crmLead.findMany).mockResolvedValue([]);

    const req = new Request("http://localhost:3000/api/admin/analytics?range=1M");
    const res = await GET(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.kpis.grossGTV).toBe(0);
    expect(body.kpis.totalApplicationsCount).toBe(0);
    expect(body.revenueTrend).toHaveLength(4);
    expect(body.ledgerRows).toEqual([]);
  });

  it("computes Option 1 GST-inclusive margins, bottlenecks, and ledger rows from real filings", async () => {
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: "usr_admin", role: "ADMIN" },
    } as any);

    vi.mocked(prisma.application.findMany).mockResolvedValue([
      {
        id: "app_1",
        serviceTitle: "GST Registration",
        customerName: "Asha",
        status: "APPROVED",
        governmentFee: 1000,
        totalFee: 2999,
        queryText: null,
        formData: {},
        createdAt: new Date(),
        payments: [
          {
            amount: 2999,
            discountAmount: 0,
            couponCode: null,
            createdAt: new Date(),
          },
        ],
      },
      {
        id: "app_2",
        serviceTitle: "Trademark",
        customerName: "Ravi",
        status: "UNDER_REVIEW",
        governmentFee: 0,
        totalFee: 4000,
        queryText: "Need clearer PAN",
        formData: {
          _docVerification: { pan: { status: "DEFECTIVE" } },
        },
        createdAt: new Date(),
        payments: [],
      },
    ] as any);

    vi.mocked(prisma.coupon.findMany).mockResolvedValue([
      { code: "STARTUP1000", usageCount: 2, status: "ACTIVE" },
    ] as any);
    vi.mocked(prisma.crmLead.findMany).mockResolvedValue([
      { leadStatus: "CONVERTED" },
      { leadStatus: "NEW" },
    ] as any);

    const req = new Request("http://localhost:3000/api/admin/analytics?range=6M");
    const res = await GET(req);
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.kpis.grossGTV).toBe(6999);
    expect(body.kpis.govtFee).toBe(1000);
    expect(body.kpis.completionRate).toBe(50);
    expect(body.bottlenecks).toEqual({
      underReview: 1,
      openQueries: 1,
      defectiveDocs: 1,
    });
    expect(body.crmStats.leadConversionRate).toBe(50);
    expect(body.ledgerRows).toHaveLength(2);
  });
});
