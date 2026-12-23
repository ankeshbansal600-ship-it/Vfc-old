/**
 * Client-side render test for the VFC Admin Dashboard.
 * Renders <AdminDashboardClient /> inside jsdom with a mocked backend and
 * asserts that live orders are actually painted into the DOM.
 */
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";

// ---------- jsdom environment ----------
const dom = new JSDOM(
  "<!doctype html><html><body><div id='root'></div></body></html>",
  { url: "http://localhost/admin", pretendToBeVisual: true }
);

const g = globalThis as unknown as Record<string, unknown>;
g.window = dom.window;
g.document = dom.window.document;
Object.defineProperty(globalThis, "navigator", {
  value: dom.window.navigator,
  configurable: true,
  writable: true,
});
g.HTMLElement = dom.window.HTMLElement;
g.Element = dom.window.Element;
g.Node = dom.window.Node;
g.Event = dom.window.Event;
g.MouseEvent = dom.window.MouseEvent;
g.KeyboardEvent = dom.window.KeyboardEvent;
g.getComputedStyle = dom.window.getComputedStyle;
g.requestAnimationFrame = (cb: (t: number) => void) => setTimeout(() => cb(Date.now()), 16);
g.cancelAnimationFrame = (id: number) => clearTimeout(id);
g.sessionStorage = dom.window.sessionStorage;
g.localStorage = dom.window.localStorage;
g.self = dom.window;
g.IS_REACT_ACT_ENVIRONMENT = true;

// ---------- mock backend responses ----------
const now = new Date().toISOString();
const ORDER = {
  id: 2,
  orderNumber: "VFC-20261210-4959",
  idempotencyKey: "k1",
  userId: null,
  customerName: "Ankesh Bansal",
  customerMobile: "8878152017",
  deliveryAddress: "Flat no five jhhv",
  villageArea: "Jarah",
  landmark: "Near govt school",
  pinCode: "452001",
  specialInstructions: null,
  paymentMethod: "COD",
  paymentStatus: "Pending",
  paymentReference: null,
  subtotal: 202,
  couponCode: null,
  couponDiscount: 0,
  deliveryCharge: 25,
  totalAmount: 202,
  status: "Order Placed",
  rejectionReason: null,
  cancellationReason: null,
  cancelledBy: null,
  hasVerificationPhoto: false,
  verificationPhotoUrl: null,
  deliveryStaffId: null,
  deliveryStaffName: null,
  deliveryStaffMobile: null,
  estimatedDeliveryAt: null,
  deliveredAt: null,
  createdAt: now,
  updatedAt: now,
  items: [
    {
      id: 1,
      orderId: 2,
      productId: 6,
      productName: "Crispy Punjabi Samosa & Kulhad Chai Combo",
      productImage: "/images/foods/samosa-chai.jpg",
      isVeg: true,
      unitPrice: 59,
      originalPrice: 75,
      quantity: 3,
      specialInstructions: null,
      lineTotal: 177,
    },
  ],
  history: [
    { id: 1, orderId: 2, status: "Order Placed", note: null, actor: "customer", createdAt: now },
  ],
};

const overviewPayload = {
  cards: {
    totalOrders: 1,
    todaysOrders: 1,
    pendingOrders: 1,
    completedOrders: 0,
    cancelledOrders: 0,
    totalCustomers: 1,
    registeredCustomers: 0,
    totalProducts: 11,
    todaysRevenue: 202,
    totalRevenue: 202,
    activeCoupons: 2,
  },
  charts: {
    dailySales: [{ date: "10 Dec", revenue: 202, orders: 1 }],
    monthlySales: [{ month: "Dec 26", revenue: 202, orders: 1 }],
    statusBreakdown: { "Order Placed": 1 },
    popularProducts: [],
    customerGrowth: [],
  },
  visitorAnalytics: {
    totalUniqueVisitors: 1,
    todayVisitors: 1,
    weeklyVisitors: 1,
    monthlyVisitors: 1,
    totalPageViews: 1,
    popularPages: [],
    segmentation: { orderingVisitors: 0, registeredVisitors: 0, anonymousVisitors: 1 },
    trends: [],
  },
  notifications: [],
};

