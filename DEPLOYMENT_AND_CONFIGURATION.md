# VFC – Vivek Food Centre
**Tagline:** *Fresh Food. Easy Ordering. Happy Moments.*

## Architecture Overview
VFC – Vivek Food Centre is a fullstack, real-time food ordering and business management web application built with:
- **Frontend:** Next.js 16 (App Router), React 19, Tailwind CSS v4 (Mobile-First, Light & Dark Themes)
- **Backend & Real-Time Engine:** Next.js Server Route Handlers + Server-Sent Events (`/api/realtime`) + visibility-aware live synchronization
- **Primary Database:** PostgreSQL via **Drizzle ORM** (`src/db/schema.ts`) — 22 indexed relational tables (`store_settings`, `admin_users`, `admin_sessions`, `users`, `user_addresses`, `otp_verifications`, `user_sessions`, `categories`, `products`, `cart_items`, `favorites`, `reviews`, `coupons`, `coupon_usages`, `delivery_areas`, `delivery_staff`, `orders`, `order_items`, `order_status_history`, `banners`, `notifications`, `visitor_sessions`, `visitor_pageviews`)
- **Media & Private Verification Storage:**
  - Public catalog/banner uploads: `.data/uploads/` served via `/api/media/[filename]`
  - Customer checkout verification photos: `.data/private-verifications/` served **exclusively** via Admin-RBAC protected `/api/admin/verification-photo/[filename]`

## Key Routes
- `/` — Customer Website (Browse Menu, Search Suggestions, Video/Image/Text Banners, Cart, Coupons, Checkout, Optional Camera Verification, MY ORDERS & Real-Time Order Tracking, Mobile OTP Account)
- `/admin` — Secure Owner & Staff Admin Dashboard (First-Run Owner Onboarding without hardcoded passwords, Live Orders, Invoices, Catalog, Banners, Coupons, Customers CRM, Visitor Analytics, Delivery Areas & Riders, Emergency Close Orders & Full Website Settings)
- `/?admin=1` — Same-origin Admin Dashboard entry point for embedded previews and mobile browsers that restrict opening a second document path. It uses the exact same authenticated dashboard and backend as `/admin`.

### Opening the Admin Dashboard (Secret Owner Access)

The Admin Dashboard has **no visible link anywhere on the customer website**. It is reached through a
secret tap gesture so that no customer can stumble into it:

1. Tap the **⚙ Settings** button in the top-right of the customer header.
   - For a normal customer this opens the **“About VFC”** panel — features, business information,
     contact details, theme switch and all policies. **Nothing admin-related is shown.**
   - After **10 taps** a discreet hint appears (*“Keep tapping… N more”*).
2. Tapping **15 times** in quick succession (within a 2.5-second rolling window) unlocks the
   secure Admin Dashboard and navigates to `/?admin=1`.
   - The About panel only opens *after* the tapping stops, so the sequence is never interrupted.
   - The About panel header also counts as a tap surface, so the owner can never get stuck.
3. On the first visit you create the Owner account (username pre-filled as `vivek`, choose your own
   password of 6+ characters). On later visits, sign in with that username and password and tick
   *“Keep me signed in on this device for 7 days”*.

> The direct route `https://your-domain.com/admin` also works and is safe to bookmark — it only ever
> shows the secure sign-in screen; every admin API returns `401` without a valid session.

### Two admin entry URLs (both secured)
| URL | Purpose |
|---|---|
| `/admin` | Dedicated admin document (bookmarkable) |
| `/?admin=1` | Same-origin entry used by the secret 15-tap gesture and by embedded previews |

### Session Resilience (why the dashboard always opens)
- Sessions are stored server-side in `admin_sessions` / `user_sessions` and issued as **HTTP-only cookies** in two flavours:
  - `vfc_admin_session` — `SameSite=Lax` (normal browsing & direct navigation).
  - `vfc_admin_session_xs` — `SameSite=None; Secure; Partitioned` (CHIPS) so the session also works inside a cross-site embedded preview iframe.
- A **session token** is additionally returned by `POST /api/admin/auth` and `POST /api/auth/otp/verify`, stored in the browser, and sent on every API request via `x-vfc-admin-token` / `x-vfc-customer-token` headers. This keeps the owner signed in even when a browser blocks third-party cookies.
- **"Keep me signed in on this device for 7 days"** persists that token in `localStorage`, so the Admin Dashboard opens straight into the dashboard on your phone or computer.
- `GET /api/realtime` accepts the token as a `?token=` query parameter because `EventSource` cannot send custom headers.

### Verification Performed
Automated end-to-end suites (executed against the production build) cover: admin login & session restore, product/category CRUD, banner CRUD, coupon CRUD & per-customer abuse blocking, delivery area/rider CRUD, settings updates, emergency close-orders & maintenance mode, customer OTP registration, cart persistence, favourites, reviews, coupon validation, guest checkout, order placement, duplicate-submission prevention, stock decrement/restore, customer cancellation, admin reject-with-reason, the full order status pipeline, rider assignment, private verification-photo RBAC, malicious/oversized upload rejection, unauthorised API access (401), and instant admin→storefront synchronisation for products, banners and categories.

