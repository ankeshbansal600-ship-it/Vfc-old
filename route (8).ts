import { NextRequest, NextResponse } from "next/server";
import { db, storeSettings, notifications } from "@/db";
import { eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { broadcastRealtimeEvent } from "@/lib/events";
import { ensureStoreInitialized } from "@/lib/bootstrap";

export async function GET() {
  const auth = await requireAdmin(["owner", "manager", "staff"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  await ensureStoreInitialized();
  const [settings] = await db
    .select()
    .from(storeSettings)
    .where(eq(storeSettings.id, 1))
    .limit(1);

  return NextResponse.json({
    settings,
    systemStatus: {
      database: "PostgreSQL (Drizzle ORM) — Connected & Live",
      smsGatewayConfigured: Boolean(process.env.SMS_WEBHOOK_URL || process.env.TWILIO_ACCOUNT_SID),
      paymentGatewayConfigured: Boolean(process.env.RAZORPAY_KEY_ID || process.env.STRIPE_SECRET_KEY),
      realtimeEngine: "Server-Sent Events (SSE) + Auto-Sync Active",
      privateVerificationVault: ".data/private-verifications (Admin RBAC Protected)",
    },
  });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin(["owner", "manager"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const updates: Partial<typeof storeSettings.$inferInsert> = {
      updatedAt: new Date(),
    };

    const stringFields = [
      "businessName",
      "tagline",
      "websiteTitle",
      "contactPhone",
      "whatsappNumber",
      "supportEmail",
      "businessAddress",
      "openingTime",
      "closingTime",
      "maintenanceMessage",
      "upiId",
      "onlineGatewayLabel",
      "promoPopupTitle",
      "promoPopupText",
      "promoPopupCode",
      "privacyPolicy",
      "termsConditions",
      "cancellationPolicy",
    ] as const;

    for (const key of stringFields) {
      if (body[key] !== undefined) {
        updates[key] = String(body[key]);
      }
    }

    if (body.logoUrl !== undefined) {
      updates.logoUrl = body.logoUrl ? String(body.logoUrl) : null;
    }

    const numFields = [
      "estimatedDeliveryMinutes",
      "deliveryCharge",
      "freeDeliveryThreshold",
      "minimumOrderAmount",
      "cancellationWindowMinutes",
      "lowStockThreshold",
    ] as const;

    for (const key of numFields) {
      if (body[key] !== undefined) {
        updates[key] = Math.max(0, Number(body[key]));
      }
    }

    const boolFields = [
      "deliveryAvailable",
      "temporaryClosure",
      "emergencyCloseOrders",
      "maintenanceMode",
      "photoVerificationEnabled",
      "photoVerificationRequired",
      "allowCod",
      "allowUpi",
      "allowOnlineGateway",
      "promoPopupEnabled",
    ] as const;

    for (const key of boolFields) {
      if (body[key] !== undefined) {
        updates[key] = Boolean(body[key]);
      }
    }

    if (Array.isArray(body.cancellationAllowedStatuses)) {
      updates.cancellationAllowedStatuses = body.cancellationAllowedStatuses.map(String);
    }

    if (body.socialLinks && typeof body.socialLinks === "object") {
      updates.socialLinks = body.socialLinks;
    }

    const [updated] = await db
      .update(storeSettings)
      .set(updates)
      .where(eq(storeSettings.id, 1))
      .returning();

    broadcastRealtimeEvent({
      type: "settings_updated",
      summary: "Store settings updated",
    });

    return NextResponse.json({ ok: true, settings: updated });
  } catch (err) {
    console.error("PUT /api/admin/settings error:", err);
    return NextResponse.json({ error: "Failed to save website settings." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(["owner", "manager", "staff"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    if (body.action === "mark_notifications_read") {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.recipientType, "admin"));
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  } catch (err) {
    console.error("PATCH /api/admin/settings error:", err);
    return NextResponse.json({ error: "Failed to update notifications." }, { status: 500 });
  }
}
