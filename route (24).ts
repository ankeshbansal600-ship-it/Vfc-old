import { NextRequest } from "next/server";
import { getCurrentAdmin, getCurrentCustomer } from "@/lib/auth";
import { subscribeRealtimeEvents } from "@/lib/events";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const channel = req.nextUrl.searchParams.get("channel") || "customer";
  const trackedOrders = (req.nextUrl.searchParams.get("orders") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const queryToken = req.nextUrl.searchParams.get("token");

  if (channel === "admin") {
    const admin = await getCurrentAdmin(queryToken);
    if (!admin) {
      return new Response("Unauthorized", { status: 401 });
    }
  }

  const customer = channel === "customer" ? await getCurrentCustomer(queryToken) : null;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // stream already closed
        }
      };

      send("connected", { ok: true, channel, timestamp: Date.now() });

      const unsubscribe = subscribeRealtimeEvents((payload) => {
        if (channel === "admin") {
          send("message", payload);
          return;
        }

        // Customer channel privacy filtering
        if (
          payload.type === "catalog_updated" ||
          payload.type === "settings_updated" ||
          payload.type === "banner_updated"
        ) {
          send("message", payload);
          return;
        }

        if (
          payload.type === "order_updated" ||
          payload.type === "order_created" ||
          payload.type === "notification_created"
        ) {
          const matchesUser = customer && payload.userId && payload.userId === customer.id;
          const matchesMobile =
            customer && payload.customerMobile && payload.customerMobile === customer.mobile;
          const matchesTrackedOrder =
            payload.orderNumber && trackedOrders.includes(payload.orderNumber);

          if (matchesUser || matchesMobile || matchesTrackedOrder) {
            // Strip sensitive fields for customer broadcast
            send("message", {
              type: payload.type,
              orderId: payload.orderId,
              orderNumber: payload.orderNumber,
              status: payload.status,
              summary: payload.summary,
              timestamp: payload.timestamp,
            });
          }
        }
      });

      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: heartbeat ${Date.now()}\n\n`));
        } catch {
          clearInterval(heartbeat);
        }
      }, 20000);

      req.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // ignore
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
