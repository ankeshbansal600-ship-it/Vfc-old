import { NextRequest, NextResponse } from "next/server";
import { db, users, orders } from "@/db";
import { desc } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(["owner", "manager", "staff"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const search = (req.nextUrl.searchParams.get("search") || "").trim().toLowerCase();

    const [registeredUsers, allOrders] = await Promise.all([
      db.select().from(users).orderBy(desc(users.createdAt)),
      db.select().from(orders).orderBy(desc(orders.createdAt)),
    ]);

    interface CustomerSummary {
      id: string;
      userId: number | null;
      name: string;
      mobile: string | null;
      email: string | null;
      isRegistered: boolean;
      registeredAt: Date | null;
      totalOrders: number;
      totalSpending: number;
      lastOrderDate: Date | null;
      orders: {
        id: number;
        orderNumber: string;
        totalAmount: number;
        status: string;
        createdAt: Date;
      }[];
    }

    const byKey = new Map<string, CustomerSummary>();
    const userIdToKey = new Map<number, string>();

    for (const u of registeredUsers) {
      // Google-only accounts have no phone number — key them by email / id
      const key = u.mobile ? `m:${u.mobile}` : `e:${u.email || u.id}`;
      userIdToKey.set(u.id, key);
      byKey.set(key, {
        id: `user-${u.id}`,
        userId: u.id,
        name: u.name,
        mobile: u.mobile,
        email: u.email,
        isRegistered: true,
        registeredAt: u.createdAt,
        totalOrders: 0,
        totalSpending: 0,
        lastOrderDate: null,
        orders: [],
      });
    }

    for (const o of allOrders) {
      const userKey = o.userId ? userIdToKey.get(o.userId) : undefined;
      const mobileKey = `m:${o.customerMobile}`;
      const key = userKey || mobileKey;

      let record = byKey.get(key);
      if (!record) {
        record = {
          id: `guest-${o.customerMobile}`,
          userId: o.userId,
          name: o.customerName,
          mobile: o.customerMobile,
          email: null,
          isRegistered: false,
          registeredAt: null,
          totalOrders: 0,
          totalSpending: 0,
          lastOrderDate: null,
          orders: [],
        };
        byKey.set(key, record);
      }

      record.totalOrders += 1;
      if (o.status !== "Cancelled" && o.status !== "Rejected") {
        record.totalSpending = Math.round((record.totalSpending + o.totalAmount) * 100) / 100;
      }
      if (!record.lastOrderDate || new Date(o.createdAt) > new Date(record.lastOrderDate)) {
        record.lastOrderDate = o.createdAt;
      }
      record.orders.push({
        id: o.id,
        orderNumber: o.orderNumber,
        totalAmount: o.totalAmount,
        status: o.status,
        createdAt: o.createdAt,
      });
    }

    let list = Array.from(byKey.values()).sort((a, b) => {
      const aDate = a.lastOrderDate || a.registeredAt || new Date(0);
      const bDate = b.lastOrderDate || b.registeredAt || new Date(0);
      return new Date(bDate).getTime() - new Date(aDate).getTime();
    });

    if (search) {
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(search) ||
          (c.mobile ? c.mobile.includes(search) : false) ||
          (c.email && c.email.toLowerCase().includes(search))
      );
    }

    return NextResponse.json({ customers: list });
  } catch (err) {
    console.error("GET /api/admin/customers error:", err);
    return NextResponse.json({ error: "Failed to load customers." }, { status: 500 });
  }
}
