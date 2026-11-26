import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, PATCH } from "../route";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    platformSetting: {
      findMany: vi.fn(),
      upsert: vi.fn(),
    },
    $transaction: vi.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  },
}));

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";

describe("/api/admin/settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 403 for non-admin users", async () => {
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: "usr_1", role: "CLIENT" },
    } as any);

    const res = await GET();
    expect(res.status).toBe(403);
  });

  it("returns merged platform settings for ADMIN", async () => {
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: "usr_admin", role: "ADMIN" },
    } as any);
    vi.mocked((prisma as any).platformSetting.findMany).mockResolvedValue([
      { key: "company_legal_name", value: "Custom Legal Co" },
    ]);

    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.company_legal_name).toBe("Custom Legal Co");
    expect(body.company_gstin).toBeDefined();
  });

  it("validates GSTIN and upserts settings on PATCH", async () => {
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: "usr_admin", role: "ADMIN" },
    } as any);
    vi.mocked((prisma as any).platformSetting.upsert).mockResolvedValue({});

    const req = new Request("http://localhost:3000/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        company_legal_name: "Updated Compliance Pvt Ltd",
        company_gstin: "27AABCC1234D1Z5",
        company_address: "Mumbai 400021",
        support_email: "help@complianceportalindia.com",
        support_phone: "+91 9876543210",
      }),
    });

    const res = await PATCH(req);
    expect(res.status).toBe(200);
    expect((prisma as any).platformSetting.upsert).toHaveBeenCalledTimes(5);
  });
});
