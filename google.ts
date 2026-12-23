import crypto from "node:crypto";

/**
 * Google Sign-In (OpenID Connect) integration for VFC – Vivek Food Centre.
 *
 * Everything sensitive stays on the server:
 *  - The client secret is NEVER sent to the browser.
 *  - The Google ID token signature is verified locally against Google's
 *    published JWKS signing keys (RS256) and the `aud`, `iss`, `exp` and
 *    `nonce` claims are validated before any account is created.
 *
 * Configuration (environment variables):
 *   GOOGLE_CLIENT_ID      – from Google Cloud Console → APIs & Services → Credentials
 *   GOOGLE_CLIENT_SECRET  – the client secret (server only)
 *   GOOGLE_REDIRECT_URI   – optional; auto-derived from the request origin
 */

const GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const GOOGLE_CERTS_ENDPOINT = "https://www.googleapis.com/oauth2/v3/certs";
const GOOGLE_ISSUERS = ["accounts.google.com", "https://accounts.google.com"];

export const GOOGLE_STATE_COOKIE = "vfc_google_state";
export const GOOGLE_NONCE_COOKIE = "vfc_google_nonce";

export interface GoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture: string | null;
}

export function getGoogleClientId(): string {
  return (process.env.GOOGLE_CLIENT_ID || "").trim();
}

export function getGoogleClientSecret(): string {
  return (process.env.GOOGLE_CLIENT_SECRET || "").trim();
}

export function isGoogleConfigured(): boolean {
  return Boolean(getGoogleClientId() && getGoogleClientSecret());
}

export function googleSetupInstructions(): string {
  return (
    "Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET " +
    "to your environment, and register the redirect URI " +
    "<your-domain>/api/auth/google/callback in Google Cloud Console."
  );
}

function base64UrlDecode(input: string): Buffer {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(padded, "base64");
}

interface GoogleJwk {
  kid: string;
  kty: string;
  alg: string;
  n: string;
  e: string;
}

let jwksCache: { keys: GoogleJwk[]; fetchedAt: number } | null = null;

async function getGoogleSigningKeys(): Promise<GoogleJwk[]> {
  if (jwksCache && Date.now() - jwksCache.fetchedAt < 60 * 60 * 1000) {
    return jwksCache.keys;
  }

  const res = await fetch(GOOGLE_CERTS_ENDPOINT, { cache: "no-store" });
  if (!res.ok) {
    throw new Error("Unable to fetch Google signing keys");
  }
  const data = (await res.json()) as { keys?: GoogleJwk[] };
  jwksCache = { keys: data.keys || [], fetchedAt: Date.now() };
  return jwksCache.keys;
}

/**
 * Verifies a Google ID token: RS256 signature against Google's JWKS plus
 * aud / iss / exp / nonce claim validation.
 */
export async function verifyGoogleIdToken(
  idToken: string,
  expectedNonce: string | null
): Promise<GoogleProfile> {
  const parts = idToken.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed Google ID token");
  }
  const [headerPart, payloadPart, signaturePart] = parts;

  const header = JSON.parse(base64UrlDecode(headerPart).toString("utf8")) as {
    alg: string;
    kid: string;
  };
  if (header.alg !== "RS256") {
    throw new Error("Unexpected Google token algorithm");
  }

  const keys = await getGoogleSigningKeys();
  const jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    // Keys rotate — force a refresh once before failing
    jwksCache = null;
    const refreshed = await getGoogleSigningKeys();
    const refreshedJwk = refreshed.find((k) => k.kid === header.kid);
    if (!refreshedJwk) throw new Error("Google signing key not found");
    return verifyWithKey(refreshedJwk, headerPart, payloadPart, signaturePart, expectedNonce);
  }

  return verifyWithKey(jwk, headerPart, payloadPart, signaturePart, expectedNonce);
}

function verifyWithKey(
  jwk: GoogleJwk,
  headerPart: string,
  payloadPart: string,
  signaturePart: string,
  expectedNonce: string | null
): GoogleProfile {
  const publicKey = crypto.createPublicKey({
    key: { kty: "RSA", n: jwk.n, e: jwk.e },
    format: "jwk",
  });

  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(`${headerPart}.${payloadPart}`);
  const signature = base64UrlDecode(signaturePart);
  if (!verifier.verify(publicKey, signature)) {
    throw new Error("Invalid Google token signature");
  }

  const payload = JSON.parse(base64UrlDecode(payloadPart).toString("utf8")) as {
    sub: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
    aud?: string;
    iss?: string;
    exp?: number;
    nonce?: string;
  };

  const clientId = getGoogleClientId();
  const nowSeconds = Math.floor(Date.now() / 1000);

  if (!payload.exp || payload.exp < nowSeconds) {
    throw new Error("Google token has expired");
  }
  if (payload.aud !== clientId) {
    throw new Error("Google token audience mismatch");
  }
  if (!payload.iss || !GOOGLE_ISSUERS.includes(payload.iss)) {
    throw new Error("Google token issuer mismatch");
  }
  if (expectedNonce && payload.nonce !== expectedNonce) {
    throw new Error("Google token nonce mismatch");
  }
  if (!payload.email || !payload.sub) {
    throw new Error("Google account is missing an email address");
  }

  return {
    sub: payload.sub,
    email: payload.email.toLowerCase(),
    emailVerified: payload.email_verified !== false,
    name: payload.name || payload.email.split("@")[0],
    picture: payload.picture || null,
  };
}

/** Exchanges an authorization code for Google tokens (server-side only). */
export async function exchangeGoogleCode(
  code: string,
  redirectUri: string
): Promise<{ idToken: string; accessToken: string }> {
  const clientId = getGoogleClientId();
  const clientSecret = getGoogleClientSecret();

  const res = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
    cache: "no-store",
  });

  const data = (await res.json()) as {
    id_token?: string;
    access_token?: string;
    error_description?: string;
  };

  if (!res.ok || !data.id_token) {
    throw new Error(
      data.error_description || "Google token exchange failed. Please try again."
    );
  }

  return { idToken: data.id_token, accessToken: data.access_token || "" };
}

/** Builds the Google consent-screen redirect URL. */
export function buildGoogleAuthorizeUrl(params: {
  redirectUri: string;
  state: string;
  nonce: string;
}): string {
  const url = new URL(GOOGLE_AUTH_ENDPOINT);
  url.searchParams.set("client_id", getGoogleClientId());
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", params.state);
  url.searchParams.set("nonce", params.nonce);
  url.searchParams.set("prompt", "select_account");
  url.searchParams.set("access_type", "online");
  return url.toString();
}

/** Derives the redirect URI from the incoming request (or env override). */
export function resolveGoogleRedirectUri(origin: string): string {
  const explicit = (process.env.GOOGLE_REDIRECT_URI || "").trim();
  if (explicit) return explicit;
  return `${origin.replace(/\/$/, "")}/api/auth/google/callback`;
}

export function randomToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString("hex");
}
