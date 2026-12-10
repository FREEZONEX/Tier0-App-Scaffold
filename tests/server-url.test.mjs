import assert from "node:assert/strict";
import { test } from "node:test";

import {
  BASE_PATH_SENTINEL,
  buildBasePathScript,
  forwardedOrigin,
  injectBasePathIntoHtml,
  normalizeBasePath,
  requestBaseUrl,
} from "../server-url.mjs";

const APP_ID = "b9797d5b-55cb-4223-a5c3-28a2499a4a00";
const APP_HOST = `${APP_ID}.apps-dev.tier0.cn`;

test("accepts a single forwarded host for this App", () => {
  const headers = {
    host: "10.200.6.166:5173",
    "x-forwarded-host": APP_HOST,
    "x-forwarded-proto": "https",
  };

  assert.deepEqual(forwardedOrigin(headers, APP_ID, ""), {
    host: APP_HOST,
    proto: "https",
  });
  assert.equal(requestBaseUrl(headers, APP_ID, "0.0.0.0", 5173, ""), `https://${APP_HOST}`);
  assert.equal(headers.host, APP_HOST, "request.url and request.headers share the public origin");
  assert.equal(headers["x-forwarded-proto"], "https");
});

test("keeps the socket Host when there is no forwarded host", () => {
  const headers = { host: "10.200.6.166:5173" };

  assert.equal(forwardedOrigin(headers, APP_ID, ""), undefined);
  assert.equal(requestBaseUrl(headers, APP_ID, "0.0.0.0", 3000, ""), "https://10.200.6.166:5173");
  assert.equal(headers.host, "10.200.6.166:5173");
});

test("respects X-Forwarded-Proto=http on direct connection without X-Forwarded-Host", () => {
  const headers = {
    host: "127.0.0.1:41234",
    "x-forwarded-proto": "http",
  };

  assert.equal(forwardedOrigin(headers, APP_ID, ""), undefined);
  assert.equal(requestBaseUrl(headers, APP_ID, "0.0.0.0", 41234, ""), "http://127.0.0.1:41234");
  assert.equal(headers.host, "127.0.0.1:41234");
});

test("accepts matching Host and X-Forwarded-Host over http when APP_BASE_PATH is set", () => {
  const headers = {
    host: "192.168.1.10:8080",
    "x-forwarded-host": "192.168.1.10:8080",
    "x-forwarded-proto": "http",
  };

  assert.deepEqual(forwardedOrigin(headers, APP_ID, "/apps/test-ent-uuid"), {
    host: "192.168.1.10:8080",
    proto: "http",
  });
  assert.equal(
    requestBaseUrl(headers, APP_ID, "0.0.0.0", 3000, "/apps/test-ent-uuid"),
    "http://192.168.1.10:8080",
  );
  assert.equal(headers.host, "192.168.1.10:8080");
  assert.equal(headers["x-forwarded-proto"], "http");
});

test("accepts matching Host and X-Forwarded-Host case-insensitively with https under APP_BASE_PATH", () => {
  const headers = {
    host: "Enterprise.Local:8443",
    "x-forwarded-host": "enterprise.local:8443",
    "x-forwarded-proto": "https",
  };

  assert.deepEqual(forwardedOrigin(headers, undefined, "/apps/test-ent-uuid/"), {
    host: "Enterprise.Local:8443",
    proto: "https",
  });
  assert.equal(
    requestBaseUrl(headers, undefined, "0.0.0.0", 3000, "/apps/test-ent-uuid/"),
    "https://Enterprise.Local:8443",
  );
});

test("rejects malformed, multiple and other-App forwarded hosts", () => {
  for (const value of [
    "evil.example",
    `evil.${APP_HOST}`,
    `${APP_HOST}, evil.example`,
    `${APP_HOST} extra`,
    "http://" + APP_HOST,
  ]) {
    const headers = { host: "10.200.6.166:5173", "x-forwarded-host": value };
    assert.equal(forwardedOrigin(headers, APP_ID, ""), undefined, value);
    assert.equal(requestBaseUrl(headers, APP_ID, "0.0.0.0", 5173, ""), "https://10.200.6.166:5173", value);
  }
});

