import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { handleApiError, handleValidationError } from "@/lib/api-response";

const updateCouponSchema = z.object({
  status: z.enum(["ACTIVE", "INACTIVE", "EXPIRED"]).optional(),
  discountValue: z.number().positive().optional(),
  minOrderValue: z.number().nonnegative().optional(),
  maxDiscount: z.number().positive().nullable().optional(),
  usageLimit: z.number().int().positive().nullable().optional(),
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

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const { id } = await params;
    const body = await req.json();
    const validation = updateCouponSchema.safeParse(body);
    if (!validation.success) {
      return handleValidationError(validation.error);
    }

    const updated = await prisma.coupon.update({
      where: { id },
      data: validation.data,
    });

    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Failed to update coupon.");
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const { id } = await params;
    await prisma.coupon.delete({ where: { id } });

    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Failed to delete coupon.");
  }
}
