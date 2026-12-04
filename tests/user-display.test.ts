import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { withUserDisplay } from "../src/services/user-display";
import type { AppUser } from "../src/lib/users";

function setEnv(t: TestContext, key: string, value: string) {
  const before = process.env[key];
  process.env[key] = value;
  t.after(() => {
    if (before === undefined) delete process.env[key];
    else process.env[key] = before;
  });
}

const visitor: AppUser = {
  id: "12345", username: "12345", displayName: "12345",
  roles: ["repairer", "coordinator"], primaryRole: "repairer",
};

const AVATAR = "https://oss.example.test/avatar/12345.png?X-Amz-Expires=86400&X-Amz-Signature=sig";

test("template preview shows a demo name while keeping each visitor's identity and roles", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => { throw new Error("unexpected query"); });
  const headers = new Headers({ "X-Tier0-Template-Preview": "1" });
  const otherVisitor = { ...visitor, id: "67890", username: "67890", roles: ["coordinator"], primaryRole: "coordinator" };
  for (const user of [visitor, otherVisitor]) {
    assert.deepEqual(await withUserDisplay(user, headers), { ...user, displayName: "Demo User", avatarUrl: "" });
  }
  assert.equal(await withUserDisplay(null, headers), null);
  assert.equal(fetch.mock.callCount(), 0);
});

function member(userId: string, userName = "Mercy", nickName = "", avatarUrl = "") {
  return { userId, userName, nickName, avatarUrl, status: "active", roles: [], updatedAt: "2026-11-10T00:00:00Z" };
}

for (const runtime of ["preview", "deployed"]) {
  test(`${runtime}: real SDK resolves the current name without changing visitor roles`, async (t) => {
    setEnv(t, "TIER0_RUNTIME", runtime);
    setEnv(t, "TIER0_API_HOST", "https://platform.example.test");
    setEnv(t, "TIER0_API_KEY", "test-only-placeholder");
    t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
      assert.equal(new URL(url).pathname, "/openapi/v2/platform/getMembers");
      assert.deepEqual(JSON.parse(String(init.body)), { keyword: visitor.id, page: 1, size: 100 });
      return Response.json({ code: 200, msg: "ok", data: {
        list: [member(visitor.id, "Mercy", "平台姓名", AVATAR)], page: 1, size: 100, total: 1,
      } });
    });
    const result = await withUserDisplay(visitor);
    assert.deepEqual(result, { ...visitor, username: "Mercy", displayName: "平台姓名", avatarUrl: AVATAR });
    assert.equal(visitor.displayName, visitor.id);
    assert.equal(result?.roles, visitor.roles);
  });
}

test("exact ID matching handles keyword collisions and pagination", async (t) => {
  setEnv(t, "TIER0_API_HOST", "https://platform.example.test");
  setEnv(t, "TIER0_API_KEY", "test-only-placeholder");
  const pages: number[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const { page } = JSON.parse(String(init.body));
    pages.push(page);
    return Response.json({ code: 200, msg: "ok", data: {
      list: page === 1
        ? Array.from({ length: 100 }, (_, i) => member(String(i), "contains-12345"))
        : [member(visitor.id, "正确用户")],
      page, size: 100, total: 101,
    } });
  });
  assert.equal((await withUserDisplay(visitor))?.displayName, "正确用户");
  assert.deepEqual(pages, [1, 2]);
});

test("account switch, rename and role switch do not reuse a cached name", async (t) => {
  setEnv(t, "TIER0_API_HOST", "https://platform.example.test");
  setEnv(t, "TIER0_API_KEY", "test-only-placeholder");
  let name = "原姓名";
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const { keyword } = JSON.parse(String(init.body));
    return Response.json({ code: 200, msg: "ok", data: {
      list: [member(keyword, keyword === visitor.id ? name : "另一个账号")], page: 1, size: 100, total: 1,
    } });
  });
  assert.equal((await withUserDisplay(visitor))?.displayName, "原姓名");
  name = "新姓名";
  const switched = { ...visitor, roles: ["coordinator"], primaryRole: "coordinator" };
  assert.deepEqual(await withUserDisplay(switched), { ...switched, username: name, displayName: name, avatarUrl: "" });
  assert.equal((await withUserDisplay({ ...visitor, id: "67890" }))?.displayName, "另一个账号");
});

test("avatarUrl is passed through as returned, including empty, and never reused", async (t) => {
  setEnv(t, "TIER0_API_HOST", "https://platform.example.test");
  setEnv(t, "TIER0_API_KEY", "test-only-placeholder");
  let avatarUrl = AVATAR;
  t.mock.method(globalThis, "fetch", async () => Response.json({ code: 200, msg: "ok", data: {
    list: [member(visitor.id, "Mercy", "", avatarUrl)], page: 1, size: 100, total: 1,
  } }));
  assert.equal((await withUserDisplay(visitor))?.avatarUrl, AVATAR);
  // A member without an avatar stays "": the icon fallback belongs to the UI.
  avatarUrl = "";
  assert.equal((await withUserDisplay(visitor))?.avatarUrl, "");
});

test("missing, blank or other members' names keep the original identity", async (t) => {
  setEnv(t, "TIER0_API_HOST", "https://platform.example.test");
  setEnv(t, "TIER0_API_KEY", "test-only-placeholder");
  let list = [member("someone-else")];
  t.mock.method(globalThis, "fetch", async () => Response.json({ code: 200, msg: "ok", data: {
    list, page: 1, size: 100, total: list.length,
  } }));
  assert.equal(await withUserDisplay(visitor), visitor);
  list = [member(visitor.id, "  ", "  ")];
  assert.deepEqual(await withUserDisplay(visitor), { ...visitor, avatarUrl: "" });
  list = [];
  assert.equal(await withUserDisplay(visitor), visitor);
});

test("upstream failure logs a sanitized message and keeps authentication intact", async (t) => {
  setEnv(t, "TIER0_API_HOST", "https://platform.example.test");
  setEnv(t, "TIER0_API_KEY", "test-only-placeholder");
  const errors = t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async () => new Response("sensitive upstream detail", { status: 503 }));
  assert.equal(await withUserDisplay(visitor), visitor);
  assert.deepEqual(errors.mock.calls.map((call) => call.arguments), [
    ["[user-display] Platform name unavailable; using visitor ID."],
  ]);
});

test("slow upstream aborts within the display budget and falls back", async (t) => {
  setEnv(t, "TIER0_API_HOST", "https://platform.example.test");
  setEnv(t, "TIER0_API_KEY", "test-only-placeholder");
  t.mock.method(console, "error", () => {});
  let signal: AbortSignal | null | undefined;
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    signal = init.signal;
    return new Promise<Response>((_resolve, reject) => {
      signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
    });
  });
  const started = Date.now();
  assert.equal(await withUserDisplay(visitor), visitor);
  assert.ok(signal?.aborted);
  assert.ok(Date.now() - started < 5000);
});

test("anonymous caller never triggers a member query", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => { throw new Error("unexpected query"); });
  assert.equal(await withUserDisplay(null), null);
  assert.equal(fetch.mock.callCount(), 0);
});
