import { NextRequest, NextResponse } from "next/server";
import { getCurrentCustomer } from "@/lib/auth";
import { validateCouponBackend } from "@/lib/pricing";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const code = String(body.code || "");
    const subtotal = Number(body.subtotal || 0);
    const customerMobile = body.mobile ? String(body.mobile) : undefined;
    const customer = await getCurrentCustomer();

    const result = await validateCouponBackend({
      code,
      subtotal,
      customerMobile: customerMobile || customer?.mobile || undefined,
      userId: customer?.id ?? null,
    });


    if (!result.valid) {
      return NextResponse.json({ valid: false, error: result.error }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("Coupon validation error:", err);
    return NextResponse.json({ valid: false, error: "Could not validate coupon." }, { status: 500 });
  }
}
