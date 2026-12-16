import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { test } from "node:test";
import vm from "node:vm";
import { gunzipSync, gzipSync } from "node:zlib";

import {
  BASE_PATH_SENTINEL,
  HTML_INJECT_BUFFER_LIMIT,
  InvalidRequestUrlError,
  buildBasePathScript,
  createBasePathHtmlStream,
  findHeadCloseOffset,
  forwardedOrigin,
  injectBasePathIntoHtml,
  normalizeBasePath,
  requestBaseUrl,
  resolveListenHost,
  resolveRequestUrl,
  shouldInjectHtmlBasePath,
} from "../server-url.mjs";

const APP_ID = "b9797d5b-55cb-4223-a5c3-28a2499a4a00";
const APP_HOST = `${APP_ID}.apps-dev.tier0.cn`;

function streamFromChunks(chunks) {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(chunk);
      }
      controller.close();
    },
  });
}

async function readNodeStream(readable) {
  const parts = [];
  for await (const chunk of readable) {
    parts.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(parts);
}

test("accepts a single forwarded host for this App", () => {
  const headers = {
    host: "10.200.6.166:5173",
    "x-forwarded-host": APP_HOST,
    "x-forwarded-proto": "https",
  };

  assert.deepEqual(forwardedOrigin(headers, APP_ID), {
    host: APP_HOST,
    proto: "https",
  });
  assert.equal(requestBaseUrl(headers, APP_ID, "0.0.0.0", 5173), `https://${APP_HOST}`);
  assert.equal(headers.host, APP_HOST, "request.url and request.headers share the public origin");
  assert.equal(headers["x-forwarded-proto"], "https");
});

test("keeps the socket Host when there is no forwarded host", () => {
  const headers = { host: "10.200.6.166:5173" };

  assert.equal(forwardedOrigin(headers, APP_ID), undefined);
  assert.equal(requestBaseUrl(headers, APP_ID, "0.0.0.0", 3000), "https://10.200.6.166:5173");
  assert.equal(headers.host, "10.200.6.166:5173");
});

test("respects X-Forwarded-Proto=http on direct connection without X-Forwarded-Host", () => {
  const headers = {
    host: "127.0.0.1:41234",
    "x-forwarded-proto": "http",
  };

  assert.equal(forwardedOrigin(headers, APP_ID), undefined);
  assert.equal(requestBaseUrl(headers, APP_ID, "0.0.0.0", 41234), "http://127.0.0.1:41234");
  assert.equal(headers.host, "127.0.0.1:41234");
});

test("accepts matching Host and X-Forwarded-Host over http in Enterprise path, port, and subdomain modes", () => {
  const cases = [
    // Path mode (IP:port)
    { host: "192.168.1.10:8080", fwdHost: "192.168.1.10:8080", appId: APP_ID },
    // Enterprise port mode (APP_BASE_PATH="")
    { host: "192.168.1.10:32001", fwdHost: "192.168.1.10:32001", appId: undefined },
    // Enterprise subdomain mode with compact 32-hex label (no hyphens)
    {
      host: "b9797d5b55cb4223a5c328a2499a4a00.apps.local",
      fwdHost: "b9797d5b55cb4223a5c328a2499a4a00.apps.local",
      appId: APP_ID,
    },
    // Enterprise custom subdomain over HTTP
    { host: "mes.factory.local", fwdHost: "MES.FACTORY.LOCAL", appId: undefined },
  ];

  for (const { host, fwdHost, appId } of cases) {
    const headers = {
      host,
      "x-forwarded-host": fwdHost,
      "x-forwarded-proto": "http",
    };

    assert.deepEqual(forwardedOrigin(headers, appId), { host, proto: "http" }, host);
    assert.equal(requestBaseUrl(headers, appId, "0.0.0.0", 3000), `http://${host}`, host);
    assert.equal(headers.host, host);
    assert.equal(headers["x-forwarded-proto"], "http");
  }
});

test("accepts matching Host and X-Forwarded-Host case-insensitively with https", () => {
  const headers = {
    host: "Enterprise.Local:8443",
    "x-forwarded-host": "enterprise.local:8443",
    "x-forwarded-proto": "https",
  };

  assert.deepEqual(forwardedOrigin(headers, undefined), {
    host: "Enterprise.Local:8443",
    proto: "https",
  });
  assert.equal(
    requestBaseUrl(headers, undefined, "0.0.0.0", 3000),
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
    assert.equal(forwardedOrigin(headers, APP_ID), undefined, value);
    assert.equal(requestBaseUrl(headers, APP_ID, "0.0.0.0", 5173), "https://10.200.6.166:5173", value);
  }
});

test("rejects forged mismatched X-Forwarded-Host even when X-Forwarded-Proto=http is set", () => {
  for (const value of [
    "evil.example",
    "192.168.1.10:32001, evil.example",
    "192.168.1.11:32001",
    "mes-evil.factory.local",
    ["192.168.1.10:32001", "evil.example"],
  ]) {
    const headers = {
      host: "192.168.1.10:32001",
      "x-forwarded-host": value,
      "x-forwarded-proto": "http",
    };
    assert.equal(forwardedOrigin(headers, APP_ID), undefined, String(value));
    assert.equal(
      requestBaseUrl(headers, APP_ID, "0.0.0.0", 3000),
      "https://192.168.1.10:32001",
      String(value),
    );
    assert.equal(headers.host, "192.168.1.10:32001");
  }
});

test("accepts http only when the trusted proxy says so", () => {
  const headers = {
    host: "10.200.6.166:5173",
    "x-forwarded-host": APP_HOST,
    "x-forwarded-proto": "http",
  };

  assert.deepEqual(forwardedOrigin(headers, APP_ID), { host: APP_HOST, proto: "http" });
  assert.equal(requestBaseUrl(headers, APP_ID, "0.0.0.0", 5173), `http://${APP_HOST}`);
  assert.equal(headers["x-forwarded-proto"], "http");
});

test("invalid or missing protocol falls back to https", () => {
  for (const value of [undefined, "https", "ftp", "http, https"]) {
    const headers = {
      host: "10.200.6.166:5173",
      "x-forwarded-host": APP_HOST,
      ...(value === undefined ? {} : { "x-forwarded-proto": value }),
    };
    assert.equal(forwardedOrigin(headers, APP_ID)?.proto, "https", String(value));
  }
});

test("requires a valid App id before trusting mismatched forwarded headers", () => {
  const headers = { host: "10.200.6.166:5173", "x-forwarded-host": APP_HOST };
  for (const value of [undefined, "", "not-a-uuid"]) {
    assert.equal(forwardedOrigin(headers, value), undefined, String(value));
    assert.equal(requestBaseUrl(headers, value, "0.0.0.0", 5173), "https://10.200.6.166:5173");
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

test("builds XSS-safe self-removing base path script and injects it at the start of <head>", () => {
  assert.equal(
    buildBasePathScript(""),
    '<script>window.__TIER0_BASE_PATH__="";document.currentScript?.remove();</script>',
  );
  assert.equal(
    buildBasePathScript("/apps/test-ent-uuid/"),
    '<script>window.__TIER0_BASE_PATH__="/apps/test-ent-uuid";document.currentScript?.remove();</script>',
  );
  assert.equal(
    buildBasePathScript("/apps/</script><script>alert(1)</script>"),
    '<script>window.__TIER0_BASE_PATH__="/apps/\\u003c/script>\\u003cscript>alert(1)\\u003c/script>";document.currentScript?.remove();</script>',
  );

  const html = '<!doctype html><html><header>nav</header><head lang="en" data-x="a>b"><meta charset="utf-8"></head><body>ok</body></html>';
  const injected = injectBasePathIntoHtml(html, "/apps/test-ent-uuid");
  assert.equal(injected.injected, true);
  assert.equal(
    injected.html,
    '<!doctype html><html><header>nav</header><head lang="en" data-x="a>b"><script>window.__TIER0_BASE_PATH__="/apps/test-ent-uuid";document.currentScript?.remove();</script><meta charset="utf-8"></head><body>ok</body></html>',
  );

  const withoutHead = "<div>fragment</div>";
  assert.deepEqual(injectBasePathIntoHtml(withoutHead, "/apps/test-ent-uuid"), {
    html: withoutHead,
    injected: false,
  });

  // <header> alone must not match <head>
  assert.equal(findHeadCloseOffset(Buffer.from("<header>x</header>")), -1);
});

test("injected base path script sets window.__TIER0_BASE_PATH__ and removes itself from <head>", () => {
  for (const [input, expected] of [
    ["", ""],
    ["/apps/test-ent-uuid/", "/apps/test-ent-uuid"],
  ]) {
    const tag = buildBasePathScript(input);
    const match = /^<script>([\s\S]+)<\/script>$/.exec(tag);
    assert.ok(match, `expected inline <script> tag: ${tag}`);
    const code = match[1];
    assert.ok(
      code.includes("document.currentScript?.remove();"),
      "injected script must self-remove to avoid React 19 head hydration mismatch #418",
    );

    const runtimeScript = {
      tagName: "SCRIPT",
      src: "/__tier0/runtime.js",
      textContent: "",
    };
    const headChildren = [];
    let removedCount = 0;
    const injectedScript = {
      tagName: "SCRIPT",
      src: null,
      textContent: code,
      remove() {
        removedCount += 1;
        const idx = headChildren.indexOf(this);
        if (idx !== -1) headChildren.splice(idx, 1);
      },
    };
    headChildren.push(injectedScript, runtimeScript);

    const win = {};
    const doc = {
      currentScript: injectedScript,
      head: { children: headChildren },
    };

    vm.runInNewContext(code, { window: win, document: doc });

    assert.equal(win.__TIER0_BASE_PATH__, expected);
    assert.equal(removedCount, 1);
    assert.deepEqual(headChildren, [runtimeScript]);

    // Defensive check: does not throw when document.currentScript is null
    const winWithoutCurrentScript = {};
    vm.runInNewContext(code, {
      window: winWithoutCurrentScript,
      document: { currentScript: null },
    });
    assert.equal(winWithoutCurrentScript.__TIER0_BASE_PATH__, expected);
  }
});

test("skips HTML injection for compressed, HEAD, 204/304, and non-HTML responses", async () => {
  assert.equal(
    shouldInjectHtmlBasePath("GET", 200, new Headers({ "content-type": "text/html; charset=utf-8" })),
    true,
  );
  assert.equal(
    shouldInjectHtmlBasePath(
      "GET",
      200,
      new Headers({ "content-type": "text/html", "content-encoding": "identity" }),
    ),
    true,
  );

  for (const [method, status, hdrs] of [
    ["HEAD", 200, { "content-type": "text/html" }],
    ["GET", 204, { "content-type": "text/html" }],
    ["GET", 304, { "content-type": "text/html" }],
    ["GET", 200, { "content-type": "application/json" }],
    ["GET", 200, { "content-type": "text/html", "content-encoding": "gzip" }],
    ["GET", 200, { "content-type": "text/html", "content-encoding": "br" }],
    ["GET", 200, { "content-type": "text/html", "content-encoding": "deflate" }],
  ]) {
    assert.equal(
      shouldInjectHtmlBasePath(method, status, new Headers(hdrs)),
      false,
      `${method} ${status} ${JSON.stringify(hdrs)}`,
    );
  }

  // Verify a gzipped HTML response passes through untouched when skipped
  const originalHtml = "<!doctype html><html><head><title>产线看板</title></head><body>正常</body></html>";
  const gzipped = gzipSync(Buffer.from(originalHtml, "utf8"));
  const headers = new Headers({
    "content-type": "text/html; charset=utf-8",
    "content-encoding": "gzip",
  });
  const webBody = streamFromChunks([gzipped.subarray(0, 12), gzipped.subarray(12)]);
  const outputStream = shouldInjectHtmlBasePath("GET", 200, headers)
    ? createBasePathHtmlStream(webBody, "/apps/test-ent-uuid")
    : Readable.fromWeb(webBody);
  const rawOut = await readNodeStream(outputStream);
  assert.deepEqual(rawOut, gzipped);
  assert.equal(gunzipSync(rawOut).toString("utf8"), originalHtml);
});

test("preserves 3-byte Chinese UTF-8 characters split at the end of the <head> chunk", async () => {
  const prefix = Buffer.from('<!doctype html><html><head lang="zh-CN"><title>', "utf8");
  const zh = Buffer.from("产线工单看板", "utf8"); // 6 chars * 3 bytes = 18 bytes
  const suffix = Buffer.from("</title></head><body>运行正常</body></html>", "utf8");

  // Split right inside the 1st UTF-8 character ("产": 0xe4 0xba 0xa7) at byte 1/3,
  // and split the 2nd character ("线") at byte 2/3 across the next boundary.
  const chunk1 = Buffer.concat([prefix, zh.subarray(0, 1)]);
  const chunk2 = Buffer.concat([zh.subarray(1, 5)]);
  const chunk3 = Buffer.concat([zh.subarray(5), suffix]);

  const out = await readNodeStream(
    createBasePathHtmlStream(streamFromChunks([chunk1, chunk2, chunk3]), "/apps/ent-1"),
  );
  assert.equal(
    out.toString("utf8"),
    '<!doctype html><html><head lang="zh-CN"><script>window.__TIER0_BASE_PATH__="/apps/ent-1";document.currentScript?.remove();</script><title>产线工单看板</title></head><body>运行正常</body></html>',
  );
});

test("preserves split <head> tag across chunks and 3-byte UTF-8 split across the 64 KiB buffer limit", async () => {
  // 1. <head> tag split across chunk boundary with Chinese right after
  const splitHeadStream = streamFromChunks([
    Buffer.from("<!doctype html><html><he", "utf8"),
    Buffer.from('ad data-k="1">', "utf8"),
    Buffer.from("中文", "utf8").subarray(0, 2),
    Buffer.concat([Buffer.from("中文", "utf8").subarray(2), Buffer.from("</head>", "utf8")]),
  ]);
  const splitHeadOut = await readNodeStream(
    createBasePathHtmlStream(splitHeadStream, "/apps/ent-2"),
  );
  assert.equal(
    splitHeadOut.toString("utf8"),
    '<!doctype html><html><head data-k="1"><script>window.__TIER0_BASE_PATH__="/apps/ent-2";document.currentScript?.remove();</script>中文</head>',
  );

  // 2. >64 KiB payload without <head> where a 3-byte Chinese char is split right across 64 KiB
  const padLen = HTML_INJECT_BUFFER_LIMIT - 1;
  const padding = Buffer.alloc(padLen, 0x61); // 'a' * (65536 - 1)
  const zhChar = Buffer.from("工", "utf8"); // 3 bytes: byte 0 lands at 65535, bytes 1..2 in next chunk
  const tail = Buffer.from("单数据", "utf8");
  const overLimitChunk1 = Buffer.concat([padding, zhChar.subarray(0, 1)]);
  assert.equal(overLimitChunk1.length, HTML_INJECT_BUFFER_LIMIT);
  const overLimitChunk2 = Buffer.concat([zhChar.subarray(1), tail]);

  const overLimitOut = await readNodeStream(
    createBasePathHtmlStream(
      streamFromChunks([overLimitChunk1, overLimitChunk2]),
      "/apps/ent-2",
    ),
  );
  assert.equal(overLimitOut.toString("utf8"), `${"a".repeat(padLen)}工单数据`);
});

test("prefers explicit HOST over container-injected HOSTNAME when resolving listen host", () => {
  assert.equal(
    resolveListenHost({ HOST: "0.0.0.0", HOSTNAME: "deadbeef1234" }),
    "0.0.0.0",
  );
  assert.equal(
    resolveListenHost({ HOST: "127.0.0.1", HOSTNAME: "deadbeef1234" }),
    "127.0.0.1",
  );
  assert.equal(
    resolveListenHost({ HOST: "  0.0.0.0  ", HOSTNAME: "deadbeef1234" }),
    "0.0.0.0",
  );
  assert.equal(resolveListenHost({ HOST: "", HOSTNAME: "127.0.0.1" }), "127.0.0.1");
  assert.equal(resolveListenHost({ HOSTNAME: "127.0.0.1" }), "127.0.0.1");
  assert.equal(resolveListenHost({ HOST: "   ", HOSTNAME: "   " }), "0.0.0.0");
  assert.equal(resolveListenHost({}), "0.0.0.0");
});

test("resolveRequestUrl anchors protocol-relative and backslash paths to baseUrl origin", () => {
  const baseUrl = "https://victim.example";

  // Standard origin-form path + query
  const normal = resolveRequestUrl("/api/ai/chat?stream=1&foo=bar", baseUrl);
  assert.equal(normal.origin, "https://victim.example");
  assert.equal(normal.host, "victim.example");
  assert.equal(normal.pathname, "/api/ai/chat");
  assert.equal(normal.search, "?stream=1&foo=bar");

  // Protocol-relative request targets MUST NOT override baseUrl's authority
  for (const target of [
    "//evil.com/api/ai/chat",
    "///evil.com/api/ai/chat?x=1",
    "/\\evil.com/api/ai/chat",
    "//evil.com:8443/apps/test/api/ai/chat",
  ]) {
    const resolved = resolveRequestUrl(target, baseUrl);
    assert.equal(resolved.origin, "https://victim.example", target);
    assert.equal(resolved.host, "victim.example", target);
    assert.ok(
      resolved.pathname.startsWith("//"),
      `expected pathname to retain leading // for downstream guard (${target} -> ${resolved.pathname})`,
    );
  }

  // Absolute-form and non-slash targets must be rejected as InvalidRequestUrlError (400)
  for (const bad of [
    "https://evil.com/api/ai/chat",
    "http://evil.com/api/ai/chat",
    "*",
    "",
    "relative/path",
  ]) {
    assert.throws(
      () => resolveRequestUrl(bad, baseUrl),
      (err) => err instanceof InvalidRequestUrlError,
      bad,
    );
  }
});
