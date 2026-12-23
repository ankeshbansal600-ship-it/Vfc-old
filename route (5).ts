import { NextRequest, NextResponse } from "next/server";
import {
  db,
  orders,
  orderItems,
  orderStatusHistory,
  products,
  deliveryStaff,
  notifications,
} from "@/db";
import { and, desc, eq, gte, ilike, inArray, lte, or, sql } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { broadcastRealtimeEvent } from "@/lib/events";

export const dynamic = "force-dynamic";

const VALID_STATUSES = [
  "Order Placed",
  "Order Accepted",
  "Food Preparing",
  "Ready for Delivery",
  "Out for Delivery",
  "Delivered",
  "Rejected",
  "Cancelled",
];

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(["owner", "manager", "staff"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const search = (req.nextUrl.searchParams.get("search") || "").trim();
    const status = (req.nextUrl.searchParams.get("status") || "").trim();
    const dateFrom = req.nextUrl.searchParams.get("from");
    const dateTo = req.nextUrl.searchParams.get("to");

    const conditions = [];
    if (search) {
      conditions.push(
        or(
          ilike(orders.orderNumber, `%${search}%`),
          ilike(orders.customerName, `%${search}%`),
          ilike(orders.customerMobile, `%${search}%`)
        )
      );
    }
    if (status && status !== "ALL") {
      conditions.push(eq(orders.status, status));
    }
    if (dateFrom) {
      conditions.push(gte(orders.createdAt, new Date(dateFrom)));
    }
    if (dateTo) {
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      conditions.push(lte(orders.createdAt, end));
    }

    const foundOrders = await db
      .select()
      .from(orders)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(orders.createdAt))
      .limit(200);

    if (foundOrders.length === 0) {
      return NextResponse.json({ orders: [] });
    }

    const orderIds = foundOrders.map((o) => o.id);
    const [items, histories] = await Promise.all([
      db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)),
      db
        .select()
        .from(orderStatusHistory)
        .where(inArray(orderStatusHistory.orderId, orderIds))
        .orderBy(desc(orderStatusHistory.createdAt)),
    ]);

    const itemsMap = new Map<number, typeof items>();
    for (const item of items) {
      const list = itemsMap.get(item.orderId) ?? [];
      list.push(item);
      itemsMap.set(item.orderId, list);
    }

    const historyMap = new Map<number, typeof histories>();
    for (const h of histories) {
      const list = historyMap.get(h.orderId) ?? [];
      list.push(h);
      historyMap.set(h.orderId, list);
    }

    const enriched = foundOrders.map((o) => ({
      ...o,
      verificationPhotoUrl: o.verificationPhotoKey
        ? `/api/admin/verification-photo/${encodeURIComponent(o.verificationPhotoKey)}`
        : null,
      items: itemsMap.get(o.id) ?? [],
      history: historyMap.get(o.id) ?? [],
    }));

    return NextResponse.json({ orders: enriched });
  } catch (err) {
    console.error("GET /api/admin/orders error:", err);
    return NextResponse.json({ error: "Failed to fetch admin orders." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(["owner", "manager", "staff"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const orderId = Number(body.orderId);
    if (!orderId) {
      return NextResponse.json({ error: "Order ID required." }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const updates: Partial<typeof orders.$inferInsert> = {
      updatedAt: new Date(),
    };

    let statusChanged = false;
    const newStatus = body.status ? String(body.status).trim() : null;

    if (newStatus && VALID_STATUSES.includes(newStatus) && newStatus !== existing.status) {
      updates.status = newStatus;
      statusChanged = true;

      if (newStatus === "Rejected") {
        const reason = String(body.reason || "Order rejected by restaurant").trim();
        updates.rejectionReason = reason;
      }
      if (newStatus === "Cancelled") {
        const reason = String(body.reason || "Order cancelled by admin").trim();
        updates.cancellationReason = reason;
        updates.cancelledBy = "admin";
      }
      if (newStatus === "Delivered") {
        updates.deliveredAt = new Date();
        if (existing.paymentMethod === "COD") {
          updates.paymentStatus = "Paid";
        }
      }

      // Restore stock if newly rejected/cancelled from an active state
      const wasCancelledOrRejected =
        existing.status === "Cancelled" || existing.status === "Rejected";
      const isNowCancelledOrRejected =
        newStatus === "Cancelled" || newStatus === "Rejected";

      if (!wasCancelledOrRejected && isNowCancelledOrRejected) {
        const items = await db
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, existing.id));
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
      }
    }

    if (body.paymentStatus && ["Pending", "Paid", "Refunded", "Failed"].includes(body.paymentStatus)) {
      updates.paymentStatus = body.paymentStatus;
      if (body.paymentStatus !== existing.paymentStatus) {
        await db.insert(notifications).values({
          recipientType: "admin",
          orderId: existing.id,
          orderNumber: existing.orderNumber,
          category: "payment",
          title: `Payment Updated: ${existing.orderNumber}`,
          message: `Payment marked as ${body.paymentStatus} by ${auth.admin.name}.`,
        });
      }
    }

    if (body.deliveryStaffId !== undefined) {
      if (body.deliveryStaffId === null || body.deliveryStaffId === "") {
        updates.deliveryStaffId = null;
        updates.deliveryStaffName = null;
        updates.deliveryStaffMobile = null;
      } else {
        const staffId = Number(body.deliveryStaffId);
        const [staff] = await db
          .select()
          .from(deliveryStaff)
          .where(eq(deliveryStaff.id, staffId))
          .limit(1);
        if (staff) {
          updates.deliveryStaffId = staff.id;
          updates.deliveryStaffName = staff.name;
          updates.deliveryStaffMobile = staff.mobile;
        }
      }
    }

    const [updatedOrder] = await db
      .update(orders)
      .set(updates)
      .where(eq(orders.id, existing.id))
      .returning();

    if (statusChanged && newStatus) {
      const noteText =
        body.reason
          ? String(body.reason).trim()
          : `Status updated to "${newStatus}" by ${auth.admin.name}`;

      await db.insert(orderStatusHistory).values({
        orderId: existing.id,
        status: newStatus,
        note: noteText,
        actor: "admin",
      });

      const statusMessages: Record<string, string> = {
        "Order Accepted": `Great news! VFC – Vivek Food Centre has accepted your order ${existing.orderNumber}.`,
        "Food Preparing": `Our chef is freshly preparing your order ${existing.orderNumber} in the VFC kitchen!`,
        "Ready for Delivery": `Your hot food (${existing.orderNumber}) is packed and ready for dispatch.`,
        "Out for Delivery": `Order ${existing.orderNumber} is out for delivery${
          updatedOrder.deliveryStaffName ? ` with ${updatedOrder.deliveryStaffName}` : ""
        }!`,
        Delivered: `Order ${existing.orderNumber} has been delivered! Enjoy your meal & happy moments!`,
        Rejected: `Sorry, order ${existing.orderNumber} could not be accepted: ${
          updatedOrder.rejectionReason || "Kitchen unavailable"
        }`,
        Cancelled: `Order ${existing.orderNumber} was cancelled: ${
          updatedOrder.cancellationReason || ""
        }`,
      };

      await db.insert(notifications).values({
        recipientType: "customer",
        userId: existing.userId,
        customerMobile: existing.customerMobile,
        orderId: existing.id,
        orderNumber: existing.orderNumber,
        category:
          newStatus === "Cancelled" || newStatus === "Rejected"
            ? "cancellation"
            : "order_status",
        title: `Order ${newStatus}`,
        message:
          statusMessages[newStatus] ||
          `Order ${existing.orderNumber} status updated to ${newStatus}.`,
      });
    }

    broadcastRealtimeEvent({
      type: "order_updated",
      orderId: updatedOrder.id,
      orderNumber: updatedOrder.orderNumber,
      status: updatedOrder.status,
      customerMobile: updatedOrder.customerMobile,
      userId: updatedOrder.userId,
      summary: `Order ${updatedOrder.orderNumber} is now ${updatedOrder.status}`,
    });

    return NextResponse.json({ ok: true, order: updatedOrder });
  } catch (err) {
    console.error("PATCH /api/admin/orders error:", err);
    return NextResponse.json({ error: "Failed to update order." }, { status: 500 });
  }
}
