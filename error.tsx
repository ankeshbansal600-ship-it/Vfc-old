"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw, ArrowLeft } from "lucide-react";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("VFC admin route error:", error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-950 text-white p-5">
      <div className="w-full max-w-md rounded-3xl border border-stone-800 bg-stone-900 p-7 text-center shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/15 text-red-400">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-xl font-black">Admin Dashboard Needs a Retry</h1>
        <p className="mt-2 text-xs leading-relaxed text-stone-400">
          The secure admin view could not finish loading. Your account and store data are safe. Check your connection, then retry; you can also return to the customer website.
        </p>
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-3 text-xs font-black text-white hover:bg-orange-500"
          >
            <RefreshCw className="h-4 w-4" />
            Retry Dashboard
          </button>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-700 px-4 py-3 text-xs font-bold text-stone-200 hover:border-orange-500"
          >
            <ArrowLeft className="h-4 w-4" />
            Customer Website
          </Link>
        </div>
      </div>
    </div>
  );
}
