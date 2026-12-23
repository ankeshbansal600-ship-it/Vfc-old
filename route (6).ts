import { NextRequest, NextResponse } from "next/server";
import { db, banners } from "@/db";
import { asc, desc, eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { broadcastRealtimeEvent } from "@/lib/events";

export async function GET() {
  const auth = await requireAdmin(["owner", "manager", "staff"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const rows = await db
    .select()
    .from(banners)
    .orderBy(asc(banners.displayOrder), desc(banners.id));
  return NextResponse.json({ banners: rows });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(["owner", "manager"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const heading = String(body.heading || "").trim();
    const bannerType = ["image", "video", "video_audio", "text"].includes(body.bannerType)
      ? body.bannerType
      : "image";

    if (!heading) {
      return NextResponse.json({ error: "Banner heading is required." }, { status: 400 });
    }

    if (bannerType !== "text" && !body.mediaUrl) {
      return NextResponse.json(
        { error: "Media URL or uploaded file is required for image/video banners." },
        { status: 400 }
      );
    }

    const [created] = await db
      .insert(banners)
      .values({
        bannerType,
        mediaUrl: body.mediaUrl ? String(body.mediaUrl).trim() : null,
        posterUrl: body.posterUrl ? String(body.posterUrl).trim() : null,
        heading,
        description: body.description ? String(body.description).trim() : null,
        promoBadge: body.promoBadge ? String(body.promoBadge).trim() : null,
        buttonText: body.buttonText ? String(body.buttonText).trim() : null,
        buttonLink: body.buttonLink ? String(body.buttonLink).trim() : null,
        bgGradient: String(body.bgGradient || "from-orange-600 via-amber-600 to-stone-900"),
        hasAudio: bannerType === "video_audio" || Boolean(body.hasAudio),
        displayOrder: Number(body.displayOrder || 0),
        startsAt: body.startsAt ? new Date(body.startsAt) : null,
        endsAt: body.endsAt ? new Date(body.endsAt) : null,
        isActive: body.isActive !== false,
      })
      .returning();

    broadcastRealtimeEvent({ type: "banner_updated", summary: "New promotional banner added" });
    return NextResponse.json({ ok: true, banner: created });
  } catch (err) {
    console.error("POST /api/admin/banners error:", err);
    return NextResponse.json({ error: "Failed to create banner." }, { status: 500 });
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
    if (!id) {
      return NextResponse.json({ error: "Banner ID required." }, { status: 400 });
    }

    const updates: Partial<typeof banners.$inferInsert> = {};
    if (body.bannerType !== undefined) updates.bannerType = String(body.bannerType);
    if (body.mediaUrl !== undefined)
      updates.mediaUrl = body.mediaUrl ? String(body.mediaUrl).trim() : null;
    if (body.posterUrl !== undefined)
      updates.posterUrl = body.posterUrl ? String(body.posterUrl).trim() : null;
    if (body.heading !== undefined) updates.heading = String(body.heading).trim();
    if (body.description !== undefined)
      updates.description = body.description ? String(body.description).trim() : null;
    if (body.promoBadge !== undefined)
      updates.promoBadge = body.promoBadge ? String(body.promoBadge).trim() : null;
    if (body.buttonText !== undefined)
      updates.buttonText = body.buttonText ? String(body.buttonText).trim() : null;
    if (body.buttonLink !== undefined)
      updates.buttonLink = body.buttonLink ? String(body.buttonLink).trim() : null;
    if (body.bgGradient !== undefined) updates.bgGradient = String(body.bgGradient);
    if (body.hasAudio !== undefined) updates.hasAudio = Boolean(body.hasAudio);
    if (body.displayOrder !== undefined) updates.displayOrder = Number(body.displayOrder);
    if (body.startsAt !== undefined)
      updates.startsAt = body.startsAt ? new Date(body.startsAt) : null;
    if (body.endsAt !== undefined) updates.endsAt = body.endsAt ? new Date(body.endsAt) : null;
    if (body.isActive !== undefined) updates.isActive = Boolean(body.isActive);

    const [updated] = await db
      .update(banners)
      .set(updates)
      .where(eq(banners.id, id))
      .returning();

    broadcastRealtimeEvent({ type: "banner_updated", summary: "Banner updated" });
    return NextResponse.json({ ok: true, banner: updated });
  } catch (err) {
    console.error("PUT /api/admin/banners error:", err);
    return NextResponse.json({ error: "Failed to update banner." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin(["owner", "manager"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const id = Number(req.nextUrl.searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "ID required." }, { status: 400 });
    await db.delete(banners).where(eq(banners.id, id));
    broadcastRealtimeEvent({ type: "banner_updated", summary: "Banner deleted" });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/admin/banners error:", err);
    return NextResponse.json({ error: "Failed to delete banner." }, { status: 500 });
  }
}
