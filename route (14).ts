import { NextRequest, NextResponse } from "next/server";
import { db, otpVerifications, users } from "@/db";
import { and, desc, eq, gt } from "drizzle-orm";
import {
  generateOtpCode,
  hashPassword,
  isValidMobile,
  normalizeIndianMobile,
} from "@/lib/auth";
import { ensureStoreInitialized } from "@/lib/bootstrap";

export async function POST(req: NextRequest) {
  try {
    await ensureStoreInitialized();
    const body = await req.json();
    const rawMobile = String(body.mobile || "");

    if (!isValidMobile(rawMobile)) {
      return NextResponse.json(
        { error: "Please enter a valid 10-digit mobile number." },
        { status: 400 }
      );
    }

    const mobile = normalizeIndianMobile(rawMobile);

    // Rate limit: max 5 OTP sends in 10 minutes
    const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000);
    const recentOtps = await db
      .select({ id: otpVerifications.id })
      .from(otpVerifications)
      .where(
        and(
          eq(otpVerifications.mobile, mobile),
          gt(otpVerifications.createdAt, tenMinAgo)
        )
      )
      .orderBy(desc(otpVerifications.createdAt));

    if (recentOtps.length >= 5) {
      return NextResponse.json(
        { error: "Too many OTP requests. Please wait a few minutes and try again." },
        { status: 429 }
      );
    }

    const otp = generateOtpCode();
    const otpHash = hashPassword(otp);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    await db.insert(otpVerifications).values({
      mobile,
      otpHash,
      expiresAt,
    });

    const existingUser = await db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(eq(users.mobile, mobile))
      .limit(1);

    const smsWebhook = process.env.SMS_WEBHOOK_URL;
    let smsDelivered = false;

    if (smsWebhook) {
      try {
        const resp = await fetch(smsWebhook, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mobile,
            message: `Your VFC – Vivek Food Centre verification OTP is ${otp}. Valid for 5 minutes.`,
          }),
        });
        smsDelivered = resp.ok;
      } catch (e) {
        console.error("SMS webhook dispatch failed:", e);
      }
    }

    return NextResponse.json({
      ok: true,
      mobile,
      isExistingUser: existingUser.length > 0,
      existingName: existingUser[0]?.name || null,
      deliveryMode: smsDelivered ? "sms" : "onscreen_verification",
      verificationOtp: smsDelivered ? undefined : otp,
      gatewayNotice: smsDelivered
        ? "OTP sent via SMS to your mobile number."
        : "External SMS provider (SMS_WEBHOOK_URL) is not configured in environment. Live database OTP generated for immediate verification.",
    });
  } catch (err) {
    console.error("Send OTP error:", err);
    return NextResponse.json({ error: "Failed to generate OTP." }, { status: 500 });
  }
}
