import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import {
  BASE_PATH_SENTINEL,
  getBasePath,
  normalizeBasePath,
} from "../src/lib/base-path";
import { apiUrl } from "../src/lib/utils";
import { authBridge } from "../src/start";

const ENV_KEYS = [
  "APP_BASE_PATH",
  "VITE_BASE_PATH",
  "NEXT_PUBLIC_BASE_PATH",
  "TIER0_APP_ID",
] as const;

const savedEnv = new Map<string, string | undefined>();
for (const key of ENV_KEYS) {
  savedEnv.set(key, process.env[key]);
}

function restoreEnvAndWindow(): void {
  for (const key of ENV_KEYS) {
    const value = savedEnv.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  delete (globalThis as { window?: unknown }).window;
}

afterEach(() => {
  restoreEnvAndWindow();
});

describe("normalizeBasePath", () => {
  it("normalizes root, trailing slashes, missing leading slash, and sentinel values", () => {
    assert.equal(normalizeBasePath(undefined), "");
    assert.equal(normalizeBasePath(null), "");
    assert.equal(normalizeBasePath(""), "");
    assert.equal(normalizeBasePath("   "), "");
    assert.equal(normalizeBasePath("/"), "");
    assert.equal(normalizeBasePath("///"), "");
    assert.equal(normalizeBasePath("/apps/uuid"), "/apps/uuid");
    assert.equal(normalizeBasePath("/apps/uuid/"), "/apps/uuid");
    assert.equal(normalizeBasePath("/apps/uuid///"), "/apps/uuid");
    assert.equal(normalizeBasePath("apps/uuid/"), "/apps/uuid");
    assert.equal(normalizeBasePath(BASE_PATH_SENTINEL), "");
    assert.equal(normalizeBasePath(`${BASE_PATH_SENTINEL}/`), "");
  });
});

describe("getBasePath", () => {
  it("prefers process.env.APP_BASE_PATH on the server and falls back to legacy env vars", () => {
    delete process.env.APP_BASE_PATH;
    delete process.env.VITE_BASE_PATH;
    delete process.env.NEXT_PUBLIC_BASE_PATH;
    assert.equal(getBasePath(), "");

    process.env.VITE_BASE_PATH = "/legacy-vite/";
    assert.equal(getBasePath(), "/legacy-vite");

    process.env.APP_BASE_PATH = "/apps/ent-123/";
    assert.equal(getBasePath(), "/apps/ent-123");

    // Explicit empty APP_BASE_PATH (Cloud root) overrides VITE_BASE_PATH.
    process.env.APP_BASE_PATH = "";
    assert.equal(getBasePath(), "");

    // Unreplaced sentinel safely degrades to "".
    process.env.APP_BASE_PATH = BASE_PATH_SENTINEL;
    assert.equal(getBasePath(), "");
  });

  it("prefers window.__TIER0_BASE_PATH__ in the browser and degrades sentinel safely", () => {
    process.env.APP_BASE_PATH = "/apps/server-only";
    (globalThis as { window?: { __TIER0_BASE_PATH__?: string } }).window = {
      __TIER0_BASE_PATH__: "/apps/browser-ent/",
    };
    assert.equal(getBasePath(), "/apps/browser-ent");

    (globalThis as { window?: { __TIER0_BASE_PATH__?: string } }).window = {
      __TIER0_BASE_PATH__: "",
    };
    assert.equal(getBasePath(), "");

    (globalThis as { window?: { __TIER0_BASE_PATH__?: string } }).window = {
      __TIER0_BASE_PATH__: BASE_PATH_SENTINEL,
    };
    assert.equal(getBasePath(), "");
  });
});

describe("apiUrl", () => {
  it("prefixes paths cleanly across root, path-mounted, trailing-slash, and sentinel configs", () => {
    process.env.APP_BASE_PATH = "/";
    assert.equal(apiUrl("/api/orders"), "/api/orders");

    process.env.APP_BASE_PATH = "/apps/test-uuid";
    assert.equal(apiUrl("/api/orders"), "/apps/test-uuid/api/orders");
    assert.equal(apiUrl("api/orders"), "/apps/test-uuid/api/orders");
    assert.equal(apiUrl("/apps/test-uuid/api/orders"), "/apps/test-uuid/api/orders");

    process.env.APP_BASE_PATH = "/apps/test-uuid/";
    assert.equal(apiUrl("/api/health"), "/apps/test-uuid/api/health");

    process.env.APP_BASE_PATH = BASE_PATH_SENTINEL;
    assert.equal(apiUrl("/api/orders"), "/api/orders");
  });
});

describe("authBridge under APP_BASE_PATH", () => {
  const APP_ID = "0b9f4b1e-6d0a-4c6b-9f53-2f6d7a1c8e01";

  function makeVisitorHeader(): string {
    const payload = {
      ws: "1001",
      app: APP_ID,
      runtime: "deployed",
      sub_type: "employee",
      sub: "u1",
      grant: "g1",
      app_roles: ["operator"],
      active_role: "operator",
    };
    return Buffer.from(JSON.stringify(payload)).toString("base64url");
  }

  async function invokeBridge(
    url: string,
    requestHeaders: Headers,
    method = "GET",
  ) {
    let passed = false;
    const pathname = new URL(url).pathname;
    const result = await (
      authBridge.options.server as unknown as (
        context: unknown,
      ) => Promise<unknown>
    )({
      request: new Request(url, { headers: requestHeaders, method }),
      pathname,
      next: async () => {
        passed = true;
        return undefined;
      },
    });
    return { passed, status: (result as Response | undefined)?.status };
  }

  it("recognizes public paths both with and without APP_BASE_PATH", async () => {
    process.env.TIER0_APP_ID = APP_ID;
    process.env.APP_BASE_PATH = "/apps/test-ent-uuid";

    for (const path of [
      "/api/health",
      "/apps/test-ent-uuid/api/health",
      "/apps/test-ent-uuid/api/manifest",
      "/apps/test-ent-uuid/login",
      "/apps/test-ent-uuid/_serverFn/demo",
    ]) {
      assert.equal(
        (await invokeBridge(`http://127.0.0.1:41234${path}`, new Headers())).passed,
        true,
        path,
      );
    }

    for (const path of [
      "/apps/test-ent-uuid/orders",
      "/apps/test-ent-uuid-other/api/health",
    ]) {
      assert.deepEqual(
        await invokeBridge(`http://127.0.0.1:41234${path}`, new Headers()),
        { passed: false, status: 401 },
        path,
      );
    }
  });

  it("allows same-origin HTTP writes and blocks cross-origin writes under APP_BASE_PATH", async () => {
    process.env.TIER0_APP_ID = APP_ID;
    process.env.APP_BASE_PATH = "/apps/test-ent-uuid";

    const ok = await invokeBridge(
      "http://127.0.0.1:41234/apps/test-ent-uuid/api/ai/chat",
      new Headers({
        origin: "http://127.0.0.1:41234",
        "X-Tier0-Visitor": makeVisitorHeader(),
      }),
      "POST",
    );
    assert.deepEqual(ok, { passed: true, status: undefined });

    const blocked = await invokeBridge(
      "http://127.0.0.1:41234/apps/test-ent-uuid/api/ai/chat",
      new Headers({
        origin: "http://evil.example",
        "X-Tier0-Visitor": makeVisitorHeader(),
      }),
      "POST",
    );
    assert.deepEqual(blocked, { passed: false, status: 403 });
  });
});
