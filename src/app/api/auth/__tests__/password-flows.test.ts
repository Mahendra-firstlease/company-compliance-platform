import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST as forgotPasswordHandler } from "../forgot-password/route";
import { POST as resetPasswordHandler } from "../reset-password/route";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    verificationToken: {
      deleteMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

vi.mock("@/lib/emailService", () => ({
  sendPasswordResetEmail: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn().mockReturnValue({ success: true }),
  RATE_LIMIT_CONFIGS: { auth: {} },
}));

import { prisma } from "@/lib/prisma";
import { sendPasswordResetEmail } from "@/lib/emailService";

describe("Password Reset Flow (/api/auth/forgot-password & /api/auth/reset-password)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("POST /api/auth/forgot-password", () => {
    it("rejects invalid email formats with 400", async () => {
      const req = new Request("http://localhost:3000/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: "invalid-email" }),
      });

      const res = await forgotPasswordHandler(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.error).toContain("valid email");
    });

    it("returns generic success when user does not exist (anti-enumeration)", async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

      const req = new Request("http://localhost:3000/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: "unknown@example.com" }),
      });

      const res = await forgotPasswordHandler(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(sendPasswordResetEmail).not.toHaveBeenCalled();
    });

    it("generates token without 'id' field and sends email with production domain", async () => {
      const originalEnv = process.env.NODE_ENV;
      (process.env as any).NODE_ENV = "production";

      try {
        vi.mocked(prisma.user.findUnique).mockResolvedValue({
          id: "usr_123",
          email: "client@example.com",
          name: "Test Client",
        } as any);

        const req = new Request("https://complianceportalindia.com/api/auth/forgot-password", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            host: "complianceportalindia.com",
          },
          body: JSON.stringify({ email: "client@example.com" }),
        });

        const res = await forgotPasswordHandler(req);
        const json = await res.json();

        expect(res.status).toBe(200);
        expect(json.success).toBe(true);

        // Verify prisma.verificationToken.create received identifier, token, expires (NO id)
        expect(prisma.verificationToken.create).toHaveBeenCalledWith({
          data: expect.objectContaining({
            identifier: "client@example.com",
            token: expect.any(String),
            expires: expect.any(Date),
          }),
        });
        const createCallArg = vi.mocked(prisma.verificationToken.create).mock.calls[0][0];
        expect((createCallArg.data as any).id).toBeUndefined();

        // Verify email was sent with production domain, not localhost:3000
        expect(sendPasswordResetEmail).toHaveBeenCalledWith(
          expect.objectContaining({
            to: "client@example.com",
            resetUrl: expect.stringMatching(/^https:\/\/complianceportalindia\.com\/reset-password\?token=[a-f0-9]{64}$/),
          })
        );
      } finally {
        (process.env as any).NODE_ENV = originalEnv;
      }
    });
  });

  describe("POST /api/auth/reset-password", () => {
    it("rejects passwords under 8 characters with 400", async () => {
      const req = new Request("http://localhost:3000/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token: "valid-token-123", password: "short" }),
      });

      const res = await resetPasswordHandler(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.error).toContain("at least 8 characters");
    });

    it("rejects non-existent or used tokens with 400", async () => {
      vi.mocked(prisma.verificationToken.findUnique).mockResolvedValue(null);

      const req = new Request("http://localhost:3000/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token: "expired-or-fake", password: "StrongPassword123!" }),
      });

      const res = await resetPasswordHandler(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.error).toContain("invalid or has already been used");
    });

    it("updates user password and consumes verification token on success", async () => {
      vi.mocked(prisma.verificationToken.findUnique).mockResolvedValue({
        identifier: "client@example.com",
        token: "valid-token",
        expires: new Date(Date.now() + 1000 * 60 * 30),
      } as any);

      const req = new Request("http://localhost:3000/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token: "valid-token", password: "NewStrongPassword123!" }),
      });

      const res = await resetPasswordHandler(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);

      // Verify user passwordHash updated
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { email: "client@example.com" },
        data: expect.objectContaining({ passwordHash: expect.any(String) }),
      });

      // Verify token deleted
      expect(prisma.verificationToken.deleteMany).toHaveBeenCalledWith({
        where: { identifier: "client@example.com" },
      });
    });
  });
});
