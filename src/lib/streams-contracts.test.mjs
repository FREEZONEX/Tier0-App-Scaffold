import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import { compileCollection } from "@tier0/sdk-v2/data/define";
import { loadAppStreams, STREAM_CODE_LITERAL } from "../../scripts/app-streams-contract.mjs";

// App Stream contracts — locked gate.
//
// The App's own Streams are declared in src/streams/ and deployed by the
// platform twice: a development copy and a deployed copy, each bound to its
// own collections and each with its own request codes. So:
//
//   1. Every declaration in src/streams/ is a deployable App Stream: valid
//      name, { code, timeoutMs } script, no Source binding, collections only
//      as {{collection:<alias>}} with an alias declared in
//      src/data/collections.ts, no collection IDs; every file is listed.
//   2. Stream declarations live only in src/streams/.
//   3. No source file hard-codes a Stream request code (stream.<32 hex>):
//      App code calls its own entries with
//      client.streams.requests.use({ stream, entry }).

const ROOT = process.cwd();
const SRC = join(ROOT, "src");

function toPosixPath(filePath) {
  return filePath.replaceAll("\\", "/");
}

function walkFiles(root) {
  if (!existsSync(root)) return [];
  const files = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const fullPath = join(root, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(fullPath));
    } else if (entry.isFile() && /\.(?:tsx?|mjs|js)$/.test(entry.name) && !/\.test\.(?:tsx?|mjs)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

function sourceFiles() {
  return walkFiles(SRC).map((fullPath) => ({
    path: toPosixPath(relative(ROOT, fullPath)),
    source: stripComments(readFileSync(fullPath, "utf8")),
  }));
}

describe("App Stream contracts", () => {
  it("declarations in src/streams/ are deployable App Streams", async () => {
    const declarations = join(ROOT, "src/data/collections.ts");
    const { collections } = existsSync(declarations) ? await import(pathToFileURL(declarations).href) : { collections: [] };
    const aliases = collections.map((definition) => compileCollection(definition).alias);
    await assert.doesNotReject(() => loadAppStreams(ROOT, aliases));
  });

  it("declares Streams only in src/streams/", () => {
    const offenders = sourceFiles()
      .filter(({ path }) => !path.startsWith("src/streams/") && path !== "src/lib/streams/define.ts")
      .filter(({ source }) => /\bdefineStream\s*\(/.test(source))
      .map(({ path }) => path);
    assert.deepEqual(offenders, [], "Declare App Streams in src/streams/<name>.ts and list them in src/streams/index.ts.");
  });

  it("never hard-codes a Stream request code", () => {
    const offenders = sourceFiles()
      .filter(({ source }) => STREAM_CODE_LITERAL.test(source))
      .map(({ path }) => path);
    assert.deepEqual(
      offenders,
      [],
      "Request codes differ between Preview and the deployed App. Call this App's Streams with client.streams.requests.use({ stream, entry }).",
    );
  });
});
