/**
 * TanStack Start global middleware: visitor and CSRF guard.
 *
 * The front door sets `X-Tier0-Visitor` on every request, after stripping any
 * `X-Tier0-*` the client sent. A missing or invalid header is always a 401; no
 * other identity header is read anywhere, and the App has no session cookie.
 *
 * - Pages and API routes need a verified employee visitor.
 * - Server functions all arrive on one path, so they are checked per function:
 *   `requireEmployeeFn` demands an employee unless the function opted out
 *   (`src/lib/server-fn-policy.ts`).
 *
 * Every request, public paths included, hands its abort signal to the data
 * layer (`runWithAbortSignal`): when the caller goes away, its data calls still
 * queued are dropped and those in flight are cancelled. Data calls are always
 * the App's own; what the visitor may see is decided by the App's services.
 */

import { createMiddleware, createStart } from "@tanstack/react-start";
import { runWithAbortSignal } from "@tier0/sdk-v2/data";
import { requireAuth } from "@/lib/auth";
import { getBasePath } from "@/lib/base-path";
import { isPublicServerFn } from "@/lib/server-fn-policy";
import { readVisitor } from "@/lib/visitor";

// Exact path or proper child segment. This avoids `/login-attempts` matching
// the public `/login` prefix. `/_server` and `/_serverFn` pass here because
// `requireEmployeeFn` decides per function.
const PUBLIC_PATHS = [
  "/login",
  "/api/health",
  "/api/manifest",
  "/favicon.ico",
  "/_build",
  "/__tsr",
  "/_server",
  "/_serverFn",
];

function stripBasePath(pathname: string): string {
  const base = getBasePath();
  if (!base) return pathname;
  if (pathname === base) return "/";
  if (pathname.startsWith(`${base}/`)) return pathname.slice(base.length);
  return pathname;
}

function isPublicPath(pathname: string): boolean {
  const normalized = stripBasePath(pathname);
  return PUBLIC_PATHS.some(
    (path) => normalized === path || normalized.startsWith(path + "/"),
  );
}

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

function jsonError(status: number, error: string): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const authBridge = createMiddleware().server(({ request, pathname, next }) =>
  runWithAbortSignal(request.signal, async () => {
    if (MUTATING.has(request.method) && !isSameOrigin(request)) {
      return jsonError(403, "Cross-origin request blocked");
    }

    if (isPublicPath(pathname)) {
      return next();
    }

    let visitor;
    try {
      visitor = readVisitor(request.headers);
    } catch {
      return jsonError(503, "Visitor identity is not configured");
    }
    if (!visitor) {
      return jsonError(401, "Platform authentication required");
    }
    return next();
  }),
);

export const requireEmployeeFn = createMiddleware({ type: "function" }).server(
  async ({ serverFnMeta, next }) => {
    if (!isPublicServerFn(serverFnMeta.name)) await requireAuth();
    return next();
  },
);

export const startInstance = createStart(() => ({
  requestMiddleware: [authBridge],
  functionMiddleware: [requireEmployeeFn],
}));
