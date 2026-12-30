import { assertNonProductionEndpoint } from './nonProductionEndpoints.js';
const isolatedRun = import.meta.env?.DEV || import.meta.env?.MODE === 'test';
let apiTokenProvider = null;

export function setApiTokenProvider(provider) {
  apiTokenProvider = typeof provider === "function" ? provider : null;
}

function shouldAttachAuth(url) {
  const raw = String(url || "");
  if (!raw) return false;

  try {
    const parsed = new URL(raw, window.location.origin);
    return parsed.pathname.startsWith("/doctor/")
      || parsed.pathname.includes("/doctor/")
      || /\/orders\/[^/]+\/results\/pdf$/.test(parsed.pathname);
  } catch {
    return raw.startsWith("/doctor/")
      || raw.includes("/doctor/")
      || /\/orders\/[^/]+\/results\/pdf$/.test(raw);
  }
}

// The backend answers 401 with these reasons when the sign-in itself is stale, not when the doctor lacks access.
// One retry with a freshly minted token fixes them (2 Dec 2026: 45 inbox loads refused as "token_expired").
const STALE_TOKEN_REASONS = new Set(["token_expired", "token_not_yet_valid"]);

async function isStaleTokenRefusal(response) {
  if (response.status !== 401) return false;
  try {
    const body = await response.clone().json();
    return STALE_TOKEN_REASONS.has(String(body?.reason || ""));
  } catch {
    return false;
  }
}

export async function authFetch(url, options = {}) {
  if (isolatedRun) assertNonProductionEndpoint(String(url));
  const headers = new Headers(options.headers || {});
  const attach = shouldAttachAuth(url) && apiTokenProvider && !headers.has("Authorization");

  if (attach) {
    const token = await apiTokenProvider();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }

  let response = await fetch(url, {
    ...options,
    headers,
    ...(isolatedRun ? { redirect: 'error' } : {}),
  });
  if (attach && (await isStaleTokenRefusal(response))) {
    const fresh = await apiTokenProvider({ skipCache: true });
    if (fresh) {
      headers.set("Authorization", `Bearer ${fresh}`);
      response = await fetch(url, { ...options, headers, ...(isolatedRun ? { redirect: 'error' } : {}) });
    }
  }
  if (response.ok && !["GET", "HEAD"].includes(String(options.method || "GET").toUpperCase()) && shouldAttachAuth(url)) {
    window.dispatchEvent(new Event("doctor-data-changed"));
  }
  return response;
}

export async function fetchJson(url, options) {
  const response = await authFetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.detail || data.error || `request_failed_${response.status}`);
    error.payload = data;
    error.status = response.status;
    throw error;
  }
  return data;
}