## Environment Variables (`.env`)
```env
# Required PostgreSQL Database Connection
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db

# Optional: Initial Owner Bootstrap (if omitted, /admin securely prompts First-Run Owner Setup)
VFC_ADMIN_NAME=Vivek
VFC_ADMIN_USERNAME=vivek@vivekfoodcentre.in
VFC_ADMIN_PASSWORD=

# Optional: Google Sign-In (OpenID Connect) — see "Enabling Google Sign-In" below
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=

# Optional: External SMS OTP Webhook (if omitted, live hashed DB OTP is shown transparently for verification)
SMS_WEBHOOK_URL=

# Optional: Online Payment Gateway Keys
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
```

---

## Enabling Google Sign-In ("Continue with Google")

### 1. Create the Google OAuth credentials
1. Open [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials).
2. Create an **OAuth 2.0 Client ID** of type **Web application**.
3. Under **Authorised redirect URIs** add:
   - `https://your-domain.com/api/auth/google/callback`  (production)
   - `http://localhost:3000/api/auth/google/callback`  (local development)
4. Copy the **Client ID** and **Client Secret**.

### 2. Add them to your environment
```env
GOOGLE_CLIENT_ID=1234567890-abcdef.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxxxxxxxxxxxxxx
GOOGLE_REDIRECT_URI=https://your-domain.com/api/auth/google/callback   # optional
```
`GOOGLE_REDIRECT_URI` is optional — if left blank it is derived from the incoming request origin.

### 3. How it works
- The **client secret never leaves the server**. The browser only ever sees a redirect to Google.
- The OAuth `state` + `nonce` are stored in **HTTP-only cookies** and validated on the callback (CSRF protection).
- The returned **ID token is verified locally** against Google's published **JWKS RS256 signing keys**, with `aud`, `iss`, `exp` and `nonce` claim validation. A forged or replayed token is rejected.
- **Customers:** a Google account is created or linked to an existing VFC account (matched by Google subject id, then by email). Google-only customers have no phone number — the UI shows *"Signed in with Google"*, and they can add a mobile number later for OTP login.
- **Admins:** Google sign-in only works for an email that has been **linked to an existing admin account**. Link it in **Admin → Website Settings → Change Admin Password → "Google Sign-In Email"**. No admin account can ever be created automatically from a Google account.
- If the keys are **not configured**, the button is hidden and the UI clearly states which environment variables are required — the feature is never faked.

## Database Setup & Deployment Commands
```bash
# 1. Install dependencies
npm install

# 2. Push Drizzle PostgreSQL schema
npx drizzle-kit push

# 3. Typecheck & Production Build
npx next typegen
npm exec tsc -- --noEmit
npm run build

# 4. Start Production Server
npm run start
```

---

## Publishing to the Internet

### Option A — Vercel (recommended, free tier available)
1. **Push the project to GitHub**, then import it at [vercel.com/new](https://vercel.com/new).
   Vercel auto-detects **Next.js** (framework preset) and reads `vercel.json` for headers.
2. **Create a managed Postgres** (Neon or Supabase — both have free tiers) and copy its connection string.
3. **Add environment variables** in *Project → Settings → Environment Variables*:
   - `DATABASE_URL` → `postgresql://USER:PASSWORD@HOST:5432/DB?sslmode=require`
   - `VFC_ADMIN_USERNAME`, `VFC_ADMIN_PASSWORD`, `VFC_ADMIN_NAME` *(optional — auto-creates the Owner account)*
   - `SMS_WEBHOOK_URL` *(optional)*
   - `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` *(optional)*
4. **Apply the database schema once** against the production database:
   ```bash
   DATABASE_URL="your-production-url" npx drizzle-kit push
   ```
5. **Deploy.** Open `https://your-domain.com/admin` → create the Owner account → start taking orders.

> **Persistent media on Vercel:** the filesystem is read-only on serverless. Attach a
> persistent volume or object storage and set `VFC_UPLOAD_DIR` / `VFC_PRIVATE_UPLOAD_DIR`
> to the mounted path so product photos, banner videos and verification photos survive redeploys.

### Option B — Render / Railway / Fly.io / VPS
```bash
npm ci
npx drizzle-kit push
npm run build
npm run start      # listens on $PORT
```
Set the same environment variables, and mount a disk for the `.data/` folder
(or point `VFC_UPLOAD_DIR` at it).

### Option C — Docker
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx drizzle-kit push && npm run build
EXPOSE 3000
CMD ["npm", "run", "start"]
```
```bash
docker build -t vfc-food-centre .
docker run -p 3000:3000 --env-file .env -v vfc_media:/app/.data vfc-food-centre
```

### Go-Live Checklist
- [ ] `DATABASE_URL` points at the production PostgreSQL and `npx drizzle-kit push` has been run
- [ ] Owner account created at `/admin` (or via `VFC_ADMIN_*` env vars)
- [ ] Business phone, WhatsApp number, address & opening hours updated in **Website Settings**
- [ ] Delivery areas & PIN codes added; delivery charges & minimum order configured
- [ ] Payment methods (COD / UPI / online gateway) confirmed
- [ ] Real product photos uploaded and prices verified
- [ ] A test order placed end-to-end and the status pipeline checked
- [ ] HTTPS enabled (automatic on Vercel/Render/Cloudflare)
