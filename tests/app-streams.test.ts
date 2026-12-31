import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, describe, test } from "node:test";
import { createClient, StreamRequestError, StreamRequestResultUnknownError } from "@tier0/sdk-v2";
import {
  canonicalJson,
  renderStream,
  streamDefinition,
  streamDigest,
} from "../scripts/app-streams-contract.mjs";

const ROOT = process.cwd();

test("the unified SDK pins one exact npm release and its integrity", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
  const dependency = pkg.dependencies["@tier0/sdk-v2"];
  const locked = lock.packages["node_modules/@tier0/sdk-v2"];
  assert.equal(pkg.dependencies["@tier0/sdk"], undefined);
  assert.equal(dependency, locked.version);
  assert.equal(lock.packages[""].dependencies["@tier0/sdk-v2"], dependency);
  assert.equal(locked.resolved, `https://registry.npmjs.org/@tier0/sdk-v2/-/sdk-v2-${locked.version}.tgz`);
  assert.match(locked.integrity, /^sha512-[A-Za-z0-9+/]{86}==$/);
  const known = new StreamRequestError("conflict", { errorCode: "IDEMPOTENCY_CONFLICT" });
  const unknown = new StreamRequestResultUnknownError({ errorCode: "STREAM_REQUEST_RESULT_UNKNOWN" });
  assert.equal(known.outcomeUnknown, false);
  assert.equal(unknown.outcomeUnknown, true);
  assert.equal(known.retryable, false);
  assert.equal(unknown.retryable, false);
  assert.equal(known.execution, undefined);
  assert.equal(unknown.execution, undefined);
  const notStarted = new StreamRequestError("credential resolution failed", {
    errorCode: "STREAM_REQUEST_TRANSPORT_ERROR", execution: "notStarted",
  });
  assert.equal(notStarted.execution, "notStarted");
  assert.equal(notStarted.outcomeUnknown, false);
  assert.equal(notStarted.retryable, false);
});

test("the SDK resolves this App's Stream entries from TIER0_STREAM_REQUEST_CODES", async () => {
  const saved = process.env.TIER0_STREAM_REQUEST_CODES;
  delete process.env.TIER0_STREAM_REQUEST_CODES;
  try {
    const requests = createClient({ apiHost: "https://cloud.invalid", apiKey: "fixture-key" }).streams.requests;
    const handle = requests.use({ stream: "orders", entry: "approve" });
    const error = await handle.describe().catch((caught: unknown) => caught);
    assert.ok(error instanceof StreamRequestError);
    assert.equal(error.errorCode, "STREAM_REQUEST_ENTRY_UNMAPPED");
    assert.equal(error.execution, "notStarted");
    assert.throws(() => requests.use({ code: "pump.start", stream: "orders", entry: "approve" } as never), TypeError);
  } finally {
    if (saved === undefined) delete process.env.TIER0_STREAM_REQUEST_CODES;
    else process.env.TIER0_STREAM_REQUEST_CODES = saved;
  }
});

describe("stream render test vectors (shared with the platform)", () => {
  const directory = join(ROOT, "tests/fixtures/stream-render");
  for (const file of readdirSync(directory).filter((name) => name.endsWith(".json")).sort()) {
    test(file, () => {
      const vector = JSON.parse(readFileSync(join(directory, file), "utf8"));
      assert.equal(canonicalJson(vector.definition), vector.canonical);
      assert.equal(streamDigest(vector.definition), vector.digest);
      if (vector.error) {
        assert.throws(() => renderStream(vector.definition, vector.collections), { code: vector.error });
      } else {
        const rendered = renderStream(vector.definition, vector.collections);
        assert.deepEqual(rendered, vector.rendered);
        assert.equal(canonicalJson(rendered), vector.renderedCanonical);
        assert.equal(streamDigest(rendered), vector.renderedDigest);
      }
    });
  }
});

