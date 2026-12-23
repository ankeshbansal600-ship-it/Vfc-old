import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "node:crypto";
import {
  db,
  orders,
  orderItems,
  orderStatusHistory,
  products,
  storeSettings,
  deliveryAreas,
  coupons,
  couponUsages,
  notifications,
  cartItems,
  visitorSessions,
} from "@/db";
import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import {
  getCurrentCustomer,
  hashToken,
  isValidMobile,
  normalizeIndianMobile,
  VISITOR_COOKIE_NAME,
} from "@/lib/auth";
import { validateCouponBackend } from "@/lib/pricing";
import { broadcastRealtimeEvent } from "@/lib/events";
import { ensureStoreInitialized } from "@/lib/bootstrap";

export async function GET(req: NextRequest) {
  try {
    await ensureStoreInitialized();
    const customer = await getCurrentCustomer();
    const guestOrdersParam = req.nextUrl.searchParams.get("orderNumbers") || "";
    const guestOrderNumbers = guestOrdersParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const conditions = [];
    if (customer) {
      conditions.push(eq(orders.userId, customer.id));
      if (customer.mobile) {
        conditions.push(eq(orders.customerMobile, customer.mobile));
      }
    }
    if (guestOrderNumbers.length > 0) {
      conditions.push(inArray(orders.orderNumber, guestOrderNumbers));
    }

    if (conditions.length === 0) {
      return NextResponse.json({ orders: [] });
    }

    const foundOrders = await db
      .select()
      .from(orders)
      .where(conditions.length === 1 ? conditions[0] : or(...conditions))
      .orderBy(desc(orders.createdAt))
      .limit(50);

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

    const itemsByOrder = new Map<number, typeof items>();
    for (const item of items) {
      const list = itemsByOrder.get(item.orderId) ?? [];
      list.push(item);
      itemsByOrder.set(item.orderId, list);
    }

    const historyByOrder = new Map<number, typeof histories>();
    for (const h of histories) {
      const list = historyByOrder.get(h.orderId) ?? [];
      list.push(h);
      historyByOrder.set(h.orderId, list);
    }

    const formatted = foundOrders.map((o) => ({
      ...o,
      // Never leak private verificationPhotoKey to public/customer endpoints
      verificationPhotoKey: undefined,
      hasVerificationPhoto: Boolean(o.verificationPhotoKey),
      items: itemsByOrder.get(o.id) ?? [],
      history: historyByOrder.get(o.id) ?? [],
    }));

    return NextResponse.json({ orders: formatted });
  } catch (err) {
    console.error("GET /api/orders error:", err);
    return NextResponse.json({ error: "Failed to load orders." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureStoreInitialized();
    const customer = await getCurrentCustomer();
    const body = await req.json();

    const idempotencyKey = String(body.idempotencyKey || "").trim();
    if (!idempotencyKey || idempotencyKey.length < 8) {
      return NextResponse.json(
        { error: "Missing order submission security token." },
        { status: 400 }
      );
    }

    // Duplicate order submission check!
    const existingDuplicate = await db
      .select()
      .from(orders)
      .where(eq(orders.idempotencyKey, idempotencyKey))
      .limit(1);

    if (existingDuplicate.length > 0) {
      const existing = existingDuplicate[0];
      const existingItems = await db
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, existing.id));
      return NextResponse.json({
        ok: true,
        duplicatePrevented: true,
        order: {
          ...existing,
          verificationPhotoKey: undefined,
          hasVerificationPhoto: Boolean(existing.verificationPhotoKey),
          items: existingItems,
        },
      });
    }

    // Check store status & settings
    const [settings] = await db
      .select()
      .from(storeSettings)
      .where(eq(storeSettings.id, 1))
      .limit(1);

    if (!settings) {
      return NextResponse.json({ error: "Store settings unavailable." }, { status: 500 });
    }

    if (settings.maintenanceMode) {
      return NextResponse.json(
        { error: settings.maintenanceMessage || "Store is currently under maintenance." },
        { status: 503 }
      );
    }

    if (settings.emergencyCloseOrders || settings.temporaryClosure || !settings.deliveryAvailable) {
      return NextResponse.json(
        { error: "VFC – Vivek Food Centre is temporarily not accepting new delivery orders right now." },
        { status: 400 }
      );
    }

    const customerName = String(body.customerName || "").trim();
    const rawMobile = String(body.customerMobile || "");
    const deliveryAddress = String(body.deliveryAddress || "").trim();
    const villageArea = String(body.villageArea || "").trim();
    const landmark = String(body.landmark || "").trim();
    const pinCode = String(body.pinCode || "").trim();
    const orderNotes = String(body.specialInstructions || "").trim().slice(0, 500);
    const paymentMethod = String(body.paymentMethod || "COD").toUpperCase();
    const paymentReference = body.paymentReference ? String(body.paymentReference).trim() : null;
    const verificationPhotoKey = body.verificationPhotoKey
      ? String(body.verificationPhotoKey).trim()
      : null;

    if (customerName.length < 2) {
      return NextResponse.json({ error: "Please enter your full name." }, { status: 400 });
    }
    if (!isValidMobile(rawMobile)) {
      return NextResponse.json({ error: "Please enter a valid 10-digit mobile number." }, { status: 400 });
    }
    if (deliveryAddress.length < 5 || !villageArea || !/^\d{6}$/.test(pinCode)) {
      return NextResponse.json(
        { error: "Complete delivery address, village/area, and 6-digit PIN code are required." },
        { status: 400 }
      );
    }

    if (settings.photoVerificationEnabled && settings.photoVerificationRequired && !verificationPhotoKey) {
      return NextResponse.json(
        { error: "Photo verification is currently required by store settings to complete checkout." },
        { status: 400 }
      );
    }

    // Validate payment method allowed by settings
    if (paymentMethod === "COD" && !settings.allowCod) {
      return NextResponse.json({ error: "Cash on Delivery is currently disabled." }, { status: 400 });
    }
    if (paymentMethod === "UPI" && !settings.allowUpi) {
      return NextResponse.json({ error: "UPI payment is currently disabled." }, { status: 400 });
    }
    if (paymentMethod === "ONLINE" && !settings.allowOnlineGateway) {
      return NextResponse.json({ error: "Online payment gateway is not enabled." }, { status: 400 });
    }
    if (!["COD", "UPI", "ONLINE"].includes(paymentMethod)) {
      return NextResponse.json({ error: "Invalid payment method selected." }, { status: 400 });
    }

    const customerMobile = normalizeIndianMobile(rawMobile);

    // Spam protection: prevent > 4 orders within 2 minutes from same mobile
    const twoMinAgo = new Date(Date.now() - 2 * 60 * 1000);
    const recentMobileOrders = await db
      .select({ id: orders.id })
      .from(orders)
      .where(
        and(
          eq(orders.customerMobile, customerMobile),
          sql`${orders.createdAt} > ${twoMinAgo}`
        )
      );
    if (recentMobileOrders.length >= 4) {
      return NextResponse.json(
        { error: "Too many orders placed rapidly. Please wait 2 minutes before placing another order." },
        { status: 429 }
      );
    }

    // Validate requested items against DB products & live prices
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0) {
      return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
    }

    const requestedIds = rawItems
      .map((i: { productId?: number }) => Number(i.productId))
      .filter((id: number) => id > 0);

    const dbProducts = await db
      .select()
      .from(products)
      .where(and(inArray(products.id, requestedIds), eq(products.isPublished, true)));

    const productMap = new Map(dbProducts.map((p) => [p.id, p]));

    let subtotal = 0;
    const computedOrderItems: {
      productId: number;
      productName: string;
      productImage: string;
      isVeg: boolean;
      unitPrice: number;
      originalPrice: number;
      quantity: number;
      specialInstructions: string | null;
      lineTotal: number;
      remainingStock: number;
    }[] = [];

    for (const reqItem of rawItems) {
      const pid = Number(reqItem.productId);
      const qty = Math.max(1, Math.min(50, Math.round(Number(reqItem.quantity) || 1)));
      const itemNotes = String(reqItem.specialInstructions || "").trim().slice(0, 250);
      const prod = productMap.get(pid);

      if (!prod) {
        return NextResponse.json(
          { error: "One or more items in your cart are no longer available." },
          { status: 400 }
        );
      }
      if (!prod.isAvailable || prod.stockQuantity <= 0) {
        return NextResponse.json(
          { error: `"${prod.name}" is currently out of stock.` },
          { status: 400 }
        );
      }
      if (qty > prod.stockQuantity) {
        return NextResponse.json(
          { error: `Only ${prod.stockQuantity} quantity left for "${prod.name}".` },
          { status: 400 }
        );
      }

      const unitPrice = prod.discountedPrice;
      const lineTotal = Math.round(unitPrice * qty * 100) / 100;
      subtotal += lineTotal;

      computedOrderItems.push({
        productId: prod.id,
        productName: prod.name,
        productImage: prod.imageUrl,
        isVeg: prod.isVeg,
        unitPrice,
        originalPrice: prod.originalPrice,
        quantity: qty,
        specialInstructions: itemNotes || null,
        lineTotal,
        remainingStock: prod.stockQuantity - qty,
      });
    }

    subtotal = Math.round(subtotal * 100) / 100;

    if (subtotal < settings.minimumOrderAmount) {
      return NextResponse.json(
        {
          error: `Minimum order amount is ₹${settings.minimumOrderAmount}. Please add ₹${Math.ceil(
            settings.minimumOrderAmount - subtotal
          )} more to place order.`,
        },
        { status: 400 }
      );
    }

    // Delivery area & delivery fee computation
    const areas = await db.select().from(deliveryAreas);
    const matchedArea = areas.find(
      (a) =>
        a.areaName.toLowerCase() === villageArea.toLowerCase() ||
        a.pinCode === pinCode
    );

    if (matchedArea && !matchedArea.isDeliverable) {
      return NextResponse.json(
        { error: `Delivery to ${matchedArea.areaName} (${matchedArea.pinCode}) is currently paused.` },
        { status: 400 }
      );
    }

    let deliveryCharge =
      matchedArea && matchedArea.deliveryFeeOverride !== null
        ? matchedArea.deliveryFeeOverride
        : settings.deliveryCharge;

    if (subtotal >= settings.freeDeliveryThreshold) {
      deliveryCharge = 0;
    }

    // Backend coupon validation
    let couponDiscount = 0;
    let appliedCouponCode: string | null = null;
    let appliedCouponId: number | null = null;

    if (body.couponCode && String(body.couponCode).trim()) {
      const couponCheck = await validateCouponBackend({
        code: String(body.couponCode),
        subtotal,
        customerMobile,
        userId: customer?.id ?? null,
      });
      if (!couponCheck.valid) {
        return NextResponse.json({ error: couponCheck.error }, { status: 400 });
      }
      couponDiscount = couponCheck.discountAmount;
      appliedCouponCode = couponCheck.code || null;
      appliedCouponId = couponCheck.couponId || null;
    }

    const totalAmount = Math.max(
      0,
      Math.round((subtotal - couponDiscount + deliveryCharge) * 100) / 100
    );

    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randSuffix = String(crypto.randomInt(1000, 9999));
    const orderNumber = `VFC-${datePart}-${randSuffix}`;

    const estMins = matchedArea?.estimatedMinutes || settings.estimatedDeliveryMinutes || 30;
    const estimatedDeliveryAt = new Date(Date.now() + estMins * 60 * 1000);

    const paymentStatus =
      paymentMethod === "UPI" && paymentReference ? "Paid" : "Pending";

    const [createdOrder] = await db
      .insert(orders)
      .values({
        orderNumber,
        idempotencyKey,
        userId: customer?.id ?? null,
        customerName,
        customerMobile,
        deliveryAddress,
        villageArea,
        landmark: landmark || null,
        pinCode,
        specialInstructions: orderNotes || null,
        paymentMethod,
        paymentStatus,
        paymentReference,
        subtotal,
        couponCode: appliedCouponCode,
        couponDiscount,
        deliveryCharge,
        totalAmount,
        status: "Order Placed",
        verificationPhotoKey:
          settings.photoVerificationEnabled && verificationPhotoKey
            ? verificationPhotoKey
            : null,
        estimatedDeliveryAt,
      })
      .returning();

    // Insert order items
    await db.insert(orderItems).values(
      computedOrderItems.map((item) => ({
        orderId: createdOrder.id,
        productId: item.productId,
        productName: item.productName,
        productImage: item.productImage,
        isVeg: item.isVeg,
        unitPrice: item.unitPrice,
        originalPrice: item.originalPrice,
        quantity: item.quantity,
        specialInstructions: item.specialInstructions,
        lineTotal: item.lineTotal,
      }))
    );

    // Insert status history
    await db.insert(orderStatusHistory).values({
      orderId: createdOrder.id,
      status: "Order Placed",
      note: `Order placed via ${paymentMethod}`,
      actor: "customer",
    });

    // Decrement product stock & increment totalOrdered & fire low-stock admin alerts if needed
    for (const item of computedOrderItems) {
      const isStillAvailable = item.remainingStock > 0;
      await db
        .update(products)
        .set({
          stockQuantity: item.remainingStock,
          isAvailable: isStillAvailable,
          totalOrdered: sql`${products.totalOrdered} + ${item.quantity}`,
          updatedAt: new Date(),
        })
        .where(eq(products.id, item.productId));

      if (item.remainingStock <= settings.lowStockThreshold) {
        await db.insert(notifications).values({
          recipientType: "admin",
          category: "low_stock",
          title: item.remainingStock === 0 ? "Out of Stock Alert!" : "Low Stock Warning",
          message: `"${item.productName}" has ${item.remainingStock} left in stock.`,
        });
      }
    }

    // Record coupon usage
    if (appliedCouponId && appliedCouponCode) {
      await db.insert(couponUsages).values({
        couponId: appliedCouponId,
        userId: customer?.id ?? null,
        customerMobile,
        orderId: createdOrder.id,
        discountApplied: couponDiscount,
      });
      await db
        .update(coupons)
        .set({ usedCount: sql`${coupons.usedCount} + 1` })
        .where(eq(coupons.id, appliedCouponId));
    }

    // Clear customer DB cart if logged in
    if (customer) {
      await db.delete(cartItems).where(eq(cartItems.userId, customer.id));
    }

    // Mark visitor session as converted customer who ordered
    const cookieStore = await cookies();
    const rawVisitorId = cookieStore.get(VISITOR_COOKIE_NAME)?.value;
    if (rawVisitorId) {
      await db
        .update(visitorSessions)
        .set({ hasOrdered: true, userId: customer?.id ?? null })
        .where(eq(visitorSessions.visitorToken, hashToken(rawVisitorId)));
    }

    // Create Admin & Customer notifications
    await db.insert(notifications).values([
      {
        recipientType: "admin",
        userId: customer?.id ?? null,
        customerMobile,
        orderId: createdOrder.id,
        orderNumber: createdOrder.orderNumber,
        category: "new_order",
        title: `New Order ${createdOrder.orderNumber}`,
        message: `${customerName} ordered ${computedOrderItems.length} item(s) worth ₹${totalAmount} (${paymentMethod}).`,
      },
      {
        recipientType: "customer",
        userId: customer?.id ?? null,
        customerMobile,
        orderId: createdOrder.id,
        orderNumber: createdOrder.orderNumber,
        category: "order_status",
        title: "Order Confirmed!",
        message: `Your order ${createdOrder.orderNumber} (₹${totalAmount}) has been received by VFC – Vivek Food Centre.`,
      },
    ]);

    // Real-time SSE broadcast to Admin Dashboard & Customer
    broadcastRealtimeEvent({
      type: "order_created",
      orderId: createdOrder.id,
      orderNumber: createdOrder.orderNumber,
      status: "Order Placed",
      customerMobile,
      userId: customer?.id ?? null,
      summary: `New Order ${createdOrder.orderNumber} • ₹${totalAmount} by ${customerName}`,
    });

    broadcastRealtimeEvent({
      type: "catalog_updated",
      summary: "Stock updated after order",
    });

    const savedItems = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, createdOrder.id));

    return NextResponse.json({
      ok: true,
      order: {
        ...createdOrder,
        verificationPhotoKey: undefined,
        hasVerificationPhoto: Boolean(createdOrder.verificationPhotoKey),
        items: savedItems,
      },
    });
  } catch (err) {
    console.error("POST /api/orders error:", err);
    return NextResponse.json(
      { error: "Failed to place order. Please try again." },
      { status: 500 }
    );
  }
}
