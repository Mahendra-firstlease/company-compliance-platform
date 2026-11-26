export interface CouponRecord {
  id?: string;
  code: string;
  discountType: string;
  discountValue: number;
  minOrderValue: number;
  maxDiscount?: number | null;
  usageLimit?: number | null;
  usageCount?: number;
  status: string;
  expiresAt?: Date | string | null;
}

export type CouponEvaluationResult =
  | {
      valid: true;
      code: string;
      discountType: "FLAT" | "PERCENTAGE";
      discountValue: number;
      discountAmount: number;
      finalAmount: number;
    }
  | {
      valid: false;
      error: string;
    };

/**
 * Validates a coupon against an order total (in INR) and computes the final payable amount.
 * Always preserves a minimum payable amount of ₹1 (Razorpay minimum) for positive orders.
 */
export function evaluateCoupon(
  coupon: CouponRecord | null | undefined,
  orderTotal: number,
  now: Date = new Date(),
): CouponEvaluationResult {
  if (!coupon) {
    return { valid: false, error: "Invalid coupon code." };
  }

  if (coupon.status !== "ACTIVE") {
    return { valid: false, error: "This coupon is no longer active." };
  }

  if (coupon.expiresAt && new Date(coupon.expiresAt) <= now) {
    return { valid: false, error: "This coupon has expired." };
  }

  if (
    typeof coupon.usageLimit === "number" &&
    coupon.usageLimit > 0 &&
    (coupon.usageCount ?? 0) >= coupon.usageLimit
  ) {
    return { valid: false, error: "This coupon has reached its redemption limit." };
  }

  if (orderTotal < coupon.minOrderValue) {
    return {
      valid: false,
      error: `Minimum order value of ₹${coupon.minOrderValue.toLocaleString("en-IN")} is required for ${coupon.code}.`,
    };
  }

  const normalizedType = coupon.discountType === "PERCENTAGE" ? "PERCENTAGE" : "FLAT";
  let rawDiscount =
    normalizedType === "PERCENTAGE"
      ? Math.round((orderTotal * coupon.discountValue) / 100)
      : Math.round(coupon.discountValue);

  if (
    normalizedType === "PERCENTAGE" &&
    typeof coupon.maxDiscount === "number" &&
    coupon.maxDiscount > 0
  ) {
    rawDiscount = Math.min(rawDiscount, coupon.maxDiscount);
  }

  // Keep at least ₹1 payable for payment gateway minimum
  const maxAllowedDiscount = Math.max(0, orderTotal - 1);
  const discountAmount = Math.min(Math.max(0, rawDiscount), maxAllowedDiscount);
  const finalAmount = Math.max(1, orderTotal - discountAmount);

  return {
    valid: true,
    code: coupon.code,
    discountType: normalizedType,
    discountValue: coupon.discountValue,
    discountAmount,
    finalAmount,
  };
}
