"use client";

import React, { useState } from "react";
import {
  X,
  CheckCircle2,
  Clock,
  ChefHat,
  PackageCheck,
  Bike,
  PartyPopper,
  Ban,
  Phone,
  Download,
  Printer,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import type { OrderRecord, StoreSettings } from "@/types/vfc";
import { downloadOrderInvoice, printOrderInvoice } from "@/lib/invoice";
import { VegBadge } from "@/components/VfcLogo";

const LIVE_STEPS = [
  { key: "Order Placed", label: "Order Placed", icon: Clock },
  { key: "Order Accepted", label: "Order Accepted", icon: CheckCircle2 },
  { key: "Food Preparing", label: "Food Preparing", icon: ChefHat },
  { key: "Ready for Delivery", label: "Ready for Delivery", icon: PackageCheck },
  { key: "Out for Delivery", label: "Out for Delivery", icon: Bike },
  { key: "Delivered", label: "Delivered", icon: PartyPopper },
];

export function OrderTrackingModal({
  order,
  settings,
  onClose,
  onOrderCancelled,
}: {
  order: OrderRecord | null;
  settings: StoreSettings | null;
  onClose: () => void;
  onOrderCancelled: (updatedOrder: OrderRecord) => void;
}) {
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [showCancelPrompt, setShowCancelPrompt] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!order) return null;

  const isRejectedOrCancelled =
    order.status === "Rejected" || order.status === "Cancelled";
  const currentStepIndex = LIVE_STEPS.findIndex((s) => s.key === order.status);

  // Check if customer can cancel according to configurable store settings
  const allowedStatuses = settings?.cancellationAllowedStatuses || [
    "Order Placed",
    "Order Accepted",
  ];
  const windowMins = settings?.cancellationWindowMinutes ?? 10;
  const elapsedMins = (Date.now() - new Date(order.createdAt).getTime()) / 60000;
  const canCustomerCancel =
    allowedStatuses.includes(order.status) &&
    (windowMins <= 0 || elapsedMins <= windowMins);

  const handleCancelOrder = async () => {
    setCancelling(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/orders/${order.orderNumber}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cancel",
          customerMobile: order.customerMobile,
          reason: cancelReason.trim() || "Cancelled by customer",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Cancellation not permitted.");
      onOrderCancelled({ ...order, ...data.order });
      setShowCancelPrompt(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not cancel order.");
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-xs p-0 sm:p-4">
      <div className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-stone-900 shadow-2xl border border-stone-200 dark:border-stone-800 p-5 sm:p-7 space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 dark:border-stone-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-ping" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                Live Real-Time Order Tracking
              </span>
            </div>
            <h3 className="mt-1 text-xl font-black text-stone-900 dark:text-white">
              Order #{order.orderNumber}
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Placed on{" "}
              {new Date(order.createdAt).toLocaleString("en-IN", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Status Progress Stepper */}
        {isRejectedOrCancelled ? (
          <div className="rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-4 flex items-start gap-3">
            <Ban className="h-6 w-6 text-red-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-extrabold text-red-800 dark:text-red-300">
                Order {order.status}
              </h4>
              <p className="mt-1 text-xs text-red-700 dark:text-red-300">
                {order.rejectionReason ||
                  order.cancellationReason ||
                  "This order is no longer active."}
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200/80 dark:border-stone-800 p-4 sm:p-5">
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
              {LIVE_STEPS.map((step, idx) => {
                const Icon = step.icon;
                const completed = idx <= currentStepIndex;
                const isCurrent = idx === currentStepIndex;
                return (
                  <div
                    key={step.key}
                    className={`flex sm:flex-col items-center gap-2.5 sm:text-center p-2 rounded-xl transition ${
                      isCurrent
                        ? "bg-orange-500/15 ring-1 ring-orange-500"
                        : ""
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
                        completed
                          ? "bg-orange-600 text-white shadow-md shadow-orange-500/25"
                          : "bg-stone-200 dark:bg-stone-700 text-stone-400"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <span
                      className={`text-[11px] font-bold leading-tight ${
                        completed
                          ? "text-stone-900 dark:text-white"
                          : "text-stone-400 dark:text-stone-500"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Assigned Delivery Partner */}
        {order.deliveryStaffName && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <Bike className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Assigned Delivery Partner
                </p>
                <p className="text-sm font-extrabold text-stone-900 dark:text-white">
                  {order.deliveryStaffName}
                </p>
              </div>
            </div>
            {order.deliveryStaffMobile && (
              <a
                href={`tel:${order.deliveryStaffMobile}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm"
              >
                <Phone className="h-3.5 w-3.5" />
                Call Rider
              </a>
            )}
          </div>
        )}

        {/* Delivery Address & Payment Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-stone-500 uppercase text-[10px]">
              <MapPin className="h-3.5 w-3.5 text-orange-500" />
              Delivery Address
            </div>
            <p className="font-bold text-stone-900 dark:text-white">{order.customerName}</p>
            <p className="text-stone-600 dark:text-stone-300">
              {order.deliveryAddress}, {order.villageArea}
            </p>
            {order.landmark && (
              <p className="text-stone-500">Landmark: {order.landmark}</p>
            )}
            <p className="text-stone-500">
              PIN: {order.pinCode} • +91 {order.customerMobile}
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 p-3.5 space-y-1.5">
            <div className="font-bold text-stone-500 uppercase text-[10px]">
              Payment & Verification
            </div>
            <p className="font-bold text-stone-900 dark:text-white">
              {order.paymentMethod} •{" "}
              <span
                className={
                  order.paymentStatus === "Paid"
                    ? "text-emerald-600"
                    : "text-amber-600"
                }
              >
                {order.paymentStatus}
              </span>
            </p>
            {order.hasVerificationPhoto && (
              <p className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                <ShieldCheck className="h-3.5 w-3.5" />
                Photo Verification Attached
              </p>
            )}
            {order.specialInstructions && (
              <p className="text-stone-500 italic">
                Note: &ldquo;{order.specialInstructions}&rdquo;
              </p>
            )}
          </div>
        </div>

        {/* Ordered Items */}
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 divide-y divide-stone-200 dark:divide-stone-800">
          {(order.items || []).map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 p-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={item.productImage}
                  alt={item.productName}
                  className="h-12 w-12 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <VegBadge isVeg={item.isVeg} />
                    <p className="text-sm font-bold text-stone-900 dark:text-white truncate">
                      {item.productName}
                    </p>
                  </div>
                  <p className="text-xs text-stone-500">
                    ₹{item.unitPrice} × {item.quantity}
                  </p>
                  {item.specialInstructions && (
                    <p className="text-[11px] text-orange-600 dark:text-orange-400">
                      Note: {item.specialInstructions}
                    </p>
                  )}
                </div>
              </div>
              <span className="text-sm font-extrabold text-stone-900 dark:text-white shrink-0">
                ₹{item.lineTotal}
              </span>
            </div>
          ))}

          <div className="p-3.5 space-y-1.5 text-xs bg-stone-50/70 dark:bg-stone-800/30">
            <div className="flex justify-between text-stone-600 dark:text-stone-400">
              <span>Subtotal</span>
              <span>₹{order.subtotal.toFixed(2)}</span>
            </div>
            {order.couponDiscount > 0 && (
              <div className="flex justify-between text-emerald-600 font-semibold">
                <span>Coupon ({order.couponCode})</span>
                <span>-₹{order.couponDiscount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-stone-600 dark:text-stone-400">
              <span>Delivery Charge</span>
              <span>
                {order.deliveryCharge === 0 ? "FREE" : `₹${order.deliveryCharge.toFixed(2)}`}
              </span>
            </div>
            <div className="flex justify-between text-base font-black text-stone-900 dark:text-white pt-1.5 border-t border-stone-200 dark:border-stone-700">
              <span>Total Payable</span>
              <span className="text-orange-600">₹{order.totalAmount.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        {/* Invoice & Cancellation Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadOrderInvoice(order, settings)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 dark:bg-stone-800 hover:bg-stone-800 px-3.5 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download Invoice
            </button>
            <button
              type="button"
              onClick={() => printOrderInvoice(order, settings)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 dark:border-stone-700 px-3.5 py-2.5 text-xs font-bold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
          </div>

          {canCustomerCancel && !showCancelPrompt && (
            <button
              type="button"
              onClick={() => setShowCancelPrompt(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-100 dark:bg-red-950/60 px-3.5 py-2.5 text-xs font-bold text-red-700 dark:text-red-300 hover:bg-red-200 cursor-pointer"
            >
              <Ban className="h-3.5 w-3.5" />
              Cancel Order
            </button>
          )}
        </div>

        {showCancelPrompt && (
          <div className="rounded-2xl border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 p-4 space-y-3">
            <p className="text-xs font-bold text-red-800 dark:text-red-200">
              Are you sure you want to cancel Order #{order.orderNumber}?
            </p>
            <input
              type="text"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Optional reason for cancelling..."
              className="w-full rounded-xl border border-red-200 dark:border-red-800 bg-white dark:bg-stone-900 px-3 py-2 text-xs"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={cancelling}
                onClick={handleCancelOrder}
                className="rounded-xl bg-red-600 hover:bg-red-700 px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              >
                {cancelling ? "Cancelling..." : "Confirm Cancellation"}
              </button>
              <button
                type="button"
                onClick={() => setShowCancelPrompt(false)}
                className="rounded-xl bg-stone-200 dark:bg-stone-800 px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                Keep Order
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
