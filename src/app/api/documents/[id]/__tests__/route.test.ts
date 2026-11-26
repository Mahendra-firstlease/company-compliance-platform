import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "../route";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    document: {
      findUnique: vi.fn(),
    },
  },
}));

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";

describe("GET /api/documents/[id] Route Handler", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: "usr_admin_1", role: "ADMIN", email: "admin@portal.com" },
    } as any);
  });

  it("returns 401 Unauthorized when session is missing", async () => {
    vi.mocked(getServerSession).mockResolvedValue(null);
    const req = new Request("http://localhost:3000/api/documents/doc_123");
    const res = await GET(req, { params: Promise.resolve({ id: "doc_123" }) });

    expect(res.status).toBe(401);
  });

  it("returns 403 Forbidden when client tries to access another user's document", async () => {
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: "usr_client_b", role: "CLIENT" },
    } as any);
    vi.mocked(prisma.document.findUnique).mockResolvedValue({
      id: "doc_client_a",
      userId: "usr_client_a",
      fileUrl: "https://my-bucket.s3.amazonaws.com/doc.pdf",
      fileName: "doc.pdf",
    } as any);

    const req = new Request("http://localhost:3000/api/documents/doc_client_a");
    const res = await GET(req, { params: Promise.resolve({ id: "doc_client_a" }) });

    expect(res.status).toBe(403);
  });

  it("redirects remote S3 document to canonical live domain using NEXT_PUBLIC_SITE_URL instead of internal localhost:3000", async () => {
    const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    process.env.NEXT_PUBLIC_SITE_URL = "https://complianceportalindia.com";

    try {
      vi.mocked(prisma.document.findUnique).mockResolvedValue({
        id: "doc_s3_1",
        userId: "usr_admin_1",
        fileUrl: "https://firstlease-compliance-uploads.s3.ap-south-1.amazonaws.com/compliance-documents/sample.pdf",
        fileName: "sample.pdf",
      } as any);

      // Simulating request from Node listening internally on localhost:3000 behind reverse proxy
      const req = new Request("http://localhost:3000/api/documents/doc_s3_1");
      const res = await GET(req, { params: Promise.resolve({ id: "doc_s3_1" }) });

      // Must be a redirect (307 Temporary Redirect)
      expect(res.status).toBe(307);
      const location = res.headers.get("location");
      expect(location).toBeDefined();

      // Crucial verification: MUST point to complianceportalindia.com, NEVER to localhost:3000
      expect(location).toContain("https://complianceportalindia.com/api/download");
      expect(location).not.toContain("localhost:3000");
    } finally {
      process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
    }
  });

  it("honors x-forwarded-host header from Nginx/reverse proxy when present", async () => {
    vi.mocked(prisma.document.findUnique).mockResolvedValue({
      id: "doc_s3_2",
      userId: "usr_admin_1",
      fileUrl: "https://firstlease-compliance-uploads.s3.ap-south-1.amazonaws.com/compliance-documents/sample2.pdf",
      fileName: "sample2.pdf",
    } as any);

    const req = new Request("http://localhost:3000/api/documents/doc_s3_2", {
      headers: {
        "x-forwarded-host": "complianceportalindia.com",
        "x-forwarded-proto": "https",
      },
    });
    const res = await GET(req, { params: Promise.resolve({ id: "doc_s3_2" }) });

    expect(res.status).toBe(307);
    const location = res.headers.get("location");
    expect(location).toContain("https://complianceportalindia.com/api/download");
    expect(location).not.toContain("localhost:3000");
  });
});
