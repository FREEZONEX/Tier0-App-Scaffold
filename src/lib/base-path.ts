/**
 * Runtime base path resolution for path-relocatable prebuilt deployments.
 *
 * Cloud (AENV) builds the scaffold once with the deterministic sentinel
 * `VITE_BASE_PATH="/__TIER0_BASE__"`, stores the immutable artifact, and
 * relocates the sentinel in `dist/` to `""` (root) or `"/apps/<entAppId>"`
 * (Enterprise path mode) before starting `server.mjs`.
 *
 * At runtime:
 * - Server prefers `process.env.APP_BASE_PATH`
 * - Browser prefers `window.__TIER0_BASE_PATH__` (injected by `server.mjs`)
 * - Legacy build/dev variables (`VITE_BASE_PATH`, `NEXT_PUBLIC_BASE_PATH`)
 *   remain supported as fallbacks.
 *
 * Note: the sentinel check uses `/^\x2f__TIER0_BASE__$/` (no contiguous
 * `/__TIER0_BASE__` literal) so minifiers (Rolldown/Oxc) can never fold it
 * into a literal token that plain-text relocation of `dist/` would rewrite.
 */
const BASE_PATH_SENTINEL_RE = /^\x2f__TIER0_BASE__$/;

export const BASE_PATH_SENTINEL = `${globalThis.String.fromCharCode(47)}__TIER0_BASE__`;

declare global {
  interface Window {
    __TIER0_BASE_PATH__?: string;
  }
}

let warnedLegacyEnv = false;

function warnLegacyEnv(): void {
  if (warnedLegacyEnv) return;
  warnedLegacyEnv = true;
  if (typeof console !== "undefined") {
    console.warn(
      "[scaffold] NEXT_PUBLIC_BASE_PATH is deprecated; rename to APP_BASE_PATH or VITE_BASE_PATH.",
    );
  }
}

/**
 * Normalize a raw base path into either `""` (root) or a leading-slash path
 * without trailing slashes (e.g. `"/apps/uuid"`).
 *
 * Safely degrades the unreplaced sentinel `"/__TIER0_BASE__"` to `""`.
 */
export function normalizeBasePath(raw: string | undefined | null): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "/") return "";

  const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  const normalized = withLeadingSlash.replace(/\/+$/, "");

  if (!normalized || BASE_PATH_SENTINEL_RE.test(normalized)) {
    return "";
  }
  return normalized;
}

/**
 * Resolve the active URL base path at runtime.
 *
 * Returns `""` when mounted at root, or a normalized prefix like `"/apps/uuid"`.
 */
export function getBasePath(): string {
  if (typeof window !== "undefined") {
    if (typeof window.__TIER0_BASE_PATH__ === "string") {
      return normalizeBasePath(window.__TIER0_BASE_PATH__);
    }

    const fromVite =
      typeof import.meta !== "undefined"
        ? (import.meta.env?.VITE_BASE_PATH as string | undefined)
        : undefined;
    if (fromVite) return normalizeBasePath(fromVite);

    const fromLegacy =
      typeof import.meta !== "undefined"
        ? (import.meta.env?.NEXT_PUBLIC_BASE_PATH as string | undefined)
        : undefined;
    if (fromLegacy) {
      warnLegacyEnv();
      return normalizeBasePath(fromLegacy);
    }

    return "";
  }

  if (typeof process !== "undefined" && process.env) {
    if (typeof process.env.APP_BASE_PATH === "string") {
      return normalizeBasePath(process.env.APP_BASE_PATH);
    }
    if (process.env.VITE_BASE_PATH) {
      return normalizeBasePath(process.env.VITE_BASE_PATH);
    }
    if (process.env.NEXT_PUBLIC_BASE_PATH) {
      warnLegacyEnv();
      return normalizeBasePath(process.env.NEXT_PUBLIC_BASE_PATH);
    }
  }

  const fromVite =
    typeof import.meta !== "undefined"
      ? (import.meta.env?.VITE_BASE_PATH as string | undefined)
      : undefined;
  if (fromVite) return normalizeBasePath(fromVite);

  const fromLegacy =
    typeof import.meta !== "undefined"
      ? (import.meta.env?.NEXT_PUBLIC_BASE_PATH as string | undefined)
      : undefined;
  if (fromLegacy) {
    warnLegacyEnv();
    return normalizeBasePath(fromLegacy);
  }

  return "";
}
