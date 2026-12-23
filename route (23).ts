import { NextRequest, NextResponse } from "next/server";
import {
  db,
  orders,
  orderItems,
  orderStatusHistory,
  storeSettings,
  products,
  notifications,
} from "@/db";
import { desc, eq, sql } from "drizzle-orm";
import { getCurrentCustomer } from "@/lib/auth";
import { broadcastRealtimeEvent } from "@/lib/events";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const isNumeric = /^\d+$/.test(id);

    const [order] = await db
      .select()
      .from(orders)
      .where(isNumeric ? eq(orders.id, Number(id)) : eq(orders.orderNumber, id))
      .limit(1);

    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const customer = await getCurrentCustomer();
    const tokenOrderNumber = req.nextUrl.searchParams.get("orderNumber");

    const isOwnerCustomer =
      customer &&
      (order.userId === customer.id || order.customerMobile === customer.mobile);
    const hasOrderNumberProof = !isNumeric || tokenOrderNumber === order.orderNumber;

    if (!isOwnerCustomer && !hasOrderNumberProof) {
      return NextResponse.json({ error: "Unauthorized order access." }, { status: 403 });
    }

    const [items, history] = await Promise.all([
      db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
      db
        .select()
        .from(orderStatusHistory)
        .where(eq(orderStatusHistory.orderId, order.id))
        .orderBy(desc(orderStatusHistory.createdAt)),
    ]);

    return NextResponse.json({
      order: {
        ...order,
        verificationPhotoKey: undefined,
        hasVerificationPhoto: Boolean(order.verificationPhotoKey),
        items,
        history,
      },
    });
  } catch (err) {
    console.error("GET /api/orders/[id] error:", err);
    return NextResponse.json({ error: "Failed to fetch order." }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const action = String(body.action || "");

    if (action !== "cancel") {
      return NextResponse.json({ error: "Unsupported customer order action." }, { status: 400 });
    }

    const isNumeric = /^\d+$/.test(id);
    const [order] = await db
      .select()
      .from(orders)
      .where(isNumeric ? eq(orders.id, Number(id)) : eq(orders.orderNumber, id))
      .limit(1);

    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const customer = await getCurrentCustomer();
    const providedMobile = String(body.customerMobile || "").replace(/\D/g, "").slice(-10);
    const matchesUser =
      (customer && (customer.id === order.userId || customer.mobile === order.customerMobile)) ||
      (providedMobile && order.customerMobile.endsWith(providedMobile));

    if (!matchesUser) {
      return NextResponse.json(
        { error: "Please verify ownership to cancel this order." },
        { status: 403 }
      );
    }

    const [settings] = await db
      .select()
      .from(storeSettings)
      .where(eq(storeSettings.id, 1))
      .limit(1);

    const allowedStatuses = settings?.cancellationAllowedStatuses || [
      "Order Placed",
      "Order Accepted",
    ];
    const windowMins = settings?.cancellationWindowMinutes ?? 10;

    if (!allowedStatuses.includes(order.status)) {
      return NextResponse.json(
        {
          error: `Order cannot be cancelled once status is "${order.status}". Please call VFC support if urgent.`,
        },
        { status: 400 }
      );
    }

    const elapsedMins = (Date.now() - new Date(order.createdAt).getTime()) / 60000;
    if (windowMins > 0 && elapsedMins > windowMins) {
      return NextResponse.json(
        {
          error: `Customer cancellation window (${windowMins} mins) has passed. Please contact VFC directly.`,
        },
        { status: 400 }
      );
    }

    const reason = String(body.reason || "Cancelled by customer").trim().slice(0, 300);

    const [updated] = await db
      .update(orders)
      .set({
        status: "Cancelled",
        cancellationReason: reason,
        cancelledBy: "customer",
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id))
      .returning();

    await db.insert(orderStatusHistory).values({
      orderId: order.id,
      status: "Cancelled",
      note: reason,
      actor: "customer",
    });

    // Restore stock for cancelled items
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    for (const item of items) {
      if (item.productId) {
        await db
          .update(products)
          .set({
            stockQuantity: sql`${products.stockQuantity} + ${item.quantity}`,
            isAvailable: true,
          })
          .where(eq(products.id, item.productId));
      }
    }

    await db.insert(notifications).values([
      {
        recipientType: "admin",
        userId: order.userId,
        customerMobile: order.customerMobile,
        orderId: order.id,
        orderNumber: order.orderNumber,
        category: "cancellation",
        title: `Order Cancelled: ${order.orderNumber}`,
        message: `${order.customerName} cancelled order ${order.orderNumber}. Reason: ${reason}`,
      },
      {
        recipientType: "customer",
        userId: order.userId,
        customerMobile: order.customerMobile,
        orderId: order.id,
        orderNumber: order.orderNumber,
        category: "cancellation",
        title: `Order ${order.orderNumber} Cancelled`,
        message: `Your order has been cancelled as requested.`,
      },
    ]);

    broadcastRealtimeEvent({
      type: "order_updated",
      orderId: order.id,
      orderNumber: order.orderNumber,
      status: "Cancelled",
      customerMobile: order.customerMobile,
      userId: order.userId,
      summary: `Order ${order.orderNumber} cancelled by customer`,
    });

    return NextResponse.json({
      ok: true,
      order: {
        ...updated,
        verificationPhotoKey: undefined,
        hasVerificationPhoto: Boolean(updated.verificationPhotoKey),
      },
    });
  } catch (err) {
    console.error("PATCH /api/orders/[id] error:", err);
    return NextResponse.json({ error: "Failed to cancel order." }, { status: 500 });
  }
}
