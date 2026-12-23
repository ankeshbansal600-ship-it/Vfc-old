import { NextRequest, NextResponse } from "next/server";
import { db, deliveryAreas, deliveryStaff } from "@/db";
import { asc, eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { broadcastRealtimeEvent } from "@/lib/events";

export async function GET() {
  const auth = await requireAdmin(["owner", "manager", "staff"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const [areas, staff] = await Promise.all([
    db.select().from(deliveryAreas).orderBy(asc(deliveryAreas.id)),
    db.select().from(deliveryStaff).orderBy(asc(deliveryStaff.id)),
  ]);
  return NextResponse.json({ areas, staff });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(["owner", "manager"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const entity = String(body.entity || "area");

    if (entity === "staff") {
      const name = String(body.name || "").trim();
      const mobile = String(body.mobile || "").trim();
      if (!name || !mobile) {
        return NextResponse.json(
          { error: "Delivery partner name and mobile are required." },
          { status: 400 }
        );
      }
      const [created] = await db
        .insert(deliveryStaff)
        .values({
          name,
          mobile,
          vehicleInfo: body.vehicleInfo ? String(body.vehicleInfo).trim() : null,
          isAvailable: body.isAvailable !== false,
        })
        .returning();
      return NextResponse.json({ ok: true, staff: created });
    }

    const areaName = String(body.areaName || "").trim();
    const pinCode = String(body.pinCode || "").trim();
    if (!areaName || !/^\d{6}$/.test(pinCode)) {
      return NextResponse.json(
        { error: "Area name and 6-digit PIN code are required." },
        { status: 400 }
      );
    }

    const [created] = await db
      .insert(deliveryAreas)
      .values({
        areaName,
        pinCode,
        deliveryFeeOverride:
          body.deliveryFeeOverride !== "" && body.deliveryFeeOverride !== null && body.deliveryFeeOverride !== undefined
            ? Number(body.deliveryFeeOverride)
            : null,
        estimatedMinutes: Math.max(5, Number(body.estimatedMinutes || 28)),
        isDeliverable: body.isDeliverable !== false,
      })
      .returning();

    broadcastRealtimeEvent({ type: "settings_updated", summary: "Delivery area added" });
    return NextResponse.json({ ok: true, area: created });
  } catch (err) {
    console.error("POST /api/admin/delivery error:", err);
    return NextResponse.json({ error: "Failed to save delivery item." }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin(["owner", "manager"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const entity = String(body.entity || "area");
    const id = Number(body.id);
    if (!id) return NextResponse.json({ error: "ID required." }, { status: 400 });

    if (entity === "staff") {
      const updates: Partial<typeof deliveryStaff.$inferInsert> = {};
      if (body.name !== undefined) updates.name = String(body.name).trim();
      if (body.mobile !== undefined) updates.mobile = String(body.mobile).trim();
      if (body.vehicleInfo !== undefined)
        updates.vehicleInfo = body.vehicleInfo ? String(body.vehicleInfo).trim() : null;
      if (body.isAvailable !== undefined) updates.isAvailable = Boolean(body.isAvailable);

      const [updated] = await db
        .update(deliveryStaff)
        .set(updates)
        .where(eq(deliveryStaff.id, id))
        .returning();
      return NextResponse.json({ ok: true, staff: updated });
    }

    const updates: Partial<typeof deliveryAreas.$inferInsert> = {};
    if (body.areaName !== undefined) updates.areaName = String(body.areaName).trim();
    if (body.pinCode !== undefined) updates.pinCode = String(body.pinCode).trim();
    if (body.deliveryFeeOverride !== undefined) {
      updates.deliveryFeeOverride =
        body.deliveryFeeOverride === "" || body.deliveryFeeOverride === null
          ? null
          : Number(body.deliveryFeeOverride);
    }
    if (body.estimatedMinutes !== undefined)
      updates.estimatedMinutes = Math.max(5, Number(body.estimatedMinutes));
    if (body.isDeliverable !== undefined) updates.isDeliverable = Boolean(body.isDeliverable);

    const [updated] = await db
      .update(deliveryAreas)
      .set(updates)
      .where(eq(deliveryAreas.id, id))
      .returning();

    broadcastRealtimeEvent({ type: "settings_updated", summary: "Delivery area updated" });
    return NextResponse.json({ ok: true, area: updated });
  } catch (err) {
    console.error("PUT /api/admin/delivery error:", err);
    return NextResponse.json({ error: "Failed to update delivery item." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin(["owner", "manager"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const entity = req.nextUrl.searchParams.get("entity") || "area";
  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!id) return NextResponse.json({ error: "ID required." }, { status: 400 });

  if (entity === "staff") {
    await db.delete(deliveryStaff).where(eq(deliveryStaff.id, id));
  } else {
    await db.delete(deliveryAreas).where(eq(deliveryAreas.id, id));
    broadcastRealtimeEvent({ type: "settings_updated", summary: "Delivery area deleted" });
  }
  return NextResponse.json({ ok: true });
}
