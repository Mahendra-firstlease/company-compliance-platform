import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { handleApiError, handleValidationError } from "@/lib/api-response";

const createCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, "Coupon code must be at least 3 characters.")
    .max(40, "Coupon code cannot exceed 40 characters.")
    .regex(/^[A-Za-z0-9_-]+$/, "Coupon code can only contain letters, numbers, hyphens, and underscores."),
  discountType: z.enum(["FLAT", "PERCENTAGE"]),
  discountValue: z.number().positive("Discount value must be greater than zero."),
  minOrderValue: z.number().nonnegative().default(0),
  maxDiscount: z.number().positive().nullable().optional(),
  usageLimit: z.number().int().positive().nullable().optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "EXPIRED"]).default("ACTIVE"),
  expiresAt: z.string().datetime().nullable().optional(),
});

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session || !session.user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if ((session.user as any).role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden: Admin privileges required." }, { status: 403 });
  }
  return null;
}

export async function GET() {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const coupons = await prisma.coupon.findMany({
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(coupons, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Failed to fetch coupons.");
  }
}

export async function POST(req: Request) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const body = await req.json();
    const validation = createCouponSchema.safeParse(body);
    if (!validation.success) {
      return handleValidationError(validation.error);
    }

    const normalizedCode = validation.data.code.toUpperCase();
    if (
      validation.data.discountType === "PERCENTAGE" &&
      validation.data.discountValue > 90
    ) {
      return NextResponse.json(
        { error: "Percentage discount cannot exceed 90%." },
        { status: 400 },
      );
    }

    const existing = await prisma.coupon.findUnique({
      where: { code: normalizedCode },
    });
    if (existing) {
      return NextResponse.json(
        { error: `Coupon code '${normalizedCode}' already exists.` },
        { status: 409 },
      );
    }

    const created = await prisma.coupon.create({
      data: {
        code: normalizedCode,
        discountType: validation.data.discountType,
        discountValue: validation.data.discountValue,
        minOrderValue: validation.data.minOrderValue,
        maxDiscount: validation.data.maxDiscount ?? null,
        usageLimit: validation.data.usageLimit ?? null,
        status: validation.data.status,
        expiresAt: validation.data.expiresAt ? new Date(validation.data.expiresAt) : null,
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create coupon.");
  }
}
