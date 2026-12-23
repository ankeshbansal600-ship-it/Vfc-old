import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  doublePrecision,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export interface SocialLinks {
  instagram?: string;
  facebook?: string;
  youtube?: string;
  maps?: string;
}

export const storeSettings = pgTable("store_settings", {
  id: integer("id").primaryKey().default(1),
  businessName: text("business_name").notNull().default("VFC – Vivek Food Centre"),
  tagline: text("tagline").notNull().default("Fresh Food. Easy Ordering. Happy Moments."),
  websiteTitle: text("website_title")
    .notNull()
    .default("VFC – Vivek Food Centre | Fresh Food. Easy Ordering. Happy Moments."),
  logoUrl: text("logo_url"),
  contactPhone: text("contact_phone").notNull().default("+91 98260 12345"),
  whatsappNumber: text("whatsapp_number").notNull().default("919826012345"),
  supportEmail: text("support_email").notNull().default("support@vivekfoodcentre.in"),
  businessAddress: text("business_address")
    .notNull()
    .default("Shop 4, Main Station Road, Near Chowk Bazaar, Vivek Food Centre"),
  openingTime: text("opening_time").notNull().default("07:00"),
  closingTime: text("closing_time").notNull().default("23:00"),
  estimatedDeliveryMinutes: integer("estimated_delivery_minutes").notNull().default(28),
  deliveryCharge: doublePrecision("delivery_charge").notNull().default(25),
  freeDeliveryThreshold: doublePrecision("free_delivery_threshold").notNull().default(249),
  minimumOrderAmount: doublePrecision("minimum_order_amount").notNull().default(79),
  deliveryAvailable: boolean("delivery_available").notNull().default(true),
  temporaryClosure: boolean("temporary_closure").notNull().default(false),
  emergencyCloseOrders: boolean("emergency_close_orders").notNull().default(false),
  maintenanceMode: boolean("maintenance_mode").notNull().default(false),
  maintenanceMessage: text("maintenance_message")
    .notNull()
    .default("VFC kitchen is undergoing scheduled kitchen upgrades. We will be back shortly!"),
  photoVerificationEnabled: boolean("photo_verification_enabled").notNull().default(true),
  photoVerificationRequired: boolean("photo_verification_required").notNull().default(false),
  allowCod: boolean("allow_cod").notNull().default(true),
  allowUpi: boolean("allow_upi").notNull().default(true),
  upiId: text("upi_id").notNull().default("vivekfoodcentre@upi"),
  allowOnlineGateway: boolean("allow_online_gateway").notNull().default(false),
  onlineGatewayLabel: text("online_gateway_label").notNull().default("Online Payment Gateway"),
  cancellationAllowedStatuses: jsonb("cancellation_allowed_statuses")
    .$type<string[]>()
    .notNull()
    .default(["Order Placed", "Order Accepted"]),
  cancellationWindowMinutes: integer("cancellation_window_minutes").notNull().default(10),
  lowStockThreshold: integer("low_stock_threshold").notNull().default(5),
  promoPopupEnabled: boolean("promo_popup_enabled").notNull().default(true),
  promoPopupTitle: text("promo_popup_title")
    .notNull()
    .default("Hot Poha, Crispy Snacks & Kulhad Chai!"),
  promoPopupText: text("promo_popup_text")
    .notNull()
    .default("Welcome to VFC – Vivek Food Centre! Apply code VFCWELCOME at checkout for 15% OFF on orders above ₹120."),
  promoPopupCode: text("promo_popup_code").notNull().default("VFCWELCOME"),
  socialLinks: jsonb("social_links")
    .$type<SocialLinks>()
    .notNull()
    .default({
      instagram: "https://instagram.com/vivekfoodcentre",
      facebook: "https://facebook.com/vivekfoodcentre",
      youtube: "https://youtube.com/@vivekfoodcentre",
      maps: "https://maps.google.com/?q=Vivek+Food+Centre",
    }),
  privacyPolicy: text("privacy_policy")
    .notNull()
    .default(
      "VFC – Vivek Food Centre respects your privacy. Customer contact details, addresses, and optional checkout verification photos are used solely to fulfill and verify food deliveries and are never shared with third parties."
    ),
  termsConditions: text("terms_conditions")
    .notNull()
    .default(
      "All dishes at VFC – Vivek Food Centre are freshly prepared upon order. Prices are inclusive of applicable restaurant charges. Please check minimum order value and delivery area coverage before placing an order."
    ),
  cancellationPolicy: text("cancellation_policy")
    .notNull()
    .default(
      "Orders may be cancelled while in 'Order Placed' or 'Order Accepted' status within 10 minutes of ordering. Once food preparation begins in our kitchen, cancellations are not permitted."
    ),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const adminUsers = pgTable(
  "admin_users",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    username: text("username").notNull(),
    mobile: text("mobile"),
    email: text("email"), // used for "Sign in with Google" admin access
    passwordHash: text("password_hash").notNull(),
    role: text("role").notNull().default("owner"), // owner | manager | staff
    soundNotifications: boolean("sound_notifications").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
    lastLoginAt: timestamp("last_login_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("admin_users_username_idx").on(table.username)]
);

export const adminSessions = pgTable(
  "admin_sessions",
  {
    id: serial("id").primaryKey(),
    adminId: integer("admin_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("admin_sessions_token_idx").on(table.tokenHash)]
);

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    mobile: text("mobile"), // nullable: Google-only accounts have no phone number
    email: text("email"),
    avatarUrl: text("avatar_url"),
    googleSub: text("google_sub"), // Google account subject id (link account)
    googleEmail: text("google_email"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("users_mobile_idx").on(table.mobile),
    uniqueIndex("users_google_sub_idx").on(table.googleSub),
  ]
);

export const userAddresses = pgTable(
  "user_addresses",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    label: text("label").notNull().default("Home"),
    fullName: text("full_name").notNull(),
    mobile: text("mobile").notNull(),
    addressLine: text("address_line").notNull(),
    villageArea: text("village_area").notNull(),
    landmark: text("landmark"),
    pinCode: text("pin_code").notNull(),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("user_addresses_user_idx").on(table.userId)]
);

export const otpVerifications = pgTable(
  "otp_verifications",
  {
    id: serial("id").primaryKey(),
    mobile: text("mobile").notNull(),
    otpHash: text("otp_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    verified: boolean("verified").notNull().default(false),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("otp_mobile_idx").on(table.mobile)]
);

export const userSessions = pgTable(
  "user_sessions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("user_sessions_token_idx").on(table.tokenHash)]
);

export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description"),
    icon: text("icon").notNull().default("Utensils"),
    imageUrl: text("image_url"),
    displayOrder: integer("display_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("categories_slug_idx").on(table.slug)]
);

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    categoryId: integer("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description").notNull(),
    imageUrl: text("image_url").notNull(),
    originalPrice: doublePrecision("original_price").notNull(),
    discountedPrice: doublePrecision("discounted_price").notNull(),
    discountPercent: integer("discount_percent").notNull().default(0),
    isVeg: boolean("is_veg").notNull().default(true),
    prepTimeMinutes: integer("prep_time_minutes").notNull().default(15),
    stockQuantity: integer("stock_quantity").notNull().default(50),
    isAvailable: boolean("is_available").notNull().default(true),
    isPublished: boolean("is_published").notNull().default(true),
    isPopular: boolean("is_popular").notNull().default(false),
    isTodaysSpecial: boolean("is_todays_special").notNull().default(false),
    isRecommended: boolean("is_recommended").notNull().default(false),
    ratingAvg: doublePrecision("rating_avg").notNull().default(0),
    ratingCount: integer("rating_count").notNull().default(0),
    totalOrdered: integer("total_ordered").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("products_slug_idx").on(table.slug),
    index("products_category_idx").on(table.categoryId),
    index("products_published_idx").on(table.isPublished),
  ]
);

export const cartItems = pgTable(
  "cart_items",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull().default(1),
    specialInstructions: text("special_instructions").notNull().default(""),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("cart_user_idx").on(table.userId)]
);

export const favorites = pgTable(
  "favorites",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("favorites_user_idx").on(table.userId)]
);

export const reviews = pgTable(
  "reviews",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    orderId: integer("order_id"),
    customerName: text("customer_name").notNull(),
    rating: integer("rating").notNull(),
    comment: text("comment"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("reviews_product_idx").on(table.productId)]
);

export const coupons = pgTable(
  "coupons",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull(),
    description: text("description"),
    discountType: text("discount_type").notNull().default("percentage"), // percentage | fixed
    discountValue: doublePrecision("discount_value").notNull(),
    minOrderValue: doublePrecision("min_order_value").notNull().default(0),
    maxDiscount: doublePrecision("max_discount"),
    expiresAt: timestamp("expires_at"),
    totalUsageLimit: integer("total_usage_limit"),
    perCustomerLimit: integer("per_customer_limit").notNull().default(1),
    usedCount: integer("used_count").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("coupons_code_idx").on(table.code)]
);

