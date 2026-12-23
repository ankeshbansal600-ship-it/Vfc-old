# VFC – Vivek Food Centre

**Fresh Food. Easy Ordering. Happy Moments.**

A complete, production-ready food ordering & delivery platform with a customer website and a secure owner/staff admin dashboard — running on one live PostgreSQL database with real-time order tracking.

---

## 🚀 Live Preview

| Interface | URL |
|---|---|
| Customer Website | `https://3000-ice9fjrhd0b0pigj2z6jx.e2b.app/` |
| Admin Dashboard | `https://3000-ice9fjrhd0b0pigj2z6jx.e2b.app/admin` |
| Admin (same-origin) | `https://3000-ice9fjrhd0b0pigj2z6jx.e2b.app/?admin=1` |

**Owner sign-in:** username `vivek` + the password you created (tick *“Keep me signed in on this device for 7 days”*).

### 🔒 Secret Owner Access
There is **no visible Admin link** on the customer website. Tap the **⚙ Settings** button in the header:
- Any customer sees only the **“About VFC”** panel (features, business info, contact, policies).
- **15 quick taps** unlocks the secure Admin Dashboard.

---

## ✨ Features

### Customer Website (`/`)
- Premium mobile-first orange/white/dark design, light & dark themes, branded loading screen, offline banner
- Live search with instant suggestions, delivery-area selector with ETA & area fees
- **Image / silent-video / video-with-audio / promotional-text banner carousel** (audio unlocks only after a user tap)
- 7 admin-managed categories (Poha, Eggs, Breakfast, Snacks, Tea & Coffee, Drinks, Other Foods), Pure-Veg filter
- Today's Specials, Popular, Discounted, Recommended, Recently Added & Recently Viewed sections
- Product modal with veg/non-veg badge, auto discount %, prep time, stock, quantity, cooking notes, **Add to Cart** & **Buy Now**
- **Favourites**, customer **ratings & reviews**
- Cart with quantity controls, free-delivery progress bar, minimum-order validation, backend-validated coupons
- Checkout with saved addresses, **optional camera photo verification** (explicit permission only), COD / UPI / online gateway
- Unique order ID, **duplicate-submission prevention**, instant confirmation + downloadable invoice
- Fixed 5-item bottom nav: `Home | Categories | MY ORDERS (highlighted) | Cart | Profile`
- **Real-time order tracking** through 6 live stages, rider contact, customer cancellation rules
- Mobile OTP registration/login **+ optional "Continue with Google" (OpenID Connect)** — verified server-side against Google's RS256 JWKS

### Admin Dashboard (`/admin`)
- Secure first-run Owner onboarding (scrypt hashing, HTTP-only sessions, RBAC for owner/manager/staff)
- 10 live KPI cards + daily/monthly revenue charts + top-selling dishes + customer growth
- **Live orders** with sound chime, search, status/date filters, accept/reject/cancel with reasons, rider assignment, private verification-photo viewer, print/download invoice
- Product & category management with image uploads, auto discount %, stock, hide/publish, live customer preview
- Banner & video-ad management with scheduling and interactive preview
- Coupon management (percentage/fixed, min order, max discount, expiry, total & per-customer limits)
- Customers CRM with `CALL` (`tel:`) and encoded WhatsApp links + order history
- Privacy-conscious visitor analytics (anonymous tokens, 15-minute refresh de-duplication, audience segmentation)
- Delivery areas, PIN codes, fees, store hours, riders, and **emergency CLOSE ORDERS**
- Full website settings, policies, maintenance mode, logo & branding

---

## 🧱 Tech Stack
- **Next.js 16 (App Router)**, React 19, Tailwind CSS v4, TypeScript
- **PostgreSQL + Drizzle ORM** (23 indexed tables)
- **Server-Sent Events (SSE)** for real-time order + catalog updates
- Scrypt password hashing, HTTP-only session cookies (Lax + Partitioned), token fallback headers

---

## ⚙️ Setup & Publishing

```bash
npm install
npx drizzle-kit push     # create PostgreSQL tables
npm run build
npm run start
```

Environment variables — copy `.env.example` to `.env`:

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | ✅ | PostgreSQL connection string |
| `VFC_ADMIN_USERNAME` / `VFC_ADMIN_PASSWORD` / `VFC_ADMIN_NAME` | optional | Auto-bootstrap the Owner account |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_REDIRECT_URI` | optional | Enables **Continue with Google** sign-in |
| `SMS_WEBHOOK_URL` | optional | Sends the OTP by SMS (otherwise shown on screen) |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | optional | Enables online payments |
| `VFC_UPLOAD_DIR` / `VFC_PRIVATE_UPLOAD_DIR` | optional | Persistent media paths on serverless hosts |

### 🔐 Google Sign-In setup (2 minutes)
1. [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials) → create an **OAuth 2.0 Client ID** (Web application).
2. Add redirect URI `https://your-domain.com/api/auth/google/callback`.
3. Set `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` and redeploy — the **Continue with Google** button appears automatically on the customer login screen and the admin login screen.
4. For admin access, link your Google email in **Admin → Website Settings → Google Sign-In Email**.

> The ID token is verified server-side against Google's RS256 JWKS (aud/iss/exp/nonce checked). The client secret never reaches the browser, and admin accounts can never be created from Google automatically.

### Deploy to Vercel
1. Import the repo at [vercel.com/new](https://vercel.com/new) (framework: Next.js — auto-detected).
2. Add `DATABASE_URL` (use **Neon** or **Supabase** for a free managed Postgres).
3. Deploy. Run `npx drizzle-kit push` once against the production database.
4. Open `/admin` → create the Owner account → done.

### Deploy to Render / Railway / a VPS
```bash
npm ci && npx drizzle-kit push && npm run build && npm run start
```
Set `DATABASE_URL` and (for media persistence) mount a disk and set `VFC_UPLOAD_DIR` / `VFC_PRIVATE_UPLOAD_DIR`.

---

## 🔐 Security Summary
- Scrypt-salted password hashes; no hardcoded credentials anywhere
- Backend RBAC on **every** admin route (401/403 enforced server-side)
- Private verification photos stored outside `public/` — only reachable by authorized admins
- Server-side price/stock/coupon validation, rate limiting, spam & duplicate-order protection
- Upload validation (type + size), path-traversal guards, MIME allow-lists
- Security headers configured in `vercel.json`

See [`DEPLOYMENT_AND_CONFIGURATION.md`](./DEPLOYMENT_AND_CONFIGURATION.md) for the full guide and [`firestore.rules`](./firestore.rules) for reference security rules.

---

## 🧪 Automated Tests
```bash
npx tsx scripts/admin-ui-test.tsx      # Admin Dashboard renders live orders + receives SSE order
npx tsx scripts/customer-ui-test.tsx   # Customer login screen, Google button, Google-only profile
npx tsx scripts/google-token-test.ts   # 8 Google ID-token signature/claim security checks
```
