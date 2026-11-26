import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import { sendPasswordResetEmail } from "@/lib/emailService";
import { checkRateLimit, RATE_LIMIT_CONFIGS } from "@/lib/rate-limit";
import siteConfig from "@/config/site";

function getResetBaseUrl(request: Request): string {
  // 1. Check forwarded host & proto from reverse proxy (Cloudflare, Nginx, ALB)
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0].trim();
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  if (forwardedHost && !forwardedHost.includes("localhost")) {
    return `${forwardedProto}://${forwardedHost}`;
  }

  // 2. Check standard Host header
  const host = request.headers.get("host");
  if (host && !host.includes("localhost")) {
    const proto = request.headers.get("x-forwarded-proto") || "https";
    return `${proto}://${host}`;
  }

  // 3. Check Origin header
  const originHeader = request.headers.get("origin");
  if (originHeader && !originHeader.includes("localhost")) {
    return originHeader.replace(/\/+$/, "");
  }

  // 4. Check explicit environment URL
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_AUTH_URL;
  if (envUrl && !envUrl.includes("localhost")) {
    return envUrl.replace(/\/+$/, "");
  }

  // 5. In production, never return localhost under any circumstance
  if (process.env.NODE_ENV === "production") {
    return "https://complianceportalindia.com";
  }

  // 6. In local development, use origin header or siteConfig or localhost:3000
  return originHeader?.replace(/\/+$/, "") || siteConfig.url || "http://localhost:3000";
}

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "127.0.0.1";
    const rateLimit = checkRateLimit(`forgot_pw:${ip}`, RATE_LIMIT_CONFIGS.auth);

    if (!rateLimit.success) {
      return NextResponse.json(
        { error: "Too many password reset requests. Please wait a few minutes." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { email } = body;

    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (user) {
      // 1. Delete any existing verification tokens for this user email
      await prisma.verificationToken.deleteMany({
        where: { identifier: cleanEmail },
      });

      // 2. Generate a high-entropy 64-char crypto token
      const token = crypto.randomBytes(32).toString("hex");
      const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour expiration

      // 3. Store in VerificationToken table
      await prisma.verificationToken.create({
        data: {
          identifier: cleanEmail,
          token,
          expires,
        },
      });

      // 4. Construct reset link URL using canonical domain
      const baseDomain = getResetBaseUrl(request);
      const resetUrl = `${baseDomain}/reset-password?token=${token}`;

      // 5. Send automated React Email (awaited to ensure delivery in serverless environments)
      try {
        const emailResult = await sendPasswordResetEmail({
          to: cleanEmail,
          userName: user.name || "Valued Business Client",
          resetUrl,
        });

        if (!emailResult?.success) {
          console.error("[ForgotPassword] Email delivery failed:", emailResult);
        }
      } catch (emailErr) {
        console.error("[ForgotPassword] Error sending password reset email:", emailErr);
      }
    }

    // Always return success to prevent email enumeration
    return NextResponse.json(
      {
        success: true,
        message:
          "If an account is associated with this email, a password reset link has been sent to your inbox.",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[ForgotPassword] API route error:", error);
    return NextResponse.json(
      { error: "An unexpected server error occurred. Please try again." },
      { status: 500 }
    );
  }
}
