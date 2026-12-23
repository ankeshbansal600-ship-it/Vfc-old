"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  ShoppingBag,
  UtensilsCrossed,
  Image as ImageIcon,
  Tag,
  Users,
  BarChart3,
  Bike,
  Settings,
  Bell,
  Volume2,
  VolumeX,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  AlertOctagon,
  Search,
  Phone,
  MessageCircle,
  Download,
  Printer,
  CheckCircle2,
  Ban,
  ShieldCheck,
  ExternalLink,
  Camera,
  RefreshCw,
} from "lucide-react";
import type {
  AppNotification,
  Banner,
  Category,
  Coupon,
  DeliveryArea,
  DeliveryStaffMember,
  OrderRecord,
  Product,
  StoreSettings,
} from "@/types/vfc";
import {
  BrandedLoadingScreen,
  OfflineBanner,
  VegBadge,
  VfcLogo,
} from "@/components/VfcLogo";
import {
  ADMIN_TOKEN_STORAGE_KEY,
  clearToken,
  persistToken,
  readToken,
  withSessionHeaders,
} from "@/components/SessionBridge";
import {
  downloadOrderInvoice,
  playOrderNotificationSound,
  printOrderInvoice,
} from "@/lib/invoice";
import {
  AdminBannersManager,
  AdminCouponsManager,
  AdminProductsAndCategories,
} from "./AdminCatalogAndMarketing";
import {
  AdminCustomersModule,
  AdminDeliveryModule,
  AdminVisitorAnalyticsModule,
  AdminWebsiteSettingsModule,
} from "./AdminOperationsAndSettings";

type AdminSection =
  | "overview"
  | "orders"
  | "catalog"
  | "banners"
  | "coupons"
  | "customers"
  | "analytics"
  | "delivery"
  | "settings";

interface AdminUser {
  id: number;
  name: string;
  username: string;
  mobile: string | null;
  email?: string | null;
  role: "owner" | "manager" | "staff";
  soundNotifications: boolean;
}

const ORDER_STATUS_FLOW = [
  "Order Placed",
  "Order Accepted",
  "Food Preparing",
  "Ready for Delivery",
  "Out for Delivery",
  "Delivered",
];

