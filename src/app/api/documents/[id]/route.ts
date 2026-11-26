import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getPresignedDownloadUrl } from "@/lib/s3/presigned";
import fs from "fs/promises";
import path from "path";

function getCanonicalOrigin(request: Request): string {
  // 1. Forwarded Host from reverse proxy (Nginx, Cloudflare, AWS ALB)
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  if (forwardedHost && !forwardedHost.includes("localhost")) {
    const host = forwardedHost.split(",")[0].trim();
    return `${forwardedProto}://${host}`;
  }

  // 2. Standard Host header if not localhost
  const host = request.headers.get("host");
  if (host && !host.includes("localhost")) {
    const proto = request.headers.get("x-forwarded-proto") || "https";
    return `${proto}://${host}`;
  }

  // 3. Explicit production site domain from environment
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_AUTH_URL;
  if (siteUrl && !siteUrl.includes("localhost")) {
    return siteUrl.replace(/\/+$/, "");
  }

  // 4. In production, never return localhost under any circumstance
  if (process.env.NODE_ENV === "production") {
    return "https://complianceportalindia.com";
  }

  // 5. Default to request.url origin for local development
  try {
    return new URL(request.url).origin;
  } catch {
    return "http://localhost:3000";
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const resolvedParams = await params;
    const docId = resolvedParams.id;
    const userId = (session.user as any).id as string;
    const userRole = (session.user as any).role as string;

    if (!docId) {
      return NextResponse.json({ error: "Document ID missing." }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const disposition = searchParams.get("disposition") === "attachment" ? "attachment" : "inline";

    // 1. Fetch Document from Database
    let documentRecord = null;
    if ((prisma as any).document) {
      documentRecord = await (prisma as any).document.findUnique({
        where: { id: docId },
      });
    }

    if (!documentRecord) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    const customFilename =
      searchParams.get("filename") || documentRecord.fileName || "document.pdf";

    // 2. Authorization Check: Document must belong to user OR user must be ADMIN
    if (documentRecord.userId !== userId && userRole !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden. Access denied to document." }, { status: 403 });
    }

    // 3. Resolve File Path (Private storage directory outside /public)
    const fileUrl = documentRecord.fileUrl;
    let filePath = "";

    if (fileUrl.startsWith("/storage/documents/")) {
      filePath = path.join(process.cwd(), "storage", "documents", path.basename(fileUrl));
    } else if (fileUrl.startsWith("/storage/")) {
      filePath = path.join(process.cwd(), "storage", path.basename(fileUrl));
    } else if (fileUrl.startsWith("/uploads/")) {
      // Legacy fallback
      filePath = path.join(process.cwd(), "public", "uploads", path.basename(fileUrl));
    } else if (fileUrl.startsWith("http://") || fileUrl.startsWith("https://")) {
      // Route remote storage through secure authenticated download proxy with requested disposition
      const origin = getCanonicalOrigin(request);
      const proxyRedirect = new URL(
        `/api/download?url=${encodeURIComponent(fileUrl)}&filename=${encodeURIComponent(customFilename)}&disposition=${disposition}`,
        origin
      );
      return NextResponse.redirect(proxyRedirect);
    } else {
      filePath = path.join(process.cwd(), "storage", "documents", path.basename(fileUrl));
    }

    const fileExists = await fs.stat(filePath).catch(() => null);
    if (!fileExists) {
      return NextResponse.json({ error: "File binary payload missing from storage." }, { status: 404 });
    }

    // 4. Read File & Return Authenticated Stream
    const buffer = await fs.readFile(filePath);

    const fileExt = (documentRecord.fileName || "").split(".").pop()?.toLowerCase() || "";
    let contentType = "application/octet-stream";
    if (fileExt === "pdf") contentType = "application/pdf";
    if (fileExt === "png") contentType = "image/png";
    if (fileExt === "jpg" || fileExt === "jpeg") contentType = "image/jpeg";
    if (fileExt === "webp") contentType = "image/webp";

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `${disposition}; filename="${customFilename}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err: any) {
    console.error("[AUTHENTICATED DOCUMENT STREAM ERROR]:", err);
    return NextResponse.json({ error: "Internal server error reading document." }, { status: 500 });
  }
}
