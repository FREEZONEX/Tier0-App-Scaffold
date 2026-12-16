/**
 * Rebuild the browser-facing origin of a production request, normalize runtime
 * base path configuration, and stream-inject `window.__TIER0_BASE_PATH__` for
 * `server.mjs`.
 *
 * AENV's port proxy rewrites `Host` to the guest address (`guestIP:port`) and
 * carries the public authority in `X-Forwarded-Host` / `X-Forwarded-Proto`.
 * Enterprise's gateway preserves the browser-facing `Host` and sets matching
 * `X-Forwarded-Host` / `X-Forwarded-Proto` (which may be `"http"` on
 * internal/offline networks across path, port, and subdomain modes).
 *
 * TanStack Start's request middleware compares a write's `Origin` with
 * `request.url`, so the Web Request must be built from the public origin;
 * otherwise every same-origin POST is rejected as cross-origin.
 *
 * Trust rules for forwarded headers:
 * 1. Cloud subdomain proxy: a single, syntactically valid `X-Forwarded-Host`
 *    whose first label is this App's UUID (`TIER0_APP_ID`).
 * 2. Matching-Host proxy (Enterprise path / port / subdomain modes): a single,
 *    syntactically valid `X-Forwarded-Host` equals a single, syntactically
 *    valid `Host` case-insensitively — no host rewrite occurs, so host
 *    spoofing is impossible and `X-Forwarded-Proto` (`"http"` / `"https"`) is
 *    respected safely.
 * 3. Direct / loopback caller without `X-Forwarded-Host`: keep `Host` and
 *    respect `X-Forwarded-Proto` (`"http"` or `"https"`).
 *
 * Any untrusted or malformed `X-Forwarded-Host` is ignored completely (falling
 * back to `https://${host}`), preserving the anti-spoofing CSRF boundary.
 */

import { Readable } from "node:stream";

const APP_ID_RE = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const HOST_RE =
  /^(\[(?:[A-Fa-f0-9:.]+)\]|(?:[A-Za-z0-9_-]+\.)*[A-Za-z0-9_-]+|(?:\d{1,3}\.){3}\d{1,3})(:\d{1,5})?$/;

/**
 * Deterministic sentinel base path used during prebuilt artifact compilation.
 * Matched via hex-escaped slash so plain-text relocation can never alter it.
 */
const BASE_PATH_SENTINEL_RE = /^\x2f__TIER0_BASE__$/;
export const BASE_PATH_SENTINEL = `${globalThis.String.fromCharCode(47)}__TIER0_BASE__`;

export const HTML_INJECT_BUFFER_LIMIT = 64 * 1024;

function singleHeader(value) {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed && !trimmed.includes(",") ? trimmed : undefined;
}

function forwardedProto(headers) {
  const proto = singleHeader(headers["x-forwarded-proto"]);
  return proto && proto.toLowerCase() === "http" ? "http" : "https";
}

function isAsciiWhitespace(byte) {
  return (
    byte === 0x20 ||
    byte === 0x09 ||
    byte === 0x0a ||
    byte === 0x0c ||
    byte === 0x0d
  );
}

/**
 * Resolve the interface address `server.mjs` binds to.
 *
 * Explicit bind configuration (`HOST`) always takes precedence over
 * OS/container-injected `HOSTNAME` (Docker injects `HOSTNAME=<container_id>`,
 * which fails with `EAI_AGAIN` when resolved inside `--network none` containers).
 *
 * @param {Record<string, string | undefined>} [env]
 * @returns {string}
 */
