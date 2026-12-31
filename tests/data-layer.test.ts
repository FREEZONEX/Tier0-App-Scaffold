import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createDataClient, defineCollection } from "@tier0/sdk-v2/data";
import { z } from "zod";
import { withErrors } from "../src/lib/route-handlers";
import { authBridge } from "../src/start";

// The data client itself is tested in @tier0/sdk-v2. These cases cover the
// Scaffold's wiring around it: src/start.ts hands the request's abort signal
// to the SDK, and withErrors answers DataErrors with their mapped status.

const ENSURE = "/uns/app/collections/ensure";
const COUNT = "/uns/collections/c-orders/records:count";

const orders = defineCollection({
  alias: "orders",
  name: "Orders",
  schema: z.object({ code: z.string(), status: z.enum(["OPEN", "DONE"]) }),
  indexes: [{ path: "code", unique: true }],
});

interface Sent {
  path: string;
  headers: Record<string, string>;
}

type Reply = { status?: number; body: unknown };

/** Mock UNS: one reply per path suffix (after /openapi/v2). */
function mockUns(routes: Record<string, Reply>) {
  const sent: Sent[] = [];
  const fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const path = url.slice(url.indexOf("/openapi/v2") + "/openapi/v2".length);
    const headers = Object.fromEntries(new Headers(init?.headers).entries());
    sent.push({ path, headers });
    const reply = routes[path] ?? { status: 404, body: { code: 404, msg: `no mock for ${path}`, error: { code: "NOT_FOUND" } } };
    return new Response(JSON.stringify(reply.body), { status: reply.status ?? 200 });
  }) as typeof globalThis.fetch;
  return { fetch, calls: (path: string) => sent.filter((entry) => entry.path === path) };
}

const ok = (data: unknown) => ({ body: { code: 200, msg: "ok", requestId: "req-1", data } });
const ensured = ok({
  appId: "app-1",
  results: [{ alias: "orders", collectionId: "c-orders", revision: 1, status: "unchanged", ignored: [], warnings: [], indexStatus: [] }],
});

function client(mock: ReturnType<typeof mockUns>) {
  return createDataClient({
    collections: [orders],
    fetch: mock.fetch,
    apiHost: "http://gw.local:8795",
    apiKey: "sk-app",
    environment: "preview",
    logger: { info() {}, warn() {}, error() {} },
  });
}

/** UNS error envelope in the 5.0.0 model. */
function unsError(status: number, code: string, error: Record<string, unknown>): Reply {
  return { status, body: { code: status, msg: code, requestId: "req-err", data: null, error: { code, reason: code, details: [], ...error } } };
}

