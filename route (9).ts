import { NextRequest, NextResponse } from "next/server";
import {
  db,
  users,
  userAddresses,
  notifications,
} from "@/db";
import { and, eq, or } from "drizzle-orm";
import {
  destroyCustomerSession,
  getCurrentCustomer,
  normalizeIndianMobile,
} from "@/lib/auth";

export async function GET() {
  const customer = await getCurrentCustomer();
  if (!customer) {
    return NextResponse.json({ customer: null });
  }
  const addresses = await db
    .select()
    .from(userAddresses)
    .where(eq(userAddresses.userId, customer.id));

  return NextResponse.json({ customer: { ...customer, addresses } });
}

export async function PATCH(req: NextRequest) {
  const customer = await getCurrentCustomer();
  if (!customer) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const action = String(body.action || "update_profile");

    if (action === "update_profile") {
      const name = String(body.name || customer.name).trim();
      if (name.length < 2) {
        return NextResponse.json({ error: "Name must be at least 2 characters." }, { status: 400 });
      }
      const email = body.email !== undefined ? (String(body.email).trim() || null) : customer.email;
      const avatarUrl =
        body.avatarUrl !== undefined ? (String(body.avatarUrl).trim() || null) : customer.avatarUrl;

      const [updated] = await db
        .update(users)
        .set({
          name,
          email,
          avatarUrl,
          updatedAt: new Date(),
        })
        .where(eq(users.id, customer.id))
        .returning();

      return NextResponse.json({ ok: true, customer: updated });
    }

    if (action === "add_address") {
      const fullName = String(body.fullName || customer.name).trim();
      const mobile = normalizeIndianMobile(String(body.mobile || customer.mobile));
      const addressLine = String(body.addressLine || "").trim();
      const villageArea = String(body.villageArea || "").trim();
      const landmark = String(body.landmark || "").trim();
      const pinCode = String(body.pinCode || "").trim();
      const label = String(body.label || "Home").trim();
      const isDefault = Boolean(body.isDefault);

      if (!addressLine || !villageArea || !/^\d{6}$/.test(pinCode)) {
        return NextResponse.json(
          { error: "Complete address, village/area, and 6-digit PIN code are required." },
          { status: 400 }
        );
      }

      if (isDefault) {
        await db
          .update(userAddresses)
          .set({ isDefault: false })
          .where(eq(userAddresses.userId, customer.id));
      }

      const [addr] = await db
        .insert(userAddresses)
        .values({
          userId: customer.id,
          label,
          fullName,
          mobile,
          addressLine,
          villageArea,
          landmark: landmark || null,
          pinCode,
          isDefault,
        })
        .returning();

      return NextResponse.json({ ok: true, address: addr });
    }

    if (action === "delete_address") {
      const addressId = Number(body.addressId);
      await db
        .delete(userAddresses)
        .where(and(eq(userAddresses.id, addressId), eq(userAddresses.userId, customer.id)));
      return NextResponse.json({ ok: true });
    }

    if (action === "mark_notifications_read") {
      const targets = [eq(notifications.recipientType, "customer")];
      if (customer.id) targets.push(eq(notifications.userId, customer.id));
      if (customer.mobile) {
        targets.push(eq(notifications.customerMobile, customer.mobile));
      }
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(and(...targets));
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (err) {
    console.error("PATCH /api/auth/customer error:", err);
    return NextResponse.json({ error: "Failed to update account." }, { status: 500 });
  }
}

export async function DELETE() {
  await destroyCustomerSession();
  return NextResponse.json({ ok: true });
}
