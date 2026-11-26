import { describe, expect, it } from "vitest";
import { evaluateCoupon } from "../coupons";

describe("evaluateCoupon", () => {
  it("applies a FLAT discount when order meets minimum value", () => {
    const res = evaluateCoupon(
      {
        code: "STARTUP1000",
        discountType: "FLAT",
        discountValue: 1000,
        minOrderValue: 2999,
        status: "ACTIVE",
      },
      5000,
    );

    expect(res).toEqual({
      valid: true,
      code: "STARTUP1000",
      discountType: "FLAT",
      discountValue: 1000,
      discountAmount: 1000,
      finalAmount: 4000,
    });
  });

  it("applies a PERCENTAGE discount with optional maxDiscount cap", () => {
    const res = evaluateCoupon(
      {
        code: "COMPLIANCE20",
        discountType: "PERCENTAGE",
        discountValue: 20,
        minOrderValue: 4999,
        maxDiscount: 1500,
        status: "ACTIVE",
      },
      10000,
    );

    expect(res).toEqual({
      valid: true,
      code: "COMPLIANCE20",
      discountType: "PERCENTAGE",
      discountValue: 20,
      discountAmount: 1500,
      finalAmount: 8500,
    });
  });

  it("rejects inactive, expired, or below-minimum orders", () => {
    expect(
      evaluateCoupon(
        {
          code: "OLD",
          discountType: "FLAT",
          discountValue: 500,
          minOrderValue: 0,
          status: "INACTIVE",
        },
        2000,
      ),
    ).toEqual({ valid: false, error: "This coupon is no longer active." });

    expect(
      evaluateCoupon(
        {
          code: "EXPIRED",
          discountType: "FLAT",
          discountValue: 500,
          minOrderValue: 0,
          status: "ACTIVE",
          expiresAt: "2020-01-01T00:00:00.000Z",
        },
        2000,
        new Date("2026-01-01T00:00:00.000Z"),
      ),
    ).toEqual({ valid: false, error: "This coupon has expired." });

    expect(
      evaluateCoupon(
        {
          code: "MIN5000",
          discountType: "FLAT",
          discountValue: 500,
          minOrderValue: 5000,
          status: "ACTIVE",
        },
        3000,
      ),
    ).toEqual({
      valid: false,
      error: "Minimum order value of ₹5,000 is required for MIN5000.",
    });
  });

  it("preserves at least ₹1 payable for Razorpay minimum", () => {
    const res = evaluateCoupon(
      {
        code: "MEGA",
        discountType: "FLAT",
        discountValue: 5000,
        minOrderValue: 0,
        status: "ACTIVE",
      },
      1000,
    );

    expect(res).toEqual({
      valid: true,
      code: "MEGA",
      discountType: "FLAT",
      discountValue: 5000,
      discountAmount: 999,
      finalAmount: 1,
    });
  });
});
