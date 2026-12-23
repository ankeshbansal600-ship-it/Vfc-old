"use client";

import React, { useEffect, useState } from "react";
import { WifiOff, Flame } from "lucide-react";

export function VfcLogo({
  logoUrl,
  businessName = "VFC – Vivek Food Centre",
  tagline = "Fresh Food. Easy Ordering. Happy Moments.",
  compact = false,
}: {
  logoUrl?: string | null;
  businessName?: string;
  tagline?: string;
  compact?: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={businessName}
          className="h-10 w-10 rounded-xl object-cover border-2 border-orange-500 shadow-sm"
        />
      ) : (
        <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 via-orange-600 to-red-600 text-white shadow-md shadow-orange-500/25">
          <svg
            viewBox="0 0 40 40"
            className="h-7 w-7"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M8 23C8 17.5 13 13.5 20 13.5C27 13.5 32 17.5 32 23H8Z"
              fill="white"
              fillOpacity="0.95"
            />
            <rect x="6" y="24.5" width="28" height="3" rx="1.5" fill="white" />
            <path
              d="M16 10C16 8.2 17.5 7 17.5 5.5"
              stroke="#FED7AA"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M20.5 9.5C20.5 7.7 22 6.5 22 5"
              stroke="#FED7AA"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M25 10C25 8.2 26.5 7 26.5 5.5"
              stroke="#FED7AA"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <text
              x="20"
              y="36"
              textAnchor="middle"
              fill="white"
              fontSize="8.5"
              fontWeight="900"
              letterSpacing="0.8"
            >
              VFC
            </text>
          </svg>
        </div>
      )}
      <div className="min-w-0 leading-tight">
        <div className="flex items-center gap-1.5">
          <span className="font-extrabold tracking-tight text-sm sm:text-base text-stone-900 dark:text-white truncate">
            {businessName}
          </span>
        </div>
        {!compact && (
          <p className="text-[11px] font-medium text-orange-600 dark:text-orange-400 truncate">
            {tagline}
          </p>
        )}
      </div>
    </div>
  );
}

export function VegBadge({ isVeg, size = "sm" }: { isVeg: boolean; size?: "sm" | "md" }) {
  const boxClass = size === "md" ? "h-4 w-4 p-0.5" : "h-3.5 w-3.5 p-[2px]";
  const dotClass = size === "md" ? "h-2 w-2" : "h-1.5 w-1.5";
  return (
    <span
      title={isVeg ? "Pure Vegetarian" : "Non-Vegetarian (Contains Egg/Meat)"}
      className={`inline-flex shrink-0 items-center justify-center rounded-[3px] border-[1.5px] bg-white dark:bg-stone-900 ${boxClass} ${
        isVeg ? "border-emerald-600" : "border-red-600"
      }`}
    >
      <span
        className={`rounded-full ${dotClass} ${
          isVeg ? "bg-emerald-600" : "bg-red-600"
        }`}
      />
    </span>
  );
}

export function BrandedLoadingScreen({ message = "Heating up fresh flavours..." }: { message?: string }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-stone-950 text-white px-6">
      <div className="relative mb-5">
        <div className="h-20 w-20 rounded-3xl bg-gradient-to-br from-orange-500 via-orange-600 to-red-600 flex items-center justify-center shadow-2xl shadow-orange-500/40 animate-bounce">
          <Flame className="h-10 w-10 text-white" />
        </div>
      </div>
      <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white text-center">
        VFC – Vivek Food Centre
      </h1>
      <p className="mt-1 text-xs sm:text-sm font-medium text-orange-400">
        Fresh Food. Easy Ordering. Happy Moments.
      </p>
      <div className="mt-6 h-1.5 w-48 overflow-hidden rounded-full bg-stone-800">
        <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-orange-500 to-amber-400 animate-pulse" />
      </div>
      <p className="mt-3 text-xs text-stone-400">{message}</p>
    </div>
  );
}

export function OfflineBanner() {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    setIsOffline(!navigator.onLine);
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-red-600 px-4 py-2 text-xs font-semibold text-white shadow-md">
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>
        You appear to be offline. Live order updates and checkout will resume automatically once your internet connection returns.
      </span>
    </div>
  );
}
