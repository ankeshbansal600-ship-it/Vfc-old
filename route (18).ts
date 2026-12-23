import { NextRequest, NextResponse } from "next/server";
import {
  db,
  otpVerifications,
  users,
  cartItems,
  notifications,
} from "@/db";
import { and, desc, eq, gt } from "drizzle-orm";
import {
  createCustomerSession,
  isValidMobile,
  normalizeIndianMobile,
  verifyPassword,
} from "@/lib/auth";
import { broadcastRealtimeEvent } from "@/lib/events";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawMobile = String(body.mobile || "");
    const otpInput = String(body.otp || "").trim();
    const nameInput = String(body.name || "").trim();
    const emailInput = body.email ? String(body.email).trim() : null;
    const guestCart = Array.isArray(body.guestCart) ? body.guestCart : [];

    if (!isValidMobile(rawMobile) || !/^\d{6}$/.test(otpInput)) {
      return NextResponse.json(
        { error: "Valid mobile number and 6-digit OTP are required." },
        { status: 400 }
      );
    }

    const mobile = normalizeIndianMobile(rawMobile);
    const now = new Date();

    const latestOtpRows = await db
      .select()
      .from(otpVerifications)
      .where(
        and(
          eq(otpVerifications.mobile, mobile),
          eq(otpVerifications.verified, false),
          gt(otpVerifications.expiresAt, now)
        )
      )
      .orderBy(desc(otpVerifications.createdAt))
      .limit(1);

    if (latestOtpRows.length === 0) {
      return NextResponse.json(
        { error: "OTP has expired or was not found. Please request a new OTP." },
        { status: 400 }
      );
    }

    const otpRecord = latestOtpRows[0];
    if (otpRecord.attempts >= 5) {
      return NextResponse.json(
        { error: "Maximum OTP verification attempts exceeded. Request a new OTP." },
        { status: 429 }
      );
    }

    const isMatch = verifyPassword(otpInput, otpRecord.otpHash);
    if (!isMatch) {
      await db
        .update(otpVerifications)
        .set({ attempts: otpRecord.attempts + 1 })
        .where(eq(otpVerifications.id, otpRecord.id));

      return NextResponse.json(
        { error: "Incorrect OTP entered. Please try again." },
        { status: 400 }
      );
    }

    await db
      .update(otpVerifications)
      .set({ verified: true })
      .where(eq(otpVerifications.id, otpRecord.id));

    // Find or register customer
    const existingUsers = await db
      .select()
      .from(users)
      .where(eq(users.mobile, mobile))
      .limit(1);

    let customer = existingUsers[0];
    let isNewRegistration = false;

    if (!customer) {
      if (!nameInput || nameInput.length < 2) {
        return NextResponse.json(
          { error: "Please enter your full name to complete registration." },
          { status: 400 }
        );
      }

      const [created] = await db
        .insert(users)
        .values({
          name: nameInput,
          mobile,
          email: emailInput || null,
        })
        .returning();

      customer = created;
      isNewRegistration = true;

      // Notify Admin of new customer registration
      await db.insert(notifications).values({
        recipientType: "admin",
        userId: customer.id,
        customerMobile: customer.mobile,
        category: "registration",
        title: "New Customer Registered",
        message: `${customer.name} (+91 ${customer.mobile}) joined VFC – Vivek Food Centre.`,
      });

      broadcastRealtimeEvent({
        type: "notification_created",
        userId: customer.id,
        customerMobile: customer.mobile || undefined,
        summary: `New customer registered: ${customer.name}`,
      });
    } else if (nameInput && nameInput.length >= 2 && nameInput !== customer.name) {
      const [updated] = await db
        .update(users)
        .set({
          name: nameInput,
          email: emailInput || customer.email || null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, customer.id))
        .returning();
      customer = updated;
    }

    // Merge guest cart items into customer DB cart if provided
    if (guestCart.length > 0) {
      const existingCart = await db
        .select()
        .from(cartItems)
        .where(eq(cartItems.userId, customer.id));

      const existingMap = new Map(existingCart.map((c) => [c.productId, c]));

      for (const item of guestCart) {
        const productId = Number(item.productId);
        const qty = Math.max(1, Math.min(50, Number(item.quantity) || 1));
        const notes = String(item.specialInstructions || "").slice(0, 250);
        if (!productId) continue;

        const found = existingMap.get(productId);
        if (found) {
          await db
            .update(cartItems)
            .set({
              quantity: Math.min(50, found.quantity + qty),
              specialInstructions: notes || found.specialInstructions,
              updatedAt: new Date(),
            })
            .where(eq(cartItems.id, found.id));
        } else {
          await db.insert(cartItems).values({
            userId: customer.id,
            productId,
            quantity: qty,
            specialInstructions: notes,
          });
        }
      }
    }

    const sessionToken = await createCustomerSession(customer.id);

    return NextResponse.json({
      ok: true,
      sessionToken,
      isNewRegistration,
      customer: {
        id: customer.id,
        name: customer.name,
        mobile: customer.mobile,
        email: customer.email,
        avatarUrl: customer.avatarUrl,
      },
    });
  } catch (err) {
    console.error("Verify OTP error:", err);
    return NextResponse.json({ error: "OTP verification failed." }, { status: 500 });
  }
}
