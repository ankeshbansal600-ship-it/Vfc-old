"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  Clock,
  Star,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  Zap,
  MessageSquare,
  Send,
} from "lucide-react";
import type { Product, ReviewRecord } from "@/types/vfc";
import { VegBadge } from "@/components/VfcLogo";

interface ProductModalProps {
  product: Product | null;
  categoryName?: string;
  isFavorite: boolean;
  customerName?: string;
  onClose: () => void;
  onToggleFavorite: (productId: number) => void;
  onAddToCart: (product: Product, quantity: number, notes: string, buyNow?: boolean) => void;
  onReviewSubmitted?: () => void;
}

export function ProductModal({
  product,
  categoryName,
  isFavorite,
  customerName,
  onClose,
  onToggleFavorite,
  onAddToCart,
  onReviewSubmitted,
}: ProductModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [ratingInput, setRatingInput] = useState(5);
  const [reviewerName, setReviewerName] = useState(customerName || "");
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);

  useEffect(() => {
    setReviewerName(customerName || "");
  }, [customerName]);

  useEffect(() => {
    if (!product) return;
    setQuantity(1);
    setNotes("");
    setReviewNotice(null);
    setLoadingReviews(true);
    fetch(`/api/reviews?productId=${product.id}`)
      .then((r) => r.json())
      .then((d) => setReviews(d.reviews || []))
      .catch(() => setReviews([]))
      .finally(() => setLoadingReviews(false));
  }, [product]);

  if (!product) return null;

  const isOutOfStock = !product.isAvailable || product.stockQuantity <= 0;
  const maxQty = Math.min(20, Math.max(1, product.stockQuantity));

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewerName.trim()) {
      setReviewNotice("Please enter your name to post a review.");
      return;
    }
    setSubmittingReview(true);
    setReviewNotice(null);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          customerName: reviewerName.trim(),
          rating: ratingInput,
          comment: reviewComment.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to post review");
      setReviews((prev) => [data.review, ...prev]);
      setReviewComment("");
      setReviewNotice("Thank you! Your review has been published.");
      onReviewSubmitted?.();
    } catch (err) {
      setReviewNotice(err instanceof Error ? err.message : "Could not submit review.");
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-xs p-0 sm:p-4">
      <div className="relative w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-stone-900 shadow-2xl border border-stone-200 dark:border-stone-800">
        {/* Image Hero */}
        <div className="relative h-60 sm:h-72 w-full bg-stone-900">
          <img
            src={product.imageUrl}
            alt={product.name}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30" />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-3.5 right-3.5 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 backdrop-blur-sm cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => onToggleFavorite(product.id)}
            aria-label="Toggle favorite"
            className="absolute top-3.5 left-3.5 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 backdrop-blur-sm cursor-pointer"
          >
            <Heart
              className={`h-5 w-5 ${
                isFavorite ? "fill-red-500 text-red-500" : "text-white"
              }`}
            />
          </button>

          {product.discountPercent > 0 && (
            <span className="absolute bottom-3.5 left-4 rounded-xl bg-orange-600 px-3 py-1 text-xs font-extrabold text-white shadow">
              {product.discountPercent}% OFF
            </span>
          )}
        </div>

        {/* Product Details */}
        <div className="p-5 sm:p-6 space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <VegBadge isVeg={product.isVeg} size="md" />
                <span className="text-xs font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                  {categoryName || (product.isVeg ? "Pure Veg" : "Egg / Non-Veg")}
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold text-stone-600 dark:text-stone-400">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-orange-500" />
                  {product.prepTimeMinutes} mins
                </span>
                {product.ratingCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-0.5 text-white font-bold">
                    <Star className="h-3 w-3 fill-white" />
                    {product.ratingAvg.toFixed(1)} ({product.ratingCount})
                  </span>
                )}
              </div>
            </div>

            <h3 className="mt-2 text-xl sm:text-2xl font-black text-stone-900 dark:text-white">
              {product.name}
            </h3>
            <p className="mt-2 text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              {product.description}
            </p>

            {/* Price & Stock Row */}
            <div className="mt-4 flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-baseline gap-2.5">
                <span className="text-2xl font-black text-stone-900 dark:text-white">
                  ₹{product.discountedPrice}
                </span>
                {product.originalPrice > product.discountedPrice && (
                  <span className="text-sm font-medium text-stone-400 line-through">
                    ₹{product.originalPrice}
                  </span>
                )}
              </div>

              <div>
                {isOutOfStock ? (
                  <span className="rounded-full bg-red-100 dark:bg-red-950/70 px-3 py-1 text-xs font-bold text-red-700 dark:text-red-300">
                    Currently Sold Out
                  </span>
                ) : product.stockQuantity <= 8 ? (
                  <span className="rounded-full bg-amber-100 dark:bg-amber-950/70 px-3 py-1 text-xs font-bold text-amber-800 dark:text-amber-300">
                    Hurry! Only {product.stockQuantity} left in stock
                  </span>
                ) : (
                  <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/70 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    Freshly Available ({product.stockQuantity} in stock)
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Quantity & Special Instructions */}
          {!isOutOfStock && (
            <div className="space-y-4 rounded-2xl bg-stone-50 dark:bg-stone-800/60 p-4 border border-stone-200/80 dark:border-stone-800">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-stone-800 dark:text-stone-200">
                  Select Quantity
                </span>
                <div className="flex items-center gap-3 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 px-2 py-1">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 cursor-pointer"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-6 text-center text-sm font-black">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                    className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 text-orange-600 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                  Special Cooking Instructions (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={200}
                  placeholder="e.g. Extra sev & lemon, less green chilli, hot kulhad..."
                  className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2.5 text-sm focus:border-orange-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onAddToCart(product, quantity, notes, false);
                    onClose();
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl border-2 border-orange-600 px-4 py-3 text-sm font-extrabold text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/30 transition cursor-pointer"
                >
                  <ShoppingBag className="h-4 w-4" />
                  Add to Cart • ₹{product.discountedPrice * quantity}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onAddToCart(product, quantity, notes, true);
                    onClose();
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 px-4 py-3 text-sm font-extrabold text-white shadow-md shadow-orange-500/25 transition cursor-pointer"
                >
                  <Zap className="h-4 w-4" />
                  Buy Immediately
                </button>
              </div>
            </div>
          )}

          {/* Customer Reviews Section */}
          <div className="border-t border-stone-200 dark:border-stone-800 pt-4 space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-orange-500" />
              <h4 className="text-sm font-extrabold text-stone-900 dark:text-white">
                Customer Reviews ({reviews.length})
              </h4>
            </div>

            <form
              onSubmit={submitReview}
              className="rounded-2xl bg-stone-50 dark:bg-stone-800/40 p-3.5 border border-stone-200/70 dark:border-stone-800 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-stone-700 dark:text-stone-300">
                  Rate this dish:
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRatingInput(star)}
                      className="p-0.5 cursor-pointer"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          star <= ratingInput
                            ? "fill-amber-400 text-amber-400"
                            : "text-stone-300 dark:text-stone-600"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="Your Name"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Share how it tasted..."
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  className="sm:col-span-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-xs"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                {reviewNotice ? (
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {reviewNotice}
                  </span>
                ) : (
                  <span className="text-[11px] text-stone-400">
                    Real customer feedback stored in VFC database
                  </span>
                )}
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 dark:bg-orange-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                >
                  <Send className="h-3 w-3" />
                  Post Review
                </button>
              </div>
            </form>

            {loadingReviews ? (
              <p className="text-xs text-stone-400">Loading reviews...</p>
            ) : reviews.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-stone-400 italic">
                No reviews yet for this dish. Be the first to taste and review!
              </p>
            ) : (
              <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                {reviews.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-stone-200/70 dark:border-stone-800 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-stone-900 dark:text-white">
                        {r.customerName}
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-amber-500">
                        <Star className="h-3 w-3 fill-amber-400" />
                        {r.rating}/5
                      </span>
                    </div>
                    {r.comment && (
                      <p className="mt-1 text-stone-600 dark:text-stone-300">{r.comment}</p>
                    )}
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