export const couponUsages = pgTable(
  "coupon_usages",
  {
    id: serial("id").primaryKey(),
    couponId: integer("coupon_id")
      .notNull()
      .references(() => coupons.id, { onDelete: "cascade" }),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    customerMobile: text("customer_mobile"), // nullable for Google-only accounts
    orderId: integer("order_id"),
    discountApplied: doublePrecision("discount_applied").notNull(),
    usedAt: timestamp("used_at").defaultNow().notNull(),
  },
  (table) => [
    index("coupon_usages_coupon_idx").on(table.couponId),
    index("coupon_usages_mobile_idx").on(table.customerMobile),
  ]
);

export const deliveryAreas = pgTable("delivery_areas", {
  id: serial("id").primaryKey(),
  areaName: text("area_name").notNull(),
  pinCode: text("pin_code").notNull(),
  deliveryFeeOverride: doublePrecision("delivery_fee_override"),
  estimatedMinutes: integer("estimated_minutes").notNull().default(25),
  isDeliverable: boolean("is_deliverable").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const deliveryStaff = pgTable("delivery_staff", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  mobile: text("mobile").notNull(),
  vehicleInfo: text("vehicle_info"),
  isAvailable: boolean("is_available").notNull().default(true),
  activeOrdersCount: integer("active_orders_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    orderNumber: text("order_number").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    customerName: text("customer_name").notNull(),
    customerMobile: text("customer_mobile").notNull(),
    deliveryAddress: text("delivery_address").notNull(),
    villageArea: text("village_area").notNull(),
    landmark: text("landmark"),
    pinCode: text("pin_code").notNull(),
    specialInstructions: text("special_instructions"),
    paymentMethod: text("payment_method").notNull().default("COD"), // COD | UPI | ONLINE
    paymentStatus: text("payment_status").notNull().default("Pending"), // Pending | Paid | Refunded | Failed
    paymentReference: text("payment_reference"),
    subtotal: doublePrecision("subtotal").notNull(),
    couponCode: text("coupon_code"),
    couponDiscount: doublePrecision("coupon_discount").notNull().default(0),
    deliveryCharge: doublePrecision("delivery_charge").notNull().default(0),
    totalAmount: doublePrecision("total_amount").notNull(),
    status: text("status").notNull().default("Order Placed"),
    rejectionReason: text("rejection_reason"),
    cancellationReason: text("cancellation_reason"),
    cancelledBy: text("cancelled_by"),
    verificationPhotoKey: text("verification_photo_key"),
    deliveryStaffId: integer("delivery_staff_id").references(() => deliveryStaff.id, {
      onDelete: "set null",
    }),
    deliveryStaffName: text("delivery_staff_name"),
    deliveryStaffMobile: text("delivery_staff_mobile"),
    estimatedDeliveryAt: timestamp("estimated_delivery_at"),
    deliveredAt: timestamp("delivered_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("orders_order_number_idx").on(table.orderNumber),
    uniqueIndex("orders_idempotency_idx").on(table.idempotencyKey),
    index("orders_status_idx").on(table.status),
    index("orders_mobile_idx").on(table.customerMobile),
    index("orders_user_idx").on(table.userId),
    index("orders_created_idx").on(table.createdAt),
  ]
);

export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
    productName: text("product_name").notNull(),
    productImage: text("product_image").notNull(),
    isVeg: boolean("is_veg").notNull().default(true),
    unitPrice: doublePrecision("unit_price").notNull(),
    originalPrice: doublePrecision("original_price").notNull(),
    quantity: integer("quantity").notNull(),
    specialInstructions: text("special_instructions"),
    lineTotal: doublePrecision("line_total").notNull(),
  },
  (table) => [index("order_items_order_idx").on(table.orderId)]
);

export const orderStatusHistory = pgTable(
  "order_status_history",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    note: text("note"),
    actor: text("actor").notNull().default("system"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("order_status_history_order_idx").on(table.orderId)]
);

export const banners = pgTable("banners", {
  id: serial("id").primaryKey(),
  bannerType: text("banner_type").notNull().default("image"), // image | video | video_audio | text
  mediaUrl: text("media_url"),
  posterUrl: text("poster_url"),
  heading: text("heading").notNull(),
  description: text("description"),
  promoBadge: text("promo_badge"),
  buttonText: text("button_text"),
  buttonLink: text("button_link"),
  bgGradient: text("bg_gradient")
    .notNull()
    .default("from-orange-600 via-amber-600 to-stone-900"),
  hasAudio: boolean("has_audio").notNull().default(false),
  displayOrder: integer("display_order").notNull().default(0),
  startsAt: timestamp("starts_at"),
  endsAt: timestamp("ends_at"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    recipientType: text("recipient_type").notNull(), // admin | customer
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    customerMobile: text("customer_mobile"),
    orderId: integer("order_id").references(() => orders.id, { onDelete: "cascade" }),
    orderNumber: text("order_number"),
    category: text("category").notNull(), // new_order | order_status | cancellation | registration | low_stock | payment
    title: text("title").notNull(),
    message: text("message").notNull(),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("notifications_recipient_idx").on(table.recipientType),
    index("notifications_user_idx").on(table.userId),
    index("notifications_mobile_idx").on(table.customerMobile),
  ]
);

export const visitorSessions = pgTable(
  "visitor_sessions",
  {
    id: serial("id").primaryKey(),
    visitorToken: text("visitor_token").notNull(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    hasOrdered: boolean("has_ordered").notNull().default(false),
    deviceType: text("device_type").notNull().default("mobile"),
    firstSeenAt: timestamp("first_seen_at").defaultNow().notNull(),
    lastSeenAt: timestamp("last_seen_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("visitor_sessions_token_idx").on(table.visitorToken)]
);

export const visitorPageviews = pgTable(
  "visitor_pageviews",
  {
    id: serial("id").primaryKey(),
    visitorToken: text("visitor_token").notNull(),
    path: text("path").notNull(),
    userId: integer("user_id"),
    viewedAt: timestamp("viewed_at").defaultNow().notNull(),
  },
  (table) => [
    index("visitor_pageviews_token_idx").on(table.visitorToken),
    index("visitor_pageviews_path_idx").on(table.path),
    index("visitor_pageviews_viewed_idx").on(table.viewedAt),
  ]
);
