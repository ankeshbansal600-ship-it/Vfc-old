import { db, coupons, couponUsages } from "@/db";
import { and, count, eq, or } from "drizzle-orm";
import { normalizeIndianMobile } from "./auth";

export interface CouponValidationResult {
  valid: boolean;
  error?: string;
  couponId?: number;
  code?: string;
  discountAmount: number;
  description?: string | null;
}

export async function validateCouponBackend(params: {
  code: string;
  subtotal: number;
  customerMobile?: string | null;
  userId?: number | null;
}): Promise<CouponValidationResult> {
  const cleanCode = params.code.trim().toUpperCase();
  if (!cleanCode) {
    return { valid: false, error: "Enter a coupon code.", discountAmount: 0 };
  }

  const [coupon] = await db
    .select()
    .from(coupons)
    .where(eq(coupons.code, cleanCode))
    .limit(1);

  if (!coupon || !coupon.isActive) {
    return {
      valid: false,
      error: "Invalid or inactive coupon code.",
      discountAmount: 0,
    };
  }

  const now = new Date();
  if (coupon.expiresAt && new Date(coupon.expiresAt) < now) {
    return {
      valid: false,
      error: "This coupon has expired.",
      discountAmount: 0,
    };
  }

  if (
    coupon.totalUsageLimit !== null &&
    coupon.totalUsageLimit !== undefined &&
    coupon.usedCount >= coupon.totalUsageLimit
  ) {
    return {
      valid: false,
      error: "This coupon has reached its maximum total redemption limit.",
      discountAmount: 0,
    };
  }

  if (params.subtotal < coupon.minOrderValue) {
    return {
      valid: false,
      error: `Minimum order value of ₹${coupon.minOrderValue} required for ${cleanCode}.`,
      discountAmount: 0,
    };
  }

  // Per-customer usage check
  const mobile = params.customerMobile
    ? normalizeIndianMobile(params.customerMobile)
    : "";
  if (coupon.perCustomerLimit > 0 && (mobile || params.userId)) {
    const conditions = [];
    if (mobile) conditions.push(eq(couponUsages.customerMobile, mobile));
    if (params.userId) conditions.push(eq(couponUsages.userId, params.userId));

    if (conditions.length > 0) {
      const [{ value: customerUsed }] = await db
        .select({ value: count() })
        .from(couponUsages)
        .where(
          and(
            eq(couponUsages.couponId, coupon.id),
            conditions.length === 1 ? conditions[0] : or(...conditions)
          )
        );

      if (customerUsed >= coupon.perCustomerLimit) {
        return {
          valid: false,
          error: `You have already used coupon ${cleanCode} the maximum allowed number of times (${coupon.perCustomerLimit}).`,
          discountAmount: 0,
        };
      }
    }
  }

  let discount = 0;
  if (coupon.discountType === "percentage") {
    discount = (params.subtotal * coupon.discountValue) / 100;
    if (coupon.maxDiscount && coupon.maxDiscount > 0) {
      discount = Math.min(discount, coupon.maxDiscount);
    }
  } else {
    discount = coupon.discountValue;
  }

  discount = Math.min(params.subtotal, Math.round(discount * 100) / 100);

  return {
    valid: true,
    couponId: coupon.id,
    code: coupon.code,
    discountAmount: discount,
    description: coupon.description,
  };
}
