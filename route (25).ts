import { NextResponse } from "next/server";
import {
  db,
  storeSettings,
  adminUsers,
  categories,
  products,
  banners,
  deliveryAreas,
  coupons,
  cartItems,
  favorites,
  userAddresses,
  notifications,
} from "@/db";
import { and, asc, count, desc, eq, lte, gte, or, isNull } from "drizzle-orm";
import { ensureStoreInitialized } from "@/lib/bootstrap";
import { getCurrentAdmin, getCurrentCustomer } from "@/lib/auth";

export const dynamic = "force-dynamic";

function checkIsWithinHours(openingTime: string, closingTime: string): boolean {
  try {
    const now = new Date();
    const [openH, openM] = openingTime.split(":").map(Number);
    const [closeH, closeM] = closingTime.split(":").map(Number);
    if (Number.isNaN(openH) || Number.isNaN(closeH)) return true;

    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const openMinutes = openH * 60 + (openM || 0);
    const closeMinutes = closeH * 60 + (closeM || 0);

    if (closeMinutes >= openMinutes) {
      return currentMinutes >= openMinutes && currentMinutes <= closeMinutes;
    }
    // Overnight hours
    return currentMinutes >= openMinutes || currentMinutes <= closeMinutes;
  } catch {
    return true;
  }
}

export async function GET() {
  try {
    await ensureStoreInitialized();

    const [settingsRow] = await db
      .select()
      .from(storeSettings)
      .where(eq(storeSettings.id, 1))
      .limit(1);

    const activeCategories = await db
      .select()
      .from(categories)
      .where(eq(categories.isActive, true))
      .orderBy(asc(categories.displayOrder), asc(categories.id));

    const publishedProducts = await db
      .select()
      .from(products)
      .where(eq(products.isPublished, true))
      .orderBy(desc(products.isTodaysSpecial), desc(products.isPopular), desc(products.id));

    const now = new Date();
    const activeBanners = await db
      .select()
      .from(banners)
      .where(
        and(
          eq(banners.isActive, true),
          or(isNull(banners.startsAt), lte(banners.startsAt, now)),
          or(isNull(banners.endsAt), gte(banners.endsAt, now))
        )
      )
      .orderBy(asc(banners.displayOrder), desc(banners.id));

    const areas = await db
      .select()
      .from(deliveryAreas)
      .orderBy(asc(deliveryAreas.id));

    const activeCoupons = await db
      .select({
        id: coupons.id,
        code: coupons.code,
        description: coupons.description,
        discountType: coupons.discountType,
        discountValue: coupons.discountValue,
        minOrderValue: coupons.minOrderValue,
        maxDiscount: coupons.maxDiscount,
        expiresAt: coupons.expiresAt,
      })
      .from(coupons)
      .where(
        and(
          eq(coupons.isActive, true),
          or(isNull(coupons.expiresAt), gte(coupons.expiresAt, now))
        )
      )
      .orderBy(desc(coupons.id));

    const [customer, currentAdmin, [{ value: adminCount }]] = await Promise.all([
      getCurrentCustomer(),
      getCurrentAdmin(),
      db.select({ value: count() }).from(adminUsers),
    ]);
    let customerData = null;

    if (customer) {
      const [userCart, userFavs, addresses, userNotifications] = await Promise.all([
        db
          .select({
            id: cartItems.id,
            productId: cartItems.productId,
            quantity: cartItems.quantity,
            specialInstructions: cartItems.specialInstructions,
          })
          .from(cartItems)
          .where(eq(cartItems.userId, customer.id)),
        db
          .select({ productId: favorites.productId })
          .from(favorites)
          .where(eq(favorites.userId, customer.id)),
        db
          .select()
          .from(userAddresses)
          .where(eq(userAddresses.userId, customer.id))
          .orderBy(desc(userAddresses.isDefault), desc(userAddresses.id)),
        db
          .select()
          .from(notifications)
          .where(
            and(
              eq(notifications.recipientType, "customer"),
              customer.mobile
                ? or(
                    eq(notifications.userId, customer.id),
                    eq(notifications.customerMobile, customer.mobile)
                  )
                : eq(notifications.userId, customer.id)
            )
          )
          .orderBy(desc(notifications.createdAt))
          .limit(30),
      ]);

      customerData = {
        ...customer,
        cart: userCart,
        favoriteProductIds: userFavs.map((f) => f.productId),
        addresses,
        notifications: userNotifications,
      };
    }

    const isWithinHours = settingsRow
      ? checkIsWithinHours(settingsRow.openingTime, settingsRow.closingTime)
      : true;

    const canAcceptOrders = Boolean(
      settingsRow &&
        !settingsRow.maintenanceMode &&
        !settingsRow.emergencyCloseOrders &&
        !settingsRow.temporaryClosure &&
        settingsRow.deliveryAvailable
    );

    return NextResponse.json({
      settings: {
        ...settingsRow,
        isWithinHours,
        canAcceptOrders,
        smsGatewayConfigured: Boolean(process.env.SMS_WEBHOOK_URL || process.env.TWILIO_ACCOUNT_SID),
        paymentGatewayConfigured: Boolean(
          process.env.RAZORPAY_KEY_ID || process.env.STRIPE_SECRET_KEY || settingsRow?.allowOnlineGateway
        ),
      },
      categories: activeCategories,
      products: publishedProducts,
      banners: activeBanners,
      deliveryAreas: areas,
      coupons: activeCoupons,
      customer: customerData,
      adminAccess: {
        isAuthenticatedAdmin: Boolean(currentAdmin),
        adminName: currentAdmin?.name || null,
        needsOwnerSetup: adminCount === 0,
      },
    });
  } catch (err) {
    console.error("GET /api/store error:", err);
    return NextResponse.json({ error: "Failed to load store data." }, { status: 500 });
  }
}
