import { NextRequest, NextResponse } from "next/server";
import {
  db,
  orders,
  orderItems,
  users,
  products,
  coupons,
  notifications,
  visitorSessions,
  visitorPageviews,
} from "@/db";
import { count, desc, eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { ensureStoreInitialized } from "@/lib/bootstrap";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(["owner", "manager", "staff"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    await ensureStoreInitialized();
    const range = req.nextUrl.searchParams.get("range") || "7d";
    const dateFromParam = req.nextUrl.searchParams.get("from");
    const dateToParam = req.nextUrl.searchParams.get("to");

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    let filterStart: Date | null = null;
    let filterEnd: Date | null = null;
    if (dateFromParam) {
      filterStart = new Date(dateFromParam);
    } else if (range === "today") {
      filterStart = startOfToday;
    } else if (range === "7d") {
      filterStart = sevenDaysAgo;
    } else if (range === "30d") {
      filterStart = thirtyDaysAgo;
    }
    if (dateToParam) {
      filterEnd = new Date(dateToParam);
      filterEnd.setHours(23, 59, 59, 999);
    }

    const [
      allOrders,
      allUsers,
      [{ value: totalProductsCount }],
      allCoupons,
      adminNotifs,
      allVisitors,
      allPageviews,
      allOrderItems,
    ] = await Promise.all([
      db.select().from(orders).orderBy(desc(orders.createdAt)),
      db.select().from(users).orderBy(desc(users.createdAt)),
      db.select({ value: count() }).from(products),
      db.select().from(coupons),
      db
        .select()
        .from(notifications)
        .where(eq(notifications.recipientType, "admin"))
        .orderBy(desc(notifications.createdAt))
        .limit(40),
      db.select().from(visitorSessions),
      db.select().from(visitorPageviews).orderBy(desc(visitorPageviews.viewedAt)).limit(5000),
      db.select().from(orderItems),
    ]);

    const nonCancelledStatuses = new Set([
      "Order Placed",
      "Order Accepted",
      "Food Preparing",
      "Ready for Delivery",
      "Out for Delivery",
      "Delivered",
    ]);

    const pendingStatuses = new Set([
      "Order Placed",
      "Order Accepted",
      "Food Preparing",
      "Ready for Delivery",
      "Out for Delivery",
    ]);

    let todaysOrders = 0;
    let pendingOrders = 0;
    let completedOrders = 0;
    let cancelledOrders = 0;
    let todaysRevenue = 0;
    let totalRevenue = 0;

    for (const o of allOrders) {
      const created = new Date(o.createdAt);
      const isToday = created >= startOfToday;
      const isValidRevenue = nonCancelledStatuses.has(o.status);

      if (isToday) todaysOrders++;
      if (pendingStatuses.has(o.status)) pendingOrders++;
      if (o.status === "Delivered") completedOrders++;
      if (o.status === "Cancelled" || o.status === "Rejected") cancelledOrders++;

      if (isValidRevenue) {
        totalRevenue += o.totalAmount;
        if (isToday) todaysRevenue += o.totalAmount;
      }
    }

    // Distinct customer count (registered users + unique guest ordering mobiles)
    const distinctCustomerKeys = new Set<string>();
    for (const u of allUsers) {
      distinctCustomerKeys.add(u.mobile ? `m:${u.mobile}` : `e:${u.email || u.id}`);
    }
    for (const o of allOrders) distinctCustomerKeys.add(`m:${o.customerMobile}`);

    const activeCoupons = allCoupons.filter(
      (c) => c.isActive && (!c.expiresAt || new Date(c.expiresAt) >= now)
    ).length;

    // Filtered orders for charts
    const filteredOrders = allOrders.filter((o) => {
      const d = new Date(o.createdAt);
      if (filterStart && d < filterStart) return false;
      if (filterEnd && d > filterEnd) return false;
      return true;
    });

    // Build daily sales series (last 7 or 30 days depending on range)
    const chartDays = range === "30d" ? 30 : 7;
    const salesByDayMap = new Map<string, { date: string; revenue: number; orders: number }>();
    for (let i = chartDays - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      salesByDayMap.set(key, {
        date: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        revenue: 0,
        orders: 0,
      });
    }

    for (const o of filteredOrders) {
      const key = new Date(o.createdAt).toISOString().slice(0, 10);
      const bucket = salesByDayMap.get(key);
      if (bucket) {
        bucket.orders += 1;
        if (nonCancelledStatuses.has(o.status)) {
          bucket.revenue = Math.round((bucket.revenue + o.totalAmount) * 100) / 100;
        }
      }
    }

    // Monthly sales breakdown (last 6 months)
    const monthlySalesMap = new Map<string, { month: string; revenue: number; orders: number }>();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      monthlySalesMap.set(key, {
        month: d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }),
        revenue: 0,
        orders: 0,
      });
    }
    for (const o of allOrders) {
      const d = new Date(o.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const bucket = monthlySalesMap.get(key);
      if (bucket) {
        bucket.orders += 1;
        if (nonCancelledStatuses.has(o.status)) {
          bucket.revenue = Math.round((bucket.revenue + o.totalAmount) * 100) / 100;
        }
      }
    }

    // Status distribution
    const statusBreakdown: Record<string, number> = {};
    for (const o of filteredOrders) {
      statusBreakdown[o.status] = (statusBreakdown[o.status] || 0) + 1;
    }

    // Popular products from actual order_items
    const validOrderIdSet = new Set(
      filteredOrders.filter((o) => nonCancelledStatuses.has(o.status)).map((o) => o.id)
    );
    const productSales = new Map<
      string,
      { name: string; image: string; quantitySold: number; revenue: number }
    >();

    for (const item of allOrderItems) {
      if (!validOrderIdSet.has(item.orderId)) continue;
      const key = String(item.productId || item.productName);
      const current = productSales.get(key) || {
        name: item.productName,
        image: item.productImage,
        quantitySold: 0,
        revenue: 0,
      };
      current.quantitySold += item.quantity;
      current.revenue = Math.round((current.revenue + item.lineTotal) * 100) / 100;
      productSales.set(key, current);
    }

    const popularProducts = Array.from(productSales.values())
      .sort((a, b) => b.quantitySold - a.quantitySold)
      .slice(0, 6);

    // Customer growth (last 7 days)
    const customerGrowthMap = new Map<string, { date: string; newCustomers: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      customerGrowthMap.set(key, {
        date: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        newCustomers: 0,
      });
    }
    for (const u of allUsers) {
      const key = new Date(u.createdAt).toISOString().slice(0, 10);
      const bucket = customerGrowthMap.get(key);
      if (bucket) bucket.newCustomers += 1;
    }

    // Visitor analytics (100% real from visitor_sessions & visitor_pageviews)
    let todayVisitors = 0;
    let weeklyVisitors = 0;
    let monthlyVisitors = 0;
    let registeredVisitors = 0;
    let orderingVisitors = 0;
    let anonymousVisitors = 0;

    const visitorTrendMap = new Map<string, { date: string; visitors: number; pageViews: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      visitorTrendMap.set(key, {
        date: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        visitors: 0,
        pageViews: 0,
      });
    }

    for (const v of allVisitors) {
      const seen = new Date(v.lastSeenAt);
      if (seen >= startOfToday) todayVisitors++;
      if (seen >= sevenDaysAgo) weeklyVisitors++;
      if (seen >= thirtyDaysAgo) monthlyVisitors++;

      if (v.hasOrdered) orderingVisitors++;
      else if (v.userId) registeredVisitors++;
      else anonymousVisitors++;

      const firstKey = new Date(v.firstSeenAt).toISOString().slice(0, 10);
      const bucket = visitorTrendMap.get(firstKey);
      if (bucket) bucket.visitors += 1;
    }

    const pageCounts = new Map<string, number>();
    for (const pv of allPageviews) {
      pageCounts.set(pv.path, (pageCounts.get(pv.path) || 0) + 1);
      const pvKey = new Date(pv.viewedAt).toISOString().slice(0, 10);
      const bucket = visitorTrendMap.get(pvKey);
      if (bucket) bucket.pageViews += 1;
    }

    const popularPages = Array.from(pageCounts.entries())
      .map(([path, views]) => ({ path, views }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 8);

    return NextResponse.json({
      cards: {
        totalOrders: allOrders.length,
        todaysOrders,
        pendingOrders,
        completedOrders,
        cancelledOrders,
        totalCustomers: distinctCustomerKeys.size,
        registeredCustomers: allUsers.length,
        totalProducts: totalProductsCount,
        todaysRevenue: Math.round(todaysRevenue * 100) / 100,
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        activeCoupons,
      },
      charts: {
        dailySales: Array.from(salesByDayMap.values()),
        monthlySales: Array.from(monthlySalesMap.values()),
        statusBreakdown,
        popularProducts,
        customerGrowth: Array.from(customerGrowthMap.values()),
      },
      visitorAnalytics: {
        totalUniqueVisitors: allVisitors.length,
        todayVisitors,
        weeklyVisitors,
        monthlyVisitors,
        totalPageViews: allPageviews.length,
        popularPages,
        segmentation: {
          orderingVisitors,
          registeredVisitors,
          anonymousVisitors,
        },
        trends: Array.from(visitorTrendMap.values()),
      },
      notifications: adminNotifs,
    });
  } catch (err) {
    console.error("GET /api/admin/overview error:", err);
    return NextResponse.json({ error: "Failed to load admin overview." }, { status: 500 });
  }
}
