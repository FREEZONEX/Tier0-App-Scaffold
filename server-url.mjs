/**
 * Rebuild the browser-facing origin of a production request and normalize
 * runtime base path configuration for `server.mjs`.
 *
 * AENV's port proxy rewrites `Host` to the guest address (`guestIP:port`) and
 * carries the public authority in `X-Forwarded-Host` / `X-Forwarded-Proto`.
 * Enterprise's gateway preserves the browser-facing `Host`, sets matching
 * `X-Forwarded-Host` and `X-Forwarded-Proto` (which may be `"http"` on
 * internal/offline networks), and mounts path-mode apps under `APP_BASE_PATH`.
 *
 * TanStack Start's request middleware compares a write's `Origin` with
 * `request.url`, so the Web Request must be built from the public origin;
 * otherwise every same-origin POST is rejected as cross-origin.
 *
 * Trust rules for forwarded headers:
 * 1. Cloud subdomain proxy: a single, syntactically valid `X-Forwarded-Host`
 *    whose first label is this App's UUID (`TIER0_APP_ID`).
 * 2. Enterprise / path-mounted proxy: `APP_BASE_PATH` is set (non-empty) and
 *    a single, syntactically valid `X-Forwarded-Host` matches `Host`
 *    case-insensitively (no host spoofing possible).
 * 3. Direct / loopback caller without `X-Forwarded-Host`: keep `Host` and
 *    respect `X-Forwarded-Proto` (`"http"` or `"https"`).
 *
 * Any untrusted or malformed `X-Forwarded-Host` is ignored completely (falling
 * back to `https://${host}`), preserving the anti-spoofing CSRF boundary.
 */

const APP_ID_RE = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const HOST_RE =
  /^(\[(?:[A-Fa-f0-9:.]+)\]|(?:[A-Za-z0-9_-]+\.)*[A-Za-z0-9_-]+|(?:\d{1,3}\.){3}\d{1,3})(:\d{1,5})?$/;

/**
 * Deterministic sentinel base path used during prebuilt artifact compilation.
 * Matched via hex-escaped slash so plain-text relocation can never alter it.
 */
const BASE_PATH_SENTINEL_RE = /^\x2f__TIER0_BASE__$/;
export const BASE_PATH_SENTINEL = `${globalThis.String.fromCharCode(47)}__TIER0_BASE__`;

function singleHeader(value) {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed && !trimmed.includes(",") ? trimmed : undefined;
}

function forwardedProto(headers) {
  const proto = singleHeader(headers["x-forwarded-proto"]);
  return proto && proto.toLowerCase() === "http" ? "http" : "https";
}

/**
 * Normalize a raw `APP_BASE_PATH` into `""` (root) or a leading-slash prefix
 * without trailing slashes (e.g. `"/apps/uuid"`). Safely degrades the
 * unreplaced sentinel `"/__TIER0_BASE__"` to `""`.
 *
 * @param {string | undefined | null} raw
 * @returns {string}
 */
export function normalizeBasePath(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "/") return "";
  const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  const normalized = withLeadingSlash.replace(/\/+$/, "");
  if (!normalized || BASE_PATH_SENTINEL_RE.test(normalized)) return "";
  return normalized;
}

/**
 * Build the inline `<script>` tag injected at the start of `<head>` for SSR
 * HTML responses so browser code can synchronously read `APP_BASE_PATH`.
 *
 * Escapes `<` as `\u003c` (and line separators) to prevent script breakout XSS.
 *
 * @param {string | undefined | null} basePath
 * @returns {string}
 */
export function buildBasePathScript(basePath) {
  const normalized = normalizeBasePath(basePath);
  const safeJson = JSON.stringify(normalized)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  return `<script>window.__TIER0_BASE_PATH__=${safeJson};</script>`;
}

const HEAD_OPEN_RE = /<head\b[^>]*>/i;

/**
 * Inject the runtime base-path script immediately after the opening `<head>`
 * tag. Returns `{ html, injected }`.
 *
 * @param {string} html
 * @param {string | undefined | null} basePath
 * @returns {{ html: string, injected: boolean }}
 */
export function injectBasePathIntoHtml(html, basePath) {
  const match = HEAD_OPEN_RE.exec(html);
  if (!match) return { html, injected: false };
  const script = buildBasePathScript(basePath);
  const insertAt = match.index + match[0].length;
  return {
    html: `${html.slice(0, insertAt)}${script}${html.slice(insertAt)}`,
    injected: true,
  };
}

/**
 * Resolve the public origin from forwarded headers.
 *
 * @param {Record<string, string | string[] | undefined>} headers
 * @param {string | undefined} appId
 * @param {string | undefined} [appBasePath]
 * @returns {{ host: string, proto: "http" | "https" } | undefined}
 */
export function forwardedOrigin(
  headers,
  appId,
  appBasePath = process.env.APP_BASE_PATH,
) {
  const fwdHost = singleHeader(headers["x-forwarded-host"]);
  if (!fwdHost || !HOST_RE.test(fwdHost)) return undefined;

  const id = typeof appId === "string" ? appId.trim() : "";
  if (APP_ID_RE.test(id)) {
    const hostname = fwdHost.replace(/:\d+$/, "").toLowerCase();
    if (hostname.includes(".") && hostname.split(".")[0] === id.toLowerCase()) {
      return { host: fwdHost, proto: forwardedProto(headers) };
    }
  }

  const basePath = normalizeBasePath(appBasePath);
  if (basePath) {
    const reqHost = singleHeader(headers.host);
    if (
      reqHost &&
      HOST_RE.test(reqHost) &&
      reqHost.toLowerCase() === fwdHost.toLowerCase()
    ) {
      return { host: reqHost, proto: forwardedProto(headers) };
    }
  }

  return undefined;
}

/**
 * Build the Web Request base URL and keep the copied headers consistent with it.
 *
 * Mutates `headers.host` / `headers["x-forwarded-proto"]` only when a trusted
 * forwarded origin is accepted, so the App sees the same origin in
 * `request.url` and in `request.headers`.
 *
 * @param {Record<string, string | string[] | undefined>} headers
 * @param {string | undefined} appId
 * @param {string} fallbackHost
 * @param {number | string} fallbackPort
 * @param {string | undefined} [appBasePath]
 * @returns {string}
 */
export function requestBaseUrl(
  headers,
  appId,
  fallbackHost,
  fallbackPort,
  appBasePath = process.env.APP_BASE_PATH,
) {
  const origin = forwardedOrigin(headers, appId, appBasePath);
  if (origin) {
    headers.host = origin.host;
    headers["x-forwarded-proto"] = origin.proto;
    return `${origin.proto}://${origin.host}`;
  }
  const host = headers.host || `${fallbackHost}:${fallbackPort}`;
  const rawForwardedHost = headers["x-forwarded-host"];
  const hasForwardedHost =
    rawForwardedHost !== undefined && rawForwardedHost !== "";
  const proto = hasForwardedHost ? "https" : forwardedProto(headers);
  return `${proto}://${host}`;
}