describe("stream declaration checks", () => {
  const ok = { name: "orders", script: { code: "module.exports = api => {};", timeoutMs: 1000 } };
  const code = (body: string) => ({ ...ok, script: { ...ok.script, code: body } });
  const rejects = (declaration: unknown, pattern: RegExp) =>
    assert.throws(() => streamDefinition(declaration, ["orders", "Lines"]), { code: "STREAM_DECLARATION_INVALID", message: pattern });

  test("keeps only the deployable fields, placeholders as written", () => {
    const declaration = { ...ok, description: "d", extensions: { a: "{{collection:lines}}" } };
    assert.deepEqual(streamDefinition(declaration, ["orders", "Lines"]), declaration);
  });

  test("rejects Source bindings, unknown fields and bad shapes", () => {
    rejects({ ...ok, sources: [] }, /sources is not allowed/);
    rejects({ ...ok, sourceBindings: [] }, /sourceBindings is not allowed/);
    rejects({ ...ok, collections: [] }, /unknown field "collections"/);
    rejects({ ...ok, name: "Orders" }, /name must match/);
    rejects({ ...ok, name: "a/b" }, /name must match/);
    rejects({ ...ok, script: "module.exports = () => {}" }, /script must be/);
    rejects({ ...ok, script: { ...ok.script, timeoutMs: 30001 } }, /timeoutMs/);
    rejects({ ...ok, script: { ...ok.script, entry: "x" } }, /script.entry is not allowed/);
    rejects({ ...ok, extensions: { at: Number.NaN } }, /finite/);
  });

  test("rejects collection IDs and unknown aliases", () => {
    rejects({ ...ok, extensions: { target: "100000000000000001" } }, /looks like a collection ID/);
    rejects({ ...ok, extensions: { target: "0d5e2c1a-7b9f-4c3e-8a61-2f4b9d7e1c05" } }, /looks like a collection ID/);
    rejects(code("api.uns.use({collectionId:'100000000000000001'})"), /looks like a collection ID/);
    rejects(code("api.uns.use({collectionId: `${id}`})"), /must be a \{\{collection:<alias>\}\} placeholder/);
    rejects(code("api.uns.use({collectionId:\"{{collection:missing}}\"})"), /names no collection/);
    rejects(code("api.uns.use({collectionId:\"{{collection: orders}}\"})"), /malformed placeholder/);
    rejects(code("const c = 'stream.0123456789abcdef0123456789abcdef';"), /Stream request code/);
    assert.ok(streamDefinition(code("api.uns.use({collectionId:\"{{collection:LINES}}\",access:'read'})"), ["orders", "Lines"]));
  });

  test("a table declared access: read may be referenced, but only read", () => {
    const options = { readAliases: ["Lines"] };
    assert.ok(streamDefinition(code("api.uns.use({collectionId:'{{collection:lines}}',access:'read'})"), ["orders", "Lines"], options));
    assert.ok(streamDefinition(code("api.uns.use({access:'write',collectionId:'{{collection:orders}}'}); api.uns.use({collectionId:'{{collection:lines}}'})"), ["orders", "Lines"], options));
    for (const body of [
      "api.uns.use({collectionId:'{{collection:LINES}}',access:'write'})",
      "api.uns.use({ access: \"write\", collectionId: `{{collection:lines}}` })",
      "api.uns.use({collectionId:'{{collection:lines}}',access:'readwrite'})",
    ]) {
      assert.throws(() => streamDefinition(code(body), ["orders", "Lines"], options),
        { code: "STREAM_WRITES_READ_COLLECTION", message: /\{\{collection:(LINES|lines)\}\} is declared access: "read"/ });
    }
    // Without readAliases (older callers) the same declaration stays valid.
    assert.ok(streamDefinition(code("api.uns.use({collectionId:'{{collection:lines}}',access:'write'})"), ["orders", "Lines"]));
  });
});