const settingsPayload = {
  settings: {
    id: 1,
    businessName: "VFC – Vivek Food Centre",
    tagline: "Fresh Food. Easy Ordering. Happy Moments.",
    websiteTitle: "VFC",
    logoUrl: null,
    contactPhone: "+91 98260 12345",
    whatsappNumber: "919826012345",
    supportEmail: "s@v.in",
    businessAddress: "Main Road",
    openingTime: "07:00",
    closingTime: "23:00",
    estimatedDeliveryMinutes: 28,
    deliveryCharge: 25,
    freeDeliveryThreshold: 249,
    minimumOrderAmount: 79,
    deliveryAvailable: true,
    temporaryClosure: false,
    emergencyCloseOrders: false,
    maintenanceMode: false,
    maintenanceMessage: "",
    photoVerificationEnabled: true,
    photoVerificationRequired: false,
    allowCod: true,
    allowUpi: true,
    upiId: "vfc@upi",
    allowOnlineGateway: false,
    onlineGatewayLabel: "Online",
    cancellationAllowedStatuses: ["Order Placed", "Order Accepted"],
    cancellationWindowMinutes: 10,
    lowStockThreshold: 5,
    promoPopupEnabled: false,
    promoPopupTitle: "",
    promoPopupText: "",
    promoPopupCode: "",
    socialLinks: {},
    privacyPolicy: "p",
    termsConditions: "t",
    cancellationPolicy: "c",
  },
  systemStatus: {
    database: "PostgreSQL",
    smsGatewayConfigured: false,
    paymentGatewayConfigured: false,
    realtimeEngine: "SSE",
    privateVerificationVault: "vault",
  },
};

  const ADMIN = {
  id: 1,
  name: "Vivek",
  username: "vivek",
  mobile: null,
  email: "vivek@gmail.com",
  role: "owner",
  soundNotifications: true,
};

const json = (data: unknown) =>
  new Response(JSON.stringify(data), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const realFetch = globalThis.fetch;
g.fetch = async (input: RequestInfo | URL) => {
  const url =
    typeof input === "string"
      ? input
      : input instanceof URL
      ? input.toString()
      : (input as Request).url;
  if (url.includes("/api/admin/auth")) {
    return json({ needsInitialSetup: false, admin: ADMIN, staffList: [] });
  }
  if (url.includes("/api/auth/google/config")) {
    return json({
      enabled: true,
      clientId: "1234567890-abc.apps.googleusercontent.com",
      setupHint: null,
    });
  }
  if (url.includes("/api/admin/overview")) return json(overviewPayload);
  if (url.includes("/api/admin/orders")) return json({ orders: [ORDER] });
  if (url.includes("/api/admin/catalog")) return json({ categories: [], products: [] });
  if (url.includes("/api/admin/banners")) return json({ banners: [] });
  if (url.includes("/api/admin/coupons")) return json({ coupons: [] });
  if (url.includes("/api/admin/delivery")) return json({ areas: [], staff: [] });
  if (url.includes("/api/admin/settings")) return json(settingsPayload);
  if (url.includes("/api/realtime")) return new Response("", { status: 200 });
  return realFetch(input as RequestInfo);
};

// EventSource stub — lets the test push a live order into the dashboard
const eventSources: FakeEventSource[] = [];
class FakeEventSource {
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public url: string) {
    eventSources.push(this);
  }
  close() {}
}
g.EventSource = FakeEventSource;
dom.window.EventSource = FakeEventSource as unknown as typeof EventSource;

