// Thin client for the Netlify auth + sync functions.
const BASE = "/.netlify/functions";

// Local development has no Netlify Functions/DB, so those endpoints 404. When
// running under `vite dev` we short-circuit auth + sync with in-memory mocks so
// the whole app is testable offline. Production builds (DEV === false) always
// hit the real backend.
// Only bypass auth/sync when running the dev server locally. Even a build made
// with `--mode development` won't bypass on a real host, because we also
// require a localhost hostname at runtime.
const DEV =
  import.meta.env.DEV &&
  (typeof window === "undefined" ||
    /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(window.location.hostname));
const DEV_TOKEN = "dev-local-token";

// Exposed so other modules (e.g. cloudSync) use the exact same bypass decision
// instead of a raw import.meta.env.DEV that ignores the localhost check.
export const devBypass = DEV;

// Error that preserves the HTTP status so callers can reliably detect 401/403
// regardless of the (possibly empty/HTML) response body.
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const REQUEST_TIMEOUT_MS = 15000;

export interface AuthResponse {
  ok: boolean;
  token: string;
  email: string;
}

export interface PullResponse {
  ok: boolean;
  found: boolean;
  state?: unknown;
  hash?: string | null;
  updatedAt?: string;
}

async function call<T>(path: string, body: unknown, token?: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${BASE}/${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body || {}),
      signal: controller.signal,
    });
  } catch (e: any) {
    throw new ApiError(
      e?.name === "AbortError" ? "Request timed out. Check your connection." : "Network error.",
      0
    );
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || `Request failed (${res.status})` };
  }

  if (!res.ok || data.ok === false) {
    throw new ApiError(data.error || `Request failed (${res.status})`, res.status);
  }
  return data as T;
}

export function signup(email: string, password: string): Promise<AuthResponse> {
  if (DEV) return Promise.resolve({ ok: true, token: DEV_TOKEN, email });
  return call<AuthResponse>("auth-signup", { email, password });
}

export function login(email: string, password: string): Promise<AuthResponse> {
  if (DEV) return Promise.resolve({ ok: true, token: DEV_TOKEN, email });
  return call<AuthResponse>("auth-login", { email, password });
}

export function pullState(token: string): Promise<PullResponse> {
  // In dev, report "no cloud data" so cloudSync keeps the local persisted state.
  if (DEV) return Promise.resolve({ ok: true, found: false });
  return call<PullResponse>("sync-pull", {}, token);
}

export function pushState(token: string, state: unknown, hash: string): Promise<{ ok: boolean }> {
  if (DEV) return Promise.resolve({ ok: true });
  return call<{ ok: boolean }>("sync-push", { state, hash }, token);
}

export function requestReset(email: string): Promise<{ ok: boolean }> {
  if (DEV) return Promise.resolve({ ok: true });
  return call<{ ok: boolean }>("auth-request-reset", { email });
}

export function resetPassword(token: string, password: string): Promise<{ ok: boolean }> {
  if (DEV) return Promise.resolve({ ok: true });
  return call<{ ok: boolean }>("auth-reset-password", { token, password });
}

export function changePassword(
  token: string,
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; token?: string; email?: string }> {
  if (DEV) return Promise.resolve({ ok: true, token: DEV_TOKEN });
  return call<{ ok: boolean; token?: string; email?: string }>(
    "auth-change-password",
    { currentPassword, newPassword },
    token
  );
}

export function adminExport(token: string): Promise<Record<string, unknown>> {
  if (DEV) return Promise.resolve({ note: "admin export is disabled in local dev" });
  return call<Record<string, unknown>>("admin-export", {}, token);
}
