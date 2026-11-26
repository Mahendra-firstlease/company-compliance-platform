import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError, handleValidationError } from "@/lib/api-response";

const DEFAULT_PREFS = {
  emailAlerts: true,
  invoiceEmails: true,
  calendarReminders: true,
};

const updateAccountSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(100),
  phone: z.string().trim().min(8, "Phone must be at least 8 digits.").max(20).or(z.literal("")),
  businessName: z.string().trim().max(150).optional(),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[0-9A-Z]{15}$/, "GSTIN must be a valid 15-character alphanumeric code.")
    .or(z.literal(""))
    .optional(),
  notificationPrefs: z
    .object({
      emailAlerts: z.boolean(),
      invoiceEmails: z.boolean(),
      calendarReminders: z.boolean(),
    })
    .optional(),
});

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const userId = (session.user as any).id as string;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        notificationPrefs: true,
        businessProfiles: {
          take: 1,
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const profile = user.businessProfiles?.[0] as
      | { id: string; businessName: string; gstin?: string | null; state: string }
      | undefined;

    return NextResponse.json(
      {
        name: user.name || "",
        email: user.email,
        phone: user.phone || "",
        role: user.role,
        businessName: profile?.businessName || "",
        gstin: profile?.gstin || "",
        notificationPrefs: {
          ...DEFAULT_PREFS,
          ...((user.notificationPrefs as Record<string, boolean>) || {}),
        },
      },
      { status: 200 },
    );
  } catch (error) {
    return handleApiError(error, "Failed to load account settings.");
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const userId = (session.user as any).id as string;
    const body = await req.json();
    const validation = updateAccountSchema.safeParse(body);
    if (!validation.success) {
      return handleValidationError(validation.error);
    }

    const { name, phone, businessName, gstin, notificationPrefs } = validation.data;

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        name,
        phone: phone || null,
        ...(notificationPrefs ? { notificationPrefs } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        notificationPrefs: true,
      },
    });

    if (businessName !== undefined || gstin !== undefined) {
      const existingProfile = await prisma.businessProfile.findFirst({
        where: { userId },
      });

      if (existingProfile) {
        await prisma.businessProfile.update({
          where: { id: existingProfile.id },
          data: {
            ...(businessName !== undefined ? { businessName: businessName || existingProfile.businessName } : {}),
            ...(gstin !== undefined ? { gstin: gstin || null } : {}),
          },
        });
      } else if (businessName || gstin) {
        await prisma.businessProfile.create({
          data: {
            userId,
            businessName: businessName || name,
            businessType: "Private Limited",
            industry: "Services",
            state: "Maharashtra",
            employeeCount: "1-10",
            annualTurnover: "< 40 Lakhs",
            gstin: gstin || null,
          },
        });
      }
    }

    return NextResponse.json(
      {
        message: "Account settings saved successfully.",
        user: updatedUser,
      },
      { status: 200 },
    );
  } catch (error) {
    return handleApiError(error, "Failed to save account settings.");
  }
}