describe("npm run data:schema and streams:render", () => {
  const roots: string[] = [];
  after(() => {
    for (const root of roots) rmSync(root, { recursive: true, force: true });
  });

  const collections = `import { z } from "zod";
import { defineCollection } from "@tier0/sdk-v2/data/define";
export const orders = defineCollection({
  alias: "orders", name: "Orders", directoryPath: ["Plant", "Orders"],
  schema: z.object({ code: z.string() }), indexes: [],
  seed: [{ _id: "o-1", code: "A" }],
});
export const lines = defineCollection({ alias: "Lines", name: "Lines", directoryPath: ["Plant", "Lines"], schema: z.object({ n: z.number() }), indexes: [] });
export const devices = defineCollection({ alias: "devices", access: "read", name: "Devices", directoryPath: ["Plant"], schema: z.object({ code: z.string() }) });
export const collections = [orders, lines, devices] as const;
`;
  const stream = (name: string, extra = "") => `export default {
  name: ${JSON.stringify(name)},
  script: { timeoutMs: 5000, code: "module.exports = api => { const o = api.uns.use({collectionId:'{{collection:orders}}',access:'write'}); const l = api.uns.use({collectionId:'{{collection:lines}}',access:'read'}); api.stream.onRequest({id:'approve'}, async () => ({ok:true})); };" },${extra}
};
`;

  function app(files: Record<string, string>) {
    const root = mkdtempSync(join(tmpdir(), "app-streams-"));
    roots.push(root);
    symlinkSync(join(ROOT, "node_modules"), join(root, "node_modules"), "dir");
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), content);
    }
    return root;
  }

  function run(root: string, script: string, ...args: string[]) {
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    return spawnSync(process.execPath, ["--import", "tsx", join(ROOT, "scripts", script), ...args], { cwd: root, env, encoding: "utf8" });
  }

  test("version 3 with streams: [] when the App has no src/streams/; only read declarations carry access", () => {
    const result = run(app({ "src/data/collections.ts": collections }), "data-schema.mjs");
    assert.equal(result.status, 0, result.stderr);
    const output = JSON.parse(result.stdout);
    assert.deepEqual(Object.keys(output), ["version", "collections", "streams"]);
    assert.equal(output.version, 3);
    assert.deepEqual(output.collections.map((item: { alias: string }) => item.alias), ["orders", "Lines", "devices"]);
    assert.deepEqual(output.collections.map((item: { access?: string }) => item.access), [undefined, undefined, "read"]);
    assert.deepEqual(output.collections[2].indexes, []);
    assert.deepEqual(output.streams, []);
  });

  test("lists declarations with placeholders, referenced aliases and digest; --seeds adds seeds", () => {
    const root = app({
      "src/data/collections.ts": collections,
      "src/streams/orders.ts": stream("orders", ' description: "Orders",'),
      "src/streams/alerts.ts": stream("alerts"),
      "src/streams/index.ts": 'import orders from "./orders";\nimport alerts from "./alerts";\nexport const streams = [orders, alerts];\n',
    });
    const result = run(root, "data-schema.mjs");
    assert.equal(result.status, 0, result.stderr);
    const { streams } = JSON.parse(result.stdout);
    assert.deepEqual(streams.map((item: { name: string }) => item.name), ["alerts", "orders"]);
    const orders = streams[1];
    assert.deepEqual(Object.keys(orders), ["name", "definition", "collectionAliases", "digest"]);
    assert.deepEqual(Object.keys(orders.definition), ["name", "description", "script"]);
    assert.match(orders.definition.script.code, /\{\{collection:orders\}\}/);
    assert.deepEqual(orders.collectionAliases, ["Lines", "orders"]);
    assert.equal(orders.digest, streamDigest(orders.definition));

    const seeded = run(root, "data-schema.mjs", "--seeds");
    assert.equal(seeded.status, 0, seeded.stderr);
    const output = JSON.parse(seeded.stdout);
    assert.deepEqual(Object.keys(output), ["version", "collections", "streams", "seeds"]);
    assert.deepEqual(output.seeds, { orders: [{ _id: "o-1", code: "A" }], Lines: [], devices: [] });

    const single = run(root, "data-schema.mjs", "orders");
    assert.equal(single.status, 0, single.stderr);
    assert.deepEqual(Object.keys(JSON.parse(single.stdout)), ["alias", "recordSchema", "indexes"]);

    const rendered = run(root, "streams-render.mjs", "orders", "--collections", JSON.stringify({ data: { results: [
      { alias: "orders", collectionId: "100000000000000001" }, { alias: "Lines", collectionId: "100000000000000002" },
    ] } }));
    assert.equal(rendered.status, 0, rendered.stderr);
    const program = JSON.parse(rendered.stdout);
    assert.match(program.script.code, /collectionId:'100000000000000001'/);
    assert.match(program.script.code, /collectionId:'100000000000000002'/);
    assert.doesNotMatch(rendered.stdout, /\{\{collection:/);

    const fromContext = run(root, "streams-render.mjs", "orders", "--collections", JSON.stringify({ code: 200, data: { appId: "a", collections: [
      { alias: "orders", collectionId: "100000000000000011", face: "draft" }, { alias: "Lines", collectionId: "100000000000000012", face: "draft" },
    ], unavailable: [] } }));
    assert.equal(fromContext.status, 0, fromContext.stderr);
    assert.match(JSON.parse(fromContext.stdout).script.code, /collectionId:'100000000000000011'.*collectionId:'100000000000000012'/);

    const publishedFace = run(root, "streams-render.mjs", "orders", "--collections", JSON.stringify({ code: 200, data: { appId: "a", collections: [
      { alias: "orders", collectionId: "100000000000000011", face: "draft" },
      { alias: "Lines", collectionId: "100000000000000002", face: "published", permissionLevel: "read" },
    ], unavailable: [] } }));
    assert.equal(publishedFace.status, 1, publishedFace.stdout);
    assert.match(publishedFace.stderr, /PREVIEW_PUBLISHED_READ_DENIED/);

    const missing = run(root, "streams-render.mjs", "orders", "--collections", '{"orders":"100000000000000001"}');
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /STREAM_COLLECTION_ALIAS_UNKNOWN/);
  });

  test("a Stream may reference a read declaration but not write it", () => {
    const reads = `export default {
  name: "reads",
  script: { timeoutMs: 5000, code: "module.exports = api => { const d = api.uns.use({collectionId:'{{collection:devices}}',access:'read'}); };" },
};
`;
    const writes = reads.replace('"reads"', '"writes"').replace("access:'read'", "access:'write'");
    const ok = run(app({ "src/data/collections.ts": collections, "src/streams/reads.ts": reads,
      "src/streams/index.ts": 'import r from "./reads";\nexport const streams = [r];\n' }), "data-schema.mjs");
    assert.equal(ok.status, 0, ok.stderr);
    assert.deepEqual(JSON.parse(ok.stdout).streams[0].collectionAliases, ["devices"]);
    const root = app({ "src/data/collections.ts": collections, "src/streams/writes.ts": writes,
      "src/streams/index.ts": 'import w from "./writes";\nexport const streams = [w];\n' });
    for (const result of [run(root, "data-schema.mjs"), run(root, "streams-render.mjs", "writes", "--collections", '{"devices":"100000000000000003"}')]) {
      assert.equal(result.status, 1, result.stdout);
      assert.match(result.stderr, /STREAM_WRITES_READ_COLLECTION/);
    }
  });

  test("fails on declarations that cannot be deployed", () => {
    const base = { "src/data/collections.ts": collections };
    const cases: Array<[Record<string, string>, RegExp]> = [
      [{ "src/streams/orders.ts": stream("orders", " sources: [],"), "src/streams/index.ts": 'import o from "./orders";\nexport const streams = [o];\n' }, /sources is not allowed/],
      [{ "src/streams/orders.ts": stream("orders"), "src/streams/index.ts": "export const streams = [];\n" }, /not listed/],
      [{ "src/streams/orders.ts": stream("other"), "src/streams/index.ts": 'import o from "./orders";\nexport const streams = [o];\n' }, /must default-export/],
      [{ "src/streams/index.ts": 'import o from "./orders";\nexport const streams = [o, o];\n', "src/streams/orders.ts": stream("orders") }, /declared twice/],
      [{ "src/streams/orders.ts": stream("orders") }, /needs an index.ts/],
    ];
    for (const [files, pattern] of cases) {
      const result = run(app({ ...base, ...files }), "data-schema.mjs");
      assert.equal(result.status, 1, result.stdout);
      assert.match(result.stderr, pattern);
    }
  });
});