describe("route handlers", () => {
  it("lets withErrors answer with the mapped status and code", async () => {
    const mock = mockUns({
      [ENSURE]: ensured,
      "/uns/collections/c-orders/records": unsError(409, "DUPLICATE_KEY", { execution: "rolledBack", retry: { safe: false } }),
    });
    const data = client(mock);
    const handler = withErrors(async () => {
      await data.collection(orders).insertOne({ code: "A", status: "OPEN" });
      return Response.json({});
    });
    const response = await handler();
    assert.equal(response.status, 409);
    assert.equal(response.headers.get("Retry-After"), null);
    const body = await response.json();
    assert.deepEqual([body.code, body.requestId], ["DUPLICATE_KEY", "req-err"]);
    assert.deepEqual(Object.keys(body).sort(), ["code", "error", "requestId"]);
  });

  it("passes an overload's wait on as Retry-After, never its retry advice", async () => {
    const mock = mockUns({
      [ENSURE]: ensured,
      [COUNT]: unsError(429, "OVERLOADED", { execution: "notStarted", retry: { safe: true, afterMs: 500 } }),
    });
    const data = client(mock);
    const response = await withErrors(async () => Response.json(await data.collection(orders).countDocuments({})))();
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("Retry-After"), "1");
    const body = await response.json();
    assert.equal(body.code, "OVERLOADED");
    assert.equal(body.retry, undefined);
  });

  it("never invites a retry of a write whose outcome is unknown", async () => {
    const mock = mockUns({
      [ENSURE]: ensured,
      "/uns/collections/c-orders/records": unsError(503, "OUTCOME_UNKNOWN", { execution: "unknown", retry: { safe: false, afterMs: 1000 } }),
    });
    const data = client(mock);
    const response = await withErrors(async () => Response.json(await data.collection(orders).insertOne({ code: "A", status: "OPEN" })))();
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("Retry-After"), null);
    assert.equal((await response.json()).code, "OUTCOME_UNKNOWN");
  });

  it("forwards EXTERNAL_COLLECTION_UNBOUND (503) for unbound external alias references without calling ensure", async () => {
    const mock = mockUns({
      "/uns/app/context": ok({ appId: "app-1", name: "App", revision: 1, dataState: "ready", platformPermissions: [], limits: {}, collections: [] }),
    });
    const data = client(mock);
    const response = await withErrors(async () => Response.json(await data.collection({ alias: "equipment_master" }).findOne({})))();
    assert.equal(response.status, 503);
    const body = await response.json();
    assert.equal(body.code, "EXTERNAL_COLLECTION_UNBOUND");
    assert.equal(mock.calls(ENSURE).length, 0);
  });

  it("answers a write to a read declaration with COLLECTION_READ_ONLY (403) without sending it", async () => {
    const devices = defineCollection({ alias: "devices", access: "read", name: "Devices", directoryPath: ["Plant"], schema: z.object({ code: z.string() }) });
    const mock = mockUns({});
    const data = createDataClient({
      collections: [orders, devices], fetch: mock.fetch, apiHost: "http://gw.local:8795", apiKey: "sk-app",
      environment: "preview", logger: { info() {}, warn() {}, error() {} },
    });
    const response = await withErrors(async () => Response.json(await data.collection(devices).insertOne({ code: "D-1" })))();
    assert.equal(response.status, 403);
    assert.equal((await response.json()).code, "COLLECTION_READ_ONLY");
    assert.equal(mock.calls(ENSURE).length, 0);
  });

  it("forwards COLLECTION_UNBOUND (503) for a read declaration no table is linked to", async () => {
    const devices = defineCollection({ alias: "devices", access: "read", name: "Devices", directoryPath: ["Plant"], schema: z.object({ code: z.string() }) });
    const mock = mockUns({ [ENSURE]: ok({ appId: "app-1", results: [
      { alias: "orders", collectionId: "c-orders", revision: 1, status: "unchanged", ignored: [], warnings: [], indexStatus: [] },
      { alias: "devices", collectionId: "", logicalId: "", access: "read", permissionLevel: null, revision: 0, status: "unbound", ignored: [], warnings: [], indexStatus: [] },
    ] }) });
    const data = createDataClient({
      collections: [orders, devices], fetch: mock.fetch, apiHost: "http://gw.local:8795", apiKey: "sk-app",
      environment: "preview", logger: { info() {}, warn() {}, error() {} },
    });
    const response = await withErrors(async () => Response.json(await data.collection(devices).findOne({})))();
    assert.equal(response.status, 503);
    assert.equal((await response.json()).code, "COLLECTION_UNBOUND");
  });
});

describe("request abort signal", () => {
  it("hands the request's abort signal to the data layer, so a caller that left sends nothing", async () => {
    const mock = mockUns({ [ENSURE]: ensured, [COUNT]: ok({ count: 1 }) });
    const data = client(mock);
    await data.ensure();
    const controller = new AbortController();
    controller.abort();
    const call = (authBridge.options.server as unknown as (context: { request: Request; pathname: string; next: () => Promise<unknown> }) => Promise<unknown>)({
      request: new Request("http://app.local/_serverFn/abc", { signal: controller.signal }),
      pathname: "/_serverFn/abc",
      next: () => data.collection(orders).countDocuments(),
    });
    await assert.rejects(call);
    assert.equal(mock.calls(COUNT).length, 0);
  });
});
