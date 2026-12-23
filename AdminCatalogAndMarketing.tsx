"use client";

import React, { useState } from "react";
import {
  Plus,
  Edit3,
  Trash2,
  Eye,
  EyeOff,
  Upload,
  Sparkles,
  Tag,
  Film,
  Image as ImageIcon,
  Type,
  Volume2,
  CheckCircle2,
} from "lucide-react";
import type { Banner, Category, Coupon, Product } from "@/types/vfc";
import { VegBadge } from "@/components/VfcLogo";
import { BannerCarousel } from "@/components/customer/BannerCarousel";

export function AdminProductsAndCategories({
  products,
  categories,
  onRefresh,
  onNotify,
}: {
  products: Product[];
  categories: Category[];
  onRefresh: () => void;
  onNotify: (msg: string) => void;
}) {
  const [subTab, setSubTab] = useState<"products" | "categories">("products");
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [saving, setSaving] = useState(false);

  // Category Form
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catOrder, setCatOrder] = useState(1);
  const [editingCatId, setEditingCatId] = useState<number | null>(null);

  const openNewProduct = () => {
    setEditingProduct({
      name: "",
      description: "",
      imageUrl: "/images/foods/poha.jpg",
      categoryId: categories[0]?.id ?? null,
      originalPrice: 60,
      discountedPrice: 50,
      isVeg: true,
      prepTimeMinutes: 10,
      stockQuantity: 50,
      isAvailable: true,
      isPublished: true,
      isPopular: false,
      isTodaysSpecial: false,
      isRecommended: true,
    });
  };

  const calcPreviewDiscount = (orig: number, disc: number) => {
    if (!orig || orig <= 0 || disc >= orig) return 0;
    return Math.round(((orig - disc) / orig) * 100);
  };

  const handleProductFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingProduct) return;
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("purpose", "public");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setEditingProduct({ ...editingProduct, imageUrl: data.url });
      onNotify("Product photo uploaded!");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to upload photo");
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setSaving(true);
    try {
      const isEdit = Boolean(editingProduct.id);
      const res = await fetch("/api/admin/catalog", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "product",
          ...editingProduct,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setEditingProduct(null);
      onRefresh();
      onNotify(isEdit ? "Product updated live!" : "New product published live!");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Error saving product");
    } finally {
      setSaving(false);
    }
  };

  const quickToggleProduct = async (
    product: Product,
    field: "isPublished" | "isAvailable"
  ) => {
    await fetch("/api/admin/catalog", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "product",
        id: product.id,
        [field]: !product[field],
      }),
    });
    onRefresh();
    onNotify(`Updated "${product.name}"`);
  };

  const deleteProduct = async (product: Product) => {
    if (!confirm(`Delete "${product.name}" permanently from VFC menu?`)) return;
    await fetch(`/api/admin/catalog?entity=product&id=${product.id}`, {
      method: "DELETE",
    });
    onRefresh();
    onNotify(`Deleted "${product.name}"`);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    const res = await fetch("/api/admin/catalog", {
      method: editingCatId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "category",
        id: editingCatId || undefined,
        name: catName.trim(),
        description: catDesc.trim(),
        displayOrder: catOrder,
      }),
    });
    if (res.ok) {
      setCatName("");
      setCatDesc("");
      setEditingCatId(null);
      onRefresh();
      onNotify(editingCatId ? "Category updated!" : "Category added!");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSubTab("products")}
            className={`rounded-xl px-4 py-2 text-xs font-extrabold cursor-pointer ${
              subTab === "products"
                ? "bg-orange-600 text-white"
                : "bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800"
            }`}
          >
            Food Products ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("categories")}
            className={`rounded-xl px-4 py-2 text-xs font-extrabold cursor-pointer ${
              subTab === "categories"
                ? "bg-orange-600 text-white"
                : "bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800"
            }`}
          >
            Categories ({categories.length})
          </button>
        </div>

        {subTab === "products" && (
          <button
            type="button"
            onClick={openNewProduct}
            className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 px-4 py-2.5 text-xs font-extrabold text-white shadow cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add New Food Item
          </button>
        )}
      </div>

      {/* Product Add/Edit Modal with Live Customer Preview */}
      {editingProduct && (
        <div className="rounded-3xl bg-white dark:bg-stone-900 border-2 border-orange-500 p-5 sm:p-6 shadow-xl grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleSaveProduct} className="lg:col-span-2 space-y-4">
            <h3 className="text-lg font-black">
              {editingProduct.id ? "Edit Food Product" : "Add New Food Product"}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Dish Name *</label>
                <input
                  type="text"
                  required
                  value={editingProduct.name || ""}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, name: e.target.value })
                  }
                  placeholder="e.g. Vivek Special Kanda Poha"
                  className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Description *</label>
                <textarea
                  required
                  rows={2}
                  value={editingProduct.description || ""}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, description: e.target.value })
                  }
                  placeholder="Describe ingredients, taste & serving size..."
                  className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Category</label>
                <select
                  value={editingProduct.categoryId || ""}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      categoryId: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2.5 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">Dietary Label</label>
                <select
                  value={editingProduct.isVeg ? "veg" : "nonveg"}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      isVeg: e.target.value === "veg",
                    })
                  }
                  className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2.5 text-sm"
                >
                  <option value="veg">Pure Veg (Green Dot)</option>
                  <option value="nonveg">Egg / Non-Veg (Red Dot)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">Original Price (₹) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={editingProduct.originalPrice ?? 50}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      originalPrice: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">
                  Discounted Selling Price (₹) * (Auto{" "}
                  {calcPreviewDiscount(
                    Number(editingProduct.originalPrice || 0),
                    Number(editingProduct.discountedPrice || 0)
                  )}
                  % OFF)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={editingProduct.discountedPrice ?? 45}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      discountedPrice: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Prep Time (Minutes)</label>
                <input
                  type="number"
                  min={1}
                  value={editingProduct.prepTimeMinutes ?? 10}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      prepTimeMinutes: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Stock Quantity</label>
                <input
                  type="number"
                  min={0}
                  value={editingProduct.stockQuantity ?? 50}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      stockQuantity: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2.5 text-sm"
                />
              </div>

              <div className="sm:col-span-2 space-y-2">
                <label className="block font-bold">Product Image (Upload or URL)</label>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 dark:bg-stone-700 px-3.5 py-2 text-xs font-bold text-white cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingImg ? "Uploading..." : "Upload Food Photo"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleProductFileUpload}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={editingProduct.imageUrl || ""}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, imageUrl: e.target.value })
                    }
                    placeholder="/images/foods/poha.jpg"
                    className="flex-1 min-w-[200px] rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Checkboxes */}
              <div className="sm:col-span-2 flex flex-wrap gap-4 pt-2">
                {[
                  { key: "isPublished", label: "Published on Website" },
                  { key: "isAvailable", label: "In Stock / Available" },
                  { key: "isTodaysSpecial", label: "Today's Special" },
                  { key: "isPopular", label: "Popular Dish" },
                  { key: "isRecommended", label: "Recommended" },
                ].map((flag) => (
                  <label key={flag.key} className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(
                        editingProduct[flag.key as keyof Product]
                      )}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          [flag.key]: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-orange-600"
                    />
                    <span className="font-bold">{flag.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-orange-600 hover:bg-orange-700 px-5 py-2.5 text-xs font-extrabold text-white shadow cursor-pointer"
              >
                {saving
                  ? "Saving..."
                  : editingProduct.isPublished
                  ? "Publish to Website"
                  : "Save Hidden Draft"}
              </button>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="rounded-xl border border-stone-300 dark:border-stone-700 px-4 py-2.5 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>

          {/* Live Customer Card Preview Before Publishing */}
          <div className="space-y-2">
            <p className="text-xs font-black uppercase tracking-wider text-orange-600">
              Live Customer Preview
            </p>
            <div className="rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 shadow-md">
              <div className="relative h-44 bg-stone-900">
                {editingProduct.imageUrl && (
                  <img
                    src={editingProduct.imageUrl}
                    alt="Preview"
                    className="h-full w-full object-cover"
                  />
                )}
                {calcPreviewDiscount(
                  Number(editingProduct.originalPrice || 0),
                  Number(editingProduct.discountedPrice || 0)
                ) > 0 && (
                  <span className="absolute top-2.5 left-2.5 rounded-lg bg-orange-600 px-2.5 py-1 text-[11px] font-black text-white">
                    {calcPreviewDiscount(
                      Number(editingProduct.originalPrice || 0),
                      Number(editingProduct.discountedPrice || 0)
                    )}
                    % OFF
                  </span>
                )}
              </div>
              <div className="p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <VegBadge isVeg={editingProduct.isVeg !== false} />
                  <span className="text-xs text-stone-500">
                    {editingProduct.prepTimeMinutes || 10} mins
                  </span>
                </div>
                <h4 className="font-extrabold text-sm">
                  {editingProduct.name || "Dish Name Preview"}
                </h4>
                <p className="text-xs text-stone-500 line-clamp-2">
                  {editingProduct.description || "Dish description preview..."}
                </p>
                <div className="flex items-baseline gap-2 pt-1">
                  <span className="text-base font-black text-orange-600">
                    ₹{editingProduct.discountedPrice || 0}
                  </span>
                  {Number(editingProduct.originalPrice) >
                    Number(editingProduct.discountedPrice) && (
                    <span className="text-xs text-stone-400 line-through">
                      ₹{editingProduct.originalPrice}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === "products" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {products.map((p) => (
            <div
              key={p.id}
              className={`rounded-2xl bg-white dark:bg-stone-900 border p-4 flex flex-col justify-between gap-3 ${
                !p.isPublished
                  ? "border-dashed border-stone-400 opacity-75"
                  : "border-stone-200 dark:border-stone-800"
              }`}
            >
              <div className="flex gap-3.5">
                <img
                  src={p.imageUrl}
                  alt={p.name}
                  className="h-20 w-20 rounded-2xl object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <VegBadge isVeg={p.isVeg} />
                    <h4 className="text-sm font-extrabold truncate">{p.name}</h4>
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-sm font-black text-orange-600">
                      ₹{p.discountedPrice}
                    </span>
                    {p.discountPercent > 0 && (
                      <span className="text-[11px] text-stone-400 line-through">
                        ₹{p.originalPrice}
                      </span>
                    )}
                    {p.discountPercent > 0 && (
                      <span className="rounded bg-orange-100 dark:bg-orange-950/60 px-1.5 py-0.5 text-[10px] font-bold text-orange-700 dark:text-orange-300">
                        {p.discountPercent}% OFF
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-stone-500">
                    Stock: <strong>{p.stockQuantity}</strong> • Prep: {p.prepTimeMinutes}m • Ordered:{" "}
                    {p.totalOrdered}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-100 dark:border-stone-800 text-xs">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => quickToggleProduct(p, "isAvailable")}
                    className={`rounded-lg px-2.5 py-1 font-bold cursor-pointer ${
                      p.isAvailable
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {p.isAvailable ? "Available" : "Sold Out"}
                  </button>
                  <button
                    type="button"
                    onClick={() => quickToggleProduct(p, "isPublished")}
                    title={p.isPublished ? "Hide from customers" : "Publish to customers"}
                    className="rounded-lg bg-stone-100 dark:bg-stone-800 p-1.5 cursor-pointer"
                  >
                    {p.isPublished ? (
                      <Eye className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5 text-stone-400" />
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditingProduct(p)}
                    className="inline-flex items-center gap-1 rounded-lg bg-stone-100 dark:bg-stone-800 px-2.5 py-1 font-bold cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteProduct(p)}
                    className="rounded-lg bg-red-50 dark:bg-red-950/50 p-1.5 text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Category Management */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSaveCategory}
            className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 space-y-3.5 h-fit"
          >
            <h3 className="text-base font-black">
              {editingCatId ? "Edit Category" : "Add Food Category"}
            </h3>
            <div>
              <label className="block text-xs font-bold mb-1">Category Name *</label>
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. South Indian / Sandwiches"
                className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Description</label>
              <input
                type="text"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Short category subtitle"
                className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Display Order</label>
              <input
                type="number"
                value={catOrder}
                onChange={(e) => setCatOrder(Number(e.target.value))}
                className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-xl bg-orange-600 py-2.5 text-xs font-extrabold text-white cursor-pointer"
              >
                {editingCatId ? "Save Changes" : "Create Category"}
              </button>
              {editingCatId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCatId(null);
                    setCatName("");
                    setCatDesc("");
                  }}
                  className="rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 space-y-2.5">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-orange-600">
                      #{cat.displayOrder}
                    </span>
                    <h4 className="text-sm font-extrabold">{cat.name}</h4>
                    {!cat.isActive && (
                      <span className="rounded bg-stone-200 dark:bg-stone-800 px-2 py-0.5 text-[10px] font-bold">
                        Hidden
                      </span>
                    )}
                  </div>
                  {cat.description && (
                    <p className="text-xs text-stone-500 mt-0.5">{cat.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch("/api/admin/catalog", {
                        method: "PUT",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          entity: "category",
                          id: cat.id,
                          isActive: !cat.isActive,
                        }),
                      });
                      onRefresh();
                    }}
                    className="rounded-lg bg-stone-100 dark:bg-stone-800 px-2.5 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    {cat.isActive ? "Hide" : "Enable"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(cat.id);
                      setCatName(cat.name);
                      setCatDesc(cat.description || "");
                      setCatOrder(cat.displayOrder);
                    }}
                    className="rounded-lg bg-stone-100 dark:bg-stone-800 p-1.5 cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm(`Delete category "${cat.name}"?`)) return;
                      await fetch(`/api/admin/catalog?entity=category&id=${cat.id}`, {
                        method: "DELETE",
                      });
                      onRefresh();
                    }}
                    className="rounded-lg bg-red-50 dark:bg-red-950/50 p-1.5 text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminBannersManager({
  banners,
  onRefresh,
  onNotify,
}: {
  banners: Banner[];
  onRefresh: () => void;
  onNotify: (msg: string) => void;
}) {
  const [form, setForm] = useState<Partial<Banner>>({
    bannerType: "image",
    heading: "",
    description: "",
    promoBadge: "SPECIAL OFFER",
    buttonText: "Order Now",
    buttonLink: "#menu-section",
    mediaUrl: "/images/foods/hero-banner.jpg",
    bgGradient: "from-orange-600 via-amber-600 to-stone-900",
    displayOrder: 1,
    isActive: true,
  });
  const [uploadingMedia, setUploadingMedia] = useState(false);

  const handleUploadBannerMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMedia(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("purpose", "public");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setForm((prev) => ({
        ...prev,
        mediaUrl: data.url,
        bannerType:
          data.mediaType === "video" && prev.bannerType === "image"
            ? "video_audio"
            : prev.bannerType,
      }));
      onNotify("Banner media uploaded!");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    const isEdit = Boolean(form.id);
    const res = await fetch("/api/admin/banners", {
      method: isEdit ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        hasAudio: form.bannerType === "video_audio",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Failed to save banner");
      return;
    }
    setForm({
      bannerType: "image",
      heading: "",
      description: "",
      promoBadge: "FRESH DEAL",
      buttonText: "Order Now",
      buttonLink: "#menu-section",
      mediaUrl: "/images/foods/hero-banner.jpg",
      bgGradient: "from-orange-600 via-amber-600 to-stone-900",
      displayOrder: banners.length + 1,
      isActive: true,
    });
    onRefresh();
    onNotify(isEdit ? "Banner updated!" : "Promotional banner published!");
  };

  const previewBanner: Banner = {
    id: 9999,
    bannerType: (form.bannerType as Banner["bannerType"]) || "image",
    mediaUrl: form.mediaUrl || null,
    posterUrl: form.posterUrl || null,
    heading: form.heading || "Live Banner Heading Preview",
    description: form.description || "Promotional subtitle preview on customer homepage",
    promoBadge: form.promoBadge || "PROMO",
    buttonText: form.buttonText || "Order Now",
    buttonLink: form.buttonLink || "#menu-section",
    bgGradient: form.bgGradient || "from-orange-600 via-amber-600 to-stone-900",
    hasAudio: form.bannerType === "video_audio",
    displayOrder: form.displayOrder || 1,
    startsAt: null,
    endsAt: null,
    isActive: true,
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSaveBanner}
          className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 sm:p-6 space-y-4"
        >
          <h3 className="text-lg font-black">
            {form.id ? "Edit Banner / Ad" : "Create Banner / Video Ad"}
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {[
              { id: "image", label: "Image", icon: ImageIcon },
              { id: "video", label: "Silent Video", icon: Film },
              { id: "video_audio", label: "Video + Audio", icon: Volume2 },
              { id: "text", label: "Promo Text", icon: Type },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() =>
                    setForm({ ...form, bannerType: t.id as Banner["bannerType"] })
                  }
                  className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 font-bold cursor-pointer ${
                    form.bannerType === t.id
                      ? "border-orange-600 bg-orange-50 dark:bg-orange-950/40 text-orange-600"
                      : "border-stone-200 dark:border-stone-800"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-bold mb-1">Banner Heading *</label>
              <input
                type="text"
                required
                value={form.heading || ""}
                onChange={(e) => setForm({ ...form, heading: e.target.value })}
                placeholder="e.g. Hot Morning Poha & Kulhad Chai Combo @ ₹79!"
                className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block font-bold mb-1">Description</label>
              <input
                type="text"
                value={form.description || ""}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Supporting promotional message..."
                className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-sm"
              />
            </div>

            {form.bannerType !== "text" && (
              <div className="space-y-2">
                <label className="block font-bold">
                  Upload Image or MP4/WebM Video (or paste URL)
                </label>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 dark:bg-stone-700 px-3.5 py-2 font-bold text-white cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingMedia ? "Uploading..." : "Upload File"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                      onChange={handleUploadBannerMedia}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={form.mediaUrl || ""}
                    onChange={(e) => setForm({ ...form, mediaUrl: e.target.value })}
                    placeholder="Media URL"
                    className="flex-1 min-w-[180px] rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Promo Badge Text</label>
                <input
                  type="text"
                  value={form.promoBadge || ""}
                  onChange={(e) => setForm({ ...form, promoBadge: e.target.value })}
                  className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Button Label</label>
                <input
                  type="text"
                  value={form.buttonText || ""}
                  onChange={(e) => setForm({ ...form, buttonText: e.target.value })}
                  className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Schedule Start (Optional)</label>
                <input
                  type="datetime-local"
                  value={form.startsAt ? String(form.startsAt).slice(0, 16) : ""}
                  onChange={(e) =>
                    setForm({ ...form, startsAt: e.target.value || null })
                  }
                  className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Schedule End (Optional)</label>
                <input
                  type="datetime-local"
                  value={form.endsAt ? String(form.endsAt).slice(0, 16) : ""}
                  onChange={(e) =>
                    setForm({ ...form, endsAt: e.target.value || null })
                  }
                  className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
                />
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-xl bg-orange-600 hover:bg-orange-700 px-5 py-2.5 text-xs font-extrabold text-white cursor-pointer"
            >
              {form.id ? "Update Banner" : "Publish Banner"}
            </button>
            {form.id && (
              <button
                type="button"
                onClick={() =>
                  setForm({
                    bannerType: "image",
                    heading: "",
                    mediaUrl: "/images/foods/hero-banner.jpg",
                  })
                }
                className="rounded-xl border px-4 py-2.5 text-xs font-bold cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>

        {/* Interactive Live Preview */}
        <div className="space-y-2">
          <p className="text-xs font-black uppercase tracking-wider text-orange-600 flex items-center gap-1.5">
            <Sparkles className="h-4 w-4" />
            Interactive Mobile/Desktop Banner Preview
          </p>
          <BannerCarousel banners={[previewBanner]} />
          <p className="text-[11px] text-stone-500">
            Video audio automatically starts muted per mobile browser rules and unlocks when customers tap &ldquo;Tap for Sound&rdquo;.
          </p>
        </div>
      </div>

      {/* Existing Banners List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {banners.map((b) => (
          <div
            key={b.id}
            className="rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-4 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="rounded bg-orange-100 dark:bg-orange-950/60 px-2 py-0.5 text-[10px] font-black uppercase text-orange-700 dark:text-orange-300">
                  {b.bannerType}
                </span>
                <span
                  className={`text-[11px] font-bold ${
                    b.isActive ? "text-emerald-600" : "text-stone-400"
                  }`}
                >
                  {b.isActive ? "Active" : "Disabled"}
                </span>
              </div>
              <h4 className="mt-1 text-sm font-extrabold truncate">{b.heading}</h4>
              {b.description && (
                <p className="text-xs text-stone-500 truncate">{b.description}</p>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/admin/banners", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ id: b.id, isActive: !b.isActive }),
                  });
                  onRefresh();
                }}
                className="rounded-lg bg-stone-100 dark:bg-stone-800 px-2.5 py-1.5 text-xs font-bold cursor-pointer"
              >
                {b.isActive ? "Disable" : "Enable"}
              </button>
              <button
                type="button"
                onClick={() => setForm(b)}
                className="rounded-lg bg-stone-100 dark:bg-stone-800 p-1.5 cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!confirm("Delete this banner?")) return;
                  await fetch(`/api/admin/banners?id=${b.id}`, { method: "DELETE" });
                  onRefresh();
                }}
                className="rounded-lg bg-red-50 dark:bg-red-950/50 p-1.5 text-red-600 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminCouponsManager({
  coupons,
  onRefresh,
  onNotify,
}: {
  coupons: Coupon[];
  onRefresh: () => void;
  onNotify: (msg: string) => void;
}) {
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<"percentage" | "fixed">("percentage");
  const [discountValue, setDiscountValue] = useState(15);
  const [minOrderValue, setMinOrderValue] = useState(120);
  const [maxDiscount, setMaxDiscount] = useState<string>("60");
  const [expiresAt, setExpiresAt] = useState("");
  const [totalLimit, setTotalLimit] = useState<string>("200");
  const [perCustomerLimit, setPerCustomerLimit] = useState(1);

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        description,
        discountType,
        discountValue,
        minOrderValue,
        maxDiscount: maxDiscount ? Number(maxDiscount) : null,
        expiresAt: expiresAt || null,
        totalUsageLimit: totalLimit ? Number(totalLimit) : null,
        perCustomerLimit,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Failed to create coupon");
      return;
    }
    setCode("");
    setDescription("");
    onRefresh();
    onNotify(`Coupon ${data.coupon.code} activated!`);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <form
        onSubmit={handleCreateCoupon}
        className="rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 space-y-3.5 h-fit text-xs"
      >
        <h3 className="text-base font-black flex items-center gap-2">
          <Tag className="h-4 w-4 text-orange-500" />
          Create Discount Coupon
        </h3>
        <div>
          <label className="block font-bold mb-1">Coupon Code *</label>
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="e.g. POHA20"
            className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-sm font-black uppercase"
          />
        </div>
        <div>
          <label className="block font-bold mb-1">Description</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="20% OFF on morning breakfast"
            className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
          />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block font-bold mb-1">Discount Type</label>
            <select
              value={discountType}
              onChange={(e) =>
                setDiscountType(e.target.value as "percentage" | "fixed")
              }
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
            >
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Flat Amount (₹)</option>
            </select>
          </div>
          <div>
            <label className="block font-bold mb-1">Discount Value *</label>
            <input
              type="number"
              required
              min={1}
              value={discountValue}
              onChange={(e) => setDiscountValue(Number(e.target.value))}
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Min Order (₹)</label>
            <input
              type="number"
              min={0}
              value={minOrderValue}
              onChange={(e) => setMinOrderValue(Number(e.target.value))}
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Max Discount Cap (₹)</label>
            <input
              type="number"
              value={maxDiscount}
              onChange={(e) => setMaxDiscount(e.target.value)}
              placeholder="Optional"
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Total Usage Limit</label>
            <input
              type="number"
              value={totalLimit}
              onChange={(e) => setTotalLimit(e.target.value)}
              placeholder="Unlimited"
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Per-Customer Limit</label>
            <input
              type="number"
              min={1}
              value={perCustomerLimit}
              onChange={(e) => setPerCustomerLimit(Number(e.target.value))}
              className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
            />
          </div>
        </div>
        <div>
          <label className="block font-bold mb-1">Expiry Date & Time (Optional)</label>
          <input
            type="datetime-local"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2"
          />
        </div>
        <button
          type="submit"
          className="w-full rounded-xl bg-orange-600 hover:bg-orange-700 py-2.5 text-xs font-extrabold text-white cursor-pointer"
        >
          Save & Activate Coupon
        </button>
      </form>

      <div className="lg:col-span-2 space-y-3">
        {coupons.map((c) => (
          <div
            key={c.id}
            className="rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-4 flex items-center justify-between gap-3 flex-wrap"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-orange-100 dark:bg-orange-950/60 px-2.5 py-1 text-xs font-black text-orange-700 dark:text-orange-300">
                  {c.code}
                </span>
                <span
                  className={`text-xs font-bold flex items-center gap-1 ${
                    c.isActive ? "text-emerald-600" : "text-stone-400"
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {c.isActive ? "Active" : "Inactive"}
                </span>
              </div>
              <p className="text-xs font-bold">
                {c.discountType === "percentage"
                  ? `${c.discountValue}% OFF`
                  : `Flat ₹${c.discountValue} OFF`}{" "}
                • Min Order ₹{c.minOrderValue}
                {c.maxDiscount ? ` • Max ₹${c.maxDiscount}` : ""}
              </p>
              <p className="text-[11px] text-stone-500">
                Used: <strong>{c.usedCount ?? 0}</strong>
                {c.totalUsageLimit ? ` / ${c.totalUsageLimit}` : " (Unlimited)"} • Per Customer:{" "}
                {c.perCustomerLimit ?? 1}
                {c.expiresAt
                  ? ` • Expires ${new Date(c.expiresAt).toLocaleDateString("en-IN")}`
                  : ""}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/admin/coupons", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ id: c.id, isActive: !c.isActive }),
                  });
                  onRefresh();
                }}
                className="rounded-xl bg-stone-100 dark:bg-stone-800 px-3 py-1.5 text-xs font-bold cursor-pointer"
              >
                {c.isActive ? "Deactivate" : "Activate"}
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!confirm(`Delete coupon ${c.code}?`)) return;
                  await fetch(`/api/admin/coupons?id=${c.id}`, { method: "DELETE" });
                  onRefresh();
                }}
                className="rounded-xl bg-red-50 dark:bg-red-950/50 p-2 text-red-600 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
