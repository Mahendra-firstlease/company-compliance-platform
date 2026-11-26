import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, RATE_LIMIT_CONFIGS } from "@/lib/rate-limit";
import { handleApiError, handleValidationError } from "@/lib/api-response";
import { evaluateCoupon } from "@/lib/coupons";

const validateCouponSchema = z.object({
  code: z.string().trim().min(1, "Please enter a coupon code.").max(50),
  orderTotal: z.number().positive("Order total must be positive."),
  serviceSlugs: z.array(z.string().min(1)).optional(),
});

export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "127.0.0.1";
    const rateLimit = checkRateLimit(`validate_coupon:${ip}`, RATE_LIMIT_CONFIGS.publicApi);

    if (!rateLimit.success) {
      return NextResponse.json(
        { error: "Too many coupon attempts. Please wait a minute and try again." },
        { status: 429 },
      );
    }

    const body = await req.json();
    const validation = validateCouponSchema.safeParse(body);
    if (!validation.success) {
      return handleValidationError(validation.error);
    }

    const normalizedCode = validation.data.code.toUpperCase();
    let authoritativeTotal = validation.data.orderTotal;

    if (validation.data.serviceSlugs && validation.data.serviceSlugs.length > 0) {
      const dbServices = await prisma.service.findMany({
        where: { slug: { in: validation.data.serviceSlugs } },
        select: { price: true },
      });
      const dbSum = dbServices.reduce((sum, s) => sum + s.price, 0);
      if (dbSum > 0) {
        authoritativeTotal = dbSum;
      }
    }

    const coupon = await prisma.coupon.findUnique({
      where: { code: normalizedCode },
    });

    const result = evaluateCoupon(coupon, authoritativeTotal);
    if (!result.valid) {
      return NextResponse.json({ valid: false, error: result.error }, { status: 400 });
    }

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Failed to validate coupon code.");
  }
}