export function resolveListenHost(env = process.env) {
  const host = typeof env?.HOST === "string" ? env.HOST.trim() : "";
  if (host) return host;
  const hostname = typeof env?.HOSTNAME === "string" ? env.HOSTNAME.trim() : "";
  if (hostname) return hostname;
  return "0.0.0.0";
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
 * Self-removes via `document.currentScript?.remove();` immediately after
 * setting `window.__TIER0_BASE_PATH__` so `<head>` matches React 19's SSR tree
 * during hydration (otherwise React misclaims the inline script for
 * `<script src="/__tier0/runtime.js">` and throws hydration error #418).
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
  return `<script>window.__TIER0_BASE_PATH__=${safeJson};document.currentScript?.remove();</script>`;
}

/**
 * Return whether an HTTP response is an uncompressed HTML document eligible
 * for streaming `<head>` base-path injection.
 *
 * Skips HEAD requests, bodyless/not-modified statuses (204/304), non-HTML
 * content types, and any non-identity `Content-Encoding` (e.g. gzip/br/deflate).
 *
 * @param {string | undefined} method
 * @param {number} status
 * @param {Headers} headers
 * @returns {boolean}
 */
export function shouldInjectHtmlBasePath(method, status, headers) {
  if (method === "HEAD") return false;
  if (status === 204 || status === 304) return false;
  const contentType = headers.get("content-type") || "";
  if (!/^text\/html\b/i.test(contentType)) return false;
  const contentEncoding = (headers.get("content-encoding") || "").trim();
  if (contentEncoding && contentEncoding.toLowerCase() !== "identity") {
    return false;
  }
  return true;
}

/**
 * Scan raw bytes for the first opening `<head...>` tag (ASCII case-insensitive)
 * and return the byte offset immediately after its closing `>`, or `-1` if no
 * complete opening `<head>` tag is present yet.
 *
 * Because UTF-8 guarantees multi-byte sequences only use bytes >= 0x80, ASCII
 * byte scanning can never falsely match inside or corrupt multi-byte characters.
 *
 * @param {Uint8Array} buf
 * @returns {number}
 */
export function findHeadCloseOffset(buf) {
  const len = buf.length;
  for (let i = 0; i + 5 < len; i++) {
    if (
      buf[i] !== 0x3c ||
      (buf[i + 1] | 0x20) !== 0x68 ||
      (buf[i + 2] | 0x20) !== 0x65 ||
      (buf[i + 3] | 0x20) !== 0x61 ||
      (buf[i + 4] | 0x20) !== 0x64
    ) {
      continue;
    }

    const boundary = buf[i + 5];
    if (boundary === 0x3e) return i + 6;
    if (!isAsciiWhitespace(boundary) && boundary !== 0x2f) continue;

    let quote = 0;
    for (let j = i + 5; j < len; j++) {
      const b = buf[j];
      if (quote) {
        if (b === quote) quote = 0;
      } else if (b === 0x22 || b === 0x27) {
        quote = b;
      } else if (b === 0x3e) {
        return j + 1;
      }
    }
    return -1;
  }
  return -1;
}

/**
 * Inject the runtime base-path script immediately after the opening `<head>`
 * tag in an HTML string. Returns `{ html, injected }`.
 *
 * @param {string} html
 * @param {string | undefined | null} basePath
 * @returns {{ html: string, injected: boolean }}
 */
export function injectBasePathIntoHtml(html, basePath) {
  const buf = Buffer.from(html, "utf8");
  const insertAt = findHeadCloseOffset(buf);
  if (insertAt === -1) return { html, injected: false };
  const scriptBuf = Buffer.from(buildBasePathScript(basePath), "utf8");
  return {
    html: Buffer.concat([
      buf.subarray(0, insertAt),
      scriptBuf,
      buf.subarray(insertAt),
    ]).toString("utf8"),
    injected: true,
  };
}

/**
 * Stream-inject `window.__TIER0_BASE_PATH__` into an uncompressed HTML
 * `ReadableStream<Uint8Array>` using pure raw-byte (`Buffer`) scanning and
 * passthrough, so multi-byte UTF-8 sequences split across arbitrary chunk or
 * buffer boundaries are never decoded, re-encoded, or lost.
 *
 * @param {ReadableStream<Uint8Array>} webBody
 * @param {string | undefined | null} basePath
 * @param {number} [bufferLimit]
 * @returns {Readable}
 */
export function createBasePathHtmlStream(
  webBody,
  basePath,
  bufferLimit = HTML_INJECT_BUFFER_LIMIT,
) {
  const scriptBuf = Buffer.from(buildBasePathScript(basePath), "utf8");

  async function* transform() {
    const reader = webBody.getReader();
    /** @type {Buffer[]} */
    let buffered = [];
    let bufferedBytes = 0;
    let passthrough = false;
    let finished = false;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          finished = true;
          if (!passthrough && bufferedBytes > 0) {
            const combined =
              buffered.length === 1
                ? buffered[0]
                : Buffer.concat(buffered, bufferedBytes);
            yield combined;
          }
          break;
        }

        if (passthrough) {
          yield value;
          continue;
        }

        const chunk = Buffer.isBuffer(value)
          ? value
          : Buffer.from(value.buffer, value.byteOffset, value.byteLength);
        buffered.push(chunk);
        bufferedBytes += chunk.length;

        const combined =
          buffered.length === 1
            ? buffered[0]
            : Buffer.concat(buffered, bufferedBytes);
        const insertAt = findHeadCloseOffset(combined);
        if (insertAt !== -1) {
          passthrough = true;
          buffered = [];
          bufferedBytes = 0;
          yield combined.subarray(0, insertAt);
          yield scriptBuf;
          if (insertAt < combined.length) {
            yield combined.subarray(insertAt);
          }
        } else if (bufferedBytes >= bufferLimit) {
          passthrough = true;
          buffered = [];
          bufferedBytes = 0;
          yield combined;
        } else if (buffered.length > 1) {
          buffered = [combined];
        }
      }
    } finally {
      if (!finished) {
        await reader.cancel().catch(() => {});
      }
      reader.releaseLock();
    }
  }

  return Readable.from(transform());
}

