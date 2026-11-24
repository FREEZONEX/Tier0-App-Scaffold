// Renders one src/streams/ declaration into the `program` the tier0 MCP
// deploys as this App's development Stream.
//
//   npm run streams:render -- <name> --collections <ensure result>
//
// <ensure result> is a JSON file path, or the JSON itself: the
// appCollectionsEnsure response from the tier0 MCP (whole response,
// `{results}`), a list of `{alias, collectionId}`, or an `{alias: id}` map.
// Use the development collections the MCP returns, never IDs of deployed
// collections. `--collections` may be omitted only for a Stream that
// references no collection. Prints the rendered program as JSON; exits 1 on
// an invalid declaration or a placeholder without an ID
// (STREAM_COLLECTION_ALIAS_UNKNOWN). Publishing renders the deployed copy
// itself with the same rules.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { compileCollection } from "@tier0/sdk-v2/data";
import { loadAppStreams, renderStream } from "./app-streams-contract.mjs";

const root = process.cwd();
const args = process.argv.slice(2);

function readCollections(value) {
  const text = value.trimStart().startsWith("{") || value.trimStart().startsWith("[")
    ? value
    : readFileSync(value, "utf8");
  return JSON.parse(text);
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
      throw new Error(`usage: npm run streams:render -- <name> [--collections <ensure result>] (unexpected ${args[i]})`);
    }
  }
  const declarations = join(root, "src/data/collections.ts");
  const aliases = existsSync(declarations)
    ? (await import(pathToFileURL(declarations).href)).collections.map((definition) => compileCollection(definition).alias)
    : [];
  const streams = await loadAppStreams(root, aliases);
  if (!name) throw new Error(`name a Stream; declared: ${streams.map((stream) => stream.name).join(", ") || "(none)"}`);
  const definition = streams.find((stream) => stream.name === name);
  if (!definition) {
    throw new Error(`no Stream "${name}" in src/streams/index.ts; declared: ${streams.map((stream) => stream.name).join(", ") || "(none)"}`);
  }
  console.log(JSON.stringify(renderStream(definition, collections), null, 2));
} catch (error) {
  const code = error && typeof error === "object" && "code" in error && typeof error.code === "string" ? `${error.code}: ` : "";
  console.error(`[streams:render] ${code}${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
