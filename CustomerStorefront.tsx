"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  MapPin,
  ShoppingCart,
  User,
  Home,
  LayoutGrid,
  ClipboardList,
  Bell,
  Sun,
  Moon,
  Flame,
  Sparkles,
  Clock,
  Star,
  Heart,
  Plus,
  Minus,
  Trash2,
  Tag,
  CheckCircle2,
  Phone,
  MessageCircle,
  ChevronRight,
  AlertTriangle,
  X,
  Copy,
  ShieldCheck,
  CreditCard,
  Banknote,
  Smartphone,
  ArrowLeft,
  Settings,
} from "lucide-react";
import type {
  Banner,
  CartEntry,
  Category,
  Coupon,
  CustomerProfile,
  DeliveryArea,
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
import { BannerCarousel } from "./BannerCarousel";
import { ProductModal } from "./ProductModal";
import { OrderTrackingModal } from "./OrderTrackingModal";
import { CustomerProfileView } from "./CustomerProfileView";
import { PhotoVerificationCapture } from "@/components/PhotoVerificationCapture";
import {
  CUSTOMER_TOKEN_STORAGE_KEY,
  clearToken,
  readToken,
  withSessionHeaders,
} from "@/components/SessionBridge";
import { AboutModal } from "@/components/customer/AboutModal";
import { downloadOrderInvoice } from "@/lib/invoice";

type NavTab = "home" | "categories" | "orders" | "cart" | "profile";

function FoodCard({
  product,
  cartQty,
  isFavorite,
  onSelect,
  onQuickAdd,
  onUpdateQty,
  onToggleFavorite,
}: {
  product: Product;
  cartQty: number;
  isFavorite: boolean;
  onSelect: (p: Product) => void;
  onQuickAdd: (p: Product) => void;
  onUpdateQty: (productId: number, delta: number) => void;
  onToggleFavorite: (productId: number) => void;
}) {
  const outOfStock = !product.isAvailable || product.stockQuantity <= 0;

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 shadow-xs hover:shadow-xl hover:border-orange-300 dark:hover:border-orange-800 transition-all duration-300">
      <div
        onClick={() => onSelect(product)}
        className="relative h-44 sm:h-48 w-full overflow-hidden bg-stone-900 cursor-pointer"
      >
        <img
          src={product.imageUrl}
          alt={product.name}
          loading="lazy"
          className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${
            outOfStock ? "grayscale opacity-60" : ""
          }`}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

        {product.discountPercent > 0 && (
          <span className="absolute top-2.5 left-2.5 rounded-lg bg-orange-600 px-2.5 py-1 text-[11px] font-black text-white shadow">
            {product.discountPercent}% OFF
          </span>
        )}

        <button
          type="button"
          aria-label="Favorite dish"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(product.id);
          }}
          className="absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/75 backdrop-blur-xs cursor-pointer"
        >
          <Heart
            className={`h-4 w-4 ${
              isFavorite ? "fill-red-500 text-red-500" : "text-white"
            }`}
          />
        </button>

        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between text-[11px] font-bold text-white">
          <span className="inline-flex items-center gap-1 rounded-md bg-black/60 backdrop-blur-xs px-2 py-0.5">
            <Clock className="h-3 w-3 text-orange-400" />
            {product.prepTimeMinutes}m
          </span>
          {product.ratingCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5">
              <Star className="h-3 w-3 fill-white" />
              {product.ratingAvg.toFixed(1)}
            </span>
          )}
        </div>

        {outOfStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <span className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-black uppercase tracking-wider text-white shadow">
              Sold Out
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-4">
        <div onClick={() => onSelect(product)} className="cursor-pointer">
          <div className="flex items-center justify-between gap-2">
            <VegBadge isVeg={product.isVeg} />
            {!outOfStock && product.stockQuantity <= 6 && (
              <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                Only {product.stockQuantity} left
              </span>
            )}
          </div>
          <h3 className="mt-1.5 text-sm sm:text-base font-extrabold text-stone-900 dark:text-white line-clamp-1 group-hover:text-orange-600 transition-colors">
            {product.name}
          </h3>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400 line-clamp-2 leading-relaxed">
            {product.description}
          </p>
        </div>

        <div className="mt-3.5 pt-2.5 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-1.5">
            <span className="text-base sm:text-lg font-black text-stone-900 dark:text-white">
              ₹{product.discountedPrice}
            </span>
            {product.originalPrice > product.discountedPrice && (
              <span className="text-xs text-stone-400 line-through">
                ₹{product.originalPrice}
              </span>
            )}
          </div>

          {outOfStock ? (
            <span className="text-xs font-bold text-stone-400">Unavailable</span>
          ) : cartQty > 0 ? (
            <div className="flex items-center gap-2 rounded-xl bg-orange-600 text-white px-2 py-1 shadow-sm">
              <button
                type="button"
                onClick={() => onUpdateQty(product.id, -1)}
                className="p-0.5 hover:bg-orange-700 rounded cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="text-xs font-black min-w-[16px] text-center">{cartQty}</span>
              <button
                type="button"
                onClick={() => onUpdateQty(product.id, 1)}
                className="p-0.5 hover:bg-orange-700 rounded cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onQuickAdd(product)}
              className="inline-flex items-center gap-1 rounded-xl bg-orange-50 dark:bg-orange-950/50 hover:bg-orange-600 text-orange-600 dark:text-orange-400 hover:text-white border border-orange-200 dark:border-orange-800 px-3.5 py-1.5 text-xs font-extrabold transition cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              ADD
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function CustomerStorefront() {
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>("home");

  // Store Backend State
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [deliveryAreas, setDeliveryAreas] = useState<DeliveryArea[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [adminAccess, setAdminAccess] = useState<{
    isAuthenticatedAdmin: boolean;
    adminName: string | null;
    needsOwnerSetup: boolean;
  }>({
    isAuthenticatedAdmin: false,
    adminName: null,
    needsOwnerSetup: false,
  });

  // Secret Owner Access: tapping the Settings button 15 times reveals the Admin Dashboard
  const [aboutOpen, setAboutOpen] = useState(false);
  const [secretTapCount, setSecretTapCount] = useState(0);
  const secretTapTimesRef = useRef<number[]>([]);
  const secretTapTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const router = useRouter();

  // Selected Delivery Area & Search
  const [selectedArea, setSelectedArea] = useState<DeliveryArea | null>(null);
  const [showAreaModal, setShowAreaModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string>("all");
  const [vegOnly, setVegOnly] = useState(false);

  // Cart & Favorites & Recently Viewed
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [guestFavIds, setGuestFavIds] = useState<number[]>([]);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<number[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Coupon & Checkout State
  const [checkoutMode, setCheckoutMode] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
    description?: string | null;
  } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  // Checkout Form Fields
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [villageArea, setVillageArea] = useState("");
  const [landmark, setLandmark] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "UPI" | "ONLINE">("COD");
  const [paymentReference, setPaymentReference] = useState("");
  const [verificationPhotoKey, setVerificationPhotoKey] = useState<string | null>(null);
  const [checkoutIdempotencyKey, setCheckoutIdempotencyKey] = useState("");
  const [placingOrder, setPlacingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  // Orders & Tracking
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [guestOrderNumbers, setGuestOrderNumbers] = useState<string[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>("All");
  const [trackingOrder, setTrackingOrder] = useState<OrderRecord | null>(null);

  // Notifications & Popups & Toast
  const [showNotifications, setShowNotifications] = useState(false);
  const [showPromoPopup, setShowPromoPopup] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  // Google Sign-In feedback (redirected back from Google)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const googleError = params.get("google_error");
    const googleSuccess = params.get("google");

    if (googleError) {
      showToast(`Google Sign-In failed: ${googleError}`);
      params.delete("google_error");
      const clean = `${window.location.pathname}${
        params.toString() ? `?${params.toString()}` : ""
      }`;
      window.history.replaceState({}, "", clean);
    } else if (googleSuccess) {
      setActiveTab("profile");
      showToast("Signed in with Google! Welcome to VFC.");
      params.delete("google");
      const clean = `${window.location.pathname}${
        params.toString() ? `?${params.toString()}` : ""
      }`;
      window.history.replaceState({}, "", clean);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Theme initialization
  useEffect(() => {
    const savedTheme = sessionStorage.getItem("vfc_theme");
    const prefersDark =
      savedTheme === "dark" ||
      (!savedTheme && window.matchMedia("(prefers-color-scheme: dark)").matches);
    setDarkMode(prefersDark);
    document.documentElement.classList.toggle("dark", prefersDark);

    // Load guest session conveniences (secondary cache only; primary DB is PostgreSQL)
    try {
      const savedGuestOrders = JSON.parse(
        localStorage.getItem("vfc_guest_orders") || "[]"
      );
      if (Array.isArray(savedGuestOrders)) setGuestOrderNumbers(savedGuestOrders);
      const savedRecent = JSON.parse(
        localStorage.getItem("vfc_recent_viewed") || "[]"
      );
      if (Array.isArray(savedRecent)) setRecentlyViewedIds(savedRecent);
      const savedGuestCart = JSON.parse(
        localStorage.getItem("vfc_guest_cart") || "[]"
      );
      if (Array.isArray(savedGuestCart)) setCart(savedGuestCart);
    } catch {
      // ignore
    }
  }, []);

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
    sessionStorage.setItem("vfc_theme", next ? "dark" : "light");
  };

  /**
   * Secret Owner Access
   * -------------------
   * The Settings (gear) button opens a normal "About VFC" features panel for
   * every customer. Tapping it 15 times in quick succession reveals the
   * secure Admin Dashboard instead. The About panel only appears once the
   * tapping stops, so the 15-tap sequence is never interrupted by an overlay.
   * All admin authorisation still happens server-side.
   */
  const handleSecretTap = () => {
    const now = Date.now();
    const recent = secretTapTimesRef.current.filter((t) => now - t < 2500);
    const nextTaps = [...recent, now];
    secretTapTimesRef.current = nextTaps;

    if (nextTaps.length >= 15) {
      secretTapTimesRef.current = [];
      setSecretTapCount(0);
      if (secretTapTimeoutRef.current) {
        clearTimeout(secretTapTimeoutRef.current);
        secretTapTimeoutRef.current = null;
      }
      setAboutOpen(false);
      router.push("/?admin=1");
      return;
    }

    setSecretTapCount(nextTaps.length);

    if (secretTapTimeoutRef.current) clearTimeout(secretTapTimeoutRef.current);
    secretTapTimeoutRef.current = setTimeout(() => {
      secretTapTimeoutRef.current = null;
      secretTapTimesRef.current = [];
      setSecretTapCount(0);
      setAboutOpen(true);
    }, 1100);
  };

  // Fetch Store State from PostgreSQL Backend
  const fetchStoreData = useCallback(async (isInitial = false) => {
    try {
      const res = await fetch("/api/store", {
        cache: "no-store",
        headers: withSessionHeaders(CUSTOMER_TOKEN_STORAGE_KEY),
      });
      const data = await res.json();
      if (!res.ok) return;

      setSettings(data.settings);
      setCategories(data.categories || []);
      setProducts(data.products || []);
      setBanners(data.banners || []);
      setDeliveryAreas(data.deliveryAreas || []);
      setCoupons(data.coupons || []);
      setCustomer(data.customer || null);
      if (data.adminAccess) {
        setAdminAccess(data.adminAccess);
      }

      if (data.settings?.websiteTitle) {
        document.title = data.settings.websiteTitle;
      }

      if (data.deliveryAreas?.length > 0) {
        setSelectedArea((prev) => prev || data.deliveryAreas[0]);
      }

      if (data.customer) {
        setCart(data.customer.cart || []);
        setFullName((prev) => prev || data.customer.name);
        setMobile((prev) => prev || data.customer.mobile || "");
        const defaultAddr =
          data.customer.addresses?.find((a: { isDefault: boolean }) => a.isDefault) ||
          data.customer.addresses?.[0];
        if (defaultAddr) {
          setAddressLine((prev) => prev || defaultAddr.addressLine);
          setVillageArea((prev) => prev || defaultAddr.villageArea);
          setLandmark((prev) => prev || defaultAddr.landmark || "");
          setPinCode((prev) => prev || defaultAddr.pinCode);
        }
      }

      if (
        isInitial &&
        data.settings?.promoPopupEnabled &&
        !data.adminAccess?.needsOwnerSetup &&
        !sessionStorage.getItem("vfc_promo_dismissed")
      ) {
        setTimeout(() => setShowPromoPopup(true), 1800);
      }
    } catch (err) {
      console.error("Store fetch failed:", err);
    } finally {
      if (isInitial) setLoading(false);
    }
  }, []);

  const fetchCustomerOrders = useCallback(async () => {
    try {
      const query =
        guestOrderNumbers.length > 0
          ? `?orderNumbers=${encodeURIComponent(guestOrderNumbers.join(","))}`
          : "";
      const res = await fetch(`/api/orders${query}`, {
        cache: "no-store",
        headers: withSessionHeaders(CUSTOMER_TOKEN_STORAGE_KEY),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.orders)) {
        setOrders(data.orders);
        setTrackingOrder((prev) => {
          if (!prev) return null;
          return data.orders.find((o: OrderRecord) => o.id === prev.id) || prev;
        });
      }
    } catch {
      // ignore
    }
  }, [guestOrderNumbers]);

  useEffect(() => {
    fetchStoreData(true);
  }, [fetchStoreData]);

  useEffect(() => {
    fetchCustomerOrders();
  }, [fetchCustomerOrders, customer?.id]);

  // Privacy-conscious Visitor Analytics call on tab navigation
  useEffect(() => {
    fetch("/api/analytics/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: activeTab === "home" ? "/" : `/#${activeTab}` }),
    }).catch(() => {});
  }, [activeTab]);

  // Real-time SSE subscription + lightweight live-tracking sync
  useEffect(() => {
    const tracked = guestOrderNumbers.join(",");
    const custTok = readToken(CUSTOMER_TOKEN_STORAGE_KEY);
    const es = new EventSource(
      `/api/realtime?channel=customer&orders=${encodeURIComponent(tracked)}${
        custTok ? `&token=${encodeURIComponent(custTok)}` : ""
      }`
    );

    es.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (
          payload.type === "catalog_updated" ||
          payload.type === "settings_updated" ||
          payload.type === "banner_updated"
        ) {
          fetchStoreData(false);
        }
        if (
          payload.type === "order_updated" ||
          payload.type === "order_created" ||
          payload.type === "notification_created"
        ) {
          fetchCustomerOrders();
          fetchStoreData(false);
          if (payload.summary) {
            showToast(payload.summary);
            if (
              typeof window !== "undefined" &&
              "Notification" in window &&
              Notification.permission === "granted"
            ) {
              new Notification("VFC – Vivek Food Centre", { body: payload.summary });
            }
          }
        }
      } catch {
        // ignore parse
      }
    };

    const pollInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchCustomerOrders();
      }
    }, 8000);

    return () => {
      es.close();
      clearInterval(pollInterval);
    };
  }, [guestOrderNumbers, fetchStoreData, fetchCustomerOrders, showToast]);

  // Sync Cart to PostgreSQL if customer is logged in
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persistCart = useCallback(
    (nextCart: CartEntry[]) => {
      setCart(nextCart);
      if (!customer) {
        try {
          localStorage.setItem("vfc_guest_cart", JSON.stringify(nextCart));
        } catch {
          // ignore
        }
        return;
      }

      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        fetch("/api/customer/cart", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: nextCart }),
        }).catch(() => {});
      }, 300);
    },
    [customer]
  );

  const handleOpenProduct = (p: Product) => {
    setSelectedProduct(p);
    setRecentlyViewedIds((prev) => {
      const next = [p.id, ...prev.filter((id) => id !== p.id)].slice(0, 10);
      try {
        localStorage.setItem("vfc_recent_viewed", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleAddToCart = (
    product: Product,
    quantity = 1,
    notes = "",
    buyImmediately = false
  ) => {
    const existingIdx = cart.findIndex((c) => c.productId === product.id);
    let nextCart: CartEntry[];
    if (existingIdx >= 0) {
      nextCart = cart.map((c, idx) =>
        idx === existingIdx
          ? {
              ...c,
              quantity: Math.min(product.stockQuantity, c.quantity + quantity),
              specialInstructions: notes || c.specialInstructions,
            }
          : c
      );
    } else {
      nextCart = [
        ...cart,
        {
          productId: product.id,
          quantity: Math.min(product.stockQuantity, quantity),
          specialInstructions: notes,
        },
      ];
    }
    persistCart(nextCart);

    if (buyImmediately) {
      setCheckoutIdempotencyKey(`vfc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
      setCheckoutMode(true);
      setActiveTab("cart");
    } else {
      showToast(`Added "${product.name}" to your cart!`);
    }
  };

  const handleUpdateCartQty = (productId: number, delta: number) => {
    const prod = products.find((p) => p.id === productId);
    const maxStock = prod ? prod.stockQuantity : 20;
    const nextCart = cart
      .map((item) =>
        item.productId === productId
          ? { ...item, quantity: Math.min(maxStock, item.quantity + delta) }
          : item
      )
      .filter((item) => item.quantity > 0);
    persistCart(nextCart);
  };

  const handleToggleFavorite = async (productId: number) => {
    if (!customer) {
      setGuestFavIds((prev) =>
        prev.includes(productId)
          ? prev.filter((id) => id !== productId)
          : [...prev, productId]
      );
      showToast("Saved locally! Sign in on Profile to sync favorites.");
      return;
    }

    try {
      const res = await fetch("/api/customer/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      if (res.ok) {
        fetchStoreData(false);
      }
    } catch {}
  };

  const favoriteSet = useMemo(() => {
    return new Set(customer ? customer.favoriteProductIds : guestFavIds);
  }, [customer, guestFavIds]);

  const cartQtyMap = useMemo(() => {
    const m = new Map<number, number>();
    for (const c of cart) m.set(c.productId, c.quantity);
    return m;
  }, [cart]);

  const totalCartItemsCount = useMemo(
    () => cart.reduce((acc, c) => acc + c.quantity, 0),
    [cart]
  );

  // Enriched Cart Rows & Pricing Calculations
  const enrichedCart = useMemo(() => {
    return cart
      .map((entry) => {
        const product = products.find((p) => p.id === entry.productId);
        if (!product) return null;
        return {
          ...entry,
          product,
          lineTotal: Math.round(product.discountedPrice * entry.quantity * 100) / 100,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [cart, products]);

  const cartSubtotal = useMemo(
    () =>
      Math.round(
        enrichedCart.reduce((sum, item) => sum + item.lineTotal, 0) * 100
      ) / 100,
    [enrichedCart]
  );

  const deliveryFee = useMemo(() => {
    if (cartSubtotal === 0) return 0;
    const freeThresh = settings?.freeDeliveryThreshold ?? 249;
    if (cartSubtotal >= freeThresh) return 0;
    if (selectedArea && selectedArea.deliveryFeeOverride !== null) {
      return selectedArea.deliveryFeeOverride;
    }
    return settings?.deliveryCharge ?? 25;
  }, [cartSubtotal, settings, selectedArea]);

  const couponDiscount = useMemo(() => {
    if (!appliedCoupon) return 0;
    return Math.min(cartSubtotal, appliedCoupon.discountAmount);
  }, [appliedCoupon, cartSubtotal]);

  const payableTotal = useMemo(
    () => Math.max(0, Math.round((cartSubtotal - couponDiscount + deliveryFee) * 100) / 100),
    [cartSubtotal, couponDiscount, deliveryFee]
  );

  const minOrderAmount = settings?.minimumOrderAmount ?? 79;
  const belowMinOrder = cartSubtotal > 0 && cartSubtotal < minOrderAmount;

  const handleApplyCoupon = async (codeToValidate?: string) => {
    const code = (codeToValidate ?? couponInput).trim().toUpperCase();
    if (!code) return;
    setCouponError(null);
    setValidatingCoupon(true);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          subtotal: cartSubtotal,
          mobile: mobile || customer?.mobile || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setAppliedCoupon(null);
        setCouponError(data.error || "Invalid coupon");
      } else {
        setCouponInput(data.code);
        setAppliedCoupon({
          code: data.code,
          discountAmount: data.discountAmount,
          description: data.description,
        });
        showToast(`Coupon ${data.code} applied! Saved ₹${data.discountAmount}`);
      }
    } catch {
      setCouponError("Failed to validate coupon.");
    } finally {
      setValidatingCoupon(false);
    }
  };

  // Re-validate coupon if subtotal drops
  useEffect(() => {
    if (appliedCoupon && cartSubtotal === 0) {
      setAppliedCoupon(null);
    }
  }, [cartSubtotal, appliedCoupon]);

  // Checkout Order Placement
  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (placingOrder) return;
    setCheckoutError(null);
    setPlacingOrder(true);

    const idemKey =
      checkoutIdempotencyKey ||
      `vfc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: idemKey,
          customerName: fullName,
          customerMobile: mobile,
          deliveryAddress: addressLine,
          villageArea: villageArea || selectedArea?.areaName || "",
          landmark,
          pinCode: pinCode || selectedArea?.pinCode || "",
          specialInstructions: orderNotes,
          paymentMethod,
          paymentReference: paymentReference || undefined,
          couponCode: appliedCoupon?.code || undefined,
          verificationPhotoKey: verificationPhotoKey || undefined,
          items: enrichedCart.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            specialInstructions: i.specialInstructions,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not place order.");
      }

      const createdOrder: OrderRecord = data.order;
      setConfirmedOrder(createdOrder);
      persistCart([]);
      setAppliedCoupon(null);
      setCouponInput("");
      setVerificationPhotoKey(null);
      setCheckoutMode(false);

      // Save orderNumber for guest tracking persistence too
      setGuestOrderNumbers((prev) => {
        const next = [
          createdOrder.orderNumber,
          ...prev.filter((n) => n !== createdOrder.orderNumber),
        ].slice(0, 25);
        try {
          localStorage.setItem("vfc_guest_orders", JSON.stringify(next));
        } catch {}
        return next;
      });

      fetchCustomerOrders();
      fetchStoreData(false);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : "Failed to place order.");
    } finally {
      setPlacingOrder(false);
    }
  };

  // Search Suggestions & Filtered Sections
  const searchSuggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [searchQuery, products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (vegOnly && !p.isVeg) return false;
      if (selectedCategorySlug !== "all") {
        const cat = categories.find((c) => c.slug === selectedCategorySlug);
        if (cat && p.categoryId !== cat.id) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, vegOnly, selectedCategorySlug, categories, searchQuery]);

  const todaysSpecials = useMemo(
    () => products.filter((p) => p.isTodaysSpecial && (!vegOnly || p.isVeg)),
    [products, vegOnly]
  );
  const popularFoods = useMemo(
    () => products.filter((p) => p.isPopular && (!vegOnly || p.isVeg)),
    [products, vegOnly]
  );
  const discountedProducts = useMemo(
    () =>
      products.filter((p) => p.discountPercent > 0 && (!vegOnly || p.isVeg)),
    [products, vegOnly]
  );
  const recommendedProducts = useMemo(
    () => products.filter((p) => p.isRecommended && (!vegOnly || p.isVeg)),
    [products, vegOnly]
  );
  const recentlyAddedProducts = useMemo(
    () => [...products].filter((p) => !vegOnly || p.isVeg).slice(0, 4),
    [products, vegOnly]
  );

  const activeOrdersCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status !== "Delivered" &&
          o.status !== "Cancelled" &&
          o.status !== "Rejected"
      ).length,
    [orders]
  );

  const unreadNotifCount = useMemo(
    () => (customer?.notifications || []).filter((n) => !n.isRead).length,
    [customer]
  );

  const requestPushPermission = async () => {
    if (typeof window !== "undefined" && "Notification" in window) {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        showToast("Live browser order notifications enabled!");
      }
    }
  };

  if (loading) {
    return <BrandedLoadingScreen />;
  }

  // Maintenance Mode Gate for Customer Website
  if (settings?.maintenanceMode) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-stone-950 text-white p-6 text-center">
        <div className="h-16 w-16 rounded-3xl bg-orange-600 flex items-center justify-center mb-4">
          <AlertTriangle className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-black">{settings.businessName}</h1>
        <p className="mt-2 max-w-md text-sm text-stone-300">
          {settings.maintenanceMessage}
        </p>
        <a
          href={`tel:${settings.contactPhone}`}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-xs font-extrabold text-white"
        >
          <Phone className="h-4 w-4" />
          Call {settings.contactPhone}
        </a>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col pb-24">
      <OfflineBanner />

      {/* Store Closed / Emergency Pause Banner */}
      {settings && !settings.canAcceptOrders && (
        <div className="bg-amber-500 text-stone-950 px-4 py-2 text-center text-xs font-extrabold">
           Kitchen Notice: {settings.businessName} is temporarily paused for new online deliveries right now. You may still browse our menu & track existing orders!
        </div>
      )}

      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 border-b border-stone-200/80 dark:border-stone-800 bg-white/95 dark:bg-stone-950/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-3.5 sm:px-6 py-3 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div
              onClick={() => {
                setActiveTab("home");
                setConfirmedOrder(null);
              }}
              className="cursor-pointer min-w-0"
            >
              <VfcLogo
                logoUrl={settings?.logoUrl}
                businessName={settings?.businessName}
                tagline={settings?.tagline}
              />
            </div>

            <div className="flex items-center gap-2">
              {/* Secret Settings / About Button — tap 15 times to reveal Owner Access */}
              <button
                type="button"
                onClick={handleSecretTap}
                aria-label="Settings and About"
                title="Settings & About"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:border-orange-500 hover:text-orange-600 transition cursor-pointer active:scale-95"
              >
                <Settings className="h-4 w-4" />
              </button>

              {/* Delivery Location Pill */}
              <button
                type="button"
                onClick={() => setShowAreaModal(true)}
                className="hidden md:inline-flex items-center gap-1.5 rounded-xl bg-orange-50 dark:bg-stone-900 border border-orange-200 dark:border-stone-800 px-3 py-2 text-xs font-bold text-stone-800 dark:text-stone-200 hover:border-orange-400 transition cursor-pointer"
              >
                <MapPin className="h-3.5 w-3.5 text-orange-600 shrink-0" />
                <span className="max-w-[150px] truncate">
                  {selectedArea ? selectedArea.areaName : "Select Delivery Area"}
                </span>
                {selectedArea && (
                  <span className="rounded bg-orange-600 px-1.5 py-0.5 text-[10px] text-white">
                    {selectedArea.estimatedMinutes}m
                  </span>
                )}
              </button>

              {/* Theme Toggle */}
              <button
                type="button"
                aria-label="Toggle theme"
                onClick={toggleDarkMode}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:border-orange-400 cursor-pointer"
              >
                {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              </button>

              {/* Notifications Bell */}
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => {
                  setShowNotifications((v) => !v);
                  if (customer && unreadNotifCount > 0) {
                    fetch("/api/auth/customer", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "mark_notifications_read" }),
                    }).then(() => fetchStoreData(false));
                  }
                }}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:border-orange-400 cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-black text-white">
                    {unreadNotifCount}
                  </span>
                )}
              </button>

              {/* Desktop Quick Cart Button */}
              <button
                type="button"
                onClick={() => setActiveTab("cart")}
                className="hidden sm:inline-flex items-center gap-2 rounded-xl bg-orange-600 hover:bg-orange-700 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm cursor-pointer"
              >
                <ShoppingCart className="h-4 w-4" />
                <span>Cart ({totalCartItemsCount})</span>
              </button>
            </div>
          </div>

          {/* Mobile Location Bar + Instant Search Bar */}
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => setShowAreaModal(true)}
              className="md:hidden flex items-center justify-between rounded-xl bg-orange-50/80 dark:bg-stone-900 border border-orange-200/80 dark:border-stone-800 px-3 py-1.5 text-xs font-bold text-stone-800 dark:text-stone-200 cursor-pointer"
            >
              <span className="flex items-center gap-1.5 truncate">
                <MapPin className="h-3.5 w-3.5 text-orange-600 shrink-0" />
                Deliver to: {selectedArea ? selectedArea.areaName : "Choose Area"}
              </span>
              <span className="text-[11px] text-orange-600 font-extrabold shrink-0">
                {selectedArea ? `${selectedArea.estimatedMinutes} mins` : "Change"}
              </span>
            </button>

            <div className="relative flex-1">
              <div className="flex items-center rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-100/80 dark:bg-stone-900 px-3.5 py-2 focus-within:border-orange-500 focus-within:bg-white dark:focus-within:bg-stone-900 transition">
                <Search className="h-4 w-4 text-orange-500 shrink-0 mr-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Poha, Masala Omelette, Samosa, Kulhad Chai..."
                  className="w-full bg-transparent text-xs sm:text-sm font-medium focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="text-stone-400 hover:text-stone-600 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Instant Live Search Suggestions Dropdown */}
              {searchFocused && searchSuggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl divide-y divide-stone-100 dark:divide-stone-800 overflow-hidden">
                  {searchSuggestions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onMouseDown={() => {
                        handleOpenProduct(item);
                        setSearchFocused(false);
                      }}
                      className="w-full flex items-center justify-between gap-3 p-3 hover:bg-orange-50/70 dark:hover:bg-stone-800 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-10 w-10 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <VegBadge isVeg={item.isVeg} />
                            <p className="text-xs font-bold text-stone-900 dark:text-white truncate">
                              {item.name}
                            </p>
                          </div>
                          <p className="text-[11px] text-stone-500 truncate">
                            {item.prepTimeMinutes} mins prep
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-black text-orange-600 shrink-0">
                        ₹{item.discountedPrice}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* In-App Notifications Popover */}
      {showNotifications && (
        <div className="fixed right-4 top-20 z-50 w-80 sm:w-96 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2.5">
            <h4 className="text-sm font-black">Order & Account Notifications</h4>
            <button
              type="button"
              onClick={() => setShowNotifications(false)}
              className="text-stone-400 hover:text-stone-600 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "default" && (
              <button
                type="button"
                onClick={requestPushPermission}
                className="w-full rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800 px-3 py-2 text-xs font-bold text-orange-700 dark:text-orange-300 cursor-pointer"
              >
                Enable Live Push Alerts for Order Updates
              </button>
            )}
          {!customer ? (
            <p className="text-xs text-stone-500 py-3">
              Sign in with your mobile OTP on the Profile tab to save all order notifications across devices!
            </p>
          ) : customer.notifications.length === 0 ? (
            <p className="text-xs text-stone-500 py-3">No notifications yet.</p>
          ) : (
            <div className="max-h-72 overflow-y-auto space-y-2">
              {customer.notifications.map((n) => (
                <div
                  key={n.id}
                  className="rounded-xl bg-stone-50 dark:bg-stone-800/60 p-3 text-xs space-y-1"
                >
                  <p className="font-bold text-stone-900 dark:text-white">{n.title}</p>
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

      {/* Main Content Body */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-3.5 sm:px-6 py-5">
        {/* Order Confirmation Screen */}
        {confirmedOrder ? (
          <div className="max-w-xl mx-auto rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-6 sm:p-8 shadow-xl text-center space-y-5">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <div>
              <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-3 py-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                Order Sent Live to VFC Kitchen!
              </span>
              <h2 className="mt-3 text-2xl font-black text-stone-900 dark:text-white">
                Thank You, {confirmedOrder.customerName}!
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-stone-500">
                Order ID:{" "}
                <strong className="text-orange-600">#{confirmedOrder.orderNumber}</strong> • Total{" "}
                <strong>₹{confirmedOrder.totalAmount}</strong> ({confirmedOrder.paymentMethod})
              </p>
            </div>

            <div className="rounded-2xl bg-stone-50 dark:bg-stone-800/50 p-4 text-left text-xs space-y-1.5 border border-stone-200 dark:border-stone-800">
              <p className="font-bold text-stone-800 dark:text-stone-200">
                Delivering To: {confirmedOrder.deliveryAddress}, {confirmedOrder.villageArea} ({confirmedOrder.pinCode})
              </p>
              <p className="text-stone-500">
                Live Status: <strong className="text-orange-600">{confirmedOrder.status}</strong>
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  const ord = confirmedOrder;
                  setConfirmedOrder(null);
                  setActiveTab("orders");
                  setTrackingOrder(ord);
                }}
                className="rounded-xl bg-orange-600 hover:bg-orange-700 py-3 text-xs sm:text-sm font-extrabold text-white shadow-md cursor-pointer"
              >
                Track Live Order Progress
              </button>
              <button
                type="button"
                onClick={() => downloadOrderInvoice(confirmedOrder, settings)}
                className="rounded-xl border border-stone-300 dark:border-stone-700 py-3 text-xs sm:text-sm font-bold cursor-pointer"
              >
                Download Official Invoice
              </button>
            </div>
          </div>
        ) : activeTab === "home" ? (
          /* ================= HOME TAB ================= */
          <div className="space-y-8">
            {/* Promotional Carousel */}
            <BannerCarousel
              banners={banners}
              onActionClick={(link) => {
                if (link.startsWith("#cat-")) {
                  const slug = link.replace("#cat-", "");
                  setSelectedCategorySlug(slug);
                  setActiveTab("categories");
                } else {
                  document.getElementById("menu-section")?.scrollIntoView({ behavior: "smooth" });
                }
              }}
            />

            {/* Active Promo Coupons Strip */}
            {coupons.length > 0 && (
              <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-1">
                {coupons.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => {
                      navigator.clipboard?.writeText(c.code);
                      setCouponInput(c.code);
                      showToast(`Copied coupon code: ${c.code}`);
                    }}
                    className="flex items-center gap-2.5 shrink-0 rounded-2xl border border-dashed border-orange-400 bg-orange-50/70 dark:bg-orange-950/30 px-4 py-2.5 cursor-pointer hover:bg-orange-100/70 transition"
                  >
                    <Tag className="h-4 w-4 text-orange-600 shrink-0" />
                    <div>
                      <p className="text-xs font-black text-orange-700 dark:text-orange-300">
                        USE CODE: {c.code}
                      </p>
                      <p className="text-[11px] text-stone-600 dark:text-stone-400">
                        {c.description ||
                          (c.discountType === "percentage"
                            ? `${c.discountValue}% OFF above ₹${c.minOrderValue}`
                            : `Flat ₹${c.discountValue} OFF above ₹${c.minOrderValue}`)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Food Categories Horizontal Rail + Pure Veg Filter */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg sm:text-xl font-black tracking-tight text-stone-900 dark:text-white">
                  Explore Categories
                </h2>
                <button
                  type="button"
                  onClick={() => setVegOnly((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold transition cursor-pointer ${
                    vegOnly
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200"
                  }`}
                >
                  <VegBadge isVeg={true} />
                  Pure Veg Only
                </button>
              </div>

              <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategorySlug("all")}
                  className={`flex flex-col items-center gap-1.5 shrink-0 rounded-2xl p-2.5 min-w-[78px] border transition cursor-pointer ${
                    selectedCategorySlug === "all"
                      ? "border-orange-500 bg-orange-500 text-white shadow-md shadow-orange-500/20"
                      : "border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900"
                  }`}
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-100 dark:bg-stone-800 text-orange-600">
                    <Flame className="h-6 w-6" />
                  </div>
                  <span className="text-[11px] font-extrabold">All Foods</span>
                </button>

                {categories.map((cat) => {
                  const active = selectedCategorySlug === cat.slug;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategorySlug(cat.slug)}
                      className={`flex flex-col items-center gap-1.5 shrink-0 rounded-2xl p-2.5 min-w-[84px] border transition cursor-pointer ${
                        active
                          ? "border-orange-500 bg-orange-500 text-white shadow-md shadow-orange-500/20"
                          : "border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 hover:border-orange-300"
                      }`}
                    >
                      {cat.imageUrl ? (
                        <img
                          src={cat.imageUrl}
                          alt={cat.name}
                          className="h-12 w-12 rounded-xl object-cover"
                        />
                      ) : (
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-100 dark:bg-stone-800 text-orange-600 font-black">
                          {cat.name.charAt(0)}
                        </div>
                      )}
                      <span className="text-[11px] font-extrabold truncate max-w-[80px]">
                        {cat.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Filtered Menu Grid when searching or filtering a specific category */}
            {(searchQuery.trim() !== "" || selectedCategorySlug !== "all") && (
              <section id="menu-section" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg sm:text-xl font-black">
                    {searchQuery.trim()
                      ? `Search Results for "${searchQuery}"`
                      : categories.find((c) => c.slug === selectedCategorySlug)?.name ||
                        "Filtered Dishes"}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSelectedCategorySlug("all");
                    }}
                    className="text-xs font-bold text-orange-600 cursor-pointer"
                  >
                    Show All Sections
                  </button>
                </div>

                {filteredProducts.length === 0 ? (
                  <div className="rounded-3xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-10 text-center">
                    <p className="text-sm font-bold text-stone-600 dark:text-stone-300">
                      No matching dishes found right now.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {filteredProducts.map((p) => (
                      <FoodCard
                        key={p.id}
                        product={p}
                        cartQty={cartQtyMap.get(p.id) || 0}
                        isFavorite={favoriteSet.has(p.id)}
                        onSelect={handleOpenProduct}
                        onQuickAdd={(prod) => handleAddToCart(prod, 1)}
                        onUpdateQty={handleUpdateCartQty}
                        onToggleFavorite={handleToggleFavorite}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Curated Homepage Discovery Sections */}
            {searchQuery.trim() === "" && selectedCategorySlug === "all" && (
              <>
                {todaysSpecials.length > 0 && (
                  <section id="menu-section" className="space-y-4">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-5 w-5 text-orange-500" />
                      <h2 className="text-lg sm:text-xl font-black">Today&apos;s Chef Specials</h2>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {todaysSpecials.slice(0, 4).map((p) => (
                        <FoodCard
                          key={p.id}
                          product={p}
                          cartQty={cartQtyMap.get(p.id) || 0}
                          isFavorite={favoriteSet.has(p.id)}
                          onSelect={handleOpenProduct}
                          onQuickAdd={(prod) => handleAddToCart(prod, 1)}
                          onUpdateQty={handleUpdateCartQty}
                          onToggleFavorite={handleToggleFavorite}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {popularFoods.length > 0 && (
                  <section className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Flame className="h-5 w-5 text-orange-600" />
                        <h2 className="text-lg sm:text-xl font-black">Popular at VFC</h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab("categories")}
                        className="inline-flex items-center gap-1 text-xs font-extrabold text-orange-600 cursor-pointer"
                      >
                        Full Menu <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {popularFoods.slice(0, 8).map((p) => (
                        <FoodCard
                          key={p.id}
                          product={p}
                          cartQty={cartQtyMap.get(p.id) || 0}
                          isFavorite={favoriteSet.has(p.id)}
                          onSelect={handleOpenProduct}
                          onQuickAdd={(prod) => handleAddToCart(prod, 1)}
                          onUpdateQty={handleUpdateCartQty}
                          onToggleFavorite={handleToggleFavorite}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {discountedProducts.length > 0 && (
                  <section id="discounted-section" className="space-y-4">
                    <div className="flex items-center gap-2">
                      <Tag className="h-5 w-5 text-emerald-600" />
                      <h2 className="text-lg sm:text-xl font-black">Super Saver Combos & Deals</h2>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {discountedProducts.slice(0, 4).map((p) => (
                        <FoodCard
                          key={p.id}
                          product={p}
                          cartQty={cartQtyMap.get(p.id) || 0}
                          isFavorite={favoriteSet.has(p.id)}
                          onSelect={handleOpenProduct}
                          onQuickAdd={(prod) => handleAddToCart(prod, 1)}
                          onUpdateQty={handleUpdateCartQty}
                          onToggleFavorite={handleToggleFavorite}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {recommendedProducts.length > 0 && (
                  <section className="space-y-4">
                    <h2 className="text-lg sm:text-xl font-black">Recommended For You</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {recommendedProducts.slice(0, 4).map((p) => (
                        <FoodCard
                          key={p.id}
                          product={p}
                          cartQty={cartQtyMap.get(p.id) || 0}
                          isFavorite={favoriteSet.has(p.id)}
                          onSelect={handleOpenProduct}
                          onQuickAdd={(prod) => handleAddToCart(prod, 1)}
                          onUpdateQty={handleUpdateCartQty}
                          onToggleFavorite={handleToggleFavorite}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {recentlyAddedProducts.length > 0 && (
                  <section className="space-y-4">
                    <h2 className="text-lg sm:text-xl font-black">Freshly Added to Menu</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {recentlyAddedProducts.map((p) => (
                        <FoodCard
                          key={p.id}
                          product={p}
                          cartQty={cartQtyMap.get(p.id) || 0}
                          isFavorite={favoriteSet.has(p.id)}
                          onSelect={handleOpenProduct}
                          onQuickAdd={(prod) => handleAddToCart(prod, 1)}
                          onUpdateQty={handleUpdateCartQty}
                          onToggleFavorite={handleToggleFavorite}
                        />
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}

            {/* Business Information & Footer */}
            <footer className="mt-12 rounded-3xl bg-stone-900 text-stone-300 p-6 sm:p-10 border border-stone-800 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="space-y-3">
                  <div className="text-white">
                    <h3 className="text-xl font-black text-orange-500">
                      {settings?.businessName || "VFC – Vivek Food Centre"}
                    </h3>
                    <p className="text-xs font-semibold text-stone-400 mt-0.5">
                      {settings?.tagline || "Fresh Food. Easy Ordering. Happy Moments."}
                    </p>
                  </div>
                  <p className="text-xs text-stone-400 leading-relaxed">
                    Prepared fresh to order in our hygienic kitchen. From morning Indori Kanda Poha & Masala Omelettes to evening Samosas & Kulhad Chai.
                  </p>
                </div>

                <div className="space-y-2 text-xs">
                  <h4 className="text-sm font-extrabold text-white">Store Hours & Location</h4>
                  <p className="flex items-start gap-2 text-stone-400">
                    <MapPin className="h-4 w-4 text-orange-500 shrink-0 mt-0.5" />
                    <span>{settings?.businessAddress}</span>
                  </p>
                  <p className="flex items-center gap-2 text-stone-400">
                    <Clock className="h-4 w-4 text-orange-500 shrink-0" />
                    <span>
                      Daily: {settings?.openingTime} – {settings?.closingTime}
                    </span>
                  </p>
                  <p className="text-stone-400">
                    Free Delivery above ₹{settings?.freeDeliveryThreshold} • Min Order ₹
                    {settings?.minimumOrderAmount}
                  </p>
                </div>

                <div className="space-y-3 text-xs">
                  <h4 className="text-sm font-extrabold text-white">Instant Support</h4>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`tel:${settings?.contactPhone}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 px-3.5 py-2 font-bold text-white"
                    >
                      <Phone className="h-3.5 w-3.5 text-orange-400" />
                      {settings?.contactPhone}
                    </a>
                    <a
                      href={`https://wa.me/${(settings?.whatsappNumber || "").replace(
                        /\D/g,
                        ""
                      )}?text=${encodeURIComponent(
                        "Hi VFC – Vivek Food Centre! I have a question."
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 font-bold text-white"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp Us
                    </a>
                  </div>
                  <div className="flex flex-wrap gap-3 pt-1 text-stone-400">
                    {settings?.socialLinks?.instagram && (
                      <a
                        href={settings.socialLinks.instagram}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:text-orange-400"
                      >
                        Instagram
                      </a>
                    )}
                    {settings?.socialLinks?.facebook && (
                      <a
                        href={settings.socialLinks.facebook}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:text-orange-400"
                      >
                        Facebook
                      </a>
                    )}
                    {settings?.socialLinks?.maps && (
                      <a
                        href={settings.socialLinks.maps}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:text-orange-400"
                      >
                        Google Maps
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="border-t border-stone-800 pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-stone-500">
                <span>
                  © {new Date().getFullYear()} {settings?.businessName}. All rights reserved.
                </span>
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setActiveTab("profile")}
                    className="hover:text-orange-400 cursor-pointer"
                  >
                    Privacy Policy • Terms • Cancellation Rules
                  </button>
                  <button
                    type="button"
                    onClick={() => setAboutOpen(true)}
                    className="hover:text-orange-400 cursor-pointer"
                  >
                    About VFC
                  </button>
                </div>
              </div>
            </footer>
          </div>
        ) : activeTab === "categories" ? (
          /* ================= CATEGORIES TAB ================= */
          <div className="space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-black">Browse Menu by Category</h1>
                <p className="text-xs text-stone-500">
                  Freshly prepared dishes across {categories.length} categories
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVegOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold cursor-pointer ${
                  vegOnly
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-stone-300 dark:border-stone-700"
                }`}
              >
                <VegBadge isVeg={true} />
                Pure Veg Filter
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategorySlug("all")}
                className={`rounded-xl px-3.5 py-2 text-xs font-extrabold cursor-pointer ${
                  selectedCategorySlug === "all"
                    ? "bg-orange-600 text-white"
                    : "bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800"
                }`}
              >
                All ({products.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategorySlug(cat.slug)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-extrabold cursor-pointer ${
                    selectedCategorySlug === cat.slug
                      ? "bg-orange-600 text-white"
                      : "bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredProducts.map((p) => (
                <FoodCard
                  key={p.id}
                  product={p}
                  cartQty={cartQtyMap.get(p.id) || 0}
                  isFavorite={favoriteSet.has(p.id)}
                  onSelect={handleOpenProduct}
                  onQuickAdd={(prod) => handleAddToCart(prod, 1)}
                  onUpdateQty={handleUpdateCartQty}
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </div>
          </div>
        ) : activeTab === "orders" ? (
          /* ================= MY ORDERS TAB ================= */
          <div className="max-w-4xl mx-auto space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h1 className="text-xl sm:text-2xl font-black">My Orders & Live Tracking</h1>
                <p className="text-xs text-stone-500">
                  Real-time kitchen & delivery updates without refreshing
                </p>
              </div>
              {!customer && (
                <button
                  type="button"
                  onClick={() => setActiveTab("profile")}
                  className="rounded-xl bg-orange-50 dark:bg-stone-900 border border-orange-200 dark:border-stone-800 px-3 py-1.5 text-xs font-bold text-orange-600 cursor-pointer"
                >
                  Sign In via OTP to Sync All Orders
                </button>
              )}
            </div>

            {/* Status Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {[
                { label: "All", value: "All" },
                { label: "Pending", value: "Order Placed" },
                { label: "Accepted", value: "Order Accepted" },
                { label: "Preparing", value: "Food Preparing" },
                { label: "Out for Delivery", value: "Out for Delivery" },
                { label: "Delivered", value: "Delivered" },
                { label: "Cancelled", value: "Cancelled" },
              ].map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setOrderStatusFilter(tab.value)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                    orderStatusFilter === tab.value
                      ? "bg-orange-600 text-white shadow-sm"
                      : "bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {(() => {
              const visibleOrders = orders.filter((o) => {
                if (orderStatusFilter === "All") return true;
                if (orderStatusFilter === "Cancelled") {
                  return o.status === "Cancelled" || o.status === "Rejected";
                }
                return o.status === orderStatusFilter;
              });

              if (visibleOrders.length === 0) {
                return (
                  <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-10 text-center space-y-4">
                    <ClipboardList className="h-12 w-12 text-orange-500 mx-auto" />
                    <div>
                      <h3 className="text-base font-black">No Orders Found</h3>
                      <p className="mt-1 text-xs text-stone-500">
                        Hungry for hot Poha, Samosas, or Kulhad Chai? Place an order and watch live progress here!
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("home")}
                      className="rounded-xl bg-orange-600 px-5 py-2.5 text-xs font-extrabold text-white cursor-pointer"
                    >
                      Explore VFC Menu
                    </button>
                  </div>
                );
              }

              return (
                <div className="space-y-3.5">
                  {visibleOrders.map((ord) => {
                    const firstImg = ord.items?.[0]?.productImage || "/images/foods/poha.jpg";
                    const itemSummary = (ord.items || [])
                      .map((i) => `${i.productName} × ${i.quantity}`)
                      .join(", ");

                    const badgeColor =
                      ord.status === "Delivered"
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : ord.status === "Cancelled" || ord.status === "Rejected"
                        ? "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300"
                        : "bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300";

                    return (
                      <div
                        key={ord.id}
                        onClick={() => setTrackingOrder(ord)}
                        className="rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-4 shadow-xs hover:border-orange-400 transition cursor-pointer"
                      >
                        <div className="flex items-start gap-3.5">
                          <img
                            src={firstImg}
                            alt={ord.orderNumber}
                            className="h-16 w-16 rounded-2xl object-cover shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-xs font-black text-orange-600">
                                #{ord.orderNumber}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${badgeColor}`}
                              >
                                {ord.status}
                              </span>
                            </div>
                            <p className="mt-1 text-sm font-bold text-stone-900 dark:text-white line-clamp-1">
                              {itemSummary}
                            </p>
                            <div className="mt-2 flex items-center justify-between text-xs text-stone-500">
                              <span>
                                {new Date(ord.createdAt).toLocaleString("en-IN", {
                                  dateStyle: "medium",
                                  timeStyle: "short",
                                })}
                              </span>
                              <span className="text-sm font-black text-stone-900 dark:text-white">
                                ₹{ord.totalAmount}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        ) : activeTab === "cart" ? (
          /* ================= SHOPPING CART & CHECKOUT TAB ================= */
          <div className="max-w-5xl mx-auto">
            {enrichedCart.length === 0 ? (
              <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-12 text-center space-y-4">
                <ShoppingCart className="h-14 w-14 text-orange-500 mx-auto" />
                <h2 className="text-xl font-black">Your VFC Cart is Empty</h2>
                <p className="text-xs sm:text-sm text-stone-500 max-w-md mx-auto">
                  Add steaming Poha, Masala Omelette, Samosas, or Kulhad Chai to start your fresh food order!
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("home")}
                  className="rounded-xl bg-orange-600 hover:bg-orange-700 px-6 py-3 text-xs sm:text-sm font-extrabold text-white shadow-md cursor-pointer"
                >
                  Browse Fresh Menu
                </button>
              </div>
            ) : !checkoutMode ? (
              /* ---- CART REVIEW SCREEN ---- */
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-4">
                  <div className="flex items-center justify-between">
                    <h1 className="text-xl sm:text-2xl font-black">
                      Shopping Cart ({totalCartItemsCount} items)
                    </h1>
                    <button
                      type="button"
                      onClick={() => persistCart([])}
                      className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                    >
                      Clear Cart
                    </button>
                  </div>

                  {/* Free Delivery Progress Bar */}
                  {settings && cartSubtotal < settings.freeDeliveryThreshold && (
                    <div className="rounded-2xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900 p-3.5 text-xs">
                      <p className="font-bold text-orange-800 dark:text-orange-200">
                        Add ₹{Math.ceil(settings.freeDeliveryThreshold - cartSubtotal)} more for{" "}
                        <strong>FREE Delivery!</strong>
                      </p>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-orange-200 dark:bg-stone-800">
                        <div
                          className="h-full rounded-full bg-orange-600 transition-all"
                          style={{
                            width: `${Math.min(
                              100,
                              (cartSubtotal / settings.freeDeliveryThreshold) * 100
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 divide-y divide-stone-200 dark:divide-stone-800">
                    {enrichedCart.map((item) => (
                      <div key={item.productId} className="p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={item.product.imageUrl}
                              alt={item.product.name}
                              className="h-16 w-16 rounded-2xl object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <VegBadge isVeg={item.product.isVeg} />
                                <h3 className="text-sm font-extrabold truncate">
                                  {item.product.name}
                                </h3>
                              </div>
                              <p className="text-xs font-bold text-orange-600 mt-0.5">
                                ₹{item.product.discountedPrice} each
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="flex items-center gap-2 rounded-xl border border-stone-200 dark:border-stone-700 px-2 py-1">
                              <button
                                type="button"
                                onClick={() => handleUpdateCartQty(item.productId, -1)}
                                className="p-0.5 cursor-pointer"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="text-xs font-black w-5 text-center">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleUpdateCartQty(item.productId, 1)}
                                className="p-0.5 text-orange-600 cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <span className="text-sm font-black w-14 text-right">
                              ₹{item.lineTotal}
                            </span>
                            <button
                              type="button"
                              aria-label="Remove item"
                              onClick={() =>
                                persistCart(cart.filter((c) => c.productId !== item.productId))
                              }
                              className="text-stone-400 hover:text-red-500 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <input
                          type="text"
                          value={item.specialInstructions}
                          onChange={(e) => {
                            const val = e.target.value;
                            persistCart(
                              cart.map((c) =>
                                c.productId === item.productId
                                  ? { ...c, specialInstructions: val }
                                  : c
                              )
                            );
                          }}
                          placeholder="Add cooking instruction for this item (optional)..."
                          className="w-full rounded-xl bg-stone-50 dark:bg-stone-800/70 px-3 py-1.5 text-xs text-stone-700 dark:text-stone-300 focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Bill Summary & Coupon Box */}
                <div className="space-y-4">
                  <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 space-y-4 shadow-sm">
                    <h3 className="text-base font-black">Apply Promo Coupon</h3>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder="Enter coupon code"
                        className="flex-1 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-xs font-bold uppercase"
                      />
                      {appliedCoupon ? (
                        <button
                          type="button"
                          onClick={() => {
                            setAppliedCoupon(null);
                            setCouponInput("");
                          }}
                          className="rounded-xl bg-red-100 text-red-700 px-3.5 py-2 text-xs font-bold cursor-pointer"
                        >
                          Remove
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={validatingCoupon || !couponInput.trim()}
                          onClick={() => handleApplyCoupon()}
                          className="rounded-xl bg-stone-900 dark:bg-orange-600 px-4 py-2 text-xs font-extrabold text-white cursor-pointer disabled:opacity-50"
                        >
                          {validatingCoupon ? "..." : "Apply"}
                        </button>
                      )}
                    </div>
                    {couponError && (
                      <p className="text-xs font-semibold text-red-600">{couponError}</p>
                    )}
                    {appliedCoupon && (
                      <p className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {appliedCoupon.code} applied (-₹{couponDiscount.toFixed(2)})
                      </p>
                    )}

                    {coupons.length > 0 && !appliedCoupon && (
                      <div className="space-y-1.5 pt-1">
                        <p className="text-[11px] font-bold text-stone-400 uppercase">
                          Available Coupons:
                        </p>
                        {coupons.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleApplyCoupon(c.code)}
                            className="w-full flex items-center justify-between rounded-xl border border-dashed border-orange-300 dark:border-stone-700 px-3 py-2 text-left text-xs hover:bg-orange-50/50 dark:hover:bg-stone-800 cursor-pointer"
                          >
                            <span className="font-black text-orange-600">{c.code}</span>
                            <span className="text-[11px] text-stone-500">Tap to Apply</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 space-y-3 shadow-sm">
                    <h3 className="text-base font-black">Bill Details</h3>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between text-stone-600 dark:text-stone-400">
                        <span>Item Subtotal</span>
                        <span className="font-bold text-stone-900 dark:text-white">
                          ₹{cartSubtotal.toFixed(2)}
                        </span>
                      </div>
                      {couponDiscount > 0 && (
                        <div className="flex justify-between text-emerald-600 font-bold">
                          <span>Coupon Discount ({appliedCoupon?.code})</span>
                          <span>-₹{couponDiscount.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-stone-600 dark:text-stone-400">
                        <span>
                          Delivery Charge{" "}
                          {selectedArea ? `(${selectedArea.areaName.split(" ")[0]})` : ""}
                        </span>
                        <span className="font-bold text-stone-900 dark:text-white">
                          {deliveryFee === 0 ? (
                            <span className="text-emerald-600">FREE</span>
                          ) : (
                            `₹${deliveryFee.toFixed(2)}`
                          )}
                        </span>
                      </div>
                      <div className="border-t border-stone-200 dark:border-stone-800 pt-2.5 flex justify-between text-base font-black">
                        <span>Final Payable</span>
                        <span className="text-orange-600">₹{payableTotal.toFixed(2)}</span>
                      </div>
                    </div>

                    {belowMinOrder && (
                      <div className="rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 p-3 text-xs font-semibold text-amber-800 dark:text-amber-200">
                        Minimum order amount is ₹{minOrderAmount}. Add ₹
                        {Math.ceil(minOrderAmount - cartSubtotal)} more to proceed!
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={belowMinOrder || !settings?.canAcceptOrders}
                      onClick={() => {
                        setCheckoutIdempotencyKey(
                          `vfc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
                        );
                        setCheckoutMode(true);
                      }}
                      className="w-full rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 py-3.5 text-sm font-extrabold text-white shadow-md shadow-orange-500/25 transition cursor-pointer disabled:opacity-50"
                    >
                      {!settings?.canAcceptOrders
                        ? "Store Currently Closed for Orders"
                        : `Proceed to Checkout • ₹${payableTotal.toFixed(2)}`}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* ---- PROFESSIONAL CHECKOUT PAGE ---- */
              <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-5">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setCheckoutMode(false)}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-300 dark:border-stone-700 cursor-pointer"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <div>
                      <h1 className="text-xl sm:text-2xl font-black">Secure Checkout</h1>
                      <p className="text-xs text-stone-500">
                        Enter your delivery details & confirm your fresh VFC order
                      </p>
                    </div>
                  </div>

                  {checkoutError && (
                    <div className="rounded-2xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 p-4 text-xs font-bold text-red-700 dark:text-red-300">
                      {checkoutError}
                    </div>
                  )}

                  {/* Saved Addresses Quick Selector for Logged-in Customer */}
                  {customer && customer.addresses.length > 0 && (
                    <div className="rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-4 space-y-2.5">
                      <p className="text-xs font-extrabold uppercase text-stone-500">
                        1-Tap Select Saved Address
                      </p>
                      <div className="flex gap-2.5 overflow-x-auto no-scrollbar">
                        {customer.addresses.map((addr) => (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => {
                              setFullName(addr.fullName);
                              setMobile(addr.mobile);
                              setAddressLine(addr.addressLine);
                              setVillageArea(addr.villageArea);
                              setLandmark(addr.landmark || "");
                              setPinCode(addr.pinCode);
                            }}
                            className="shrink-0 rounded-xl border border-orange-200 dark:border-stone-700 bg-orange-50/50 dark:bg-stone-800 px-3.5 py-2 text-left text-xs hover:border-orange-500 cursor-pointer"
                          >
                            <span className="font-black text-orange-600">{addr.label}</span>
                            <p className="font-semibold truncate max-w-[180px]">
                              {addr.addressLine}
                            </p>
                            <p className="text-[11px] text-stone-500">
                              {addr.villageArea} • {addr.pinCode}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Customer & Delivery Address Details */}
                  <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 sm:p-6 space-y-4">
                    <h3 className="text-base font-black">1. Delivery Contact & Address</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-bold mb-1">Full Name *</label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Your full name"
                          className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 py-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">
                          10-Digit Mobile Number *
                        </label>
                        <input
                          type="tel"
                          required
                          maxLength={10}
                          value={mobile}
                          onChange={(e) =>
                            setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))
                          }
                          placeholder="98XXXXXXXX"
                          className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 py-2.5 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold mb-1">
                          Complete Delivery Address (House / Shop / Street) *
                        </label>
                        <input
                          type="text"
                          required
                          value={addressLine}
                          onChange={(e) => setAddressLine(e.target.value)}
                          placeholder="House/Flat No., Building, Street Name"
                          className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 py-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">Village / Area *</label>
                        <input
                          type="text"
                          required
                          list="vfc-areas-list"
                          value={villageArea}
                          onChange={(e) => {
                            const val = e.target.value;
                            setVillageArea(val);
                            const matched = deliveryAreas.find(
                              (a) => a.areaName.toLowerCase() === val.toLowerCase()
                            );
                            if (matched) {
                              setSelectedArea(matched);
                              setPinCode(matched.pinCode);
                            }
                          }}
                          placeholder="Select or type Village / Area"
                          className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 py-2.5 text-sm"
                        />
                        <datalist id="vfc-areas-list">
                          {deliveryAreas
                            .filter((a) => a.isDeliverable)
                            .map((a) => (
                              <option key={a.id} value={a.areaName} />
                            ))}
                        </datalist>
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">6-Digit PIN Code *</label>
                        <input
                          type="text"
                          required
                          maxLength={6}
                          value={pinCode}
                          onChange={(e) =>
                            setPinCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                          }
                          placeholder="452001"
                          className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 py-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">
                          Nearby Landmark (Optional)
                        </label>
                        <input
                          type="text"
                          value={landmark}
                          onChange={(e) => setLandmark(e.target.value)}
                          placeholder="Opposite Bank / Near Park"
                          className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 py-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">
                          Delivery / Kitchen Instructions
                        </label>
                        <input
                          type="text"
                          value={orderNotes}
                          onChange={(e) => setOrderNotes(e.target.value)}
                          placeholder="e.g. Ring bell once, pack extra chutney"
                          className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 py-2.5 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Optional Photo Verification */}
                  {settings?.photoVerificationEnabled && (
                    <PhotoVerificationCapture
                      required={settings.photoVerificationRequired}
                      verificationPhotoKey={verificationPhotoKey}
                      onVerifiedChange={setVerificationPhotoKey}
                    />
                  )}

                  {/* Payment Method Selection */}
                  <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 sm:p-6 space-y-4">
                    <h3 className="text-base font-black">2. Choose Payment Method</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {settings?.allowCod && (
                        <button
                          type="button"
                          onClick={() => setPaymentMethod("COD")}
                          className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left cursor-pointer ${
                            paymentMethod === "COD"
                              ? "border-orange-600 bg-orange-50/70 dark:bg-orange-950/30 ring-1 ring-orange-600"
                              : "border-stone-200 dark:border-stone-800"
                          }`}
                        >
                          <Banknote className="h-5 w-5 text-emerald-600 shrink-0" />
                          <div>
                            <p className="text-xs font-black">Cash on Delivery</p>
                            <p className="text-[11px] text-stone-500">Pay at your doorstep</p>
                          </div>
                        </button>
                      )}

                      {settings?.allowUpi && (
                        <button
                          type="button"
                          onClick={() => setPaymentMethod("UPI")}
                          className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left cursor-pointer ${
                            paymentMethod === "UPI"
                              ? "border-orange-600 bg-orange-50/70 dark:bg-orange-950/30 ring-1 ring-orange-600"
                              : "border-stone-200 dark:border-stone-800"
                          }`}
                        >
                          <Smartphone className="h-5 w-5 text-orange-600 shrink-0" />
                          <div>
                            <p className="text-xs font-black">UPI Instant Pay</p>
                            <p className="text-[11px] text-stone-500">GPay / PhonePe / Paytm</p>
                          </div>
                        </button>
                      )}

                      {settings?.allowOnlineGateway && (
                        <button
                          type="button"
                          onClick={() => setPaymentMethod("ONLINE")}
                          className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left cursor-pointer ${
                            paymentMethod === "ONLINE"
                              ? "border-orange-600 bg-orange-50/70 dark:bg-orange-950/30 ring-1 ring-orange-600"
                              : "border-stone-200 dark:border-stone-800"
                          }`}
                        >
                          <CreditCard className="h-5 w-5 text-blue-600 shrink-0" />
                          <div>
                            <p className="text-xs font-black">Online Payment</p>
                            <p className="text-[11px] text-stone-500">
                              {settings.onlineGatewayLabel}
                            </p>
                          </div>
                        </button>
                      )}
                    </div>

                    {paymentMethod === "UPI" && (
                      <div className="rounded-2xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 p-4 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <span>
                            Official VFC UPI ID:{" "}
                            <strong className="text-orange-600">{settings?.upiId}</strong>
                          </span>
                          <a
                            href={`upi://pay?pa=${encodeURIComponent(
                              settings?.upiId || "vivekfoodcentre@upi"
                            )}&pn=${encodeURIComponent(
                              settings?.businessName || "VFC"
                            )}&am=${payableTotal.toFixed(2)}&cu=INR`}
                            className="rounded-lg bg-orange-600 px-3 py-1.5 font-bold text-white"
                          >
                            Open UPI App (₹{payableTotal.toFixed(2)})
                          </a>
                        </div>
                        <input
                          type="text"
                          value={paymentReference}
                          onChange={(e) => setPaymentReference(e.target.value)}
                          placeholder="Enter 12-digit UPI UTR / Reference No. (optional if paying rider via QR)"
                          className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-xs"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Final Order Summary Sticky Box */}
                <div className="space-y-4">
                  <div className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 space-y-4 shadow-md sticky top-28">
                    <h3 className="text-base font-black">Final Order Summary</h3>
                    <div className="max-h-56 overflow-y-auto divide-y divide-stone-100 dark:divide-stone-800 text-xs">
                      {enrichedCart.map((i) => (
                        <div key={i.productId} className="py-2 flex justify-between gap-2">
                          <div>
                            <p className="font-bold">
                              {i.product.name} × {i.quantity}
                            </p>
                            {i.specialInstructions && (
                              <p className="text-[11px] text-orange-600">
                                Note: {i.specialInstructions}
                              </p>
                            )}
                          </div>
                          <span className="font-bold shrink-0">₹{i.lineTotal}</span>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-stone-200 dark:border-stone-800 pt-3 space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span>Subtotal</span>
                        <span>₹{cartSubtotal.toFixed(2)}</span>
                      </div>
                      {couponDiscount > 0 && (
                        <div className="flex justify-between text-emerald-600 font-bold">
                          <span>Coupon ({appliedCoupon?.code})</span>
                          <span>-₹{couponDiscount.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span>Delivery Charge</span>
                        <span>{deliveryFee === 0 ? "FREE" : `₹${deliveryFee.toFixed(2)}`}</span>
                      </div>
                      <div className="flex justify-between text-base font-black pt-2 border-t border-stone-200 dark:border-stone-800">
                        <span>Total Payable</span>
                        <span className="text-orange-600">₹{payableTotal.toFixed(2)}</span>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={placingOrder}
                      className="w-full rounded-2xl bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 py-4 text-sm font-black text-white shadow-lg shadow-orange-500/30 transition cursor-pointer disabled:opacity-60"
                    >
                      {placingOrder
                        ? "Confirming Order with Kitchen..."
                        : `Place Order Now • ₹${payableTotal.toFixed(2)}`}
                    </button>
                    <p className="text-[11px] text-center text-stone-400 flex items-center justify-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                      Protected against duplicate submissions
                    </p>
                  </div>
                </div>
              </form>
            )}
          </div>
        ) : (
          /* ================= PROFILE TAB ================= */
          <CustomerProfileView
            customer={customer}
            settings={settings}
            deliveryAreas={deliveryAreas}
            products={products}
            guestCart={cart}
            recentlyViewedIds={recentlyViewedIds}
            onAuthSuccess={() => {
              fetchStoreData(false);
              fetchCustomerOrders();
              showToast("Logged in! Your cart, addresses & orders are synced.");
            }}
            onLogout={async () => {
              await fetch("/api/auth/customer", { method: "DELETE" });
              clearToken(CUSTOMER_TOKEN_STORAGE_KEY);
              setCustomer(null);
              showToast("Signed out.");
            }}
            onRefreshStore={() => fetchStoreData(false)}
            onSelectProduct={handleOpenProduct}
          />
        )}
      </main>

      {/* ================= FIXED BOTTOM 5-ITEM NAVIGATION BAR ================= */}
      {/* Home | Categories | MY ORDERS (Highlighted Center) | Cart | Profile */}
      <nav
        aria-label="Primary mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-stone-200/90 dark:border-stone-800 bg-white/95 dark:bg-stone-950/95 backdrop-blur-md shadow-[0_-4px_20px_rgba(0,0,0,0.06)]"
      >
        <div className="mx-auto max-w-lg grid grid-cols-5 items-end px-2 pt-1.5 pb-2">
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              setActiveTab("home");
            }}
            className={`flex flex-col items-center gap-0.5 py-1 text-[11px] font-bold transition cursor-pointer ${
              activeTab === "home"
                ? "text-orange-600"
                : "text-stone-500 dark:text-stone-400"
            }`}
          >
            <Home className="h-5 w-5" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              setActiveTab("categories");
            }}
            className={`flex flex-col items-center gap-0.5 py-1 text-[11px] font-bold transition cursor-pointer ${
              activeTab === "categories"
                ? "text-orange-600"
                : "text-stone-500 dark:text-stone-400"
            }`}
          >
            <LayoutGrid className="h-5 w-5" />
            <span>Categories</span>
          </button>

          {/* CENTER HIGHLIGHTED MY ORDERS ITEM */}
          <div className="flex flex-col items-center -mt-5">
            <button
              type="button"
              onClick={() => {
                setConfirmedOrder(null);
                setActiveTab("orders");
              }}
              className={`relative flex flex-col items-center justify-center h-14 w-14 rounded-2xl shadow-lg transition active:scale-95 cursor-pointer ${
                activeTab === "orders"
                  ? "bg-gradient-to-br from-orange-500 to-red-600 text-white ring-4 ring-orange-500/25"
                  : "bg-gradient-to-br from-orange-500 to-orange-600 text-white shadow-orange-500/35"
              }`}
            >
              <ClipboardList className="h-6 w-6" />
              {activeOrdersCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-black text-white border-2 border-white dark:border-stone-950">
                  {activeOrdersCount}
                </span>
              )}
            </button>
            <span
              className={`mt-1 text-[10px] font-black tracking-tight uppercase ${
                activeTab === "orders"
                  ? "text-orange-600"
                  : "text-stone-700 dark:text-stone-200"
              }`}
            >
              MY ORDERS
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              setActiveTab("cart");
            }}
            className={`relative flex flex-col items-center gap-0.5 py-1 text-[11px] font-bold transition cursor-pointer ${
              activeTab === "cart"
                ? "text-orange-600"
                : "text-stone-500 dark:text-stone-400"
            }`}
          >
            <div className="relative">
              <ShoppingCart className="h-5 w-5" />
              {totalCartItemsCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-orange-600 px-1 text-[10px] font-black text-white">
                  {totalCartItemsCount}
                </span>
              )}
            </div>
            <span>Cart</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              setActiveTab("profile");
            }}
            className={`flex flex-col items-center gap-0.5 py-1 text-[11px] font-bold transition cursor-pointer ${
              activeTab === "profile"
                ? "text-orange-600"
                : "text-stone-500 dark:text-stone-400"
            }`}
          >
            <User className="h-5 w-5" />
            <span>{customer ? customer.name.split(" ")[0] : "Profile"}</span>
          </button>
        </div>
      </nav>

      {/* Delivery Area Selector Modal */}
      {showAreaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black">Select Delivery Location</h3>
              <button
                type="button"
                onClick={() => setShowAreaModal(false)}
                className="text-stone-400 hover:text-stone-600 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-stone-500">
              Choose your village or area to view estimated delivery time and area fee:
            </p>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {deliveryAreas.map((area) => (
                <button
                  key={area.id}
                  type="button"
                  disabled={!area.isDeliverable}
                  onClick={() => {
                    setSelectedArea(area);
                    setVillageArea(area.areaName);
                    setPinCode(area.pinCode);
                    setShowAreaModal(false);
                  }}
                  className={`w-full flex items-center justify-between rounded-2xl border p-3.5 text-left transition cursor-pointer disabled:opacity-45 ${
                    selectedArea?.id === area.id
                      ? "border-orange-500 bg-orange-50 dark:bg-orange-950/30"
                      : "border-stone-200 dark:border-stone-800"
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold">{area.areaName}</p>
                    <p className="text-xs text-stone-500">PIN: {area.pinCode}</p>
                  </div>
                  <div className="text-right text-xs">
                    {area.isDeliverable ? (
                      <>
                        <p className="font-extrabold text-orange-600">
                          ~{area.estimatedMinutes} mins
                        </p>
                        <p className="text-stone-500">
                          Fee: ₹
                          {area.deliveryFeeOverride ?? settings?.deliveryCharge ?? 25}
                        </p>
                      </>
                    ) : (
                      <span className="text-red-500 font-bold">Paused</span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Promotional Popup */}
      {showPromoPopup && settings?.promoPopupEnabled && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="relative w-full max-w-sm rounded-3xl overflow-hidden bg-white dark:bg-stone-900 border border-orange-300 dark:border-stone-700 shadow-2xl text-center">
            <div className="bg-gradient-to-br from-orange-500 via-orange-600 to-red-600 p-6 text-white">
              <button
                type="button"
                onClick={() => {
                  sessionStorage.setItem("vfc_promo_dismissed", "1");
                  setShowPromoPopup(false);
                }}
                className="absolute top-3.5 right-3.5 h-8 w-8 rounded-full bg-black/30 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
              <Sparkles className="h-9 w-9 mx-auto mb-2" />
              <h3 className="text-xl font-black">{settings.promoPopupTitle}</h3>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                {settings.promoPopupText}
              </p>
              {settings.promoPopupCode && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(settings.promoPopupCode);
                    setCouponInput(settings.promoPopupCode);
                    sessionStorage.setItem("vfc_promo_dismissed", "1");
                    setShowPromoPopup(false);
                    showToast(`Promo code ${settings.promoPopupCode} copied & ready!`);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-orange-500 bg-orange-50 dark:bg-orange-950/40 py-3 text-sm font-black text-orange-600 cursor-pointer"
                >
                  <Copy className="h-4 w-4" />
                  COPY CODE: {settings.promoPopupCode}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* About VFC / Settings Panel (also the secret Owner-Access trigger) */}
      {aboutOpen && (
        <AboutModal
          settings={settings}
          darkMode={darkMode}
          onToggleTheme={toggleDarkMode}
          onSecretTap={handleSecretTap}
          onClose={() => {
            setAboutOpen(false);
            setSecretTapCount(0);
            secretTapTimesRef.current = [];
            if (secretTapTimeoutRef.current) {
              clearTimeout(secretTapTimeoutRef.current);
              secretTapTimeoutRef.current = null;
            }
          }}
        />
      )}

      {/* Discreet owner hint shown only after 10 rapid taps */}
      {secretTapCount >= 10 && secretTapCount < 15 && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-stone-900/95 px-4 py-2 text-[11px] font-bold text-white shadow-xl border border-orange-500/40">
          Keep tapping… {15 - secretTapCount} more
        </div>
      )}

      {/* Product Customization & Reviews Modal */}
      <ProductModal
        product={selectedProduct}
        categoryName={
          categories.find((c) => c.id === selectedProduct?.categoryId)?.name
        }
        isFavorite={selectedProduct ? favoriteSet.has(selectedProduct.id) : false}
        customerName={customer?.name}
        onClose={() => setSelectedProduct(null)}
        onToggleFavorite={handleToggleFavorite}
        onAddToCart={handleAddToCart}
        onReviewSubmitted={() => fetchStoreData(false)}
      />

      {/* Live Order Tracking Modal */}
      <OrderTrackingModal
        order={trackingOrder}
        settings={settings}
        onClose={() => setTrackingOrder(null)}
        onOrderCancelled={(updated) => {
          setTrackingOrder(updated);
          fetchCustomerOrders();
          showToast(`Order #${updated.orderNumber} cancelled.`);
        }}
      />

      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-stone-900 dark:bg-orange-600 text-white px-4 py-2.5 text-xs font-extrabold shadow-xl flex items-center gap-2 max-w-[90vw]">
          <Sparkles className="h-4 w-4 text-orange-400 dark:text-white shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
