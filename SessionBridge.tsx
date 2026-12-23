"use client";

import { useEffect } from "react";

export const ADMIN_TOKEN_STORAGE_KEY = "vfc_admin_session_token";
export const CUSTOMER_TOKEN_STORAGE_KEY = "vfc_customer_session_token";

export function readToken(key: string): string {
  if (typeof window === "undefined") return "";
  try {
    return (
      sessionStorage.getItem(key) ||
      localStorage.getItem(key) ||
      ""
    );
  } catch {
    return "";
  }
}

/**
 * Builds fetch headers that always carry the persisted session token,
 * so authentication never depends on cookie availability or effect ordering.
 */
export function withSessionHeaders(
  key: string,
  extra?: Record<string, string>
): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  const token = readToken(key);
  if (token) {
    if (key === ADMIN_TOKEN_STORAGE_KEY) {
      headers["x-vfc-admin-token"] = token;
    } else {
      headers["x-vfc-customer-token"] = token;
    }
  }
  return headers;
}

export function persistToken(
  key: string,
  token: string,
  remember: boolean
) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(key, token);
    if (remember) {
      localStorage.setItem(key, token);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // storage unavailable (private mode) — cookie fallback still applies
  }
}

export function clearToken(key: string) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(key);
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function SessionBridge() {
  useEffect(() => {
    const originalFetch = window.fetch.bind(window);

    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      try {
        const urlStr =
          typeof input === "string"
            ? input
            : input instanceof URL
            ? input.toString()
            : input.url;

        const isSameOriginApi =
          urlStr.startsWith("/api/") ||
          (typeof window !== "undefined" &&
            urlStr.startsWith(`${window.location.origin}/api/`));

        if (isSameOriginApi) {
          const adminToken = readToken(ADMIN_TOKEN_STORAGE_KEY);
          const customerToken = readToken(CUSTOMER_TOKEN_STORAGE_KEY);

          if (adminToken || customerToken) {
            const mergedHeaders = new Headers(init?.headers || undefined);
            if (adminToken && !mergedHeaders.has("x-vfc-admin-token")) {
              mergedHeaders.set("x-vfc-admin-token", adminToken);
            }
            if (customerToken && !mergedHeaders.has("x-vfc-customer-token")) {
              mergedHeaders.set("x-vfc-customer-token", customerToken);
            }
            return originalFetch(input, {
              ...init,
              headers: mergedHeaders,
            });
          }
        }
      } catch {
        // fallback to native fetch
      }
      return originalFetch(input, init);
    };

    return () => {
      window.fetch = originalFetch;
    };
  }, []);

  return null;
}
