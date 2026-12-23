import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "node:crypto";
import { db, visitorSessions, visitorPageviews, orders } from "@/db";
import { and, desc, eq, gt } from "drizzle-orm";
import { getCurrentCustomer, hashToken, VISITOR_COOKIE_NAME } from "@/lib/auth";
import { ensureStoreInitialized } from "@/lib/bootstrap";

export async function POST(req: NextRequest) {
  try {
    await ensureStoreInitialized();
    const body = await req.json().catch(() => ({}));
    const rawPath = typeof body.path === "string" ? body.path.slice(0, 120) : "/";
    const userAgent = req.headers.get("user-agent") || "";
    const deviceType = /tablet|ipad/i.test(userAgent)
      ? "tablet"
      : /mobile|android|iphone/i.test(userAgent)
      ? "mobile"
      : "desktop";

    const cookieStore = await cookies();
    let rawVisitorId = cookieStore.get(VISITOR_COOKIE_NAME)?.value;
    let isNewCookie = false;

    if (!rawVisitorId) {
      rawVisitorId = crypto.randomUUID();
      isNewCookie = true;
    }

    const visitorToken = hashToken(rawVisitorId);
    const customer = await getCurrentCustomer();

    let hasOrdered = false;
    if (customer) {
      const existingOrder = await db
        .select({ id: orders.id })
        .from(orders)
        .where(eq(orders.userId, customer.id))
        .limit(1);
      hasOrdered = existingOrder.length > 0;
    }

    const existingSession = await db
      .select()
      .from(visitorSessions)
      .where(eq(visitorSessions.visitorToken, visitorToken))
      .limit(1);

    const now = new Date();

    if (existingSession.length === 0) {
      await db.insert(visitorSessions).values({
        visitorToken,
        userId: customer?.id ?? null,
        hasOrdered,
        deviceType,
        firstSeenAt: now,
        lastSeenAt: now,
      });
    } else {
      await db
        .update(visitorSessions)
        .set({
          lastSeenAt: now,
          userId: customer?.id ?? existingSession[0].userId,
          hasOrdered: existingSession[0].hasOrdered || hasOrdered,
        })
        .where(eq(visitorSessions.id, existingSession[0].id));
    }

    // Deduplicate refreshes: only record a pageview if this visitor hasn't viewed the same path in the last 15 minutes
    const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000);
    const recentSamePage = await db
      .select({ id: visitorPageviews.id })
      .from(visitorPageviews)
      .where(
        and(
          eq(visitorPageviews.visitorToken, visitorToken),
          eq(visitorPageviews.path, rawPath),
          gt(visitorPageviews.viewedAt, fifteenMinAgo)
        )
      )
      .orderBy(desc(visitorPageviews.viewedAt))
      .limit(1);

    if (recentSamePage.length === 0) {
      await db.insert(visitorPageviews).values({
        visitorToken,
        path: rawPath,
        userId: customer?.id ?? null,
        viewedAt: now,
      });
    }

    const res = NextResponse.json({ ok: true });
    if (isNewCookie) {
      res.cookies.set(VISITOR_COOKIE_NAME, rawVisitorId, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 365 * 24 * 60 * 60, // 1 year anonymous visitor retention
      });
    }
    return res;
  } catch (err) {
    console.error("Analytics visit error:", err);
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
