// Renders one src/streams/ declaration into the `program` the tier0 MCP
// deploys as this App's draft Stream.
//
//   npm run streams:render -- <name> --collections <IDs>
//
// <IDs> is a JSON file path, or the JSON itself, in one of three shapes:
// an `{alias: id}` map; the appCollectionsEnsure response (whole response or
// `{results}`); or the dataAppContext response (whole response or
// `{collections}`, `collections[].alias → collectionId`). Prefer the
// dataAppContext response of the Preview (draft) App key: it returns each
// table's draft face (including read links). Draft Streams never bind
// published faces: any entry with `face: "published"` is rejected with
// PREVIEW_PUBLISHED_READ_DENIED.
// `--collections` may be omitted only for a Stream that references no
// collection. Prints the rendered program as JSON; exits 1 on an invalid
// declaration, a write to a read declaration (STREAM_WRITES_READ_COLLECTION),
// a published-face binding (PREVIEW_PUBLISHED_READ_DENIED), or a placeholder
// without an ID (STREAM_COLLECTION_ALIAS_UNKNOWN).
// Publishing renders the published Stream itself with the same rules.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { compileCollection } from "@tier0/sdk-v2/data";
import { loadAppStreams, renderStream, StreamDeclarationError } from "./app-streams-contract.mjs";

const root = process.cwd();
const args = process.argv.slice(2);

function readCollections(value) {
  const text = value.trimStart().startsWith("{") || value.trimStart().startsWith("[")
    ? value
    : readFileSync(value, "utf8");
  return JSON.parse(text);
}

function assertDraftFaces(input) {
  let entries = input;
  if (entries && typeof entries === "object" && !Array.isArray(entries) && entries.data && typeof entries.data === "object") {
    entries = entries.data;
  }
  if (entries && typeof entries === "object" && !Array.isArray(entries)) {
    if (Array.isArray(entries.results)) entries = entries.results;
    else if (Array.isArray(entries.collections)) entries = entries.collections;
  }
  if (!Array.isArray(entries)) return;
  for (const entry of entries) {
    if (!entry || typeof entry !== "object") continue;
    const face = typeof entry.face === "string" ? entry.face.toLowerCase() : "";
    if (face === "published") {
      const label = typeof entry.alias === "string" && entry.alias ? `"${entry.alias}"` : "(unknown)";
      throw new StreamDeclarationError(
        "PREVIEW_PUBLISHED_READ_DENIED",
        `draft Streams bind only draft faces; alias ${label} has face "published" (use the Preview App key's dataAppContext)`,
      );
    }
  }
}

try {
  let name;
  let collections = {};
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--collections") {
      const value = args[i + 1];
      if (value === undefined) throw new Error("--collections needs a file path or JSON");
      collections = readCollections(value);
      i += 1;
    } else if (!args[i].startsWith("--") && name === undefined) {
      name = args[i];
    } else {
      throw new Error(`usage: npm run streams:render -- <name> [--collections <IDs: {alias: id}, ensure or dataAppContext response>] (unexpected ${args[i]})`);
    }
  }
  const declarations = join(root, "src/data/collections.ts");
  const compiled = existsSync(declarations)
    ? (await import(pathToFileURL(declarations).href)).collections.map((definition) => compileCollection(definition))
    : [];
  const aliases = compiled.map((entry) => entry.alias);
  const readAliases = compiled.filter((entry) => entry.access === "read").map((entry) => entry.alias);
  const streams = await loadAppStreams(root, aliases, { readAliases });
  if (!name) throw new Error(`name a Stream; declared: ${streams.map((stream) => stream.name).join(", ") || "(none)"}`);
  const definition = streams.find((stream) => stream.name === name);
  if (!definition) {
    throw new Error(`no Stream "${name}" in src/streams/index.ts; declared: ${streams.map((stream) => stream.name).join(", ") || "(none)"}`);
  }
  assertDraftFaces(collections);
  console.log(JSON.stringify(renderStream(definition, collections), null, 2));
} catch (error) {
  const code = error && typeof error === "object" && "code" in error && typeof error.code === "string" ? `${error.code}: ` : "";
  console.error(`[streams:render] ${code}${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
