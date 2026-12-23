import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { db, adminSessions, adminUsers, userSessions, users } from "@/db";
import { and, eq, gt } from "drizzle-orm";

export const ADMIN_COOKIE_NAME = "vfc_admin_session";
export const ADMIN_CROSS_SITE_COOKIE_NAME = "vfc_admin_session_xs";
export const CUSTOMER_COOKIE_NAME = "vfc_customer_session";
export const CUSTOMER_CROSS_SITE_COOKIE_NAME = "vfc_customer_session_xs";
export const VISITOR_COOKIE_NAME = "vfc_visitor_id";

export type AdminRole = "owner" | "manager" | "staff";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 999999));
}

async function detectHttps(): Promise<boolean> {
  try {
    const h = await headers();
    const proto = (
      h.get("x-forwarded-proto") ||
      h.get("x-forwarded-scheme") ||
      h.get("x-url-scheme") ||
      ""
    ).toLowerCase();
    if (proto.includes("https")) return true;
    if (proto.includes("http")) return false;

    const origin = h.get("origin") || h.get("referer") || "";
    if (origin.startsWith("https://")) return true;
    if (origin.startsWith("http://")) return false;

    const host = h.get("x-forwarded-host") || h.get("host") || "";
    if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Sets a session cookie in a browser-safe way:
 * - Primary cookie (SameSite=Lax) works for direct navigation & same-site requests.
 * - Secondary cookie (SameSite=None; Secure; Partitioned) works inside
 *   cross-site embedded previews (CHIPS) where Lax cookies are not sent.
 */
async function setSessionCookie(name: string, crossSiteName: string, token: string, expires: Date) {
  const https = await detectHttps();
  const cookieStore = await cookies();

  cookieStore.set(name, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: https,
    path: "/",
    expires,
  });

  if (https) {
    cookieStore.set(crossSiteName, token, {
      httpOnly: true,
      sameSite: "none",
      secure: true,
      partitioned: true,
      path: "/",
      expires,
    });
  }
}

async function clearSessionCookie(name: string, crossSiteName: string) {
  const cookieStore = await cookies();
  cookieStore.delete(name);
  cookieStore.delete(crossSiteName);
}

export async function createAdminSession(adminId: number): Promise<string> {
  const rawToken = generateSessionToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  await db.insert(adminSessions).values({
    adminId,
    tokenHash,
    expiresAt,
  });

  await setSessionCookie(
    ADMIN_COOKIE_NAME,
    ADMIN_CROSS_SITE_COOKIE_NAME,
    rawToken,
    expiresAt
  );

  return rawToken;
}

export async function destroyAdminSession(): Promise<void> {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const rawToken =
    cookieStore.get(ADMIN_COOKIE_NAME)?.value ||
    cookieStore.get(ADMIN_CROSS_SITE_COOKIE_NAME)?.value ||
    headerStore.get("x-vfc-admin-token") ||
    undefined;
  if (rawToken) {
    const tokenHash = hashToken(rawToken);
    await db.delete(adminSessions).where(eq(adminSessions.tokenHash, tokenHash));
  }
  await clearSessionCookie(ADMIN_COOKIE_NAME, ADMIN_CROSS_SITE_COOKIE_NAME);
}

export async function getCurrentAdmin(explicitToken?: string | null) {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const rawToken =
    explicitToken ||
    cookieStore.get(ADMIN_COOKIE_NAME)?.value ||
    cookieStore.get(ADMIN_CROSS_SITE_COOKIE_NAME)?.value ||
    headerStore.get("x-vfc-admin-token") ||
    null;
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const now = new Date();

  const rows = await db
    .select({
      session: adminSessions,
      admin: adminUsers,
    })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminSessions.adminId, adminUsers.id))
    .where(and(eq(adminSessions.tokenHash, tokenHash), gt(adminSessions.expiresAt, now)))
    .limit(1);

  if (rows.length === 0) return null;
  const { admin } = rows[0];
  if (!admin.isActive) return null;

  return {
    id: admin.id,
    name: admin.name,
    username: admin.username,
    mobile: admin.mobile,
    email: admin.email,
    role: admin.role as AdminRole,
    soundNotifications: admin.soundNotifications,
  };
}

export async function requireAdmin(
  allowedRoles?: AdminRole[],
  explicitToken?: string | null
) {
  const admin = await getCurrentAdmin(explicitToken);
  if (!admin) {
    return { authorized: false as const, status: 401, error: "Admin authentication required." };
  }
  if (allowedRoles && !allowedRoles.includes(admin.role)) {
    return {
      authorized: false as const,
      status: 403,
      error: `Insufficient role permissions. Required: ${allowedRoles.join(", ")}.`,
    };
  }
  return { authorized: true as const, admin };
}

export async function createCustomerSession(userId: number): Promise<string> {
  const rawToken = generateSessionToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

  await db.insert(userSessions).values({
    userId,
    tokenHash,
    expiresAt,
  });

  await setSessionCookie(
    CUSTOMER_COOKIE_NAME,
    CUSTOMER_CROSS_SITE_COOKIE_NAME,
    rawToken,
    expiresAt
  );

  return rawToken;
}

export async function destroyCustomerSession(): Promise<void> {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const rawToken =
    cookieStore.get(CUSTOMER_COOKIE_NAME)?.value ||
    cookieStore.get(CUSTOMER_CROSS_SITE_COOKIE_NAME)?.value ||
    headerStore.get("x-vfc-customer-token") ||
    undefined;
  if (rawToken) {
    const tokenHash = hashToken(rawToken);
    await db.delete(userSessions).where(eq(userSessions.tokenHash, tokenHash));
  }
  await clearSessionCookie(CUSTOMER_COOKIE_NAME, CUSTOMER_CROSS_SITE_COOKIE_NAME);
}

export async function getCurrentCustomer(explicitToken?: string | null) {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const rawToken =
    explicitToken ||
    cookieStore.get(CUSTOMER_COOKIE_NAME)?.value ||
    cookieStore.get(CUSTOMER_CROSS_SITE_COOKIE_NAME)?.value ||
    headerStore.get("x-vfc-customer-token") ||
    null;
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const now = new Date();

  const rows = await db
    .select({
      session: userSessions,
      user: users,
    })
    .from(userSessions)
    .innerJoin(users, eq(userSessions.userId, users.id))
    .where(and(eq(userSessions.tokenHash, tokenHash), gt(userSessions.expiresAt, now)))
    .limit(1);

  if (rows.length === 0) return null;
  const { user } = rows[0];

  return {
    id: user.id,
    name: user.name,
    mobile: user.mobile,
    email: user.email,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt,
  };
}

export function normalizeIndianMobile(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

export function isValidMobile(mobile: string): boolean {
  const cleaned = normalizeIndianMobile(mobile);
  return /^[6-9]\d{9}$/.test(cleaned) || /^\d{10,14}$/.test(cleaned);
}

export function calculateDiscountPercent(originalPrice: number, discountedPrice: number): number {
  if (originalPrice <= 0 || discountedPrice >= originalPrice) return 0;
  return Math.round(((originalPrice - discountedPrice) / originalPrice) * 100);
}
