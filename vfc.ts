export interface SocialLinks {
  instagram?: string;
  facebook?: string;
  youtube?: string;
  maps?: string;
}

export interface StoreSettings {
  id: number;
  businessName: string;
  tagline: string;
  websiteTitle: string;
  logoUrl: string | null;
  contactPhone: string;
  whatsappNumber: string;
  supportEmail: string;
  businessAddress: string;
  openingTime: string;
  closingTime: string;
  estimatedDeliveryMinutes: number;
  deliveryCharge: number;
  freeDeliveryThreshold: number;
  minimumOrderAmount: number;
  deliveryAvailable: boolean;
  temporaryClosure: boolean;
  emergencyCloseOrders: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  photoVerificationEnabled: boolean;
  photoVerificationRequired: boolean;
  allowCod: boolean;
  allowUpi: boolean;
  upiId: string;
  allowOnlineGateway: boolean;
  onlineGatewayLabel: string;
  cancellationAllowedStatuses: string[];
  cancellationWindowMinutes: number;
  lowStockThreshold: number;
  promoPopupEnabled: boolean;
  promoPopupTitle: string;
  promoPopupText: string;
  promoPopupCode: string;
  socialLinks: SocialLinks;
  privacyPolicy: string;
  termsConditions: string;
  cancellationPolicy: string;
  isWithinHours?: boolean;
  canAcceptOrders?: boolean;
  smsGatewayConfigured?: boolean;
  paymentGatewayConfigured?: boolean;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  icon: string;
  imageUrl: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface Product {
  id: number;
  categoryId: number | null;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  originalPrice: number;
  discountedPrice: number;
  discountPercent: number;
  isVeg: boolean;
  prepTimeMinutes: number;
  stockQuantity: number;
  isAvailable: boolean;
  isPublished: boolean;
  isPopular: boolean;
  isTodaysSpecial: boolean;
  isRecommended: boolean;
  ratingAvg: number;
  ratingCount: number;
  totalOrdered: number;
}

export interface Banner {
  id: number;
  bannerType: "image" | "video" | "video_audio" | "text";
  mediaUrl: string | null;
  posterUrl: string | null;
  heading: string;
  description: string | null;
  promoBadge: string | null;
  buttonText: string | null;
  buttonLink: string | null;
  bgGradient: string;
  hasAudio: boolean;
  displayOrder: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
}

export interface DeliveryArea {
  id: number;
  areaName: string;
  pinCode: string;
  deliveryFeeOverride: number | null;
  estimatedMinutes: number;
  isDeliverable: boolean;
}

export interface DeliveryStaffMember {
  id: number;
  name: string;
  mobile: string;
  vehicleInfo: string | null;
  isAvailable: boolean;
}

export interface Coupon {
  id: number;
  code: string;
  description: string | null;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minOrderValue: number;
  maxDiscount: number | null;
  expiresAt: string | null;
  totalUsageLimit?: number | null;
  perCustomerLimit?: number;
  usedCount?: number;
  isActive?: boolean;
}

export interface CartEntry {
  productId: number;
  quantity: number;
  specialInstructions: string;
}

export interface CustomerAddress {
  id: number;
  label: string;
  fullName: string;
  mobile: string;
  addressLine: string;
  villageArea: string;
  landmark: string | null;
  pinCode: string;
  isDefault: boolean;
}

export interface AppNotification {
  id: number;
  recipientType: "admin" | "customer";
  orderId: number | null;
  orderNumber: string | null;
  category: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface CustomerProfile {
  id: number;
  name: string;
  mobile: string | null;
  email: string | null;
  avatarUrl: string | null;
  googleEmail?: string | null;
  cart: CartEntry[];
  favoriteProductIds: number[];
  addresses: CustomerAddress[];
  notifications: AppNotification[];
}

export interface OrderItemRecord {
  id: number;
  orderId: number;
  productId: number | null;
  productName: string;
  productImage: string;
  isVeg: boolean;
  unitPrice: number;
  originalPrice: number;
  quantity: number;
  specialInstructions: string | null;
  lineTotal: number;
}

export interface OrderHistoryRecord {
  id: number;
  orderId: number;
  status: string;
  note: string | null;
  actor: string;
  createdAt: string;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  userId: number | null;
  customerName: string;
  customerMobile: string;
  deliveryAddress: string;
  villageArea: string;
  landmark: string | null;
  pinCode: string;
  specialInstructions: string | null;
  paymentMethod: string;
  paymentStatus: string;
  paymentReference: string | null;
  subtotal: number;
  couponCode: string | null;
  couponDiscount: number;
  deliveryCharge: number;
  totalAmount: number;
  status: string;
  rejectionReason: string | null;
  cancellationReason: string | null;
  cancelledBy: string | null;
  hasVerificationPhoto?: boolean;
  verificationPhotoUrl?: string | null;
  deliveryStaffId: number | null;
  deliveryStaffName: string | null;
  deliveryStaffMobile: string | null;
  estimatedDeliveryAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItemRecord[];
  history: OrderHistoryRecord[];
}

export interface ReviewRecord {
  id: number;
  productId: number;
  customerName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}
