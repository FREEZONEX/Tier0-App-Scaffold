/**
 * Production Node.js server entry.
 *
 * TanStack Start's Vite build emits a fetch-style handler at
 * `dist/server/server.js` (default export = `{ fetch }`). This file wraps
 * that handler with `node:http` to listen on a port, serve static client
 * assets from `dist/client/` (under both root and `APP_BASE_PATH` prefixes),
 * and inject `window.__TIER0_BASE_PATH__` into SSR HTML responses.
 *
 * Run via `npm start` (which is `node server.mjs`).
 */

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, extname, join, normalize, sep } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
  injectBasePathIntoHtml,
  normalizeBasePath,
  requestBaseUrl,
} from "./server-url.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CLIENT_DIR = join(__dirname, "dist", "client");
const CLIENT_DIR_PREFIX = `${CLIENT_DIR}${sep}`;
const SERVER_ENTRY = pathToFileURL(
  join(__dirname, "dist", "server", "server.js"),
).href;

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOSTNAME || process.env.HOST || "0.0.0.0";
const APP_BASE_PATH = normalizeBasePath(process.env.APP_BASE_PATH);

const HTML_INJECT_BUFFER_LIMIT = 64 * 1024;

const MIME_TYPES = {
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
};

const PUBLIC_ASSET_RE =
  /\.(woff2?|ttf|otf|png|jpe?g|svg|webp|ico|txt|xml|webmanifest)$/i;

const handlerModule = await import(SERVER_ENTRY);
const handler = handlerModule.default;
if (!handler || typeof handler.fetch !== "function") {
  throw new Error(
    "dist/server/server.js does not export a default { fetch } handler. " +
      "Did `vite build` succeed?",
  );
}

function nodeRequestToWebRequest(req, baseUrl, signal) {
  const url = new URL(req.url, baseUrl);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (Array.isArray(v)) v.forEach((vv) => headers.append(k, vv));
    else if (v != null) headers.set(k, v);
  }
  const init = {
    method: req.method,
    headers,
    signal,
  };
  if (req.method !== "GET" && req.method !== "HEAD") {
    init.body = Readable.toWeb(req);
    init.duplex = "half";
  }
  return new Request(url, init);
}

function staticCandidatePaths(pathname) {
  const relPaths = [];
  if (
    APP_BASE_PATH &&
    (pathname === APP_BASE_PATH || pathname.startsWith(`${APP_BASE_PATH}/`))
  ) {
    relPaths.push(pathname.slice(APP_BASE_PATH.length) || "/");
  }
  relPaths.push(pathname);

  const files = [];
  for (const p of relPaths) {
    if (p === "/" || p === "") continue;
    if (p.startsWith("/assets/")) {
      files.push(join(CLIENT_DIR, p));
    } else if (p === "/favicon.ico") {
      files.push(join(CLIENT_DIR, "favicon.ico"));
    } else if (PUBLIC_ASSET_RE.test(p)) {
      files.push(join(CLIENT_DIR, p));
    }
  }
  return files;
}

async function tryServeStatic(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  const url = new URL(req.url, "http://x");
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return false;
  }
  if (pathname.includes("..") || pathname.includes("\0")) return false;

  // Serve known client assets under both root (`/assets/*`, `/<public>`) and
  // `${APP_BASE_PATH}/...` so requests succeed regardless of whether an
  // upstream gateway strips the mount prefix.
  const candidates = staticCandidatePaths(pathname);
  for (const file of candidates) {
    const safe = normalize(file);
    if (!safe.startsWith(CLIENT_DIR_PREFIX)) continue;
    try {
      const s = await stat(safe);
      if (!s.isFile()) continue;
      const data = await readFile(safe);
      res.writeHead(200, {
        "Content-Type":
          MIME_TYPES[extname(safe).toLowerCase()] || "application/octet-stream",
        "Content-Length": data.length,
      });
      if (req.method === "HEAD") {
        res.end();
      } else {
        res.end(data);
      }
      return true;
    } catch {
      // not found, try next
    }
  }
  return false;
}

function createBasePathHtmlStream(webBody, basePath) {
  async function* transform() {
    const reader = webBody.getReader();
    const decoder = new TextDecoder();
    let pending = "";
    let injected = false;
    let passthrough = false;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          if (!passthrough) {
            pending += decoder.decode();
            if (pending) {
              const result = injected
                ? { html: pending, injected: true }
                : injectBasePathIntoHtml(pending, basePath);
              yield Buffer.from(result.html, "utf8");
            }
          }
          break;
        }

        if (passthrough) {
          yield value;
          continue;
        }

        pending += decoder.decode(value, { stream: true });
        const result = injectBasePathIntoHtml(pending, basePath);
        if (result.injected) {
          injected = true;
          passthrough = true;
          pending = "";
          yield Buffer.from(result.html, "utf8");
        } else if (pending.length >= HTML_INJECT_BUFFER_LIMIT) {
          passthrough = true;
          const flush = pending;
          pending = "";
          yield Buffer.from(flush, "utf8");
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  return Readable.from(transform());
}

const server = createServer(async (req, res) => {
  // Propagate client disconnects to the fetch handler: abort the Web Request
  // signal and cancel the Web response stream so SSE-style handlers can clean
  // up upstream resources (e.g. MQTT subscriptions) instead of leaking them.
  const abortController = new AbortController();
  res.on("close", () => abortController.abort());
  try {
    if (await tryServeStatic(req, res)) return;
    const baseUrl = requestBaseUrl(
      req.headers,
      process.env.TIER0_APP_ID,
      HOST,
      PORT,
      APP_BASE_PATH,
    );
    const webReq = nodeRequestToWebRequest(req, baseUrl, abortController.signal);
    const webRes = await handler.fetch(webReq);
    const isHtml =
      req.method !== "HEAD" &&
      Boolean(webRes.body) &&
      /^text\/html\b/i.test(webRes.headers.get("content-type") || "");

    res.statusCode = webRes.status;
    webRes.headers.forEach((value, key) => {
      if (isHtml && key.toLowerCase() === "content-length") return;
      res.setHeader(key, value);
    });
    if (webRes.body) {
      // pipeline destroys the Node Readable when `res` closes, which in turn
      // cancels the underlying Web ReadableStream. A disconnecting client is
      // an expected outcome (SSE), so swallow the resulting pipeline error.
      const bodyStream = isHtml
        ? createBasePathHtmlStream(webRes.body, APP_BASE_PATH)
        : Readable.fromWeb(webRes.body);
      try {
        await pipeline(bodyStream, res);
      } catch {
        // Client went away mid-stream or the stream was cancelled.
      }
    } else {
      res.end();
    }
  } catch (err) {
    console.error("[server.mjs] request failed:", err);
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Internal server error" }));
    } else {
      res.destroy();
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`▲ TanStack Start server listening on http://${HOST}:${PORT}`);
});
