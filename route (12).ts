import { NextRequest, NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import {
  buildGoogleAuthorizeUrl,
  GOOGLE_NONCE_COOKIE,
  GOOGLE_STATE_COOKIE,
  googleSetupInstructions,
  isGoogleConfigured,
  randomToken,
  resolveGoogleRedirectUri,
} from "@/lib/google";

export const dynamic = "force-dynamic";

/**
 * Starts the Google OAuth flow.
 *  ?scope=customer  → customer account (default)
 *  ?scope=admin     → admin sign-in (only works for a linked admin email)
 */
export async function GET(req: NextRequest) {
  if (!isGoogleConfigured()) {
    return NextResponse.json(
      { error: googleSetupInstructions(), code: "GOOGLE_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  const scope = req.nextUrl.searchParams.get("scope") === "admin" ? "admin" : "customer";
  const nextPath = req.nextUrl.searchParams.get("next") || "";

  const headerStore = await headers();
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
  const origin = `${proto}://${host}`;

  const redirectUri = resolveGoogleRedirectUri(origin);
  const state = randomToken(24);
  const nonce = randomToken(16);

  const cookieStore = await cookies();
  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: proto === "https",
    path: "/",
    maxAge: 600,
  };
  cookieStore.set(GOOGLE_STATE_COOKIE, JSON.stringify({ state, scope, nextPath }), cookieOptions);
  cookieStore.set(GOOGLE_NONCE_COOKIE, nonce, cookieOptions);

  const authorizeUrl = buildGoogleAuthorizeUrl({ redirectUri, state, nonce });
  return NextResponse.redirect(authorizeUrl);
}