/**
 * Resolve the public origin from forwarded headers.
 *
 * @param {Record<string, string | string[] | undefined>} headers
 * @param {string | undefined} appId
 * @returns {{ host: string, proto: "http" | "https" } | undefined}
 */
export function forwardedOrigin(headers, appId) {
  const fwdHost = singleHeader(headers["x-forwarded-host"]);
  if (!fwdHost || !HOST_RE.test(fwdHost)) return undefined;

  const id = typeof appId === "string" ? appId.trim() : "";
  if (APP_ID_RE.test(id)) {
    const hostname = fwdHost.replace(/:\d+$/, "").toLowerCase();
    if (hostname.includes(".") && hostname.split(".")[0] === id.toLowerCase()) {
      return { host: fwdHost, proto: forwardedProto(headers) };
    }
  }

  const reqHost = singleHeader(headers.host);
  if (
    reqHost &&
    HOST_RE.test(reqHost) &&
    reqHost.toLowerCase() === fwdHost.toLowerCase()
  ) {
    return { host: reqHost, proto: forwardedProto(headers) };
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
 * @returns {string}
 */
export function requestBaseUrl(headers, appId, fallbackHost, fallbackPort) {
  const origin = forwardedOrigin(headers, appId);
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

/**
 * Error thrown when an incoming HTTP request-target is malformed or attempts
 * to override the server's resolved base origin.
 */
export class InvalidRequestUrlError extends RangeError {
  constructor(message) {
    super(message);
    this.name = "InvalidRequestUrlError";
  }
}

/**
 * Anchor an incoming Node `req.url` strictly to `baseUrl`'s origin.
 *
 * `new URL(req.url, baseUrl)` treats protocol-relative (`//evil.com/...`,
 * `/\evil.com/...`) and absolute-form (`http://evil.com/...`) request-targets
 * as authority overrides, replacing `baseUrl`'s host and bypassing same-origin
 * CSRF middleware (`isSameOrigin`) and TanStack Start's `getNormalizedURL`.
 * Assigning pathname/search onto a fresh origin-only URL keeps `url.origin`
 * locked to `baseUrl` while preserving `//...` in `url.pathname` so downstream
 * guards reject or normalize it safely.
 *
 * @param {string | undefined} reqUrl
 * @param {string} baseUrl
 * @returns {URL}
 */
export function resolveRequestUrl(reqUrl, baseUrl) {
  let base;
  try {
    base = new URL(baseUrl);
  } catch {
    throw new InvalidRequestUrlError("Invalid base URL");
  }
  if (typeof reqUrl !== "string" || !reqUrl.startsWith("/")) {
    throw new InvalidRequestUrlError(
      "Request target must be an origin-form path",
    );
  }
  const qIdx = reqUrl.indexOf("?");
  const rawPath = qIdx === -1 ? reqUrl : reqUrl.slice(0, qIdx);
  const rawSearch = qIdx === -1 ? "" : reqUrl.slice(qIdx);
  let url;
  try {
    url = new URL(base.origin);
    url.pathname = rawPath;
    url.search = rawSearch;
  } catch {
    throw new InvalidRequestUrlError("Malformed request target");
  }
  if (url.origin !== base.origin) {
    throw new InvalidRequestUrlError("Request target escaped base origin");
  }
  return url;
}