test("rejects forged X-Forwarded-Host even when APP_BASE_PATH and X-Forwarded-Proto=http are set", () => {
  for (const value of [
    "evil.example",
    "192.168.1.10:8080, evil.example",
    "192.168.1.11:8080",
    ["192.168.1.10:8080", "evil.example"],
  ]) {
    const headers = {
      host: "192.168.1.10:8080",
      "x-forwarded-host": value,
      "x-forwarded-proto": "http",
    };
    assert.equal(forwardedOrigin(headers, APP_ID, "/apps/test-ent-uuid"), undefined, String(value));
    assert.equal(
      requestBaseUrl(headers, APP_ID, "0.0.0.0", 3000, "/apps/test-ent-uuid"),
      "https://192.168.1.10:8080",
      String(value),
    );
    assert.equal(headers.host, "192.168.1.10:8080");
  }
});

test("accepts http only when the trusted proxy says so", () => {
  const headers = {
    host: "10.200.6.166:5173",
    "x-forwarded-host": APP_HOST,
    "x-forwarded-proto": "http",
  };

  assert.deepEqual(forwardedOrigin(headers, APP_ID, ""), { host: APP_HOST, proto: "http" });
  assert.equal(requestBaseUrl(headers, APP_ID, "0.0.0.0", 5173, ""), `http://${APP_HOST}`);
  assert.equal(headers["x-forwarded-proto"], "http");
});

test("invalid or missing protocol falls back to https", () => {
  for (const value of [undefined, "https", "ftp", "http, https"]) {
    const headers = {
      host: "10.200.6.166:5173",
      "x-forwarded-host": APP_HOST,
      ...(value === undefined ? {} : { "x-forwarded-proto": value }),
    };
    assert.equal(forwardedOrigin(headers, APP_ID, "")?.proto, "https", String(value));
  }
});

test("requires a valid App id before trusting mismatched forwarded headers", () => {
  const headers = { host: "10.200.6.166:5173", "x-forwarded-host": APP_HOST };
  for (const value of [undefined, "", "not-a-uuid"]) {
    assert.equal(forwardedOrigin(headers, value, ""), undefined, String(value));
    assert.equal(requestBaseUrl(headers, value, "0.0.0.0", 5173, ""), "https://10.200.6.166:5173");
  }
});

test("normalizes APP_BASE_PATH and safely degrades the unreplaced sentinel", () => {
  assert.equal(normalizeBasePath(undefined), "");
  assert.equal(normalizeBasePath(""), "");
  assert.equal(normalizeBasePath("   "), "");
  assert.equal(normalizeBasePath("/"), "");
  assert.equal(normalizeBasePath("///"), "");
  assert.equal(normalizeBasePath("/apps/test-ent-uuid"), "/apps/test-ent-uuid");
  assert.equal(normalizeBasePath("/apps/test-ent-uuid/"), "/apps/test-ent-uuid");
  assert.equal(normalizeBasePath("apps/test-ent-uuid///"), "/apps/test-ent-uuid");
  assert.equal(normalizeBasePath(BASE_PATH_SENTINEL), "");
  assert.equal(normalizeBasePath(`${BASE_PATH_SENTINEL}/`), "");
});

test("builds XSS-safe base path script and injects it at the start of <head>", () => {
  assert.equal(
    buildBasePathScript(""),
    '<script>window.__TIER0_BASE_PATH__="";</script>',
  );
  assert.equal(
    buildBasePathScript("/apps/test-ent-uuid/"),
    '<script>window.__TIER0_BASE_PATH__="/apps/test-ent-uuid";</script>',
  );
  assert.equal(
    buildBasePathScript("/apps/</script><script>alert(1)</script>"),
    '<script>window.__TIER0_BASE_PATH__="/apps/\\u003c/script>\\u003cscript>alert(1)\\u003c/script>";</script>',
  );

  const html = '<!doctype html><html><head lang="en"><meta charset="utf-8"></head><body>ok</body></html>';
  const injected = injectBasePathIntoHtml(html, "/apps/test-ent-uuid");
  assert.equal(injected.injected, true);
  assert.equal(
    injected.html,
    '<!doctype html><html><head lang="en"><script>window.__TIER0_BASE_PATH__="/apps/test-ent-uuid";</script><meta charset="utf-8"></head><body>ok</body></html>',
  );

  const withoutHead = "<div>fragment</div>";
  assert.deepEqual(injectBasePathIntoHtml(withoutHead, "/apps/test-ent-uuid"), {
    html: withoutHead,
    injected: false,
  });
});
