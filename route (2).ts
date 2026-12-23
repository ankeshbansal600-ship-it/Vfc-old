import { NextRequest, NextResponse } from "next/server";
import { db, coupons } from "@/db";
import { desc, eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { broadcastRealtimeEvent } from "@/lib/events";

export async function GET() {
  const auth = await requireAdmin(["owner", "manager", "staff"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const rows = await db.select().from(coupons).orderBy(desc(coupons.id));
  return NextResponse.json({ coupons: rows });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(["owner", "manager"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const code = String(body.code || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");
    const discountType = body.discountType === "fixed" ? "fixed" : "percentage";
    const discountValue = Number(body.discountValue || 0);

    if (code.length < 3 || discountValue <= 0) {
      return NextResponse.json(
        { error: "Valid alphanumeric coupon code (min 3 chars) and discount value > 0 required." },
        { status: 400 }
      );
    }

    const [created] = await db
      .insert(coupons)
      .values({
        code,
        description: body.description ? String(body.description).trim() : null,
        discountType,
        discountValue,
        minOrderValue: Math.max(0, Number(body.minOrderValue || 0)),
        maxDiscount: body.maxDiscount ? Number(body.maxDiscount) : null,
        expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
        totalUsageLimit: body.totalUsageLimit ? Number(body.totalUsageLimit) : null,
        perCustomerLimit: Math.max(1, Number(body.perCustomerLimit || 1)),
        isActive: body.isActive !== false,
      })
      .returning();

    broadcastRealtimeEvent({ type: "settings_updated", summary: `Coupon ${code} created` });
    return NextResponse.json({ ok: true, coupon: created });
  } catch (err) {
    console.error("POST /api/admin/coupons error:", err);
    return NextResponse.json(
      { error: "Failed to create coupon (code may already exist)." },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin(["owner", "manager"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const id = Number(body.id);
    if (!id) return NextResponse.json({ error: "ID required." }, { status: 400 });

    const updates: Partial<typeof coupons.$inferInsert> = {};
    if (body.code !== undefined)
      updates.code = String(body.code)
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "");
    if (body.description !== undefined)
      updates.description = body.description ? String(body.description).trim() : null;
    if (body.discountType !== undefined)
      updates.discountType = body.discountType === "fixed" ? "fixed" : "percentage";
    if (body.discountValue !== undefined) updates.discountValue = Number(body.discountValue);
    if (body.minOrderValue !== undefined) updates.minOrderValue = Number(body.minOrderValue);
    if (body.maxDiscount !== undefined)
      updates.maxDiscount = body.maxDiscount ? Number(body.maxDiscount) : null;
    if (body.expiresAt !== undefined)
      updates.expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
    if (body.totalUsageLimit !== undefined)
      updates.totalUsageLimit = body.totalUsageLimit ? Number(body.totalUsageLimit) : null;
    if (body.perCustomerLimit !== undefined)
      updates.perCustomerLimit = Math.max(1, Number(body.perCustomerLimit));
    if (body.isActive !== undefined) updates.isActive = Boolean(body.isActive);

    const [updated] = await db
      .update(coupons)
      .set(updates)
      .where(eq(coupons.id, id))
      .returning();

    broadcastRealtimeEvent({ type: "settings_updated", summary: "Coupon updated" });
    return NextResponse.json({ ok: true, coupon: updated });
  } catch (err) {
    console.error("PUT /api/admin/coupons error:", err);
    return NextResponse.json({ error: "Failed to update coupon." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin(["owner", "manager"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!id) return NextResponse.json({ error: "ID required." }, { status: 400 });
  await db.delete(coupons).where(eq(coupons.id, id));
  broadcastRealtimeEvent({ type: "settings_updated", summary: "Coupon deleted" });
  return NextResponse.json({ ok: true });
}
