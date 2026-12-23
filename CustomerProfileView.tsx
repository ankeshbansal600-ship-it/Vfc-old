"use client";

import React, { useEffect, useState } from "react";
import {
  User,
  Phone,
  Mail,
  MapPin,
  Plus,
  Trash2,
  LogOut,
  Heart,
  Shield,
  Camera,
  CheckCircle2,
  MessageCircle,
  Clock,
  FileText,
  Sparkles,
} from "lucide-react";
import type {
  CartEntry,
  CustomerProfile,
  DeliveryArea,
  Product,
  StoreSettings,
} from "@/types/vfc";
import { VegBadge } from "@/components/VfcLogo";
import {
  CUSTOMER_TOKEN_STORAGE_KEY,
  clearToken,
  persistToken,
} from "@/components/SessionBridge";

interface CustomerProfileViewProps {
  customer: CustomerProfile | null;
  settings: StoreSettings | null;
  deliveryAreas: DeliveryArea[];
  products: Product[];
  guestCart: CartEntry[];
  recentlyViewedIds: number[];
  onAuthSuccess: () => void;
  onLogout: () => void;
  onRefreshStore: () => void;
  onSelectProduct: (p: Product) => void;
}

export function CustomerProfileView({
  customer,
  settings,
  deliveryAreas,
  products,
  guestCart,
  recentlyViewedIds,
  onAuthSuccess,
  onLogout,
  onRefreshStore,
  onSelectProduct,
}: CustomerProfileViewProps) {
  // Google Sign-In availability
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [googleHint, setGoogleHint] = useState<string | null>(null);

  // OTP Auth State
  const [mobileInput, setMobileInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [isExistingUser, setIsExistingUser] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [liveOtpHint, setLiveOtpHint] = useState<string | null>(null);
  const [gatewayNotice, setGatewayNotice] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Logged-in Profile Edit State
  const [editName, setEditName] = useState(customer?.name || "");
  const [editEmail, setEditEmail] = useState(customer?.email || "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  // New Address Form
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrLine, setAddrLine] = useState("");
  const [addrArea, setAddrArea] = useState(deliveryAreas[0]?.areaName || "");
  const [addrLandmark, setAddrLandmark] = useState("");
  const [addrPin, setAddrPin] = useState(deliveryAreas[0]?.pinCode || "");

  // Active policy modal
  const [activePolicy, setActivePolicy] = useState<
    "privacy" | "terms" | "cancellation" | null
  >(null);

  // Load Google Sign-In configuration
  useEffect(() => {
    fetch("/api/auth/google/config", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setGoogleEnabled(Boolean(d.enabled));
        setGoogleHint(d.setupHint || null);
      })
      .catch(() => setGoogleEnabled(false));
  }, []);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile: mobileInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send OTP");

      setOtpSent(true);
      setIsExistingUser(Boolean(data.isExistingUser));
      if (data.existingName) setNameInput(data.existingName);
      setLiveOtpHint(data.verificationOtp || null);
      setGatewayNotice(data.gatewayNotice || null);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Failed to send OTP");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mobile: mobileInput,
          otp: otpCode,
          name: nameInput,
          email: emailInput || undefined,
          guestCart,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification failed");
      if (data.sessionToken) {
        persistToken(CUSTOMER_TOKEN_STORAGE_KEY, data.sessionToken, true);
      }
      setOtpSent(false);
      setOtpCode("");
      setLiveOtpHint(null);
      onAuthSuccess();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "OTP verification failed");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSavingProfile(true);
    setProfileNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("purpose", "avatar");
      const upRes = await fetch("/api/upload", { method: "POST", body: fd });
      const upData = await upRes.json();
      if (!upRes.ok) throw new Error(upData.error || "Upload failed");

      const patchRes = await fetch("/api/auth/customer", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_profile",
          name: customer?.name,
          avatarUrl: upData.url,
        }),
      });
      if (!patchRes.ok) throw new Error("Could not update avatar");
      setProfileNotice("Profile photo updated!");
      onRefreshStore();
    } catch (err) {
      setProfileNotice(err instanceof Error ? err.message : "Avatar upload error");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileNotice(null);
    try {
      const res = await fetch("/api/auth/customer", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_profile",
          name: editName || customer?.name,
          email: editEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update profile");
      setProfileNotice("Profile saved!");
      onRefreshStore();
    } catch (err) {
      setProfileNotice(err instanceof Error ? err.message : "Error saving profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;
    try {
      const res = await fetch("/api/auth/customer", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_address",
          label: addrLabel,
          fullName: customer.name,
          mobile: customer.mobile || "",
          addressLine: addrLine,
          villageArea: addrArea,
          landmark: addrLandmark,
          pinCode: addrPin,
          isDefault: customer.addresses.length === 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add address");
      setShowAddrForm(false);
      setAddrLine("");
      setAddrLandmark("");
      onRefreshStore();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to save address");
    }
  };

  const handleDeleteAddress = async (addressId: number) => {
    await fetch("/api/auth/customer", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete_address", addressId }),
    });
    onRefreshStore();
  };

  const favoriteProducts = products.filter((p) =>
    customer?.favoriteProductIds?.includes(p.id)
  );
  const recentlyViewedProducts = recentlyViewedIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  const cleanWa = (settings?.whatsappNumber || "919826012345").replace(/\D/g, "");
  const supportWaUrl = `https://wa.me/${cleanWa}?text=${encodeURIComponent(
    `Hello ${settings?.businessName || "VFC – Vivek Food Centre"}, I need assistance with my order.`
  )}`;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-10">
      {!customer ? (
        /* Mobile OTP Registration / Login Card */
        <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-lg overflow-hidden">
          <div className="bg-gradient-to-r from-orange-600 via-orange-500 to-amber-500 p-6 text-white">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 text-[11px] font-extrabold uppercase">
              <Sparkles className="h-3 w-3" />
              Instant Mobile OTP Login
            </span>
            <h2 className="mt-2 text-2xl font-black">
              Welcome to {settings?.businessName || "VFC – Vivek Food Centre"}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-orange-50">
              Sign in with your mobile number to sync your cart, save delivery addresses, favorite dishes & track every order. (You can also browse & checkout as a guest anytime!)
            </p>
          </div>

          <div className="p-6">
            {authError && (
              <div className="mb-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-4 py-2.5 text-xs font-semibold text-red-700 dark:text-red-300">
                {authError}
              </div>
            )}

            {/* Continue with Google */}
            {googleEnabled && !otpSent && (
              <>
                <a
                  href="/api/auth/google/start?scope=customer"
                  className="flex w-full items-center justify-center gap-3 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 py-3 text-sm font-extrabold text-stone-800 dark:text-stone-100 shadow-sm transition hover:bg-stone-50 dark:hover:bg-stone-700 active:scale-[0.99]"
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
                  Continue with Google
                </a>

                <div className="my-4 flex items-center gap-3">
                  <span className="h-px flex-1 bg-stone-200 dark:bg-stone-800" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    or use mobile OTP
                  </span>
                  <span className="h-px flex-1 bg-stone-200 dark:bg-stone-800" />
                </div>
              </>
            )}

            {!googleEnabled && googleHint && !otpSent && (
              <div className="mb-4 rounded-xl border border-dashed border-orange-300 dark:border-stone-700 bg-orange-50/60 dark:bg-stone-800/40 px-4 py-3 text-[11px] leading-relaxed text-stone-600 dark:text-stone-400">
                <strong className="text-stone-800 dark:text-stone-200">
                  Google Sign-In (optional):
                </strong>{" "}
                {googleHint}
              </div>
            )}

            {!otpSent ? (
              <form onSubmit={handleSendOtp} className="space-y-4 max-w-md">
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                    10-Digit Mobile Number
                  </label>
                  <div className="flex items-center rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 py-2.5">
                    <span className="text-sm font-bold text-stone-500 mr-2">+91</span>
                    <input
                      type="tel"
                      required
                      maxLength={10}
                      value={mobileInput}
                      onChange={(e) =>
                        setMobileInput(e.target.value.replace(/\D/g, "").slice(0, 10))
                      }
                      placeholder="Enter your mobile number"
                      className="w-full bg-transparent text-sm font-semibold focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={authLoading || mobileInput.length < 10}
                  className="w-full rounded-xl bg-orange-600 hover:bg-orange-700 py-3 text-sm font-extrabold text-white shadow-md shadow-orange-500/20 transition cursor-pointer disabled:opacity-50"
                >
                  {authLoading ? "Sending Secure OTP..." : "Get Verification OTP"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4 max-w-md">
                {liveOtpHint && (
                  <div className="rounded-2xl border border-orange-300 dark:border-orange-800 bg-orange-50 dark:bg-orange-950/40 p-3.5 space-y-1.5">
                    <p className="text-[11px] font-semibold text-orange-900 dark:text-orange-200">
                      {gatewayNotice}
                    </p>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-black tracking-widest text-orange-700 dark:text-orange-300">
                        OTP: {liveOtpHint}
                      </span>
                      <button
                        type="button"
                        onClick={() => setOtpCode(liveOtpHint)}
                        className="rounded-lg bg-orange-600 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                      >
                        Auto-Fill OTP
                      </button>
                    </div>
                  </div>
                )}

                {!isExistingUser && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Your Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        placeholder="e.g. Amit Sharma"
                        className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Email Address (Optional)
                      </label>
                      <input
                        type="email"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="amit@example.com"
                        className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Enter 6-Digit OTP sent to +91 {mobileInput}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="••••••"
                    className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 py-2.5 text-center text-lg font-black tracking-[0.4em]"
                  />
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={authLoading || otpCode.length !== 6}
                    className="flex-1 rounded-xl bg-orange-600 hover:bg-orange-700 py-3 text-sm font-extrabold text-white shadow cursor-pointer disabled:opacity-50"
                  >
                    {authLoading ? "Verifying..." : "Verify & Continue"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpSent(false);
                      setOtpCode("");
                    }}
                    className="rounded-xl border border-stone-300 dark:border-stone-700 px-4 py-3 text-xs font-bold cursor-pointer"
                  >
                    Change Number
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : (
        /* Authenticated Customer Profile & Saved Addresses */
        <div className="space-y-6">
          <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200 dark:border-stone-800 pb-5">
              <div className="flex items-center gap-4">
                <div className="relative">
                  {customer.avatarUrl ? (
                    <img
                      src={customer.avatarUrl}
                      alt={customer.name}
                      className="h-16 w-16 rounded-2xl object-cover border-2 border-orange-500"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-500/15 text-orange-600 text-2xl font-black">
                      {customer.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <label
                    title="Upload profile picture"
                    className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-orange-600 text-white shadow cursor-pointer"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleAvatarUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                <div>
                  <h2 className="text-xl font-black text-stone-900 dark:text-white">
                    {customer.name}
                  </h2>
                  <p className="text-xs font-semibold text-stone-500 flex items-center gap-1 mt-0.5">
                    <Phone className="h-3.5 w-3.5 text-orange-500" />
                    {customer.mobile ? `+91 ${customer.mobile}` : "Signed in with Google"}
                  </p>
                  {customer.email && (
                    <p className="text-xs text-stone-500 flex items-center gap-1">
                      <Mail className="h-3.5 w-3.5" />
                      {customer.email}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2 text-xs font-bold text-red-700 dark:text-red-300 hover:bg-red-100 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-xs font-bold text-stone-600 dark:text-stone-400 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  defaultValue={customer.name}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-600 dark:text-stone-400 mb-1">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  defaultValue={customer.email || ""}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="Add email"
                  className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="rounded-xl bg-stone-900 dark:bg-orange-600 px-4 py-2.5 text-xs font-extrabold text-white cursor-pointer"
              >
                {savingProfile ? "Saving..." : "Update Profile"}
              </button>
            </form>
            {profileNotice && (
              <p className="mt-2 text-xs font-semibold text-emerald-600 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {profileNotice}
              </p>
            )}
          </div>

          {/* Saved Delivery Addresses */}
          <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-orange-500" />
                <h3 className="text-base font-black text-stone-900 dark:text-white">
                  Saved Delivery Addresses
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddrForm((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl bg-orange-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Address
              </button>
            </div>

            {showAddrForm && (
              <form
                onSubmit={handleAddAddress}
                className="rounded-2xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <div>
                  <label className="block text-xs font-bold mb-1">Address Label</label>
                  <select
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-xs"
                  >
                    <option value="Home">Home</option>
                    <option value="Work">Work</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Village / Area *</label>
                  <input
                    type="text"
                    required
                    value={addrArea}
                    onChange={(e) => setAddrArea(e.target.value)}
                    placeholder="e.g. Vivek Nagar"
                    className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">
                    House / Flat / Street Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={addrLine}
                    onChange={(e) => setAddrLine(e.target.value)}
                    placeholder="House No., Street, Colony"
                    className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Landmark</label>
                  <input
                    type="text"
                    value={addrLandmark}
                    onChange={(e) => setAddrLandmark(e.target.value)}
                    placeholder="Near Temple / Bus Stand"
                    className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">6-Digit PIN Code *</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={addrPin}
                    onChange={(e) => setAddrPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="452001"
                    className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-xs"
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddrForm(false)}
                    className="rounded-xl px-3 py-2 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Save Address
                  </button>
                </div>
              </form>
            )}

            {customer.addresses.length === 0 ? (
              <p className="text-xs text-stone-500">
                No saved addresses yet. Add your home or office address for 1-tap checkout!
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {customer.addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="rounded-2xl border border-stone-200 dark:border-stone-800 p-4 flex items-start justify-between gap-2"
                  >
                    <div className="text-xs space-y-1">
                      <span className="inline-block rounded-md bg-orange-100 dark:bg-orange-950/60 px-2 py-0.5 text-[10px] font-extrabold text-orange-700 dark:text-orange-300">
                        {addr.label}
                      </span>
                      <p className="font-bold text-stone-900 dark:text-white">
                        {addr.addressLine}
                      </p>
                      <p className="text-stone-500">
                        {addr.villageArea} — {addr.pinCode}
                      </p>
                      {addr.landmark && (
                        <p className="text-stone-400">Landmark: {addr.landmark}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(addr.id)}
                      className="text-stone-400 hover:text-red-500 p-1 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Favorites */}
          <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Heart className="h-5 w-5 text-red-500 fill-red-500" />
              <h3 className="text-base font-black text-stone-900 dark:text-white">
                Your Favorite Dishes ({favoriteProducts.length})
              </h3>
            </div>
            {favoriteProducts.length === 0 ? (
              <p className="text-xs text-stone-500">
                Tap the heart icon on any VFC dish to save it here for quick reordering.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {favoriteProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectProduct(p)}
                    className="flex items-center gap-3 rounded-2xl border border-stone-200 dark:border-stone-800 p-3 text-left hover:border-orange-400 transition cursor-pointer"
                  >
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      className="h-14 w-14 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <VegBadge isVeg={p.isVeg} />
                        <p className="text-sm font-bold truncate">{p.name}</p>
                      </div>
                      <p className="text-xs font-extrabold text-orange-600 mt-0.5">
                        ₹{p.discountedPrice}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recently Viewed Products */}
      {recentlyViewedProducts.length > 0 && (
        <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-6 shadow-sm space-y-4">
          <h3 className="text-base font-black text-stone-900 dark:text-white">
            Recently Viewed Dishes
          </h3>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
            {recentlyViewedProducts.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProduct(p)}
                className="w-44 shrink-0 rounded-2xl border border-stone-200 dark:border-stone-800 p-2.5 text-left hover:border-orange-400 transition cursor-pointer"
              >
                <img
                  src={p.imageUrl}
                  alt={p.name}
                  className="h-24 w-full rounded-xl object-cover"
                />
                <p className="mt-2 text-xs font-bold truncate">{p.name}</p>
                <p className="text-xs font-black text-orange-600">₹{p.discountedPrice}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Business Information, Support & Policies */}
      <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <User className="h-5 w-5 text-orange-500" />
          <h3 className="text-base font-black text-stone-900 dark:text-white">
            About {settings?.businessName || "VFC – Vivek Food Centre"} & Customer Support
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-stone-600 dark:text-stone-300">
          <div className="space-y-2">
            <p className="flex items-start gap-2">
              <MapPin className="h-4 w-4 text-orange-500 shrink-0 mt-0.5" />
              <span>{settings?.businessAddress}</span>
            </p>
            <p className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-orange-500 shrink-0" />
              <span>
                Open Daily: {settings?.openingTime} – {settings?.closingTime}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={`tel:${settings?.contactPhone || "+919826012345"}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 dark:bg-stone-800 px-4 py-2.5 text-xs font-bold text-white"
            >
              <Phone className="h-3.5 w-3.5" />
              Call Support
            </a>
            <a
              href={supportWaUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp Support
            </a>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-3 border-t border-stone-200 dark:border-stone-800">
          <button
            type="button"
            onClick={() => setActivePolicy(activePolicy === "privacy" ? null : "privacy")}
            className="inline-flex items-center gap-1 rounded-lg bg-stone-100 dark:bg-stone-800 px-3 py-1.5 text-xs font-semibold cursor-pointer"
          >
            <Shield className="h-3.5 w-3.5 text-orange-500" />
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => setActivePolicy(activePolicy === "terms" ? null : "terms")}
            className="inline-flex items-center gap-1 rounded-lg bg-stone-100 dark:bg-stone-800 px-3 py-1.5 text-xs font-semibold cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-orange-500" />
            Terms & Conditions
          </button>
          <button
            type="button"
            onClick={() =>
              setActivePolicy(activePolicy === "cancellation" ? null : "cancellation")
            }
            className="inline-flex items-center gap-1 rounded-lg bg-stone-100 dark:bg-stone-800 px-3 py-1.5 text-xs font-semibold cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-orange-500" />
            Cancellation Policy
          </button>
        </div>

        {activePolicy && (
          <div className="rounded-2xl bg-stone-50 dark:bg-stone-800/50 p-4 text-xs leading-relaxed text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
            {activePolicy === "privacy" && settings?.privacyPolicy}
            {activePolicy === "terms" && settings?.termsConditions}
            {activePolicy === "cancellation" && settings?.cancellationPolicy}
          </div>
        )}
      </div>
    </div>
  );
}
