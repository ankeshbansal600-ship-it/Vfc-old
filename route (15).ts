import { NextRequest, NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { and, eq, ilike, or } from "drizzle-orm";
import { db, users, adminUsers, notifications } from "@/db";
import {
  createAdminSession,
  createCustomerSession,
} from "@/lib/auth";
import {
  exchangeGoogleCode,
  GOOGLE_NONCE_COOKIE,
  GOOGLE_STATE_COOKIE,
  isGoogleConfigured,
  resolveGoogleRedirectUri,
  verifyGoogleIdToken,
} from "@/lib/google";
import { broadcastRealtimeEvent } from "@/lib/events";

export const dynamic = "force-dynamic";

function originFromRequest(headerStore: Headers): string {
  const forwardedProto = (headerStore.get("x-forwarded-proto") || "").toLowerCase();
  const originHeader = headerStore.get("origin") || "";
  const proto = forwardedProto.includes("https")
    ? "https"
    : forwardedProto.includes("http")
    ? "http"
    : originHeader.startsWith("https://")
    ? "https"
    : "http";
  const host =
    headerStore.get("x-forwarded-host") || headerStore.get("host") || "localhost:3000";
  return `${proto}://${host}`;
}

export async function GET(req: NextRequest) {
  const headerStore = await headers();
  const cookieStore = await cookies();

  const fail = (message: string, target: "customer" | "admin") =>
    NextResponse.redirect(
      new URL(
        target === "admin"
          ? `/?admin=1&google_error=${encodeURIComponent(message)}`
          : `/?google_error=${encodeURIComponent(message)}`,
        originFromRequest(headerStore)
      )
    );

  if (!isGoogleConfigured()) {
    return fail("Google Sign-In is not configured on this server.", "customer");
  }

  const code = req.nextUrl.searchParams.get("code");
  const returnedState = req.nextUrl.searchParams.get("state");
  const googleError = req.nextUrl.searchParams.get("error");

  if (googleError) {
    return fail(
      googleError === "access_denied"
        ? "Google sign-in was cancelled."
        : `Google sign-in failed: ${googleError}`,
      "customer"
    );
  }

  if (!code || !returnedState) {
    return fail("Invalid Google sign-in response.", "customer");
  }

  // --- CSRF protection: the state cookie must match the returned state ---
  const stateCookie = cookieStore.get(GOOGLE_STATE_COOKIE)?.value;
  const nonceCookie = cookieStore.get(GOOGLE_NONCE_COOKIE)?.value;

  let scope: "customer" | "admin" = "customer";
  let nextPath = "";

  if (stateCookie) {
    try {
      const parsed = JSON.parse(stateCookie) as {
        state: string;
        scope: "customer" | "admin";
        nextPath: string;
      };
      if (parsed.state !== returnedState) {
        return fail("Security check failed (state mismatch). Please try again.", "customer");
      }
      scope = parsed.scope === "admin" ? "admin" : "customer";
      nextPath = parsed.nextPath || "";
    } catch {
      return fail("Security check failed. Please try again.", "customer");
    }
  } else {
    return fail("Your sign-in session expired. Please try again.", scope);
  }

  cookieStore.delete(GOOGLE_STATE_COOKIE);
  cookieStore.delete(GOOGLE_NONCE_COOKIE);

  try {
    const redirectUri = resolveGoogleRedirectUri(originFromRequest(headerStore));
    const { idToken } = await exchangeGoogleCode(code, redirectUri);
    const profile = await verifyGoogleIdToken(idToken, nonceCookie || null);

    // ---------------- ADMIN SCOPE ----------------
    if (scope === "admin") {
      const [adminRow] = await db
        .select()
        .from(adminUsers)
        .where(
          and(
            or(
              ilike(adminUsers.email, profile.email),
              ilike(adminUsers.username, profile.email)
            )
          )
        )
        .limit(1);

      if (!adminRow || !adminRow.isActive) {
        return fail(
          "This Google account is not linked to a VFC admin account.",
          "admin"
        );
      }

      await createAdminSession(adminRow.id);
      await db
        .update(adminUsers)
        .set({ lastLoginAt: new Date() })
        .where(eq(adminUsers.id, adminRow.id));

      return NextResponse.redirect(
        new URL("/?admin=1&google=success", originFromRequest(headerStore))
      );
    }

    // ---------------- CUSTOMER SCOPE ----------------
    let user = null;

    const byGoogleSub = await db
      .select()
      .from(users)
      .where(eq(users.googleSub, profile.sub))
      .limit(1);
    if (byGoogleSub.length > 0) user = byGoogleSub[0];

    if (!user && profile.email) {
      const byEmail = await db
        .select()
        .from(users)
        .where(ilike(users.email, profile.email))
        .limit(1);
      if (byEmail.length > 0) user = byEmail[0];
    }

    let isNewRegistration = false;

    if (user) {
      // Link / refresh the Google identity on the existing account
      const [updated] = await db
        .update(users)
        .set({
          googleSub: profile.sub,
          googleEmail: profile.email,
          email: user.email || profile.email,
          avatarUrl: user.avatarUrl || profile.picture,
          updatedAt: new Date(),
        })
        .where(eq(users.id, user.id))
        .returning();
      user = updated;
    } else {
      const [created] = await db
        .insert(users)
        .values({
          name: profile.name,
          mobile: null,
          email: profile.email,
          avatarUrl: profile.picture,
          googleSub: profile.sub,
          googleEmail: profile.email,
        })
        .returning();
      user = created;
      isNewRegistration = true;

      await db.insert(notifications).values({
        recipientType: "admin",
        userId: user.id,
        customerMobile: null,
        category: "registration",
        title: "New Customer Registered (Google)",
        message: `${user.name} (${user.email}) joined VFC – Vivek Food Centre via Google Sign-In.`,
      });

      broadcastRealtimeEvent({
        type: "notification_created",
        userId: user.id,
        customerMobile: undefined,
        summary: `New Google customer registered: ${user.name}`,
      });
    }

    await createCustomerSession(user.id);

    const destination =
      nextPath && nextPath.startsWith("/") ? nextPath : "/?google=success";

    const response = NextResponse.redirect(
      new URL(destination, originFromRequest(headerStore))
    );
    response.cookies.set("vfc_google_flash", "1", {
      httpOnly: true,
      sameSite: "lax",
      secure: originFromRequest(headerStore).startsWith("https://"),
      path: "/",
      maxAge: 60,
    });
    return response;
  } catch (err) {
    console.error("Google callback error:", err);
    const message =
      err instanceof Error ? err.message : "Google sign-in could not be completed.";
    return fail(message, scope);
  }
}
