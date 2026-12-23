import { NextRequest, NextResponse } from "next/server";
import { db, products, categories } from "@/db";
import { asc, desc, eq } from "drizzle-orm";
import { calculateDiscountPercent, requireAdmin } from "@/lib/auth";
import { broadcastRealtimeEvent } from "@/lib/events";

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") +
    "-" +
    Math.floor(100 + Math.random() * 900)
  );
}

export async function GET() {
  const auth = await requireAdmin(["owner", "manager", "staff"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const [allCategories, allProducts] = await Promise.all([
      db.select().from(categories).orderBy(asc(categories.displayOrder), asc(categories.id)),
      db.select().from(products).orderBy(desc(products.id)),
    ]);

    return NextResponse.json({
      categories: allCategories,
      products: allProducts,
    });
  } catch (err) {
    console.error("GET /api/admin/catalog error:", err);
    return NextResponse.json({ error: "Failed to load catalog." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(["owner", "manager"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const entity = String(body.entity || "product");

    if (entity === "category") {
      const name = String(body.name || "").trim();
      if (!name) {
        return NextResponse.json({ error: "Category name is required." }, { status: 400 });
      }
      const [created] = await db
        .insert(categories)
        .values({
          name,
          slug: slugify(name),
          description: body.description ? String(body.description).trim() : null,
          icon: String(body.icon || "Utensils"),
          imageUrl: body.imageUrl ? String(body.imageUrl).trim() : null,
          displayOrder: Number(body.displayOrder || 0),
          isActive: body.isActive !== false,
        })
        .returning();

      broadcastRealtimeEvent({ type: "catalog_updated", summary: `Category "${name}" added` });
      return NextResponse.json({ ok: true, category: created });
    }

    // Create Product
    const name = String(body.name || "").trim();
    const description = String(body.description || "").trim();
    const imageUrl = String(body.imageUrl || "").trim();
    const originalPrice = Math.max(1, Number(body.originalPrice || 0));
    const discountedPrice = Math.max(
      1,
      Math.min(originalPrice, Number(body.discountedPrice || originalPrice))
    );

    if (!name || !description || !imageUrl) {
      return NextResponse.json(
        { error: "Product name, description, and image are required." },
        { status: 400 }
      );
    }

    const discountPercent = calculateDiscountPercent(originalPrice, discountedPrice);
    const stockQuantity = Math.max(0, Math.round(Number(body.stockQuantity ?? 50)));

    const [created] = await db
      .insert(products)
      .values({
        categoryId: body.categoryId ? Number(body.categoryId) : null,
        name,
        slug: slugify(name),
        description,
        imageUrl,
        originalPrice,
        discountedPrice,
        discountPercent,
        isVeg: body.isVeg !== false,
        prepTimeMinutes: Math.max(1, Math.round(Number(body.prepTimeMinutes || 12))),
        stockQuantity,
        isAvailable: body.isAvailable !== false && stockQuantity > 0,
        isPublished: body.isPublished !== false,
        isPopular: Boolean(body.isPopular),
        isTodaysSpecial: Boolean(body.isTodaysSpecial),
        isRecommended: Boolean(body.isRecommended),
      })
      .returning();

    broadcastRealtimeEvent({ type: "catalog_updated", summary: `Product "${name}" published` });
    return NextResponse.json({ ok: true, product: created });
  } catch (err) {
    console.error("POST /api/admin/catalog error:", err);
    return NextResponse.json({ error: "Failed to create catalog item." }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin(["owner", "manager"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const entity = String(body.entity || "product");
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ error: "Valid ID required." }, { status: 400 });
    }

    if (entity === "category") {
      const updates: Partial<typeof categories.$inferInsert> = {};
      if (body.name !== undefined) updates.name = String(body.name).trim();
      if (body.description !== undefined)
        updates.description = body.description ? String(body.description).trim() : null;
      if (body.icon !== undefined) updates.icon = String(body.icon);
      if (body.imageUrl !== undefined)
        updates.imageUrl = body.imageUrl ? String(body.imageUrl).trim() : null;
      if (body.displayOrder !== undefined) updates.displayOrder = Number(body.displayOrder);
      if (body.isActive !== undefined) updates.isActive = Boolean(body.isActive);

      const [updated] = await db
        .update(categories)
        .set(updates)
        .where(eq(categories.id, id))
        .returning();

      broadcastRealtimeEvent({ type: "catalog_updated", summary: "Category updated" });
      return NextResponse.json({ ok: true, category: updated });
    }

    // Update Product
    const [existing] = await db.select().from(products).where(eq(products.id, id)).limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const originalPrice =
      body.originalPrice !== undefined
        ? Math.max(1, Number(body.originalPrice))
        : existing.originalPrice;
    const rawDiscounted =
      body.discountedPrice !== undefined
        ? Math.max(1, Number(body.discountedPrice))
        : existing.discountedPrice;
    const discountedPrice = Math.min(originalPrice, rawDiscounted);
    const discountPercent = calculateDiscountPercent(originalPrice, discountedPrice);

    const stockQuantity =
      body.stockQuantity !== undefined
        ? Math.max(0, Math.round(Number(body.stockQuantity)))
        : existing.stockQuantity;

    const updates: Partial<typeof products.$inferInsert> = {
      originalPrice,
      discountedPrice,
      discountPercent,
      stockQuantity,
      updatedAt: new Date(),
    };

    if (body.name !== undefined) updates.name = String(body.name).trim();
    if (body.description !== undefined) updates.description = String(body.description).trim();
    if (body.imageUrl !== undefined) updates.imageUrl = String(body.imageUrl).trim();
    if (body.categoryId !== undefined)
      updates.categoryId = body.categoryId ? Number(body.categoryId) : null;
    if (body.isVeg !== undefined) updates.isVeg = Boolean(body.isVeg);
    if (body.prepTimeMinutes !== undefined)
      updates.prepTimeMinutes = Math.max(1, Math.round(Number(body.prepTimeMinutes)));
    if (body.isAvailable !== undefined) updates.isAvailable = Boolean(body.isAvailable);
    if (body.isPublished !== undefined) updates.isPublished = Boolean(body.isPublished);
    if (body.isPopular !== undefined) updates.isPopular = Boolean(body.isPopular);
    if (body.isTodaysSpecial !== undefined) updates.isTodaysSpecial = Boolean(body.isTodaysSpecial);
    if (body.isRecommended !== undefined) updates.isRecommended = Boolean(body.isRecommended);

    const [updated] = await db
      .update(products)
      .set(updates)
      .where(eq(products.id, id))
      .returning();

    broadcastRealtimeEvent({
      type: "catalog_updated",
      summary: `Product "${updated.name}" updated`,
    });
    return NextResponse.json({ ok: true, product: updated });
  } catch (err) {
    console.error("PUT /api/admin/catalog error:", err);
    return NextResponse.json({ error: "Failed to update catalog item." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin(["owner", "manager"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const entity = req.nextUrl.searchParams.get("entity") || "product";
    const id = Number(req.nextUrl.searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ error: "ID required." }, { status: 400 });
    }

    if (entity === "category") {
      await db.delete(categories).where(eq(categories.id, id));
    } else {
      await db.delete(products).where(eq(products.id, id));
    }

    broadcastRealtimeEvent({ type: "catalog_updated", summary: "Catalog item removed" });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/admin/catalog error:", err);
    return NextResponse.json({ error: "Failed to delete catalog item." }, { status: 500 });
  }
}
