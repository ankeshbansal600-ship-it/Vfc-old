import { NextRequest, NextResponse } from "next/server";
import { db, favorites } from "@/db";
import { and, eq } from "drizzle-orm";
import { getCurrentCustomer } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const customer = await getCurrentCustomer();
  if (!customer) {
    return NextResponse.json(
      { error: "Please sign in with your mobile OTP to save favorites across devices." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const productId = Number(body.productId);
    if (!productId) {
      return NextResponse.json({ error: "Invalid product ID." }, { status: 400 });
    }

    const existing = await db
      .select()
      .from(favorites)
      .where(and(eq(favorites.userId, customer.id), eq(favorites.productId, productId)))
      .limit(1);

    if (existing.length > 0) {
      await db.delete(favorites).where(eq(favorites.id, existing[0].id));
      return NextResponse.json({ favorited: false });
    }

    await db.insert(favorites).values({
      userId: customer.id,
      productId,
    });

    return NextResponse.json({ favorited: true });
  } catch (err) {
    console.error("Favorites toggle error:", err);
    return NextResponse.json({ error: "Failed to update favorite." }, { status: 500 });
  }
}
