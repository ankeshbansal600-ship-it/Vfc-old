import {
  db,
  storeSettings,
  categories,
  products,
  banners,
  deliveryAreas,
  deliveryStaff,
  coupons,
  adminUsers,
} from "@/db";
import { count, eq } from "drizzle-orm";
import { calculateDiscountPercent, hashPassword } from "./auth";

const globalForBootstrap = globalThis as typeof globalThis & {
  __vfcBootstrapDone?: boolean;
  __vfcBootstrapPromise?: Promise<void>;
};

export async function ensureStoreInitialized(): Promise<void> {
  if (globalForBootstrap.__vfcBootstrapDone) return;
  if (globalForBootstrap.__vfcBootstrapPromise) {
    return globalForBootstrap.__vfcBootstrapPromise;
  }

  globalForBootstrap.__vfcBootstrapPromise = (async () => {
    try {
      // 1. Ensure store_settings row id=1 exists
      const existingSettings = await db
        .select()
        .from(storeSettings)
        .where(eq(storeSettings.id, 1))
        .limit(1);

      const isFreshDatabase = existingSettings.length === 0;

      if (isFreshDatabase) {
        await db.insert(storeSettings).values({ id: 1 }).onConflictDoNothing();
      }

      // 2. Optional env-configured initial admin (no hardcoded passwords!)
      const envAdminUser = process.env.VFC_ADMIN_USERNAME?.trim();
      const envAdminPass = process.env.VFC_ADMIN_PASSWORD?.trim();
      if (envAdminUser && envAdminPass) {
        const [{ value: adminCount }] = await db
          .select({ value: count() })
          .from(adminUsers);
        if (adminCount === 0) {
          await db.insert(adminUsers).values({
            name: process.env.VFC_ADMIN_NAME?.trim() || "Vivek (Owner)",
            username: envAdminUser.toLowerCase(),
            passwordHash: hashPassword(envAdminPass),
            role: "owner",
            soundNotifications: true,
          });
        }
      }

      if (!isFreshDatabase) {
        globalForBootstrap.__vfcBootstrapDone = true;
        return;
      }

      // 3. Seed the 7 required default categories on first database setup
      const [{ value: catCount }] = await db.select({ value: count() }).from(categories);
      let insertedCategories: { id: number; slug: string }[] = [];

      if (catCount === 0) {
        const defaultCats = [
          {
            name: "Poha",
            slug: "poha",
            description: "Signature hot steamed Poha topped with crispy sev, peanuts & fresh coriander",
            icon: "Bowl",
            imageUrl: "/images/foods/poha.jpg",
            displayOrder: 1,
          },
          {
            name: "Eggs",
            slug: "eggs",
            description: "Farm-fresh masala omelettes, bhurji, bread omelette & boiled egg specials",
            icon: "Egg",
            imageUrl: "/images/foods/omelette.jpg",
            displayOrder: 2,
          },
          {
            name: "Breakfast",
            slug: "breakfast",
            description: "Hearty morning parathas, butter toast platters & energizing combos",
            icon: "Sunrise",
            imageUrl: "/images/foods/breakfast-paratha.jpg",
            displayOrder: 3,
          },
          {
            name: "Snacks",
            slug: "snacks",
            description: "Crispy hot samosas, Mumbai vada pav & evening savoury bites",
            icon: "Flame",
            imageUrl: "/images/foods/vada-pav.jpg",
            displayOrder: 4,
          },
          {
            name: "Tea & Coffee",
            slug: "tea-coffee",
            description: "Kulhad adrak-elaichi masala chai, filter coffee & hot brews",
            icon: "Coffee",
            imageUrl: "/images/foods/tea-kulhad.jpg",
            displayOrder: 5,
          },
          {
            name: "Drinks",
            slug: "drinks",
            description: "Thick saffron mango lassi, chilled cafe cold coffee & lime coolers",
            icon: "CupSoda",
            imageUrl: "/images/foods/drinks-lassi.jpg",
            displayOrder: 6,
          },
          {
            name: "Other Foods",
            slug: "other-foods",
            description: "Special masala Maggi, crispy paneer pakoras & VFC chef combos",
            icon: "UtensilsCrossed",
            imageUrl: "/images/foods/thali-other.jpg",
            displayOrder: 7,
          },
        ];

        insertedCategories = await db
          .insert(categories)
          .values(defaultCats)
          .returning({ id: categories.id, slug: categories.slug });
      }

      const catMap = new Map(insertedCategories.map((c) => [c.slug, c.id]));

      // 4. Seed authentic VFC catalog products (zero fake ratings or fake order counts!)
      const [{ value: prodCount }] = await db.select({ value: count() }).from(products);
      if (prodCount === 0 && catMap.size > 0) {
        const starterMenu = [
          {
            categoryId: catMap.get("poha")!,
            name: "Vivek Special Indori Kanda Poha",
            slug: "vivek-special-indori-kanda-poha",
            description:
              "Light, fluffy turmeric-steamed flattened rice tempered with mustard seeds, curry leaves & caramelized onions, topped generously with ratlami sev, roasted peanuts, pomegranate & fresh lemon.",
            imageUrl: "/images/foods/poha.jpg",
            originalPrice: 55,
            discountedPrice: 45,
            isVeg: true,
            prepTimeMinutes: 8,
            stockQuantity: 80,
            isAvailable: true,
            isPublished: true,
            isPopular: true,
            isTodaysSpecial: true,
            isRecommended: true,
          },
          {
            categoryId: catMap.get("poha")!,
            name: "Nagpuri Spicy Tari Poha",
            slug: "nagpuri-spicy-tari-poha",
            description:
              "Steaming Kanda Poha served with VFC's signature aromatic black-chickpea spicy tari gravy, crunchy farsan & finely chopped onions.",
            imageUrl: "/images/foods/poha.jpg",
            originalPrice: 70,
            discountedPrice: 55,
            isVeg: true,
            prepTimeMinutes: 10,
            stockQuantity: 50,
            isAvailable: true,
            isPublished: true,
            isPopular: true,
            isTodaysSpecial: false,
            isRecommended: true,
          },
          {
            categoryId: catMap.get("eggs")!,
            name: "Double Egg Masala Omelette with Butter Toast",
            slug: "double-egg-masala-omelette-butter-toast",
            description:
              "Fluffy 2-egg desi masala omelette loaded with red onions, green chillies, ripe tomatoes, fresh coriander & roasted cumin, paired with 2 golden Amul-buttered toast slices.",
            imageUrl: "/images/foods/omelette.jpg",
            originalPrice: 85,
            discountedPrice: 69,
            isVeg: false,
            prepTimeMinutes: 10,
            stockQuantity: 60,
            isAvailable: true,
            isPublished: true,
            isPopular: true,
            isTodaysSpecial: true,
            isRecommended: true,
          },
          {
            categoryId: catMap.get("eggs")!,
            name: "Street-Style Tawa Egg Bhurji Pav",
            slug: "street-style-tawa-egg-bhurji-pav",
            description:
              "Spicy scrambled eggs sizzled on iron tawa with butter, pav bhaji masala, ginger-garlic & fresh herbs, served with 2 soft buttered ladi pavs.",
            imageUrl: "/images/foods/omelette.jpg",
            originalPrice: 110,
            discountedPrice: 89,
            isVeg: false,
            prepTimeMinutes: 12,
            stockQuantity: 45,
            isAvailable: true,
            isPublished: true,
            isPopular: false,
            isTodaysSpecial: false,
            isRecommended: true,
          },
          {
            categoryId: catMap.get("breakfast")!,
            name: "Punjabi Aloo Paratha with White Butter & Curd",
            slug: "punjabi-aloo-paratha-butter-curd",
            description:
              "Whole-wheat tawa paratha stuffed generously with spiced mashed potatoes, green coriander & ajwain, topped with melting white makkhan, chilled curd & tangy mango pickle.",
            imageUrl: "/images/foods/breakfast-paratha.jpg",
            originalPrice: 95,
            discountedPrice: 79,
            isVeg: true,
            prepTimeMinutes: 14,
            stockQuantity: 40,
            isAvailable: true,
            isPublished: true,
            isPopular: true,
            isTodaysSpecial: true,
            isRecommended: true,
          },
          {
            categoryId: catMap.get("snacks")!,
            name: "Crispy Punjabi Samosa & Kulhad Chai Combo",
            slug: "crispy-punjabi-samosa-kulhad-chai-combo",
            description:
              "2 piping-hot flaky golden samosas stuffed with spiced green peas & potatoes, served with mint-coriander & sweet imli chutneys plus 1 steaming Kulhad Masala Chai.",
            imageUrl: "/images/foods/samosa-chai.jpg",
            originalPrice: 75,
            discountedPrice: 59,
            isVeg: true,
            prepTimeMinutes: 10,
            stockQuantity: 70,
            isAvailable: true,
            isPublished: true,
            isPopular: true,
            isTodaysSpecial: true,
            isRecommended: true,
          },
          {
            categoryId: catMap.get("snacks")!,
            name: "Amul Butter Mumbai Vada Pav (2 Pcs)",
            slug: "amul-butter-mumbai-vada-pav",
            description:
              "Authentic golden besan-coated batata vada inside butter-toasted soft pav buns with fiery dry garlic chutney, green mint chutney & salted fried chillies.",
            imageUrl: "/images/foods/vada-pav.jpg",
            originalPrice: 65,
            discountedPrice: 50,
            isVeg: true,
            prepTimeMinutes: 10,
            stockQuantity: 65,
            isAvailable: true,
            isPublished: true,
            isPopular: true,
            isTodaysSpecial: false,
            isRecommended: false,
          },
          {
            categoryId: catMap.get("tea-coffee")!,
            name: "Signature Adrak Elaichi Kulhad Chai (2 Cups)",
            slug: "signature-adrak-elaichi-kulhad-chai",
            description:
              "Slow-simmered Assam tea brewed with crushed fresh ginger, green cardamom & rich creamy milk, packed hot for 2 kulhad servings with butter biscuits.",
            imageUrl: "/images/foods/tea-kulhad.jpg",
            originalPrice: 50,
            discountedPrice: 40,
            isVeg: true,
            prepTimeMinutes: 7,
            stockQuantity: 100,
            isAvailable: true,
            isPublished: true,
            isPopular: true,
            isTodaysSpecial: false,
            isRecommended: true,
          },
          {
            categoryId: catMap.get("drinks")!,
            name: "Kesar Pista Thick Mango Lassi",
            slug: "kesar-pista-thick-mango-lassi",
            description:
              "Chilled creamy Alphonso mango & yogurt blend garnished with roasted pistachios and saffron strands — rich, refreshing & naturally sweet.",
            imageUrl: "/images/foods/drinks-lassi.jpg",
            originalPrice: 90,
            discountedPrice: 75,
            isVeg: true,
            prepTimeMinutes: 6,
            stockQuantity: 40,
            isAvailable: true,
            isPublished: true,
            isPopular: false,
            isTodaysSpecial: true,
            isRecommended: true,
          },
          {
            categoryId: catMap.get("drinks")!,
            name: "Cafe Frothy Chilled Cold Coffee",
            slug: "cafe-frothy-chilled-cold-coffee",
            description:
              "Rich roasted espresso blended thick with chilled milk and chocolate drizzle for an energizing pick-me-up.",
            imageUrl: "/images/foods/drinks-lassi.jpg",
            originalPrice: 95,
            discountedPrice: 79,
            isVeg: true,
            prepTimeMinutes: 6,
            stockQuantity: 45,
            isAvailable: true,
            isPublished: true,
            isPopular: false,
            isTodaysSpecial: false,
            isRecommended: true,
          },
          {
            categoryId: catMap.get("other-foods")!,
            name: "VFC Veg Masala Maggi & Paneer Pakora Platter",
            slug: "vfc-veg-masala-maggi-paneer-pakora-platter",
            description:
              "Steaming sweet-corn & capsicum masala Maggi noodles paired with 4 crispy golden cottage-cheese pakoras and spicy schezwan-mint dip.",
            imageUrl: "/images/foods/thali-other.jpg",
            originalPrice: 135,
            discountedPrice: 109,
            isVeg: true,
            prepTimeMinutes: 15,
            stockQuantity: 35,
            isAvailable: true,
            isPublished: true,
            isPopular: true,
            isTodaysSpecial: false,
            isRecommended: true,
          },
        ];

        await db.insert(products).values(
          starterMenu.map((item) => ({
            ...item,
            discountPercent: calculateDiscountPercent(item.originalPrice, item.discountedPrice),
            ratingAvg: 0,
            ratingCount: 0,
            totalOrdered: 0,
          }))
        );
      }

      // 5. Seed promotional banners (Image, Video, Video w/ Audio toggle, Promo Text)
      const [{ value: bannerCount }] = await db.select({ value: count() }).from(banners);
      if (bannerCount === 0) {
        await db.insert(banners).values([
          {
            bannerType: "image",
            mediaUrl: "/images/foods/hero-banner.jpg",
            heading: "Fresh Poha, Hot Samosas & Kulhad Chai Delivered Fast!",
            description:
              "Experience VFC – Vivek Food Centre. Freshly cooked to order with farm-fresh ingredients & zero preservatives.",
            promoBadge: "15% OFF • CODE: VFCWELCOME",
            buttonText: "Order Fresh Now",
            buttonLink: "#menu-section",
            bgGradient: "from-orange-600 via-amber-600 to-stone-900",
            hasAudio: false,
            displayOrder: 1,
            isActive: true,
          },
          {
            bannerType: "video_audio",
            mediaUrl: "https://videos.pexels.com/video-files/27490822/12152669_1920_1080_25fps.mp4",
            posterUrl: "/images/foods/tea-kulhad.jpg",
            heading: "Live Kitchen: Steaming Kettle Chai & Morning Specials",
            description:
              "Brewed fresh every 15 minutes with crushed ginger & green cardamom. Tap sound to hear the kitchen!",
            promoBadge: "LIVE KITCHEN VIDEO",
            buttonText: "Explore Tea & Snacks",
            buttonLink: "#cat-tea-coffee",
            bgGradient: "from-stone-900 via-orange-900 to-amber-700",
            hasAudio: true,
            displayOrder: 2,
            isActive: true,
          },
          {
            bannerType: "text",
            heading: "Free Delivery on Orders Above ₹249!",
            description:
              "Order breakfast combos for family or office snacks & use FLAT30 for instant ₹30 savings on ₹199+.",
            promoBadge: "LIMITED TIME DEAL",
            buttonText: "Grab Deal",
            buttonLink: "#discounted-section",
            bgGradient: "from-orange-500 via-red-600 to-stone-950",
            hasAudio: false,
            displayOrder: 3,
            isActive: true,
          },
        ]);
      }

      // 6. Seed default delivery areas & delivery personnel
      const [{ value: areaCount }] = await db.select({ value: count() }).from(deliveryAreas);
      if (areaCount === 0) {
        await db.insert(deliveryAreas).values([
          {
            areaName: "Vivek Nagar & Station Road",
            pinCode: "452001",
            deliveryFeeOverride: 15,
            estimatedMinutes: 20,
            isDeliverable: true,
          },
          {
            areaName: "Chowk Bazaar & Main Market",
            pinCode: "452002",
            deliveryFeeOverride: 20,
            estimatedMinutes: 25,
            isDeliverable: true,
          },
          {
            areaName: "Civil Lines & Collectorate",
            pinCode: "452003",
            deliveryFeeOverride: 25,
            estimatedMinutes: 28,
            isDeliverable: true,
          },
          {
            areaName: "Shanti Colony & University Campus",
            pinCode: "452004",
            deliveryFeeOverride: 30,
            estimatedMinutes: 32,
            isDeliverable: true,
          },
          {
            areaName: "Industrial Estate & Bypass Village",
            pinCode: "452005",
            deliveryFeeOverride: 35,
            estimatedMinutes: 38,
            isDeliverable: true,
          },
        ]);
      }

      const [{ value: staffCount }] = await db.select({ value: count() }).from(deliveryStaff);
      if (staffCount === 0) {
        await db.insert(deliveryStaff).values([
          {
            name: "Rahul Verma",
            mobile: "9826011101",
            vehicleInfo: "Hero Splendor • MP-09-AB-4412",
            isAvailable: true,
          },
          {
            name: "Suresh Yadav",
            mobile: "9826011102",
            vehicleInfo: "Honda Activa • MP-09-CD-8890",
            isAvailable: true,
          },
        ]);
      }

      // 7. Seed initial active coupons
      const [{ value: couponCount }] = await db.select({ value: count() }).from(coupons);
      if (couponCount === 0) {
        await db.insert(coupons).values([
          {
            code: "VFCWELCOME",
            description: "15% OFF up to ₹60 on orders above ₹120",
            discountType: "percentage",
            discountValue: 15,
            minOrderValue: 120,
            maxDiscount: 60,
            totalUsageLimit: 500,
            perCustomerLimit: 2,
            isActive: true,
          },
          {
            code: "FLAT30",
            description: "Flat ₹30 OFF on orders above ₹199",
            discountType: "fixed",
            discountValue: 30,
            minOrderValue: 199,
            maxDiscount: 30,
            totalUsageLimit: 300,
            perCustomerLimit: 3,
            isActive: true,
          },
        ]);
      }

      globalForBootstrap.__vfcBootstrapDone = true;
    } catch (err) {
      console.error("Bootstrap error:", err);
      globalForBootstrap.__vfcBootstrapPromise = undefined;
      throw err;
    }
  })();

  return globalForBootstrap.__vfcBootstrapPromise;
}
