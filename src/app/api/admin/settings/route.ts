import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError, handleValidationError } from "@/lib/api-response";
import { getPlatformSettings } from "@/lib/platform-settings";

const updatePlatformSettingsSchema = z.object({
  company_legal_name: z.string().trim().min(2).max(150),
  company_gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[0-9A-Z]{15}$/, "Company GSTIN must be a valid 15-character code."),
  company_address: z.string().trim().min(5).max(300),
  support_email: z.string().trim().email("Enter a valid support email."),
  support_phone: z.string().trim().min(8).max(25),
});

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session || !session.user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if ((session.user as any).role !== "ADMIN") {
    return NextResponse.json(
      { error: "Forbidden: Admin privileges required." },
      { status: 403 },
    );
  }
  return null;
}

export async function GET() {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const settings = await getPlatformSettings();
    return NextResponse.json(settings, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Failed to load platform settings.");
  }
}

export async function PATCH(req: Request) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const body = await req.json();
    const validation = updatePlatformSettingsSchema.safeParse(body);
    if (!validation.success) {
      return handleValidationError(validation.error);
    }

    const entries = Object.entries(validation.data);
    await prisma.$transaction(
      entries.map(([key, value]) =>
        (prisma as any).platformSetting.upsert({
          where: { key },
          update: { value },
          create: { key, value },
        }),
      ),
    );

    return NextResponse.json(
      {
        message: "Platform settings updated successfully.",
        settings: validation.data,
      },
      { status: 200 },
    );
  } catch (error) {
    return handleApiError(error, "Failed to save platform settings.");
  }
}
