"use client";

import React, { useEffect, useState } from "react";
import {
  Search,
  Phone,
  MessageCircle,
  Users,
  Eye,
  Bike,
  MapPin,
  Plus,
  Trash2,
  ShieldCheck,
  AlertOctagon,
  Upload,
  Lock,
  Server,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type {
  DeliveryArea,
  DeliveryStaffMember,
  StoreSettings,
} from "@/types/vfc";

interface CustomerRow {
  id: string;
  userId: number | null;
  name: string;
  mobile: string;
  email: string | null;
  isRegistered: boolean;
  registeredAt: string | null;
  totalOrders: number;
  totalSpending: number;
  lastOrderDate: string | null;
  orders: {
    id: number;
    orderNumber: string;
    totalAmount: number;
    status: string;
    createdAt: string;
  }[];
}

export function AdminCustomersModule({ businessName }: { businessName: string }) {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      fetch(`/api/admin/customers?search=${encodeURIComponent(search)}`)
        .then((r) => r.json())
        .then((d) => setCustomers(d.customers || []))
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 220);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">Customer Directory & Order History</h2>
          <p className="text-xs text-stone-500">
            Private customer records — call or WhatsApp directly with 1 tap
          </p>
        </div>
        <div className="flex items-center rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 w-full sm:w-72">
          <Search className="h-4 w-4 text-orange-500 mr-2 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or mobile..."
            className="w-full bg-transparent text-xs focus:outline-none"
          />
        </div>
      </div>

      {loading ? (
        <p className="text-xs text-stone-500">Loading customer records...</p>
      ) : customers.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-10 text-center">
          <Users className="h-10 w-10 text-orange-500 mx-auto mb-2" />
          <p className="text-sm font-bold">No customers recorded yet</p>
          <p className="text-xs text-stone-500 mt-1">
            Real customers appear here automatically as soon as they register via OTP or place an order.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {customers.map((c) => {
            const waNumber = c.mobile.length === 10 ? `91${c.mobile}` : c.mobile;
            const waText = encodeURIComponent(
              `Hello ${c.name}, greetings from ${businessName}! Regarding your order with us:`
            );

            return (
              <div
                key={c.id}
                className="rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-4 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-black">{c.name}</h4>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          c.isRegistered
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-400"
                        }`}
                      >
                        {c.isRegistered ? "OTP Verified Account" : "Guest Order"}
                      </span>
                    </div>
                    <p className="text-xs text-stone-500">
                      Mobile: <strong>+91 {c.mobile}</strong>
                      {c.registeredAt
                        ? ` • Joined ${new Date(c.registeredAt).toLocaleDateString("en-IN")}`
                        : ""}
                    </p>
                    <p className="text-xs text-stone-600 dark:text-stone-300">
                      Orders: <strong>{c.totalOrders}</strong> • Total Spent:{" "}
                      <strong className="text-orange-600">₹{c.totalSpending.toFixed(2)}</strong>
                      {c.lastOrderDate
                        ? ` • Last Order: ${new Date(c.lastOrderDate).toLocaleDateString(
                            "en-IN"
                          )}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <a
                      href={`tel:+91${c.mobile}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 dark:bg-stone-800 hover:bg-stone-700 px-3.5 py-2 text-xs font-bold text-white"
                    >
                      <Phone className="h-3.5 w-3.5 text-orange-400" />
                      CALL CUSTOMER
                    </a>
                    <a
                      href={`https://wa.me/${waNumber}?text=${waText}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>
                    {c.orders.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(expandedId === c.id ? null : c.id)
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-stone-300 dark:border-stone-700 px-3 py-2 text-xs font-bold cursor-pointer"
                      >
                        History
                        {expandedId === c.id ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {expandedId === c.id && c.orders.length > 0 && (
                  <div className="border-t border-stone-200 dark:border-stone-800 pt-3 space-y-1.5 text-xs">
                    {c.orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="flex items-center justify-between rounded-xl bg-stone-50 dark:bg-stone-800/50 px-3 py-2"
                      >
                        <span className="font-bold text-orange-600">#{ord.orderNumber}</span>
                        <span>
                          {new Date(ord.createdAt).toLocaleString("en-IN", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}
                        </span>
                        <span className="font-bold">{ord.status}</span>
                        <span className="font-black">₹{ord.totalAmount}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AdminVisitorAnalyticsModule({
  analytics,
}: {
  analytics: {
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
  } | null;
}) {
  if (!analytics) return null;

  const maxViews = Math.max(
    1,
    ...analytics.trends.map((t) => Math.max(t.pageViews, t.visitors))
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-black">Privacy-Conscious Visitor Analytics</h2>
        <p className="text-xs text-stone-500">
          Anonymous SHA-256 visitor tokens — page refreshes within 15 minutes are deduplicated automatically.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
        {[
          { label: "Unique Visitors", value: analytics.totalUniqueVisitors },
          { label: "Today's Visitors", value: analytics.todayVisitors },
          { label: "Weekly Visitors", value: analytics.weeklyVisitors },
          { label: "Monthly Visitors", value: analytics.monthlyVisitors },
          { label: "Total Page Views", value: analytics.totalPageViews },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-4"
          >
            <p className="text-[11px] font-bold text-stone-500">{card.label}</p>
            <p className="mt-1 text-2xl font-black text-orange-600">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Visitor & Pageview Trend Chart */}
        <div className="lg:col-span-2 rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 space-y-4">
          <h3 className="text-sm font-black flex items-center gap-2">
            <Eye className="h-4 w-4 text-orange-500" />
            7-Day Visitor & Page View Trend
          </h3>
          <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4">
            {analytics.trends.map((day) => (
              <div key={day.date} className="flex flex-col items-center gap-1.5 h-full justify-end">
                <div className="w-full flex items-end justify-center gap-1 h-32">
                  <div
                    title={`${day.visitors} unique visitors`}
                    className="w-3 rounded-t-md bg-orange-600 transition-all"
                    style={{
                      height: `${Math.max(6, (day.visitors / maxViews) * 100)}%`,
                    }}
                  />
                  <div
                    title={`${day.pageViews} page views`}
                    className="w-3 rounded-t-md bg-amber-400 transition-all"
                    style={{
                      height: `${Math.max(6, (day.pageViews / maxViews) * 100)}%`,
                    }}
                  />
                </div>
                <span className="text-[10px] font-bold text-stone-500">{day.date}</span>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-orange-600" /> Unique Visitors
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Page Views
            </span>
          </div>
        </div>

        {/* Visitor Segmentation & Popular Pages */}
        <div className="space-y-4">
          <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 space-y-3">
            <h3 className="text-sm font-black">Audience Breakdown</h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span>Customers Who Ordered</span>
                <strong className="text-emerald-600">
                  {analytics.segmentation.orderingVisitors}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Registered Account Visitors</span>
                <strong className="text-orange-600">
                  {analytics.segmentation.registeredVisitors}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Anonymous Visitors</span>
                <strong>{analytics.segmentation.anonymousVisitors}</strong>
              </div>
            </div>
          </div>

          <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 space-y-3">
            <h3 className="text-sm font-black">Popular Pages</h3>
            {analytics.popularPages.length === 0 ? (
              <p className="text-xs text-stone-500">No page views logged yet.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {analytics.popularPages.map((pg) => (
                  <div key={pg.path} className="flex justify-between">
                    <span className="font-mono text-stone-600 dark:text-stone-300">
                      {pg.path}
                    </span>
                    <span className="font-black text-orange-600">{pg.views} views</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminDeliveryModule({
  settings,
  areas,
  staff,
  onRefresh,
  onNotify,
}: {
  settings: StoreSettings | null;
  areas: DeliveryArea[];
  staff: DeliveryStaffMember[];
  onRefresh: () => void;
  onNotify: (msg: string) => void;
}) {
  const [charge, setCharge] = useState(settings?.deliveryCharge ?? 25);
  const [freeThresh, setFreeThresh] = useState(settings?.freeDeliveryThreshold ?? 249);
  const [minOrder, setMinOrder] = useState(settings?.minimumOrderAmount ?? 79);
  const [eta, setEta] = useState(settings?.estimatedDeliveryMinutes ?? 28);
  const [openTime, setOpenTime] = useState(settings?.openingTime ?? "07:00");
  const [closeTime, setCloseTime] = useState(settings?.closingTime ?? "23:00");
  const [deliveryAvail, setDeliveryAvail] = useState(
    settings?.deliveryAvailable ?? true
  );
  const [tempClose, setTempClose] = useState(settings?.temporaryClosure ?? false);

  // Area form
  const [areaName, setAreaName] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [feeOverride, setFeeOverride] = useState("");
  const [areaEta, setAreaEta] = useState(25);

  // Staff form
  const [staffName, setStaffName] = useState("");
  const [staffMobile, setStaffMobile] = useState("");
  const [vehicleInfo, setVehicleInfo] = useState("");

  useEffect(() => {
    if (!settings) return;
    setCharge(settings.deliveryCharge);
    setFreeThresh(settings.freeDeliveryThreshold);
    setMinOrder(settings.minimumOrderAmount);
    setEta(settings.estimatedDeliveryMinutes);
    setOpenTime(settings.openingTime);
    setCloseTime(settings.closingTime);
    setDeliveryAvail(settings.deliveryAvailable);
    setTempClose(settings.temporaryClosure);
  }, [settings]);

  const saveDeliveryRules = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deliveryCharge: charge,
        freeDeliveryThreshold: freeThresh,
        minimumOrderAmount: minOrder,
        estimatedDeliveryMinutes: eta,
        openingTime: openTime,
        closingTime: closeTime,
        deliveryAvailable: deliveryAvail,
        temporaryClosure: tempClose,
      }),
    });
    if (res.ok) {
      onRefresh();
      onNotify("Delivery charges, hours & thresholds updated!");
    }
  };

  const addArea = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/delivery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "area",
        areaName,
        pinCode,
        deliveryFeeOverride: feeOverride === "" ? null : Number(feeOverride),
        estimatedMinutes: areaEta,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      alert(d.error || "Could not add area");
      return;
    }
    setAreaName("");
    setPinCode("");
    setFeeOverride("");
    onRefresh();
    onNotify("Delivery area added!");
  };

  const addStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/delivery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "staff",
        name: staffName,
        mobile: staffMobile,
        vehicleInfo,
      }),
    });
    if (res.ok) {
      setStaffName("");
      setStaffMobile("");
      setVehicleInfo("");
      onRefresh();
      onNotify("Delivery partner added!");
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={saveDeliveryRules}
        className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 sm:p-6 space-y-4"
      >
        <h3 className="text-base font-black">
          Store Hours, Minimum Order & Delivery Fee Configuration
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          <div>
            <label className="block font-bold mb-1">Base Delivery Fee (₹)</label>
            <input
              type="number"
              value={charge}
              onChange={(e) => setCharge(Number(e.target.value))}
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Free Delivery Above (₹)</label>
            <input
              type="number"
              value={freeThresh}
              onChange={(e) => setFreeThresh(Number(e.target.value))}
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Minimum Order (₹)</label>
            <input
              type="number"
              value={minOrder}
              onChange={(e) => setMinOrder(Number(e.target.value))}
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Est. Delivery (Mins)</label>
            <input
              type="number"
              value={eta}
              onChange={(e) => setEta(Number(e.target.value))}
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Opening Time</label>
            <input
              type="time"
              value={openTime}
              onChange={(e) => setOpenTime(e.target.value)}
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Closing Time</label>
            <input
              type="time"
              value={closeTime}
              onChange={(e) => setCloseTime(e.target.value)}
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <div className="flex flex-wrap gap-5 text-xs font-bold">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={deliveryAvail}
                onChange={(e) => setDeliveryAvail(e.target.checked)}
                className="h-4 w-4 accent-orange-600"
              />
              Home Delivery Enabled
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer text-amber-600">
              <input
                type="checkbox"
                checked={tempClose}
                onChange={(e) => setTempClose(e.target.checked)}
                className="h-4 w-4 accent-amber-600"
              />
              Temporary Store Closure
            </label>
          </div>
          <button
            type="submit"
            className="rounded-xl bg-orange-600 hover:bg-orange-700 px-5 py-2.5 text-xs font-extrabold text-white cursor-pointer"
          >
            Save Delivery Configuration
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Serviceable Delivery Areas */}
        <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 space-y-4">
          <h3 className="text-base font-black flex items-center gap-2">
            <MapPin className="h-4 w-4 text-orange-500" />
            Delivery Areas & PIN Codes ({areas.length})
          </h3>
          <form onSubmit={addArea} className="grid grid-cols-2 gap-2 text-xs">
            <input
              type="text"
              required
              value={areaName}
              onChange={(e) => setAreaName(e.target.value)}
              placeholder="Village / Area Name"
              className="rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
            />
            <input
              type="text"
              required
              maxLength={6}
              value={pinCode}
              onChange={(e) => setPinCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="6-Digit PIN Code"
              className="rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
            />
            <input
              type="number"
              value={feeOverride}
              onChange={(e) => setFeeOverride(e.target.value)}
              placeholder="Custom Fee ₹ (optional)"
              className="rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
            />
            <div className="flex gap-2">
              <input
                type="number"
                value={areaEta}
                onChange={(e) => setAreaEta(Number(e.target.value))}
                placeholder="ETA mins"
                className="w-20 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
              />
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-stone-900 dark:bg-orange-600 text-white font-bold cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </form>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {areas.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between rounded-xl border border-stone-200 dark:border-stone-800 p-3 text-xs"
              >
                <div>
                  <p className="font-bold">
                    {a.areaName} ({a.pinCode})
                  </p>
                  <p className="text-stone-500">
                    ETA ~{a.estimatedMinutes}m •{" "}
                    {a.deliveryFeeOverride !== null
                      ? `₹${a.deliveryFeeOverride}`
                      : "Default Fee"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch("/api/admin/delivery", {
                        method: "PUT",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          entity: "area",
                          id: a.id,
                          isDeliverable: !a.isDeliverable,
                        }),
                      });
                      onRefresh();
                    }}
                    className={`rounded-lg px-2.5 py-1 font-bold cursor-pointer ${
                      a.isDeliverable
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-stone-200 text-stone-600"
                    }`}
                  >
                    {a.isDeliverable ? "Active" : "Paused"}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/admin/delivery?entity=area&id=${a.id}`, {
                        method: "DELETE",
                      });
                      onRefresh();
                    }}
                    className="text-red-500 p-1 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Delivery Personnel */}
        <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 space-y-4">
          <h3 className="text-base font-black flex items-center gap-2">
            <Bike className="h-4 w-4 text-orange-500" />
            Delivery Personnel ({staff.length})
          </h3>
          <form onSubmit={addStaff} className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <input
              type="text"
              required
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="Rider Name"
              className="rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
            />
            <input
              type="tel"
              required
              value={staffMobile}
              onChange={(e) => setStaffMobile(e.target.value)}
              placeholder="Mobile Number"
              className="rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={vehicleInfo}
                onChange={(e) => setVehicleInfo(e.target.value)}
                placeholder="Bike No."
                className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
              />
              <button
                type="submit"
                className="shrink-0 rounded-xl bg-stone-900 dark:bg-orange-600 px-3 py-2 text-white font-bold cursor-pointer"
              >
                Add
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {staff.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-xl border border-stone-200 dark:border-stone-800 p-3 text-xs"
              >
                <div>
                  <p className="font-bold">{s.name}</p>
                  <p className="text-stone-500">
                    {s.mobile} {s.vehicleInfo ? `• ${s.vehicleInfo}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={`tel:${s.mobile}`}
                    className="rounded-lg bg-stone-100 dark:bg-stone-800 px-2.5 py-1 font-bold"
                  >
                    Call
                  </a>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/admin/delivery?entity=staff&id=${s.id}`, {
                        method: "DELETE",
                      });
                      onRefresh();
                    }}
                    className="text-red-500 p-1 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminWebsiteSettingsModule({
  settings,
  adminRole,
  staffList,
  adminEmail,
  onRefresh,
  onNotify,
}: {
  settings: StoreSettings | null;
  adminRole: string;
  adminEmail?: string | null;
  staffList: {
    id: number;
    name: string;
    username: string;
    email?: string | null;
    role: string;
    isActive: boolean;
  }[];
  onRefresh: () => void;
  onNotify: (msg: string) => void;
}) {
  const [form, setForm] = useState<Partial<StoreSettings>>(settings || {});
  const [saving, setSaving] = useState(false);

  // Staff creation state
  const [newStaffName, setNewStaffName] = useState("");
  const [newStaffUser, setNewStaffUser] = useState("");
  const [newStaffPass, setNewStaffPass] = useState("");
  const [newStaffRole, setNewStaffRole] = useState("manager");

  // Password change state
  const [currPass, setCurrPass] = useState("");
  const [nextPass, setNextPass] = useState("");
  // Google login email (links this admin account to a Google account)
  const [googleEmail, setGoogleEmail] = useState("");
  const [googleEmailSaved, setGoogleEmailSaved] = useState(false);

  useEffect(() => {
    if (settings) setForm(settings);
  }, [settings]);

  useEffect(() => {
    if (adminEmail) setGoogleEmail(adminEmail);
  }, [adminEmail]);

  const uploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("purpose", "public");
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok) {
      setForm((prev) => ({ ...prev, logoUrl: data.url }));
      onNotify("Store logo uploaded! Click Save All Settings to apply.");
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error("Failed to save settings");
      onRefresh();
      onNotify("All website settings saved & synchronized live!");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Error saving settings");
    } finally {
      setSaving(false);
    }
  };

  const saveGoogleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/auth", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_email", email: googleEmail }),
    });
    const d = await res.json();
    if (!res.ok) {
      alert(d.error || "Could not save email");
      return;
    }
    setGoogleEmailSaved(true);
    setTimeout(() => setGoogleEmailSaved(false), 4000);
    onRefresh();
    onNotify("Google Sign-In email saved for your admin account!");
  };

  const createStaffAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_staff",
        name: newStaffName,
        username: newStaffUser,
        password: newStaffPass,
        role: newStaffRole,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      alert(d.error || "Could not create staff");
      return;
    }
    setNewStaffName("");
    setNewStaffUser("");
    setNewStaffPass("");
    onRefresh();
    onNotify("Staff role account created!");
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/auth", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "change_password",
        currentPassword: currPass,
        newPassword: nextPass,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      alert(d.error || "Password update failed");
      return;
    }
    setCurrPass("");
    setNextPass("");
    onNotify("Admin password updated securely!");
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSaveSettings}
        className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 sm:p-6 space-y-6 text-xs"
      >
        <div className="flex items-center justify-between flex-wrap gap-3 border-b border-stone-200 dark:border-stone-800 pb-4">
          <div>
            <h2 className="text-lg font-black">Complete Website & Business Settings</h2>
            <p className="text-xs text-stone-500">
              Control branding, contact details, payment methods, photo verification & policies
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-orange-600 hover:bg-orange-700 px-6 py-3 text-xs font-extrabold text-white shadow-md cursor-pointer"
          >
            {saving ? "Saving..." : "Save All Settings"}
          </button>
        </div>

        {/* Emergency Controls & Maintenance Mode */}
        <div className="rounded-2xl border-2 border-red-300 dark:border-red-900 bg-red-50/50 dark:bg-red-950/30 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertOctagon className="h-6 w-6 text-red-600 shrink-0" />
            <div>
              <p className="text-sm font-black text-red-800 dark:text-red-300">
                Emergency Order Pause & Maintenance Mode
              </p>
              <p className="text-xs text-red-700/80 dark:text-red-400">
                Instantly pause incoming orders during rush overload or put website in maintenance mode.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-4 font-bold">
            <label className="inline-flex items-center gap-2 cursor-pointer text-red-700 dark:text-red-300">
              <input
                type="checkbox"
                checked={Boolean(form.emergencyCloseOrders)}
                onChange={(e) =>
                  setForm({ ...form, emergencyCloseOrders: e.target.checked })
                }
                className="h-4 w-4 accent-red-600"
              />
              EMERGENCY CLOSE ORDERS
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.maintenanceMode)}
                onChange={(e) =>
                  setForm({ ...form, maintenanceMode: e.target.checked })
                }
                className="h-4 w-4 accent-orange-600"
              />
              Maintenance Mode
            </label>
          </div>
        </div>

        {/* Brand & Contact */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block font-bold mb-1">Business Name</label>
            <input
              type="text"
              value={form.businessName || ""}
              onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Tagline</label>
            <input
              type="text"
              value={form.tagline || ""}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Browser Website Title</label>
            <input
              type="text"
              value={form.websiteTitle || ""}
              onChange={(e) => setForm({ ...form, websiteTitle: e.target.value })}
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Contact Phone</label>
            <input
              type="text"
              value={form.contactPhone || ""}
              onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">WhatsApp Number (with 91)</label>
            <input
              type="text"
              value={form.whatsappNumber || ""}
              onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Brand Logo Upload</label>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 dark:bg-stone-700 px-3 py-2 font-bold text-white cursor-pointer">
                <Upload className="h-3.5 w-3.5" /> Upload Logo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={uploadLogo}
                  className="hidden"
                />
              </label>
              {form.logoUrl && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, logoUrl: null })}
                  className="text-red-600 font-bold cursor-pointer"
                >
                  Reset Default Emblem
                </button>
              )}
            </div>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block font-bold mb-1">Business Address</label>
            <input
              type="text"
              value={form.businessAddress || ""}
              onChange={(e) => setForm({ ...form, businessAddress: e.target.value })}
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Payments, Photo Verification & Cancellation Rules */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-stone-200 dark:border-stone-800">
          <div className="space-y-3">
            <h4 className="text-sm font-black">Payment Methods & UPI</h4>
            <div className="flex flex-wrap gap-4 font-bold">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.allowCod)}
                  onChange={(e) => setForm({ ...form, allowCod: e.target.checked })}
                  className="h-4 w-4 accent-orange-600"
                />
                Cash on Delivery (COD)
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.allowUpi)}
                  onChange={(e) => setForm({ ...form, allowUpi: e.target.checked })}
                  className="h-4 w-4 accent-orange-600"
                />
                UPI Payments
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.allowOnlineGateway)}
                  onChange={(e) =>
                    setForm({ ...form, allowOnlineGateway: e.target.checked })
                  }
                  className="h-4 w-4 accent-orange-600"
                />
                Online Payment Gateway
              </label>
            </div>
            <div>
              <label className="block font-bold mb-1">Merchant UPI ID</label>
              <input
                type="text"
                value={form.upiId || ""}
                onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
              />
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-black">
              Customer Photo Verification & Cancellation Rules
            </h4>
            <div className="flex flex-wrap gap-4 font-bold">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.photoVerificationEnabled)}
                  onChange={(e) =>
                    setForm({ ...form, photoVerificationEnabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-orange-600"
                />
                Enable Checkout Photo Verification
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.photoVerificationRequired)}
                  onChange={(e) =>
                    setForm({ ...form, photoVerificationRequired: e.target.checked })
                  }
                  className="h-4 w-4 accent-orange-600"
                />
                Make Photo Mandatory
              </label>
            </div>
            <div>
              <label className="block font-bold mb-1">
                Customer Cancellation Window (Minutes after placing order)
              </label>
              <input
                type="number"
                min={0}
                value={form.cancellationWindowMinutes ?? 10}
                onChange={(e) =>
                  setForm({
                    ...form,
                    cancellationWindowMinutes: Number(e.target.value),
                  })
                }
                className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
              />
            </div>
          </div>
        </div>

        {/* Promotional Popup & Social Media */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-stone-200 dark:border-stone-800">
          <div className="sm:col-span-3 flex items-center justify-between">
            <h4 className="text-sm font-black">Promotional Welcome Popup & Social Links</h4>
            <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.promoPopupEnabled)}
                onChange={(e) =>
                  setForm({ ...form, promoPopupEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-orange-600"
              />
              Show Promo Popup
            </label>
          </div>
          <input
            type="text"
            value={form.promoPopupTitle || ""}
            onChange={(e) => setForm({ ...form, promoPopupTitle: e.target.value })}
            placeholder="Popup Heading"
            className="rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
          />
          <input
            type="text"
            value={form.promoPopupText || ""}
            onChange={(e) => setForm({ ...form, promoPopupText: e.target.value })}
            placeholder="Popup Promo Text"
            className="rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
          />
          <input
            type="text"
            value={form.promoPopupCode || ""}
            onChange={(e) => setForm({ ...form, promoPopupCode: e.target.value })}
            placeholder="Featured Coupon Code"
            className="rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
          />
          <input
            type="text"
            value={form.socialLinks?.instagram || ""}
            onChange={(e) =>
              setForm({
                ...form,
                socialLinks: { ...form.socialLinks, instagram: e.target.value },
              })
            }
            placeholder="Instagram URL"
            className="rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
          />
          <input
            type="text"
            value={form.socialLinks?.facebook || ""}
            onChange={(e) =>
              setForm({
                ...form,
                socialLinks: { ...form.socialLinks, facebook: e.target.value },
              })
            }
            placeholder="Facebook URL"
            className="rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
          />
          <input
            type="text"
            value={form.socialLinks?.maps || ""}
            onChange={(e) =>
              setForm({
                ...form,
                socialLinks: { ...form.socialLinks, maps: e.target.value },
              })
            }
            placeholder="Google Maps URL"
            className="rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
          />
        </div>

        {/* Policies */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-stone-200 dark:border-stone-800">
          <div>
            <label className="block font-bold mb-1">Privacy Policy</label>
            <textarea
              rows={3}
              value={form.privacyPolicy || ""}
              onChange={(e) => setForm({ ...form, privacyPolicy: e.target.value })}
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 p-2.5"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Terms & Conditions</label>
            <textarea
              rows={3}
              value={form.termsConditions || ""}
              onChange={(e) => setForm({ ...form, termsConditions: e.target.value })}
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 p-2.5"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Cancellation Policy</label>
            <textarea
              rows={3}
              value={form.cancellationPolicy || ""}
              onChange={(e) =>
                setForm({ ...form, cancellationPolicy: e.target.value })
              }
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 p-2.5"
            />
          </div>
        </div>
      </form>

      {/* Admin Security, Password & Role-Based Staff Permissions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
        <form
          onSubmit={changePassword}
          className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 space-y-3.5"
        >
          <h3 className="text-sm font-black flex items-center gap-2">
            <Lock className="h-4 w-4 text-orange-500" />
            Change Admin Password
          </h3>
          <input
            type="password"
            required
            value={currPass}
            onChange={(e) => setCurrPass(e.target.value)}
            placeholder="Current Password"
            className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
          />
          <input
            type="password"
            required
            minLength={6}
            value={nextPass}
            onChange={(e) => setNextPass(e.target.value)}
            placeholder="New Strong Password (min 6 chars)"
            className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
          />
          <button
            type="submit"
            className="rounded-xl bg-stone-900 dark:bg-orange-600 px-4 py-2.5 font-bold text-white cursor-pointer"
          >
            Update Password
          </button>

          {/* Link a Google account for admin sign-in */}
          <form onSubmit={saveGoogleEmail} className="mt-4 pt-3 border-t border-stone-200 dark:border-stone-800 space-y-2.5">
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
              Google Sign-In Email (for this admin account)
            </label>
            <div className="flex gap-2">
              <input
                type="email"
                value={googleEmail}
                onChange={(e) => setGoogleEmail(e.target.value)}
                placeholder="vivek@gmail.com"
                className="flex-1 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
              />
              <button
                type="submit"
                className="rounded-xl bg-stone-900 dark:bg-orange-600 px-3.5 py-2 font-bold text-white cursor-pointer"
              >
                Save
              </button>
            </div>
            {googleEmailSaved && (
              <p className="text-[11px] font-semibold text-emerald-600">
                Saved! You can now use &ldquo;Sign in with Google&rdquo; on the admin login screen.
              </p>
            )}
            <p className="text-[10px] text-stone-400">
              Only a Google account with this exact email can open the Admin Dashboard.
            </p>
          </form>

          <div className="mt-4 pt-3 border-t border-stone-200 dark:border-stone-800 space-y-1.5 text-stone-500">
            <p className="font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
              <Server className="h-3.5 w-3.5 text-emerald-500" />
              Live Backend & Security Status
            </p>
            <p>• Database: PostgreSQL (Drizzle ORM) — All 22 tables indexed & live</p>
            <p>• Auth: Scrypt salted password hashes + HTTP-only session tokens</p>
            <p>• Verification Photos: Private Admin-RBAC vault (.data/private-verifications)</p>
          </div>
        </form>

        {adminRole === "owner" && (
          <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 space-y-4">
            <h3 className="text-sm font-black flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-orange-500" />
              Role-Based Admin Team Accounts
            </h3>
            <form onSubmit={createStaffAccount} className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={newStaffName}
                onChange={(e) => setNewStaffName(e.target.value)}
                placeholder="Staff Name"
                className="rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
              />
              <input
                type="text"
                required
                value={newStaffUser}
                onChange={(e) => setNewStaffUser(e.target.value)}
                placeholder="Username / Email"
                className="rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
              />
              <input
                type="password"
                required
                minLength={6}
                value={newStaffPass}
                onChange={(e) => setNewStaffPass(e.target.value)}
                placeholder="Password"
                className="rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
              />
              <div className="flex gap-2">
                <select
                  value={newStaffRole}
                  onChange={(e) => setNewStaffRole(e.target.value)}
                  className="rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-2 py-2"
                >
                  <option value="manager">Manager</option>
                  <option value="staff">Kitchen/Order Staff</option>
                </select>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-orange-600 text-white font-bold cursor-pointer"
                >
                  Add
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {staffList.map((st) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between rounded-xl border border-stone-200 dark:border-stone-800 p-2.5"
                >
                <div>
                  <span className="font-bold">{st.name}</span>{" "}
                  <span className="text-stone-400">({st.username})</span>
                  {st.email && (
                    <span className="ml-1.5 text-[10px] text-stone-400">{st.email}</span>
                  )}
                  <span className="ml-2 rounded bg-orange-100 dark:bg-orange-950/60 px-2 py-0.5 text-[10px] font-black uppercase text-orange-700 dark:text-orange-300">
                    {st.role}
                  </span>
                </div>
                  {st.role !== "owner" && (
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch("/api/admin/auth", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            action: "toggle_staff",
                            staffId: st.id,
                            isActive: !st.isActive,
                          }),
                        });
                        onRefresh();
                      }}
                      className="rounded-lg bg-stone-100 dark:bg-stone-800 px-2.5 py-1 font-bold cursor-pointer"
                    >
                      {st.isActive ? "Disable" : "Enable"}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
