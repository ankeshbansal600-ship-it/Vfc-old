/**
 * Security test for the VFC Google Sign-In token verification.
 * Generates an RSA keypair, signs fake-but-structurally-valid Google ID tokens
 * and proves the verifier accepts only genuine, unexpired, correctly-scoped
 * tokens for the configured client.
 */
import crypto from "node:crypto";

const base64url = (input: Buffer | string) =>
  Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

process.env.GOOGLE_CLIENT_ID = "test-client-id.apps.googleusercontent.com";
process.env.GOOGLE_CLIENT_SECRET = "test-secret";

// --- generate a keypair that mimics Google's RS256 signing key ---
const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", {
  modulusLength: 2048,
});
const jwk = publicKey.export({ format: "jwk" }) as { n: string; e: string; kid: string };
const KID = "test-key-1";

const JWKS = { keys: [{ kid: KID, kty: "RSA", alg: "RS256", n: jwk.n, e: jwk.e }] };

// --- mock Google's JWKS endpoint ---
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL) => {
  const url = typeof input === "string" ? input : input.toString();
  if (url.includes("googleapis.com/oauth2/v3/certs")) {
    return new Response(JSON.stringify(JWKS), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
  return realFetch(input as RequestInfo);
}) as typeof fetch;

async function main() {
const { verifyGoogleIdToken } = await import("../src/lib/google");

function makeToken(claims: Record<string, unknown>, key = privateKey): string {
  const header = { alg: "RS256", typ: "JWT", kid: KID };
  const encodedHeader = base64url(JSON.stringify(header));
  const encodedPayload = base64url(JSON.stringify(claims));
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(`${encodedHeader}.${encodedPayload}`);
  const signature = signer.sign(key);
  return `${encodedHeader}.${encodedPayload}.${base64url(signature)}`;
}

const now = Math.floor(Date.now() / 1000);
const validClaims = {
  sub: "1234567890",
  email: "vivek@gmail.com",
  email_verified: true,
  name: "Vivek Kumar",
  picture: "https://lh3.googleusercontent.com/a/default",
  aud: process.env.GOOGLE_CLIENT_ID,
  iss: "https://accounts.google.com",
  exp: now + 3600,
  iat: now,
  nonce: "nonce-abc",
};

const results: [string, boolean][] = [];

async function expectValid(name: string, claims: Record<string, unknown>, nonce = "nonce-abc") {
  try {
    const profile = await verifyGoogleIdToken(makeToken(claims), nonce);
    results.push([name, profile.email === claims.email && profile.sub === claims.sub]);
  } catch (e) {
    results.push([name, false]);
    console.log("   error:", e instanceof Error ? e.message : e);
  }
}

async function expectRejected(name: string, token: string, nonce: string | null = "nonce-abc") {
  try {
    await verifyGoogleIdToken(token, nonce);
    results.push([name, false]);
    console.log("   ERROR: token was accepted but should have been rejected");
  } catch {
    results.push([name, true]);
  }
}

await expectValid("Valid Google token accepted", validClaims);

await expectRejected(
  "Token with wrong audience rejected",
  makeToken({ ...validClaims, aud: "someone-else.apps.googleusercontent.com" })
);

await expectRejected(
  "Token with wrong issuer rejected",
  makeToken({ ...validClaims, iss: "https://evil.example.com" })
);

await expectRejected(
  "Expired token rejected",
  makeToken({ ...validClaims, exp: now - 60 })
);

await expectRejected(
  "Nonce mismatch rejected",
  makeToken(validClaims),
  "different-nonce"
);

const otherKeys = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
await expectRejected(
  "Token signed by a different key rejected",
  makeToken(validClaims, otherKeys.privateKey)
);

await expectRejected("Malformed token rejected", "not-a-jwt");

await expectRejected(
  "Token without email rejected",
  makeToken({ ...validClaims, email: undefined })
);

let passed = 0;
for (const [name, ok] of results) {
  console.log(`${ok ? "PASS" : "FAIL"} :: ${name}`);
  if (ok) passed++;
}
console.log(`\n${passed}/${results.length} Google token security checks passed`);
process.exit(passed === results.length ? 0 : 1);
}

main().catch((e) => {
  console.error("FATAL", e);
  process.exit(1);
});
