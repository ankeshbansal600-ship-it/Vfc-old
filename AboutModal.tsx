"use client";

import React, { useState } from "react";
import {
  X,
  Sparkles,
  MapPin,
  Clock,
  Phone,
  MessageCircle,
  ShieldCheck,
  Bike,
  Tag,
  Heart,
  Camera,
  CreditCard,
  FileText,
  Sun,
  Moon,
  Star,
} from "lucide-react";
import type { StoreSettings } from "@/types/vfc";
import { VfcLogo } from "@/components/VfcLogo";

const FEATURES = [
  {
    icon: Sparkles,
    title: "Freshly Cooked To Order",
    text: "Hot Poha, masala omelettes, parathas, samosas and kulhad chai prepared the moment you order.",
  },
  {
    icon: Bike,
    title: "Live Delivery Tracking",
    text: "Watch your order move from Order Placed to Delivered in real time — no refreshing needed.",
  },
  {
    icon: Tag,
    title: "Coupons & Daily Deals",
    text: "Apply promo codes at checkout and see instant discount savings before you pay.",
  },
  {
    icon: CreditCard,
    title: "Cash, UPI & Online Payments",
    text: "Pay cash on delivery, scan UPI, or use a secure online gateway — your choice at checkout.",
  },
  {
    icon: Camera,
    title: "Optional Photo Verification",
    text: "Camera only opens after your permission, helping us prioritise genuine orders.",
  },
  {
    icon: Heart,
    title: "Favourites & Saved Addresses",
    text: "Save your favourite dishes and delivery addresses for one-tap reordering.",
  },
  {
    icon: ShieldCheck,
    title: "Hygienic Kitchen",
    text: "FSSAI-style veg/non-veg labelling, fresh ingredients and zero preservatives.",
  },
  {
    icon: Star,
    title: "Customer Reviews",
    text: "Real ratings and reviews from customers who actually tasted the dish.",
  },
];

export function AboutModal({
  settings,
  darkMode,
  onToggleTheme,
  onClose,
  onSecretTap,
}: {
  settings: StoreSettings | null;
  darkMode: boolean;
  onToggleTheme: () => void;
  onClose: () => void;
  onSecretTap?: () => void;
}) {
  const [activePolicy, setActivePolicy] = useState<
    "privacy" | "terms" | "cancellation" | null
  >(null);

  const cleanWa = (settings?.whatsappNumber || "919826012345").replace(/\D/g, "");
  const waUrl = `https://wa.me/${cleanWa}?text=${encodeURIComponent(
    `Hello ${settings?.businessName || "VFC – Vivek Food Centre"}, I have a question about your menu.`
  )}`;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
      <div className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl">
        {/* Header */}
        <div
          onClick={onSecretTap}
          className="sticky top-0 z-10 bg-gradient-to-r from-orange-600 via-orange-500 to-amber-500 px-5 sm:px-7 py-5 text-white"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label="Close"
            className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full bg-black/25 text-white hover:bg-black/40 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="text-white [&_span]:text-white">
            <VfcLogo
              logoUrl={settings?.logoUrl}
              businessName={settings?.businessName || "VFC – Vivek Food Centre"}
              tagline={settings?.tagline || "Fresh Food. Easy Ordering. Happy Moments."}
            />
          </div>
          <p className="mt-2 text-xs text-orange-50">
            Your neighbourhood kitchen for hot breakfast, evening snacks and refreshing drinks —
            delivered fresh to your door.
          </p>
        </div>

        <div className="p-5 sm:p-7 space-y-6">
          {/* Feature Grid */}
          <section>
            <h3 className="text-base font-black text-stone-900 dark:text-white mb-3">
              Why customers love VFC
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <div
                    key={f.title}
                    className="flex items-start gap-3 rounded-2xl border border-stone-200 dark:border-stone-800 p-3.5"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-500/12 text-orange-600">
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-stone-900 dark:text-white">
                        {f.title}
                      </p>
                      <p className="text-[11px] leading-relaxed text-stone-500 dark:text-stone-400 mt-0.5">
                        {f.text}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Business Information */}
          <section className="rounded-2xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-800 p-4 space-y-2.5">
            <h3 className="text-sm font-black text-stone-900 dark:text-white">
              Business Information
            </h3>
            <p className="flex items-start gap-2 text-xs text-stone-600 dark:text-stone-300">
              <MapPin className="h-4 w-4 text-orange-500 shrink-0 mt-0.5" />
              <span>{settings?.businessAddress}</span>
            </p>
            <p className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300">
              <Clock className="h-4 w-4 text-orange-500 shrink-0" />
              <span>
                Open Daily: {settings?.openingTime} – {settings?.closingTime}
              </span>
            </p>
            <p className="text-xs text-stone-500">
              Free delivery above ₹{settings?.freeDeliveryThreshold} • Minimum order ₹
              {settings?.minimumOrderAmount}
            </p>

            <div className="flex flex-wrap gap-2 pt-1.5">
              <a
                href={`tel:${settings?.contactPhone || "+919826012345"}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 dark:bg-stone-800 px-3.5 py-2 text-xs font-bold text-white"
              >
                <Phone className="h-3.5 w-3.5 text-orange-400" />
                Call Store
              </a>
              <a
                href={waUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp
              </a>
              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 dark:border-stone-700 px-3.5 py-2 text-xs font-bold text-stone-700 dark:text-stone-200"
              >
                {darkMode ? (
                  <Sun className="h-3.5 w-3.5 text-amber-500" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )}
                {darkMode ? "Light Mode" : "Dark Mode"}
              </button>
            </div>
          </section>

          {/* Policies */}
          <section>
            <h3 className="text-sm font-black text-stone-900 dark:text-white mb-2.5">
              Policies &amp; Legal
            </h3>
            <div className="flex flex-wrap gap-2">
              {[
                { id: "privacy" as const, label: "Privacy Policy" },
                { id: "terms" as const, label: "Terms & Conditions" },
                { id: "cancellation" as const, label: "Cancellation Policy" },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActivePolicy(activePolicy === p.id ? null : p.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-stone-100 dark:bg-stone-800 px-3 py-1.5 text-xs font-semibold text-stone-700 dark:text-stone-200 cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5 text-orange-500" />
                  {p.label}
                </button>
              ))}
            </div>

            {activePolicy && (
              <div className="mt-3 rounded-2xl bg-stone-50 dark:bg-stone-800/50 p-4 text-xs leading-relaxed text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
                {activePolicy === "privacy" && settings?.privacyPolicy}
                {activePolicy === "terms" && settings?.termsConditions}
                {activePolicy === "cancellation" && settings?.cancellationPolicy}
              </div>
            )}
          </section>

          <p className="text-center text-[11px] text-stone-400 pt-1">
            © {new Date().getFullYear()} {settings?.businessName}. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
}
