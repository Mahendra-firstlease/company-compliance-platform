import { describe, it, expect, vi, beforeEach } from "vitest";
import { proxy } from "@/proxy";
import { NextRequest } from "next/server";

vi.mock("next-auth/jwt", () => ({
  getToken: vi.fn(),
}));

import { getToken } from "next-auth/jwt";

describe("Proxy / Middleware Redirect Tests", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("redirects unauthenticated user on /admin to /login using canonical domain", async () => {
    const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    process.env.NEXT_PUBLIC_SITE_URL = "https://complianceportalindia.com";

    try {
      vi.mocked(getToken).mockResolvedValue(null);

      // Incoming request as seen by Node behind reverse proxy
      const req = new NextRequest("http://localhost:3000/admin/documents");
      const res = await proxy(req);

      expect(res.status).toBe(307);
      const location = res.headers.get("location");
      expect(location).toBeDefined();
      expect(location).toContain("https://complianceportalindia.com/login");
      expect(location).not.toContain("localhost:3000");
    } finally {
      process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
    }
  });

  it("redirects non-admin authenticated user to /dashboard on canonical domain", async () => {
    const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    process.env.NEXT_PUBLIC_SITE_URL = "https://complianceportalindia.com";

    try {
      vi.mocked(getToken).mockResolvedValue({
        id: "usr_client",
        role: "CLIENT",
      } as any);

      const req = new NextRequest("http://localhost:3000/admin");
      const res = await proxy(req);

      expect(res.status).toBe(307);
      const location = res.headers.get("location");
      expect(location).toContain("https://complianceportalindia.com/dashboard");
      expect(location).not.toContain("localhost:3000");
    } finally {
      process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
    }
  });
});
