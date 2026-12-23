import { NextResponse } from "next/server";
import { isGoogleConfigured, getGoogleClientId } from "@/lib/google";

export const dynamic = "force-dynamic";

/**
 * Tells the UI whether "Continue with Google" should be shown, and provides the
 * client id (public by design) for the Google Identity Services button.
 */
export async function GET() {
  const enabled = isGoogleConfigured();
  return NextResponse.json({
    enabled,
    clientId: enabled ? getGoogleClientId() : null,
    setupHint: enabled
      ? null
      : "Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to the environment to enable Google Sign-In.",
  });
}
