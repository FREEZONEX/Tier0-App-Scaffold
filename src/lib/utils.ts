import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { readPlatformError, reportAuthError, type PlatformError } from "@tier0/sdk-v2/page-runtime";
import { reloadVisitor } from "@/lib/use-visitor";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

let warnedLegacyEnv = false;
function warnLegacyEnv() {
  if (warnedLegacyEnv) return;
  warnedLegacyEnv = true;
  if (typeof console !== "undefined") {
    console.warn(
      "[scaffold] NEXT_PUBLIC_BASE_PATH is deprecated; rename to VITE_BASE_PATH.",
    );
  }
}

/**
 * Prefix a path with the configured base path.
 *
 * Reads `VITE_BASE_PATH` first; if it is unset, falls back to
 * `NEXT_PUBLIC_BASE_PATH` and logs a deprecation warning once.
 * The fallback exists so platform deployments that still inject the
 * old variable name keep working during migration.
 */
export function apiUrl(path: string): string {
  const fromVite =
    typeof import.meta !== "undefined"
      ? (import.meta.env?.VITE_BASE_PATH as string | undefined)
      : undefined;
  if (fromVite) return `${fromVite}${path}`;

  const fromLegacy =
    typeof import.meta !== "undefined"
      ? (import.meta.env?.NEXT_PUBLIC_BASE_PATH as string | undefined)
      : undefined;
  if (fromLegacy) {
    warnLegacyEnv();
    return `${fromLegacy}${path}`;
  }

  if (typeof process !== "undefined") {
    const fromProcess = process.env?.VITE_BASE_PATH;
    if (fromProcess) return `${fromProcess}${path}`;
    const fromProcessLegacy = process.env?.NEXT_PUBLIC_BASE_PATH;
    if (fromProcessLegacy) {
      warnLegacyEnv();
      return `${fromProcessLegacy}${path}`;
    }
  }

  return path;
}

/** Longest server-side failure detail kept on an ApiRequestError. */
const API_ERROR_DETAIL_LIMIT = 300;

/**
 * A non-2xx response from a local API route.
 *
 * `detail` is the server's explanation: `withErrors()` returns `{ error }` for
 * client-facing failures and, in dev, `{ error, cause }` for unhandled ones.
 * The `cause` is what actually went wrong (a failed query, a missing schema);
 * surfacing it is the difference between "Load failed" and a fixable report.
 */
export class ApiRequestError extends Error {
  readonly status: number;
  readonly path: string;
  readonly detail: string;
  /** Platform error code (`sbx_sleeping`, `grant_expired`, ...); absent on the App's own answers. */
  readonly code?: string;
  /** Already written to console.error; hooks must not log it again. */
  readonly reported = true;

  constructor(status: number, path: string, detail: string, code?: string) {
    super(`HTTP ${status} ${path}${detail ? `: ${detail}` : ""}`);
    this.name = "ApiRequestError";
    this.status = status;
    this.path = path;
    this.detail = detail;
    this.code = code;
  }
}

/** 403: the current visitor may not see this data. Render EmptyState, not Retry. */
export function isForbiddenError(error: unknown): boolean {
  if (error instanceof ApiRequestError) return error.status === 403;
  return (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    (error as { status: unknown }).status === 403
  );
}

/**
 * The page has nothing to show for these: the platform runtime owns the
 * banner, and `resumed` makes the hooks load again.
 */
export function isAppWaiting(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return code === "sbx_sleeping" || code === "sbx_starting";
}

/** A node agent restart or a dropped instance: a read may go again, once. */
const TRANSIENT_CODES = new Set(["node_restarting", "upstream_error"]);
const TRANSIENT_RETRY_MAX_MS = 5_000;
const TRANSIENT_RETRY_DEFAULT_MS = 1_000;

/** The platform reported a transient failure: trying again later can succeed. */
export function isTransientFailure(error: unknown): error is { code: string } {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && TRANSIENT_CODES.has(code);
}

function transientWait(failure: PlatformError | undefined, method: string): number | undefined {
  if (!isTransientFailure(failure) || (method !== "GET" && method !== "HEAD")) return undefined;
  return Math.min(failure.retryAfterMs ?? TRANSIENT_RETRY_DEFAULT_MS, TRANSIENT_RETRY_MAX_MS);
}

function wait(ms: number, signal: AbortSignal | null | undefined): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done);
  });
}

function extractApiErrorDetail(body: string): string {
  const text = body.trim();
  if (!text) return "";
  let detail = text;
  try {
    const parsed = JSON.parse(text) as { cause?: unknown; error?: unknown };
    if (typeof parsed.cause === "string" && parsed.cause.trim()) {
      detail = parsed.cause;
    } else if (typeof parsed.error === "string" && parsed.error.trim()) {
      detail = parsed.error;
    }
  } catch {
    // Not JSON (proxy HTML, plain text): keep the raw body.
  }
  detail = detail.replace(/\s+/g, " ").trim();
  return detail.length > API_ERROR_DETAIL_LIMIT
    ? `${detail.slice(0, API_ERROR_DETAIL_LIMIT)}…`
    : detail;
}

/**
 * Fetch a local API route and parse its JSON body.
 *
 * A non-2xx response is **reported and then thrown** as `ApiRequestError`:
 *   - App failures are written to `console.error` (the preview console relays
 *     them), and
 *   - the caller handles the error locally, e.g. with `AsyncView` or a form.
 * A failed API request does not mean the page failed to render. Only the route
 * error boundary reports a rendering failure through the preview bridge.
 *
 * Never swallow it silently: a quiet failure looks like an empty page while
 * the real cause (e.g. a failed query) stays hidden in the server log. Pass
 * the `signal` from `useRequest` loaders so aborted navigations cancel the
 * request instead of racing it.
 */
export async function requestJson<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  let res = await fetch(apiUrl(path), { cache: "no-store", ...init });
  let failure = res.ok ? undefined : await readPlatformError(res);
  const retryAfter = transientWait(failure, method);
  if (retryAfter !== undefined) {
    await wait(retryAfter, init.signal);
    res = await fetch(apiUrl(path), { cache: "no-store", ...init });
    failure = res.ok ? undefined : await readPlatformError(res);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const error = new ApiRequestError(
      res.status,
      path,
      extractApiErrorDetail(body),
      failure?.code,
    );
    // A platform authorization failure goes to the runtime; its `resumed` reloads the visitor.
    const platformAuthFailure = reportAuthError(failure?.code);
    // A write the App refused: the visitor's roles may have changed since the page loaded.
    if (!platformAuthFailure && (res.status === 401 || res.status === 403) && method !== "GET" && method !== "HEAD") {
      reloadVisitor();
    }
    if (!isAppWaiting(error)) console.error("[api]", error.message);
    throw error;
  }
  return (await res.json()) as T;
}
