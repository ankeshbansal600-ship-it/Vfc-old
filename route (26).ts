import { NextRequest, NextResponse } from "next/server";
import { db, reviews, products } from "@/db";
import { avg, count, desc, eq } from "drizzle-orm";
import { getCurrentCustomer } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const productId = Number(req.nextUrl.searchParams.get("productId"));
    if (!productId) {
      const recent = await db
        .select()
        .from(reviews)
        .orderBy(desc(reviews.createdAt))
        .limit(20);
      return NextResponse.json({ reviews: recent });
    }

    const rows = await db
      .select()
      .from(reviews)
      .where(eq(reviews.productId, productId))
      .orderBy(desc(reviews.createdAt))
      .limit(30);

    return NextResponse.json({ reviews: rows });
  } catch (err) {
    console.error("GET /api/reviews error:", err);
    return NextResponse.json({ error: "Failed to fetch reviews." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const customer = await getCurrentCustomer();
    const body = await req.json();
    const productId = Number(body.productId);
    const rating = Math.round(Number(body.rating));
    const comment = String(body.comment || "").trim().slice(0, 600);
    const customerName = String(customer?.name || body.customerName || "").trim();

    if (!productId || rating < 1 || rating > 5 || customerName.length < 2) {
      return NextResponse.json(
        { error: "Product, your name, and a rating between 1 and 5 are required." },
        { status: 400 }
      );
    }

    const [inserted] = await db
      .insert(reviews)
      .values({
        productId,
        userId: customer?.id ?? null,
        orderId: body.orderId ? Number(body.orderId) : null,
        customerName,
        rating,
        comment: comment || null,
      })
      .returning();

    // Recalculate product rating summary from actual DB rows
    const [stats] = await db
      .select({
        avgRating: avg(reviews.rating),
        totalCount: count(),
      })
      .from(reviews)
      .where(eq(reviews.productId, productId));

    const roundedAvg = stats?.avgRating ? Math.round(Number(stats.avgRating) * 10) / 10 : rating;

    await db
      .update(products)
      .set({
        ratingAvg: roundedAvg,
        ratingCount: Number(stats?.totalCount || 1),
      })
      .where(eq(products.id, productId));

    return NextResponse.json({ ok: true, review: inserted, ratingAvg: roundedAvg });
  } catch (err) {
    console.error("POST /api/reviews error:", err);
    return NextResponse.json({ error: "Failed to submit review." }, { status: 500 });
  }
}