export function AdminDashboardClient() {
  const [authChecking, setAuthChecking] = useState(true);
  const [needsInitialSetup, setNeedsInitialSetup] = useState(false);
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [staffList, setStaffList] = useState<
    {
      id: number;
      name: string;
      username: string;
      email?: string | null;
      role: string;
      isActive: boolean;
    }[]
  >([]);

  // Login / First-time Owner Setup Form
  const [authName, setAuthName] = useState("Vivek");
  const [authUsername, setAuthUsername] = useState("vivek");
  const [authMobile, setAuthMobile] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [googleHint, setGoogleHint] = useState<string | null>(null);
  const [authEmail, setAuthEmail] = useState("");
  const [dashboardRetryKey, setDashboardRetryKey] = useState(0);

  // Layout & Theme
  const [activeSection, setActiveSection] = useState<AdminSection>("overview");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showNotifPanel, setShowNotifPanel] = useState(false);

  // Dashboard Data States
  const [dateRange, setDateRange] = useState("7d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const [overviewCards, setOverviewCards] = useState<{
    totalOrders: number;
    todaysOrders: number;
    pendingOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    totalCustomers: number;
    totalProducts: number;
    todaysRevenue: number;
    totalRevenue: number;
    activeCoupons: number;
  } | null>(null);

  const [chartsData, setChartsData] = useState<{
    dailySales: { date: string; revenue: number; orders: number }[];
    monthlySales: { month: string; revenue: number; orders: number }[];
    statusBreakdown: Record<string, number>;
    popularProducts: {
      name: string;
      image: string;
      quantitySold: number;
      revenue: number;
    }[];
    customerGrowth: { date: string; newCustomers: number }[];
  } | null>(null);

  const [visitorAnalytics, setVisitorAnalytics] = useState<{
    totalUniqueVisitors: number;
    todayVisitors: number;
    weeklyVisitors: number;
    monthlyVisitors: number;
    totalPageViews: number;
    popularPages: { path: string; views: number }[];
    segmentation: {
      orderingVisitors: number;
      registeredVisitors: number;
      anonymousVisitors: number;
    };
    trends: { date: string; visitors: number; pageViews: number }[];
  } | null>(null);

  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  // Orders Filter & Selection
  const [ordersList, setOrdersList] = useState<OrderRecord[]>([]);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("ALL");
  const [orderDateFrom, setOrderDateFrom] = useState("");
  const [orderDateTo, setOrderDateTo] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState("");
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [newOrderAlert, setNewOrderAlert] = useState<string | null>(null);
  const [showAllOrders, setShowAllOrders] = useState(false);

  // Catalog, Banners, Coupons, Delivery, Settings
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [deliveryAreas, setDeliveryAreas] = useState<DeliveryArea[]>([]);
  const [deliveryStaff, setDeliveryStaff] = useState<DeliveryStaffMember[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);

  const soundEnabledRef = useRef(true);
  useEffect(() => {
    soundEnabledRef.current = admin?.soundNotifications ?? true;
  }, [admin]);

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  useEffect(() => {
    const saved = sessionStorage.getItem("vfc_theme");
    const isDark = saved === "dark";
    setDarkMode(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
    sessionStorage.setItem("vfc_theme", next ? "dark" : "light");
  };

  // Check Admin Session
  const checkAuth = useCallback(async () => {
    setAuthError(null);
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      const res = await fetch("/api/admin/auth", {
        cache: "no-store",
        signal: controller.signal,
        headers: withSessionHeaders(ADMIN_TOKEN_STORAGE_KEY),
      });
      clearTimeout(timeout);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Admin service returned HTTP ${res.status}.`);
      }
      setNeedsInitialSetup(Boolean(data.needsInitialSetup));
      setAdmin(data.admin || null);
      setStaffList(data.staffList || []);
    } catch (err) {
      setAdmin(null);
      setAuthError(
        err instanceof Error && err.name === "AbortError"
          ? "The admin service took too long to respond. Check your connection and tap Retry."
          : "Could not connect to the admin service. Check your connection and tap Retry."
      );
    } finally {
      setAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Google Sign-In availability for admin access
  useEffect(() => {
    fetch("/api/auth/google/config", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setGoogleEnabled(Boolean(d.enabled));
        setGoogleHint(d.setupHint || null);
      })
      .catch(() => setGoogleEnabled(false));
  }, []);

  // Show Google sign-in result messages
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const googleError = params.get("google_error");
    const googleSuccess = params.get("google");

    if (googleError) {
      setAuthError(googleError);
      params.delete("google_error");
    } else if (googleSuccess) {
      notify("Signed in with Google — welcome to the VFC Admin Dashboard!");
      params.delete("google");
    }
    if (googleError || googleSuccess) {
      const clean = `${window.location.pathname}${
        params.toString() ? `?${params.toString()}` : ""
      }`;
      window.history.replaceState({}, "", clean);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadOverview = useCallback(async () => {
    if (!admin) return;
    try {
      const params = new URLSearchParams({ range: dateRange });
      if (customFrom) params.set("from", customFrom);
      if (customTo) params.set("to", customTo);

      const res = await fetch(`/api/admin/overview?${params.toString()}`, {
        cache: "no-store",
        headers: withSessionHeaders(ADMIN_TOKEN_STORAGE_KEY),
      });
      if (!res.ok) throw new Error(`Overview HTTP ${res.status}`);
      const data = await res.json();
      setOverviewCards(data.cards);
      setChartsData(data.charts);
      setVisitorAnalytics(data.visitorAnalytics);
      setNotifications(data.notifications || []);
    } catch (err) {
      console.error("Admin overview load failed:", err);
      setDashboardError("Sales overview could not load. Tap Retry to reconnect to the live backend.");
    }
  }, [admin, dateRange, customFrom, customTo]);

  const loadOrders = useCallback(async () => {
    if (!admin) return;
    try {
      const params = new URLSearchParams();
      if (orderSearch.trim()) params.set("search", orderSearch.trim());
      if (orderStatusFilter !== "ALL") params.set("status", orderStatusFilter);
      if (orderDateFrom) params.set("from", orderDateFrom);
      if (orderDateTo) params.set("to", orderDateTo);

      const res = await fetch(`/api/admin/orders?${params.toString()}`, {
        cache: "no-store",
        headers: withSessionHeaders(ADMIN_TOKEN_STORAGE_KEY),
      });
      if (!res.ok) throw new Error(`Orders HTTP ${res.status}`);
      const data = await res.json();
      setOrdersList(data.orders || []);
      setSelectedOrder((prev) => {
        if (!prev) return null;
        return data.orders.find((o: OrderRecord) => o.id === prev.id) || prev;
      });
    } catch (err) {
      console.error("Admin orders load failed:", err);
      setDashboardError("Live orders could not load. Tap Retry to reconnect to the live backend.");
    }
  }, [admin, orderSearch, orderStatusFilter, orderDateFrom, orderDateTo]);

  const loadAllAdminData = useCallback(async () => {
    if (!admin) return;
    setDashboardError(null);
    try {
      const results = await Promise.allSettled([
        loadOverview(),
        loadOrders(),
        fetch("/api/admin/catalog", {
          cache: "no-store",
          headers: withSessionHeaders(ADMIN_TOKEN_STORAGE_KEY),
        })
          .then((r) => {
            if (!r.ok) throw new Error(`Catalog HTTP ${r.status}`);
            return r.json();
          })
          .then((d) => {
            setCategories(d.categories || []);
            setProducts(d.products || []);
          }),
        fetch("/api/admin/banners", {
          cache: "no-store",
          headers: withSessionHeaders(ADMIN_TOKEN_STORAGE_KEY),
        })
          .then((r) => {
            if (!r.ok) throw new Error(`Banners HTTP ${r.status}`);
            return r.json();
          })
          .then((d) => setBanners(d.banners || [])),
        fetch("/api/admin/coupons", {
          cache: "no-store",
          headers: withSessionHeaders(ADMIN_TOKEN_STORAGE_KEY),
        })
          .then((r) => {
            if (!r.ok) throw new Error(`Coupons HTTP ${r.status}`);
            return r.json();
          })
          .then((d) => setCoupons(d.coupons || [])),
        fetch("/api/admin/delivery", {
          cache: "no-store",
          headers: withSessionHeaders(ADMIN_TOKEN_STORAGE_KEY),
        })
          .then((r) => {
            if (!r.ok) throw new Error(`Delivery HTTP ${r.status}`);
            return r.json();
          })
          .then((d) => {
            setDeliveryAreas(d.areas || []);
            setDeliveryStaff(d.staff || []);
          }),
        fetch("/api/admin/settings", {
          cache: "no-store",
          headers: withSessionHeaders(ADMIN_TOKEN_STORAGE_KEY),
        })
          .then((r) => {
            if (!r.ok) throw new Error(`Settings HTTP ${r.status}`);
            return r.json();
          })
          .then((d) => setSettings(d.settings || null)),
      ]);

      const failed = results.filter((result) => result.status === "rejected");
      if (failed.length > 0) {
        setDashboardError(
          `${failed.length} admin data section${failed.length > 1 ? "s" : ""} could not load. Your account is still signed in; tap Retry to reconnect.`
        );
      }
    } catch (err) {
      console.error("Admin dashboard load failed:", err);
      setDashboardError("The dashboard could not connect to the live backend. Tap Retry to try again.");
    }
  }, [admin, loadOverview, loadOrders]);

  useEffect(() => {
    if (admin) {
      loadAllAdminData().catch((err) => {
        console.error("Admin data effect failed:", err);
      });
    }
  }, [admin, loadAllAdminData, dashboardRetryKey]);

  useEffect(() => {
    if (admin) {
      loadOverview().catch((err) => console.error("Overview refresh failed:", err));
    }
  }, [admin, dateRange, customFrom, customTo, loadOverview]);

  useEffect(() => {
    if (admin) {
      loadOrders().catch((err) => console.error("Orders refresh failed:", err));
    }
  }, [admin, orderSearch, orderStatusFilter, orderDateFrom, orderDateTo, loadOrders]);

  // Real-time Admin SSE Stream + Live New Order Sound Alert
  useEffect(() => {
    if (!admin) return;
    const adminTok = readToken(ADMIN_TOKEN_STORAGE_KEY);
    const es = new EventSource(
      `/api/realtime?channel=admin${
        adminTok ? `&token=${encodeURIComponent(adminTok)}` : ""
      }`
    );

    es.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === "order_created") {
          if (soundEnabledRef.current) {
            playOrderNotificationSound();
          }
          notify(`🔔 ${payload.summary || "New Order Received!"}`);
          if (payload.orderNumber) setNewOrderAlert(payload.orderNumber);
          loadOrders();
          loadOverview();
        } else if (
          payload.type === "order_updated" ||
          payload.type === "notification_created"
        ) {
          if (payload.summary) notify(payload.summary);
          loadOrders();
          loadOverview();
        }
      } catch {
        // ignore
      }
    };

    const poll = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadOrders();
        loadOverview();
      }
    }, 8000);

    return () => {
      es.close();
      clearInterval(poll);
    };
  }, [admin, loadOrders, loadOverview, notify]);

  // Handle Login or Initial Owner Setup
  const handleAdminAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: needsInitialSetup ? "setup" : "login",
          name: authName,
          username: authUsername,
          mobile: authMobile,
          email: authEmail || undefined,
          password: authPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Authentication failed");
      if (data.sessionToken) {
        persistToken(ADMIN_TOKEN_STORAGE_KEY, data.sessionToken, rememberDevice);
      }
      setNeedsInitialSetup(false);
      setAdmin(data.admin);
      setAuthPassword("");
      checkAuth();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setAuthSubmitting(false);
    }
  };

  const toggleSoundNotifications = async () => {
    if (!admin) return;
    const nextVal = !admin.soundNotifications;
    setAdmin({ ...admin, soundNotifications: nextVal });
    await fetch("/api/admin/auth", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ soundNotifications: nextVal }),
    });
    if (nextVal) playOrderNotificationSound();
    notify(nextVal ? "New-order chime enabled" : "New-order chime muted");
  };

  const toggleEmergencyCloseOrders = async () => {
    if (!settings) return;
    const nextVal = !settings.emergencyCloseOrders;
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emergencyCloseOrders: nextVal }),
    });
    if (res.ok) {
      const d = await res.json();
      setSettings(d.settings);
      notify(
        nextVal
          ? "EMERGENCY CLOSE ACTIVE: Online ordering paused immediately!"
          : "Online ordering resumed!"
      );
    }
  };

  const updateOrderStatus = async (
    orderId: number,
    newStatus: string,
    reason?: string
  ) => {
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: withSessionHeaders(ADMIN_TOKEN_STORAGE_KEY, {
        "Content-Type": "application/json",
      }),
      body: JSON.stringify({ orderId, status: newStatus, reason }),
    });
    if (res.ok) {
      setShowRejectBox(false);
      setRejectReasonInput("");
      loadOrders();
      loadOverview();
      notify(`Order updated to "${newStatus}"`);
    }
  };

  const updateOrderExtra = async (
    orderId: number,
    payload: { paymentStatus?: string; deliveryStaffId?: number | null }
  ) => {
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: withSessionHeaders(ADMIN_TOKEN_STORAGE_KEY, {
        "Content-Type": "application/json",
      }),
      body: JSON.stringify({ orderId, ...payload }),
    });
    if (res.ok) {
      loadOrders();
      notify("Order details updated!");
    }
  };

  if (authChecking) {
    return <BrandedLoadingScreen message="Verifying Admin Security Session..." />;
  }

  // ================= SECURE ADMIN LOGIN / FIRST-RUN OWNER SETUP =================
  if (!admin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-950 text-white p-4">
        <div className="w-full max-w-md rounded-3xl bg-stone-900 border border-stone-800 shadow-2xl overflow-hidden">
          <div className="bg-gradient-to-br from-orange-500 via-orange-600 to-red-600 p-6">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1 text-[11px] font-black uppercase">
              <ShieldCheck className="h-3.5 w-3.5" />
              Authorized Owner Portal
            </span>
            <h1 className="mt-3 text-2xl font-black">
              {needsInitialSetup
                ? "Initialize VFC Owner Account"
                : "VFC – Admin Dashboard Sign In"}
            </h1>
            <p className="mt-1 text-xs text-orange-100">
              {needsInitialSetup
                ? "First-time setup: Create your encrypted Owner account to manage VFC – Vivek Food Centre. (No hardcoded passwords!)"
                : "Fresh Food. Easy Ordering. Happy Moments. Sign in to manage orders & store."}
            </p>
          </div>

          <form onSubmit={handleAdminAuthSubmit} className="p-6 space-y-4">
            {needsInitialSetup && (
              <div className="rounded-2xl bg-emerald-950/60 border border-emerald-700/70 px-4 py-3 text-xs text-emerald-200 leading-relaxed">
                <strong className="text-emerald-300 block mb-0.5">
                  First-Time Setup (Takes 5 Seconds):
                </strong>
                Your Owner username is pre-filled as <strong>vivek</strong>. Simply type any password below (at least 6 characters) and tap{" "}
                <strong>Create Owner Account &amp; Enter Dashboard</strong>!
              </div>
            )}

            {authError && (
              <div className="rounded-xl bg-red-950/70 border border-red-800 px-3.5 py-2.5 text-xs font-bold text-red-200 space-y-2">
                <p>{authError}</p>
                <button
                  type="button"
                  onClick={() => {
                    setAuthChecking(true);
                    checkAuth();
                  }}
                  className="rounded-lg bg-red-800 px-3 py-1.5 text-[11px] font-black text-white"
                >
                  Retry Admin Connection
                </button>
              </div>
            )}

            {needsInitialSetup && (
              <>
                <div>
                  <label className="block text-xs font-bold text-stone-300 mb-1">
                    Owner Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="Vivek"
                    className="w-full rounded-xl border border-stone-700 bg-stone-800 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-300 mb-1">
                    Owner Mobile (Optional)
                  </label>
                  <input
                    type="tel"
                    value={authMobile}
                    onChange={(e) => setAuthMobile(e.target.value)}
                    placeholder="98XXXXXXXX"
                    className="w-full rounded-xl border border-stone-700 bg-stone-800 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-300 mb-1">
                    Google Account Email (for &ldquo;Sign in with Google&rdquo;)
                  </label>
                  <input
                    type="email"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="vivek@gmail.com"
                    className="w-full rounded-xl border border-stone-700 bg-stone-800 px-3.5 py-2.5 text-sm text-white"
                  />
                  <p className="mt-1 text-[10px] text-stone-500">
                    Optional — link the Google account you want to use for Admin sign-in.
                  </p>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-bold text-stone-300 mb-1">
                Admin Email or Username *
              </label>
              <input
                type="text"
                required
                value={authUsername}
                onChange={(e) => setAuthUsername(e.target.value)}
                placeholder="vivek@vfc.in or vivek"
                className="w-full rounded-xl border border-stone-700 bg-stone-800 px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-300 mb-1">
                Password * {needsInitialSetup && "(Min 6 characters)"}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-stone-700 bg-stone-800 px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-stone-400 cursor-pointer">
              <input
                type="checkbox"
                checked={rememberDevice}
                onChange={(e) => setRememberDevice(e.target.checked)}
                className="h-4 w-4 accent-orange-600"
              />
              Keep me signed in on this phone / computer for 7 days
            </label>

            {/* Sign in with Google (only for Google accounts linked to a VFC admin) */}
            {googleEnabled && (
              <>
                <div className="flex items-center gap-3 py-1">
                  <span className="h-px flex-1 bg-stone-800" />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                    or
                  </span>
                  <span className="h-px flex-1 bg-stone-800" />
                </div>
                <a
                  href="/api/auth/google/start?scope=admin"
                  className="flex w-full items-center justify-center gap-3 rounded-xl border border-stone-700 bg-stone-800 py-3 text-sm font-extrabold text-white transition hover:bg-stone-700 active:scale-[0.99]"
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.52 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.57-5.17 3.57-8.89Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.96-1.08 7.95-2.91l-3.88-3.01c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.28v3.13A12 12 0 0 0 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.27 14.28a7.2 7.2 0 0 1 0-4.56V6.59H1.28a12 12 0 0 0 0 10.82l3.99-3.13Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.59l3.99 3.13C6.22 6.87 8.87 4.75 12 4.75Z"
                    />
                  </svg>
                  Sign in with Google
                </a>
              </>
            )}

            {googleHint && !googleEnabled && (
              <p className="rounded-xl border border-dashed border-stone-700 bg-stone-800/40 px-3.5 py-2.5 text-[11px] leading-relaxed text-stone-500">
                <strong className="text-stone-400">Google Sign-In (optional):</strong>{" "}
                {googleHint}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 py-3.5 text-sm font-black text-white shadow-lg shadow-orange-500/25 cursor-pointer disabled:opacity-50"
            >
              {authSubmitting
                ? "Verifying..."
                : needsInitialSetup
                ? "Create Owner Account & Enter Dashboard"
                : "Sign In Securely"}
            </button>

            <div className="text-center pt-2">
              <Link
                href="/"
                className="text-xs font-semibold text-stone-400 hover:text-orange-400"
              >
                ← Back to Customer Website
              </Link>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const unreadAdminNotifs = notifications.filter((n) => !n.isRead).length;

  const hasActiveOrderFilter = Boolean(
    orderSearch.trim() ||
      orderStatusFilter !== "ALL" ||
      orderDateFrom ||
      orderDateTo
  );

  const navItems: {
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: "overview", label: "Overview & Sales", icon: LayoutDashboard },
    {
      id: "orders",
      label: "Live Orders",
      icon: ShoppingBag,
      badge: overviewCards?.pendingOrders || 0,
    },
    { id: "catalog", label: "Products & Categories", icon: UtensilsCrossed },
    { id: "banners", label: "Banners & Video Ads", icon: ImageIcon },
    { id: "coupons", label: "Coupons & Offers", icon: Tag },
    { id: "customers", label: "Customers CRM", icon: Users },
    { id: "analytics", label: "Visitor Analytics", icon: BarChart3 },
    { id: "delivery", label: "Delivery & Riders", icon: Bike },
    { id: "settings", label: "Website Settings", icon: Settings },
  ];

  const maxDailyRev = Math.max(
    1,
    ...(chartsData?.dailySales.map((d) => d.revenue) || [1])
  );

  return (
    <div className="min-h-screen flex bg-stone-100 dark:bg-stone-950 text-stone-900 dark:text-stone-100">
      {/* Desktop & Mobile Drawer Sidebar */}
      {mobileSidebarOpen && (
        <div
          onClick={() => setMobileSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 shrink-0 bg-stone-950 text-stone-200 border-r border-stone-800 flex flex-col transition-transform duration-200 ${
          mobileSidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="p-4 border-b border-stone-800 flex items-center justify-between">
          <div className="text-white">
            <VfcLogo
              logoUrl={settings?.logoUrl}
              businessName="VFC Admin"
              tagline={`${admin.name} (${admin.role})`}
            />
          </div>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className="lg:hidden text-stone-400"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveSection(item.id);
                  setMobileSidebarOpen(false);
                }}
                className={`w-full flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-extrabold transition cursor-pointer ${
                  active
                    ? "bg-orange-600 text-white shadow-md shadow-orange-600/25"
                    : "text-stone-400 hover:bg-stone-900 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-black text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-stone-800 space-y-2">
          <Link
            href="/"
            className="flex items-center justify-between rounded-xl bg-stone-900 hover:bg-stone-800 px-3.5 py-2.5 text-xs font-bold text-stone-300"
          >
            <span>View Customer Site</span>
            <ExternalLink className="h-3.5 w-3.5 text-orange-400" />
          </Link>
          <button
            type="button"
            onClick={async () => {
              await fetch("/api/admin/auth", { method: "DELETE" });
              clearToken(ADMIN_TOKEN_STORAGE_KEY);
              setAdmin(null);
            }}
            className="w-full flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold text-red-400 hover:bg-red-950/40 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <OfflineBanner />

        {/* Sticky Admin Topbar */}
        <header className="sticky top-0 z-30 border-b border-stone-200 dark:border-stone-800 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden rounded-xl border border-stone-200 dark:border-stone-700 p-2 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-sm sm:text-base font-black">
                {navItems.find((n) => n.id === activeSection)?.label}
              </h1>
              <p className="text-[11px] text-stone-500 hidden sm:block">
                {settings?.businessName || "VFC – Vivek Food Centre"} • Real-Time Live Sync
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Prominent Live Orders shortcut (works on mobile where the sidebar is hidden) */}
            <button
              type="button"
              onClick={() => setActiveSection("orders")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition cursor-pointer ${
                activeSection === "orders"
                  ? "bg-orange-600 text-white"
                  : "bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-orange-100"
              }`}
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Live Orders</span>
              <span className="sm:hidden">Orders</span>
              {(overviewCards?.pendingOrders || 0) > 0 && (
                <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-black text-white">
                  {overviewCards?.pendingOrders}
                </span>
              )}
            </button>

            <Link
              href="/"
              className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-xs font-bold hover:border-orange-400 transition"
            >
              <span>Customer Site</span>
              <ExternalLink className="h-3.5 w-3.5 text-orange-500" />
            </Link>

            {/* 1-Click Emergency CLOSE ORDERS Button */}
            <button
              type="button"
              onClick={toggleEmergencyCloseOrders}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-black transition cursor-pointer ${
                settings?.emergencyCloseOrders
                  ? "bg-red-600 text-white animate-pulse"
                  : "bg-stone-100 dark:bg-stone-800 text-red-600 hover:bg-red-50"
              }`}
            >
              <AlertOctagon className="h-4 w-4" />
              <span className="hidden sm:inline">
                {settings?.emergencyCloseOrders ? "ORDERS CLOSED (TAP TO OPEN)" : "CLOSE ORDERS"}
              </span>
            </button>

            {/* Sound Chime Toggle */}
            <button
              type="button"
              onClick={toggleSoundNotifications}
              title="Toggle New-Order Sound Alert"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 dark:border-stone-700 cursor-pointer"
            >
              {admin.soundNotifications ? (
                <Volume2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <VolumeX className="h-4 w-4 text-stone-400" />
              )}
            </button>

            {/* Admin Notifications Bell */}
            <button
              type="button"
              onClick={() => {
                setShowNotifPanel((v) => !v);
                if (unreadAdminNotifs > 0) {
                  fetch("/api/admin/settings", {
                    method: "PATCH",
                    headers: withSessionHeaders(ADMIN_TOKEN_STORAGE_KEY, {
                      "Content-Type": "application/json",
                    }),
                    body: JSON.stringify({ action: "mark_notifications_read" }),
                  }).then(() => loadOverview());
                }
              }}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 dark:border-stone-700 cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {unreadAdminNotifs > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-black text-white">
                  {unreadAdminNotifs}
                </span>
              )}
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleDarkMode}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 dark:border-stone-700 cursor-pointer"
            >
              {darkMode ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        {/* Admin Notifications Drawer */}
        {showNotifPanel && (
          <div className="fixed right-4 top-16 z-50 w-80 sm:w-96 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2">
              <h4 className="text-sm font-black">Live Business Alerts</h4>
              <button
                type="button"
                onClick={() => setShowNotifPanel(false)}
                className="text-stone-400 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {notifications.length === 0 ? (
              <p className="text-xs text-stone-500 py-3">
                No alerts yet. New orders, cancellations, low stock & customer signups appear here live!
              </p>
            ) : (
              <div className="max-h-80 overflow-y-auto space-y-2">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl bg-stone-50 dark:bg-stone-800/70 p-3 text-xs space-y-1"
                  >
                    <p className="font-bold">{n.title}</p>
                    <p className="text-stone-600 dark:text-stone-300">{n.message}</p>
                    <p className="text-[10px] text-stone-400">
                      {new Date(n.createdAt).toLocaleString("en-IN", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Section Body */}
        <main className="flex-1 p-4 sm:p-6 space-y-6 overflow-x-hidden">
          {dashboardError && (
            <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
              <span className="font-semibold">{dashboardError}</span>
              <button
                type="button"
                onClick={() => setDashboardRetryKey((key) => key + 1)}
                className="shrink-0 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-black text-white hover:bg-amber-500"
              >
                Retry Dashboard Data
              </button>
            </div>
          )}

          {activeSection === "overview" && (
            <div className="space-y-6">
              {/* Date Range Filters */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: "today", label: "Today" },
                    { id: "7d", label: "Last 7 Days" },
                    { id: "30d", label: "Last 30 Days" },
                    { id: "all", label: "All Time" },
                  ].map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setDateRange(r.id);
                        setCustomFrom("");
                        setCustomTo("");
                      }}
                      className={`rounded-xl px-3.5 py-2 text-xs font-extrabold cursor-pointer ${
                        dateRange === r.id && !customFrom
                          ? "bg-orange-600 text-white"
                          : "bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800"
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <input
                    type="date"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-2.5 py-1.5"
                  />
                  <span>to</span>
                  <input
                    type="date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-2.5 py-1.5"
                  />
                </div>
              </div>

              {/* All 10 Required Overview KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                {[
                  {
                    label: "Total Orders",
                    value: overviewCards?.totalOrders ?? 0,
                    accent: "text-stone-900 dark:text-white",
                  },
                  {
                    label: "Today's Orders",
                    value: overviewCards?.todaysOrders ?? 0,
                    accent: "text-orange-600",
                  },
                  {
                    label: "Pending Orders",
                    value: overviewCards?.pendingOrders ?? 0,
                    accent: "text-amber-600",
                  },
                  {
                    label: "Completed Orders",
                    value: overviewCards?.completedOrders ?? 0,
                    accent: "text-emerald-600",
                  },
                  {
                    label: "Cancelled Orders",
                    value: overviewCards?.cancelledOrders ?? 0,
                    accent: "text-red-600",
                  },
                  {
                    label: "Today's Revenue",
                    value: `₹${(overviewCards?.todaysRevenue ?? 0).toFixed(0)}`,
                    accent: "text-emerald-600",
                  },
                  {
                    label: "Total Revenue",
                    value: `₹${(overviewCards?.totalRevenue ?? 0).toFixed(0)}`,
                    accent: "text-orange-600",
                  },
                  {
                    label: "Customers",
                    value: overviewCards?.totalCustomers ?? 0,
                    accent: "text-stone-900 dark:text-white",
                  },
                  {
                    label: "Products",
                    value: overviewCards?.totalProducts ?? 0,
                    accent: "text-stone-900 dark:text-white",
                  },
                  {
                    label: "Active Coupons",
                    value: overviewCards?.activeCoupons ?? 0,
                    accent: "text-orange-600",
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-4 shadow-xs"
                  >
                    <p className="text-[11px] font-bold text-stone-500">{kpi.label}</p>
                    <p className={`mt-1.5 text-2xl font-black ${kpi.accent}`}>{kpi.value}</p>
                  </div>
                ))}
              </div>

              {/* New Order Alert Banner */}
              {newOrderAlert && (
                <div className="rounded-2xl border border-orange-300 dark:border-orange-800 bg-orange-50 dark:bg-orange-950/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span className="text-xs font-black text-orange-900 dark:text-orange-200 flex items-center gap-2">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full rounded-full bg-orange-500 animate-ping" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-orange-600" />
                    </span>
                    New order received — #{newOrderAlert}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSection("orders");
                        setNewOrderAlert(null);
                      }}
                      className="rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-black text-white hover:bg-orange-500"
                    >
                      View Order Now
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewOrderAlert(null)}
                      className="rounded-xl bg-stone-200 dark:bg-stone-800 px-3 py-2 text-xs font-bold"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              {/* Recent Live Orders — always visible without switching sections */}
              <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="h-4 w-4 text-orange-500" />
                    <h3 className="text-sm font-black">Latest Orders</h3>
                    <span className="rounded-full bg-stone-100 dark:bg-stone-800 px-2 py-0.5 text-[10px] font-black">
                      {ordersList.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSection("orders")}
                    className="text-xs font-extrabold text-orange-600 hover:underline cursor-pointer"
                  >
                    Open Live Orders →
                  </button>
                </div>

                {ordersList.length === 0 ? (
                  <p className="text-xs text-stone-500 py-4 text-center">
                    No orders yet. New customer orders appear here instantly.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {ordersList.slice(0, 4).map((ord) => (
                      <button
                        key={ord.id}
                        type="button"
                        onClick={() => {
                          setActiveSection("orders");
                          setSelectedOrder(ord);
                        }}
                        className="w-full flex items-center gap-3 rounded-2xl border border-stone-200 dark:border-stone-800 p-3 text-left hover:border-orange-400 transition cursor-pointer"
                      >
                        <img
                          src={ord.items?.[0]?.productImage || "/images/foods/poha.jpg"}
                          alt={ord.orderNumber}
                          className="h-11 w-11 rounded-xl object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-black text-orange-600">
                              #{ord.orderNumber}
                            </span>
                            <span className="rounded-full bg-orange-100 dark:bg-orange-950/60 px-2 py-0.5 text-[10px] font-extrabold text-orange-800 dark:text-orange-300">
                              {ord.status}
                            </span>
                          </div>
                          <p className="text-xs font-bold truncate mt-0.5">
                            {ord.customerName} • {(ord.items || [])
                              .map((i) => `${i.productName} × ${i.quantity}`)
                              .join(", ")}
                          </p>
                        </div>
                        <span className="text-sm font-black shrink-0">
                          ₹{ord.totalAmount}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Sales, Monthly Revenue & Popular Products Analytics Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-black">
                      Daily Revenue & Order Volume ({dateRange === "30d" ? "30 Days" : "7 Days"})
                    </h3>
                  </div>
                  <div className="flex items-end gap-2 h-48 pt-6 overflow-x-auto">
                    {(chartsData?.dailySales || []).map((pt) => (
                      <div
                        key={pt.date}
                        className="flex-1 min-w-[34px] flex flex-col items-center justify-end h-full gap-1.5"
                      >
                        <span className="text-[10px] font-bold text-stone-500">
                          {pt.revenue > 0 ? `₹${pt.revenue}` : ""}
                        </span>
                        <div
                          title={`${pt.date}: ₹${pt.revenue} (${pt.orders} orders)`}
                          className="w-full max-w-[28px] rounded-t-lg bg-gradient-to-t from-orange-600 to-amber-400 transition-all"
                          style={{
                            height: `${Math.max(5, (pt.revenue / maxDailyRev) * 100)}%`,
                          }}
                        />
                        <span className="text-[10px] font-bold text-stone-500 truncate">
                          {pt.date}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Popular Products & Order Status Stats */}
                <div className="space-y-4">
                  <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 space-y-3">
                    <h3 className="text-sm font-black">Top Selling Dishes</h3>
                    {!chartsData?.popularProducts ||
                    chartsData.popularProducts.length === 0 ? (
                      <p className="text-xs text-stone-500">
                        Top-selling dishes rank automatically once orders are placed.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {chartsData.popularProducts.map((item) => (
                          <div
                            key={item.name}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <img
                                src={item.image}
                                alt={item.name}
                                className="h-8 w-8 rounded-lg object-cover shrink-0"
                              />
                              <span className="font-bold truncate">{item.name}</span>
                            </div>
                            <span className="font-black text-orange-600 shrink-0">
                              {item.quantitySold} sold (₹{item.revenue})
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 space-y-3">
                    <h3 className="text-sm font-black">Monthly Sales Summary</h3>
                    <div className="space-y-2 text-xs">
                      {(chartsData?.monthlySales || []).map((m) => (
                        <div key={m.month} className="flex justify-between">
                          <span className="text-stone-500 font-semibold">{m.month}</span>
                          <span className="font-bold">
                            {m.orders} orders •{" "}
                            <strong className="text-orange-600">₹{m.revenue}</strong>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeSection === "orders" && (
            <div className="space-y-5">
              {/* Order Search & Filters */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 w-full sm:w-80">
                  <Search className="h-4 w-4 text-orange-500 mr-2 shrink-0" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search Order ID, Customer Name, Mobile..."
                    className="w-full bg-transparent text-xs focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    value={orderStatusFilter}
                    onChange={(e) => setOrderStatusFilter(e.target.value)}
                    className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 font-bold"
                  >
                    <option value="ALL">All Statuses</option>
                    {ORDER_STATUS_FLOW.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                    <option value="Rejected">Rejected</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>

                  <input
                    type="date"
                    value={orderDateFrom}
                    onChange={(e) => setOrderDateFrom(e.target.value)}
                    className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-2.5 py-1.5"
                  />
                  <input
                    type="date"
                    value={orderDateTo}
                    onChange={(e) => setOrderDateTo(e.target.value)}
                    className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-2.5 py-1.5"
                  />
                </div>
              </div>

              {ordersList.length === 0 ? (
                <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-12 text-center">
                  <ShoppingBag className="h-10 w-10 text-orange-500 mx-auto mb-2" />
                  {hasActiveOrderFilter ? (
                    <>
                      <p className="text-sm font-black">No Orders Match Your Filters</p>
                      <p className="text-xs text-stone-500 mt-1 max-w-sm mx-auto">
                        Your current search / status / date filter is hiding the results. Clear the filters to see every order.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setOrderSearch("");
                          setOrderStatusFilter("ALL");
                          setOrderDateFrom("");
                          setOrderDateTo("");
                        }}
                        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-orange-600 hover:bg-orange-700 px-5 py-2.5 text-xs font-extrabold text-white cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Clear All Filters
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-black">No Orders Yet</p>
                      <p className="text-xs text-stone-500 mt-1 max-w-sm mx-auto">
                        Keep this screen open — the moment a customer places an order it appears here automatically with a sound notification.
                      </p>
                    </>
                  )}
                </div>
              ) : (
                <div className="space-y-3.5">
                  {ordersList.map((ord) => {
                    const waPhone =
                      ord.customerMobile.length === 10
                        ? `91${ord.customerMobile}`
                        : ord.customerMobile;
                    const waMsg = encodeURIComponent(
                      `Hello ${ord.customerName}, update from ${
                        settings?.businessName || "VFC – Vivek Food Centre"
                      } regarding Order #${ord.orderNumber} (₹${ord.totalAmount}): Your status is "${
                        ord.status
                      }".`
                    );

                    return (
                      <div
                        key={ord.id}
                        className="rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-4 sm:p-5 shadow-xs space-y-3.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-black text-orange-600">
                                #{ord.orderNumber}
                              </span>
                              <span className="rounded-full bg-orange-100 dark:bg-orange-950/60 px-2.5 py-0.5 text-xs font-extrabold text-orange-800 dark:text-orange-300">
                                {ord.status}
                              </span>
                              <span className="rounded-full bg-stone-100 dark:bg-stone-800 px-2.5 py-0.5 text-[11px] font-bold">
                                {ord.paymentMethod} • {ord.paymentStatus}
                              </span>
                              {ord.verificationPhotoUrl && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                  <Camera className="h-3 w-3" />
                                  Photo Verified
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-sm font-extrabold">
                              {ord.customerName} • +91 {ord.customerMobile}
                            </p>
                            <p className="text-xs text-stone-500">
                              {ord.deliveryAddress}, {ord.villageArea} ({ord.pinCode})
                              {ord.landmark ? ` • Landmark: ${ord.landmark}` : ""}
                            </p>
                          </div>

                          <div className="text-right">
                            <p className="text-lg font-black text-orange-600">
                              ₹{ord.totalAmount.toFixed(2)}
                            </p>
                            <p className="text-[11px] text-stone-500">
                              {new Date(ord.createdAt).toLocaleString("en-IN", {
                                dateStyle: "medium",
                                timeStyle: "short",
                              })}
                            </p>
                          </div>
                        </div>

                        {/* Items Summary */}
                        <div className="rounded-xl bg-stone-50 dark:bg-stone-800/50 p-3 text-xs space-y-1">
                          {(ord.items || []).map((i) => (
                            <div key={i.id} className="flex justify-between">
                              <span className="font-semibold">
                                {i.productName} × {i.quantity}
                                {i.specialInstructions
                                  ? ` (${i.specialInstructions})`
                                  : ""}
                              </span>
                              <span className="font-bold">₹{i.lineTotal}</span>
                            </div>
                          ))}
                        </div>

                        {/* Quick Status Pipeline + Actions */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex flex-wrap gap-1.5">
                            {ORDER_STATUS_FLOW.map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => updateOrderStatus(ord.id, st)}
                                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition cursor-pointer ${
                                  ord.status === st
                                    ? "bg-orange-600 text-white"
                                    : "bg-stone-100 dark:bg-stone-800 hover:bg-orange-100 dark:hover:bg-stone-700"
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <a
                              href={`tel:+91${ord.customerMobile}`}
                              className="inline-flex items-center gap-1 rounded-xl bg-stone-900 dark:bg-stone-700 px-3 py-1.5 font-bold text-white"
                            >
                              <Phone className="h-3.5 w-3.5" /> Call
                            </a>
                            <a
                              href={`https://wa.me/${waPhone}?text=${waMsg}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 font-bold text-white"
                            >
                              <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                            </a>
                            <button
                              type="button"
                              onClick={() => setSelectedOrder(ord)}
                              className="rounded-xl border border-orange-500 px-3 py-1.5 font-extrabold text-orange-600 cursor-pointer"
                            >
                              Full Details / Photo / Invoice
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeSection === "catalog" && (
            <AdminProductsAndCategories
              products={products}
              categories={categories}
              onRefresh={loadAllAdminData}
              onNotify={notify}
            />
          )}

          {activeSection === "banners" && (
            <AdminBannersManager
              banners={banners}
              onRefresh={loadAllAdminData}
              onNotify={notify}
            />
          )}

          {activeSection === "coupons" && (
            <AdminCouponsManager
              coupons={coupons}
              onRefresh={loadAllAdminData}
              onNotify={notify}
            />
          )}

          {activeSection === "customers" && (
            <AdminCustomersModule
              businessName={settings?.businessName || "VFC – Vivek Food Centre"}
            />
          )}

          {activeSection === "analytics" && (
            <AdminVisitorAnalyticsModule analytics={visitorAnalytics} />
          )}

          {activeSection === "delivery" && (
            <AdminDeliveryModule
              settings={settings}
              areas={deliveryAreas}
              staff={deliveryStaff}
              onRefresh={loadAllAdminData}
              onNotify={notify}
            />
          )}

          {activeSection === "settings" && (
            <AdminWebsiteSettingsModule
              settings={settings}
              adminRole={admin.role}
              adminEmail={admin.email}
              staffList={staffList}
              onRefresh={() => {
                loadAllAdminData();
                checkAuth();
              }}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Complete Authorized Admin Order Detail Modal (Verification Photo, Rider Assignment, Reject/Cancel, Invoice) */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between border-b border-stone-200 dark:border-stone-800 pb-4">
              <div>
                <h3 className="text-xl font-black">
                  Order #{selectedOrder.orderNumber}
                </h3>
                <p className="text-xs text-stone-500">
                  {selectedOrder.customerName} (+91 {selectedOrder.customerMobile})
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedOrder(null);
                  setShowRejectBox(false);
                }}
                className="rounded-full bg-stone-100 dark:bg-stone-800 p-2 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Authorized Admin Verification Photo Viewer */}
            {selectedOrder.verificationPhotoUrl && (
              <div className="rounded-2xl border border-emerald-300 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/30 p-4 space-y-2">
                <p className="text-xs font-black text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4" />
                  Authorized Admin View: Customer Checkout Verification Photo
                </p>
                <img
                  src={`${selectedOrder.verificationPhotoUrl}${
                    typeof window !== "undefined" &&
                    sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY)
                      ? `?token=${encodeURIComponent(
                          sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) || ""
                        )}`
                      : ""
                  }`}
                  alt="Customer verification"
                  className="h-44 rounded-xl object-cover border border-emerald-400"
                />
              </div>
            )}

            {/* Payment & Delivery Rider Assignment */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Payment Status</label>
                <select
                  value={selectedOrder.paymentStatus}
                  onChange={(e) =>
                    updateOrderExtra(selectedOrder.id, {
                      paymentStatus: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 font-bold"
                >
                  <option value="Pending">Pending</option>
                  <option value="Paid">Paid</option>
                  <option value="Refunded">Refunded</option>
                  <option value="Failed">Failed</option>
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">Assign Delivery Rider</label>
                <select
                  value={selectedOrder.deliveryStaffId || ""}
                  onChange={(e) =>
                    updateOrderExtra(selectedOrder.id, {
                      deliveryStaffId: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 font-bold"
                >
                  <option value="">Unassigned</option>
                  {deliveryStaff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.mobile})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Items & Totals */}
            <div className="rounded-2xl border border-stone-200 dark:border-stone-800 divide-y divide-stone-200 dark:divide-stone-800 text-xs">
              {(selectedOrder.items || []).map((item) => (
                <div key={item.id} className="p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <VegBadge isVeg={item.isVeg} />
                    <span className="font-bold">
                      {item.productName} × {item.quantity}
                    </span>
                  </div>
                  <span className="font-bold">₹{item.lineTotal}</span>
                </div>
              ))}
              <div className="p-3 flex justify-between text-sm font-black">
                <span>Total Amount</span>
                <span className="text-orange-600">₹{selectedOrder.totalAmount}</span>
              </div>
            </div>

            {/* Complete Status History */}
            {selectedOrder.history && selectedOrder.history.length > 0 && (
              <div className="space-y-1.5 text-xs">
                <h4 className="font-black">Order Timeline History</h4>
                {selectedOrder.history.map((h) => (
                  <div
                    key={h.id}
                    className="flex justify-between text-stone-500 border-b border-stone-100 dark:border-stone-800 py-1"
                  >
                    <span>
                      <strong>{h.status}</strong> {h.note ? `— ${h.note}` : ""}
                    </span>
                    <span>
                      {new Date(h.createdAt).toLocaleTimeString("en-IN", {
                        timeStyle: "short",
                      })}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Invoice, Accept, Reject with Reason, Cancel */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => printOrderInvoice(selectedOrder, settings)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 dark:bg-stone-800 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" /> Print Invoice
                </button>
                <button
                  type="button"
                  onClick={() => downloadOrderInvoice(selectedOrder, settings)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 dark:border-stone-700 px-3.5 py-2 text-xs font-bold cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
              </div>

              <div className="flex gap-2">
                {selectedOrder.status === "Order Placed" && (
                  <button
                    type="button"
                    onClick={() => updateOrderStatus(selectedOrder.id, "Order Accepted")}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Accept Order
                  </button>
                )}
                {selectedOrder.status !== "Rejected" &&
                  selectedOrder.status !== "Cancelled" &&
                  selectedOrder.status !== "Delivered" && (
                    <button
                      type="button"
                      onClick={() => setShowRejectBox((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-xl bg-red-100 text-red-700 px-3.5 py-2 text-xs font-bold cursor-pointer"
                    >
                      <Ban className="h-3.5 w-3.5" /> Reject / Cancel
                    </button>
                  )}
              </div>
            </div>

            {showRejectBox && (
              <div className="rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 p-4 space-y-2.5">
                <input
                  type="text"
                  value={rejectReasonInput}
                  onChange={(e) => setRejectReasonInput(e.target.value)}
                  placeholder="Enter rejection or cancellation reason for customer..."
                  className="w-full rounded-xl border border-red-300 bg-white dark:bg-stone-900 px-3 py-2 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateOrderStatus(
                        selectedOrder.id,
                        "Rejected",
                        rejectReasonInput || "Item unavailable in kitchen"
                      )
                    }
                    className="rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Reject Order
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateOrderStatus(
                        selectedOrder.id,
                        "Cancelled",
                        rejectReasonInput || "Cancelled by admin"
                      )
                    }
                    className="rounded-xl bg-stone-800 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Cancel Order
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Real-Time Admin Toast */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 rounded-2xl bg-stone-900 dark:bg-orange-600 text-white px-4 py-3 text-xs font-extrabold shadow-2xl border border-orange-500/40 max-w-sm">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