// ---------- render ----------
async function main() {
  const { AdminDashboardClient } = await import(
    "../src/components/admin/AdminDashboardClient"
  );

  const container = dom.window.document.getElementById("root")!;
  const root = createRoot(container);

  const { act } = await import("react");
  await act(async () => {
    root.render(React.createElement(AdminDashboardClient));
  });

  await act(async () => {
    await new Promise((r) => setTimeout(r, 500));
  });

  const html = container.innerHTML;

  const checks: [string, boolean][] = [
    ["Dashboard rendered (not stuck on loading)", !html.includes("Heating up fresh flavours")],
    ["Order number visible in DOM", html.includes("VFC-20261210-4959")],
    ["Customer name visible", html.includes("Ankesh Bansal")],
    ["Order status badge visible", html.includes("Order Placed")],
    ["Product name visible", html.includes("Crispy Punjabi Samosa")],
    ["Latest Orders panel present", html.includes("Latest Orders")],
    ["Live Orders shortcut present", html.includes("Live Orders")],
    ["Total Orders KPI present", html.includes("Total Orders")],
    ["No React error overlay", !html.includes("Minified React error")],
  ];

  let failed = 0;
  for (const [name, ok] of checks) {
    console.log(`${ok ? "PASS" : "FAIL"} :: ${name}`);
    if (!ok) failed++;
  }

  // ---------- Test 2: switching to the Live Orders section ----------
  const buttons = Array.from(
    container.querySelectorAll("button")
  ) as HTMLButtonElement[];
  const liveOrdersBtn = buttons.find((b) =>
    (b.textContent || "").includes("Live Orders")
  );
  if (liveOrdersBtn) {
    await act(async () => {
      liveOrdersBtn.dispatchEvent(
        new dom.window.MouseEvent("click", { bubbles: true })
      );
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 250));
    });
  }
  const ordersHtml = container.innerHTML;
  const ordersChecks: [string, boolean][] = [
    ["Live Orders section opens", ordersHtml.includes("Search Order ID")],
    ["Full order card rendered", ordersHtml.includes("Full Details / Photo / Invoice")],
    ["Call button present", ordersHtml.includes("Call")],
    ["WhatsApp button present", ordersHtml.includes("WhatsApp")],
    ["Status pipeline buttons present", ordersHtml.includes("Food Preparing")],
    ["Order number in Live Orders view", ordersHtml.includes("VFC-20261210-4959")],
  ];
  for (const [name, ok] of ordersChecks) {
    console.log(`${ok ? "PASS" : "FAIL"} :: ${name}`);
    if (!ok) failed++;
  }

  // ---------- Test 3: a NEW order arriving live via SSE ----------
  const NEW_ORDER = {
    ...ORDER,
    id: 999,
    orderNumber: "VFC-LIVE-9999",
    customerName: "Live Customer",
    totalAmount: 350,
  };
  let liveOrderPayloads: any = { orders: [ORDER] };
  const baseMockFetch = g.fetch as (input: RequestInfo | URL) => Promise<Response>;
  g.fetch = async (input: RequestInfo | URL) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
        ? input.toString()
        : (input as Request).url;
    if (url.includes("/api/admin/orders")) return json(liveOrderPayloads);
    return baseMockFetch(input);
  };

  liveOrderPayloads = { orders: [NEW_ORDER, ORDER] };
  const adminSource = eventSources.find((s) => s.url.includes("channel=admin"));
  if (adminSource && adminSource.onmessage) {
    await act(async () => {
      adminSource.onmessage!({
        data: JSON.stringify({
          type: "order_created",
          orderId: 999,
          orderNumber: "VFC-LIVE-9999",
          status: "Order Placed",
          timestamp: Date.now(),
          summary: "New Order VFC-LIVE-9999",
        }),
      });
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 300));
    });
  }
  const liveHtml = container.innerHTML;
  const liveChecks: [string, boolean][] = [
    ["SSE admin channel connected", Boolean(adminSource)],
    ["New live order appears in dashboard", liveHtml.includes("VFC-LIVE-9999")],
    ["New order customer name visible", liveHtml.includes("Live Customer")],
  ];
  for (const [name, ok] of liveChecks) {
    console.log(`${ok ? "PASS" : "FAIL"} :: ${name}`);
    if (!ok) failed++;
  }

  console.log("\nRendered DOM length:", html.length);
  console.log(
    failed === 0 ? "\nADMIN UI RENDER TEST: ALL PASSED" : `\nFAILURES: ${failed}`
  );

  await act(async () => {
    root.unmount();
  });
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("FATAL", e);
  process.exit(1);
});
