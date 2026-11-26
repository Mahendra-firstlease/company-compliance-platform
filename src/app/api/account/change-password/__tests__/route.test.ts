import { describe, it, expect, vi, beforeEach } from "vitest";
import bcrypt from "bcryptjs";
import { POST } from "../route";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";

describe("POST /api/account/change-password", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 400 when current password does not match", async () => {
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: "usr_1", role: "CLIENT" },
    } as any);
    const hash = await bcrypt.hash("CorrectPass123", 10);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "usr_1",
      passwordHash: hash,
    } as any);

    const req = new Request("http://localhost:3000/api/account/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentPassword: "WrongPassword",
        newPassword: "NewPassword123",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("updates password hash when current password matches", async () => {
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: "usr_1", role: "CLIENT" },
    } as any);
    const hash = await bcrypt.hash("CorrectPass123", 10);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "usr_1",
      passwordHash: hash,
    } as any);
    vi.mocked(prisma.user.update).mockResolvedValue({ id: "usr_1" } as any);

    const req = new Request("http://localhost:3000/api/account/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentPassword: "CorrectPass123",
        newPassword: "NewPassword123",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(prisma.user.update).toHaveBeenCalledTimes(1);
  });
});
