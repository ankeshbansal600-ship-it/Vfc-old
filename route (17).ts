import { NextRequest, NextResponse } from "next/server";
import { db, cartItems } from "@/db";
import { eq } from "drizzle-orm";
import { getCurrentCustomer } from "@/lib/auth";

export async function PUT(req: NextRequest) {
  const customer = await getCurrentCustomer();
  if (!customer) {
    return NextResponse.json({ synced: false, reason: "guest" });
  }

  try {
    const body = await req.json();
    const items = Array.isArray(body.items) ? body.items : [];

    await db.delete(cartItems).where(eq(cartItems.userId, customer.id));

    const validRows = items
      .map((i: { productId?: number; quantity?: number; specialInstructions?: string }) => ({
        userId: customer.id,
        productId: Number(i.productId),
        quantity: Math.max(1, Math.min(50, Number(i.quantity) || 1)),
        specialInstructions: String(i.specialInstructions || "").slice(0, 250),
      }))
      .filter((r: { productId: number }) => r.productId > 0);

    if (validRows.length > 0) {
      await db.insert(cartItems).values(validRows);
    }

    return NextResponse.json({ synced: true, count: validRows.length });
  } catch (err) {
    console.error("Cart sync error:", err);
    return NextResponse.json({ error: "Failed to sync cart." }, { status: 500 });
  }
}
