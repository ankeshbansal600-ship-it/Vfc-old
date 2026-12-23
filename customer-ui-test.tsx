/**
 * Client-side render test for the VFC customer login screen.
 * Verifies the "Continue with Google" button appears, the OTP form works and
 * the logged-in profile renders (including Google-only accounts with no phone).
 */
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";

const dom = new JSDOM(
  "<!doctype html><html><body><div id='root'></div></body></html>",
  { url: "http://localhost/", pretendToBeVisual: true }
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
  if (url.includes("/api/auth/google/config")) {
    return json({
      enabled: true,
      clientId: "1234567890-abc.apps.googleusercontent.com",
      setupHint: null,
    });
  }
  if (url.includes("/api/auth/otp/send")) {
    return json({ ok: true, verificationOtp: "123456", isExistingUser: false });
  }
  if (url.includes("/api/auth/otp/verify")) {
    return json({
      ok: true,
      sessionToken: "tok-123",
      customer: {
        id: 5,
        name: "Google Customer",
        mobile: null,
        email: "gc@gmail.com",
        avatarUrl: null,
      },
    });
  }
  return realFetch(input as RequestInfo);
};

class FakeEventSource {
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public url: string) {}
  close() {}
}
g.EventSource = FakeEventSource;
dom.window.EventSource = FakeEventSource as unknown as typeof EventSource;

async function main() {
  const { CustomerProfileView } = await import(
    "../src/components/customer/CustomerProfileView"
  );

  const container = dom.window.document.getElementById("root")!;
  const root = createRoot(container);
  const { act } = await import("react");

  const settings: any = {
    id: 1,
    businessName: "VFC – Vivek Food Centre",
    tagline: "Fresh Food. Easy Ordering. Happy Moments.",
    websiteTitle: "VFC",
    logoUrl: null,
    contactPhone: "+91 98260 12345",
    whatsappNumber: "919826012345",
    supportEmail: "s@v.in",
    businessAddress: "Main Road, Vivek Nagar",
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
    cancellationAllowedStatuses: ["Order Placed"],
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
  };

  const noop = () => {};
  const render = (customer: any) =>
    React.createElement(CustomerProfileView as any, {
      customer,
      settings,
      deliveryAreas: [],
      products: [],
      guestCart: [],
      recentlyViewedIds: [],
      onAuthSuccess: noop,
      onLogout: noop,
      onRefreshStore: noop,
      onSelectProduct: noop,
    });

  await act(async () => {
    root.render(render(null));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 300));
  });

  const loginHtml = container.innerHTML;
  const results: [string, boolean][] = [
    ["Login screen rendered", loginHtml.includes("Get Verification OTP")],
    ["Continue with Google button present", loginHtml.includes("Continue with Google")],
    ["Google button links to OAuth start", loginHtml.includes("/api/auth/google/start?scope=customer")],
    ["OTP divider shown", loginHtml.includes("or use mobile OTP")],
    ["Mobile number field present", loginHtml.includes("10-Digit Mobile Number")],
  ];

  // Now render a Google-only customer (no phone number)
  await act(async () => {
    root.render(
      render({
        id: 5,
        name: "Google Customer",
        mobile: null,
        email: "gc@gmail.com",
        avatarUrl: null,
        cart: [],
        favoriteProductIds: [],
        addresses: [],
        notifications: [],
      })
    );
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 250));
  });

  const profileHtml = container.innerHTML;
  results.push([
    "Google-only customer shows 'Signed in with Google'",
    profileHtml.includes("Signed in with Google"),
  ]);
  results.push([
    "Google-only customer email shown",
    profileHtml.includes("gc@gmail.com"),
  ]);
  results.push([
    "No broken '+91 null' rendering",
    !profileHtml.includes("+91 null") && !profileHtml.includes("+91 undefined"),
  ]);
  results.push([
    "Saved addresses section present",
    profileHtml.includes("Saved Delivery Addresses"),
  ]);

  let failed = 0;
  for (const [name, ok] of results) {
    console.log(`${ok ? "PASS" : "FAIL"} :: ${name}`);
    if (!ok) failed++;
  }
  console.log(
    failed === 0 ? "\nCUSTOMER LOGIN UI TEST: ALL PASSED" : `\nFAILURES: ${failed}`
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
