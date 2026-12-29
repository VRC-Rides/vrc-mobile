import Constants from "expo-constants";

import { clearTokens, getAccessToken, getRefreshToken, setTokens } from "@/auth/storage";
import { isSuspendedRefusal, setSuspendedText } from "@/lib/suspension";

/**
 * Resolve the API base URL with the standard Expo precedence:
 *   1. EXPO_PUBLIC_API_BASE_URL env var (build-time inlined)
 *   2. expoConfig.extra.apiBaseUrl (from app.config.ts)
 *   3. localhost fallback for dev
 */
function resolveApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (envUrl) return envUrl;
  const extra =
    (Constants.expoConfig?.extra as { apiBaseUrl?: string } | undefined)?.apiBaseUrl;
  return extra ?? "http://127.0.0.1:8000";
}

export const API_BASE_URL = resolveApiBaseUrl();

/** Private staging only: a shared key the staging API requires on every /api/ request. Unset = no header. */
function resolveStagingKey(): string {
  const env = process.env.EXPO_PUBLIC_STAGING_KEY;
  if (env) return env;
  const extra = Constants.expoConfig?.extra as { stagingKey?: string } | undefined;
  return extra?.stagingKey ?? "";
}
const STAGING_KEY = resolveStagingKey();

/** Headers every API call carries (also used by token refresh). */
function baseHeaders(): Record<string, string> {
  return STAGING_KEY ? { "X-Staging-Key": STAGING_KEY } : {};
}

/** Endpoints where a 401 must NOT trigger refresh, would loop or be wrong. */
const NO_REFRESH_PATHS = new Set([
  "/api/token/",
  "/api/token/refresh/",
  "/api/auth/login/",
  "/api/auth/register/",
]);

export class ApiError extends Error {
  public readonly status: number;
  public readonly details: unknown;
  /** Machine-readable error code from the API (e.g. "email_not_verified"). */
  public readonly code: string | null;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
    const code = (details as { code?: unknown } | null | undefined)?.code;
    this.code = typeof code === "string" ? code : null;
  }
}

/**
 * Shared handler for 403 `email_not_verified`: the app shows a "Verify your email"
 * message with a resend button (registered once by the root layout).
 */
let onEmailNotVerified: ((message: string) => void) | null = null;
export function setEmailNotVerifiedHandler(handler: ((message: string) => void) | null): void {
  onEmailNotVerified = handler;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  /** Skip Authorization header (e.g. login/register). */
  noAuth?: boolean;
  /** Form data uploads (multipart). */
  formData?: FormData;
  /** A guest's private trip link token: sent as "Authorization: Trip <token>" instead of a login. */
  trip?: string;
}

/**
 * Listener that the AuthContext registers to react to a refresh failure
 * (expired session). Used to drop user state + bounce to login.
 */
let onSessionExpired: (() => void) | null = null;
export function setSessionExpiredHandler(handler: (() => void) | null): void {
  onSessionExpired = handler;
}

/** Single-flight refresh so concurrent 401s don't all hit /api/token/refresh/. */
/** "ok": new access token; "refused": the server ended the session; "offline": it could not be asked. */
type RefreshResult = "ok" | "refused" | "offline";
let inflight: Promise<RefreshResult> | null = null;

async function refreshAccessToken(): Promise<RefreshResult> {
  if (inflight) return inflight;
  inflight = (async (): Promise<RefreshResult> => {
    const refresh = await getRefreshToken();
    if (!refresh) return "refused";
    try {
      const r = await fetch(`${API_BASE_URL}/api/token/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...baseHeaders() },
        body: JSON.stringify({ refresh }),
      });
      // Only the server saying no ends the session; a server error is treated like no connection.
      if (r.status === 400 || r.status === 401 || r.status === 403) return "refused";
      if (!r.ok) return "offline";
      const data = (await r.json()) as { access?: string; refresh?: string };
      if (!data.access) return "refused";
      // SimpleJWT returns a new access token; refresh rotation depends on settings.
      await setTokens(data.access, data.refresh ?? refresh);
      return "ok";
    } catch {
      return "offline";
    }
  })();
  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}

async function buildHeaders(options: RequestOptions): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...baseHeaders(), ...(options.headers ?? {}) };
  if (!options.formData) {
    headers["Content-Type"] ??= "application/json";
  }
  headers["Accept"] = "application/json";
  if (options.trip) {
    headers["Authorization"] = `Trip ${options.trip}`;
  } else if (!options.noAuth) {
    const token = await getAccessToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

/** Headers for loading a private file (an Image source) that needs the signed-in token. */
export async function fileHeaders(): Promise<Record<string, string>> {
  const headers = baseHeaders();
  const token = await getAccessToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
  isRetry = false,
): Promise<T> {
  const url = `${API_BASE_URL}${path}`;
  const headers = await buildHeaders(options);

  const init: RequestInit = {
    method: options.method ?? "GET",
    headers,
  };
  if (options.formData) {
    init.body = options.formData as unknown as BodyInit;
  } else if (options.body !== undefined) {
    init.body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (err) {
    // fetch only throws when the request never reached the server.
    console.log("[api] request failed", init.method, path.split("?")[0], String(err));
    throw new ApiError(0, "No connection. Check your internet and try again.");
  }

  // Auto-refresh on 401, except for auth endpoints themselves.
  if (
    response.status === 401 &&
    !isRetry &&
    !options.noAuth &&
    !options.trip &&
    !NO_REFRESH_PATHS.has(path)
  ) {
    const refreshed = await refreshAccessToken();
    if (refreshed === "ok") {
      return apiRequest<T>(path, options, true);
    }
    if (refreshed === "offline") {
      // Never log out over a lost connection: keep the saved login and try again later.
      throw new ApiError(0, "No connection. Check your internet and try again.");
    }
    // The server ended the session: wipe tokens and tell the auth layer to drop the user.
    await clearTokens();
    if (onSessionExpired) onSessionExpired();
  }

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const payload = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    const message =
      (typeof payload === "object" &&
        payload !== null &&
        ((payload as { detail?: string }).detail ?? (payload as { message?: string }).message)) ||
      (typeof payload === "string" && payload) ||
      "Request failed.";
    const error = new ApiError(response.status, message as string, payload);
    // A suspended member is told once, in the API's own words; Book, List and Offer then stay hidden.
    if (isSuspendedRefusal(response.status, message)) setSuspendedText(message as string);
    if (response.status === 403 && error.code === "email_not_verified" && onEmailNotVerified) {
      onEmailNotVerified(error.message);
    }
    throw error;
  }

  return payload as T;
}

export function apiGet<T>(path: string, options?: Omit<RequestOptions, "method" | "body">): Promise<T> {
  return apiRequest<T>(path, { ...options, method: "GET" });
}

export function apiPost<T>(
  path: string,
  body?: unknown,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<T> {
  return apiRequest<T>(path, { ...options, method: "POST", body });
}

export function apiPatch<T>(
  path: string,
  body?: unknown,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<T> {
  return apiRequest<T>(path, { ...options, method: "PATCH", body });
}

export function apiDelete<T>(path: string, options?: Omit<RequestOptions, "method" | "body">): Promise<T> {
  return apiRequest<T>(path, { ...options, method: "DELETE" });
}
