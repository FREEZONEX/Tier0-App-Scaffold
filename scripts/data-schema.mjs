// Prints the App's data and Stream declarations for the platform and the worker.
//
//   npm run data:schema                 → {"version":3,"collections":[...],"streams":[...]}
//   npm run data:schema -- --seeds      → the same plus "seeds": {"<alias>": [seed documents]}
//   npm run data:schema -- work_orders  → one item ({alias, recordSchema, indexes}),
//                                          the base of an appCollectionsSchemaReplace body
//
// `collections` is exactly what the App's runtime bootstrap sends to
// appCollectionsEnsure (version 3: a read declaration carries
// `access: "read"`, a readwrite one has no `access`), so a worker can pass it
// to the tier0 MCP (`tier0_execute`) with `dryRun: true` before changing a
// declaration.
// `streams` lists src/streams/ (see scripts/app-streams-contract.mjs):
// each definition keeps its {{collection:<alias>}} placeholders, with the
// aliases it references and the sha256 of its canonical JSON. Publishing
// reads this output from a snapshot of the App; resetting draft data reads
// `seeds` (always `[]` for a read declaration). Exits 1 when a declaration
// cannot be stored or deployed.
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { compileCollection } from "@tier0/sdk-v2/data";
import { assertCollectionDirectory } from "./collection-directory-contract.mjs";
import { loadAppStreams, streamManifest } from "./app-streams-contract.mjs";

const root = process.cwd();
const args = process.argv.slice(2);
const flags = new Set(args.filter((arg) => arg.startsWith("--")));
const positional = args.filter((arg) => !arg.startsWith("--"));
const unknown = [...flags].filter((flag) => flag !== "--seeds");

try {
  if (unknown.length > 0 || positional.length > 1) {
    throw new Error(`usage: npm run data:schema [-- --seeds | -- <alias>] (got ${args.join(" ")})`);
  }
  const alias = positional[0];
  if (alias && flags.has("--seeds")) {
    throw new Error("--seeds applies to the full output, not to one collection");
  }
  const { collections } = await import(pathToFileURL(join(root, "src/data/collections.ts")).href);
  const payload = collections.map((definition) => compileCollection(definition));
  if (alias) {
    const item = payload.find((entry) => entry.alias.toLowerCase() === alias.toLowerCase());
    if (!item) {
      console.error(`[data:schema] no collection "${alias}"; declared: ${payload.map((entry) => entry.alias).join(", ") || "(none)"}`);
      process.exit(1);
    }
    // schema:replace 只更新结构，不接受或更改集合目录。
    const { directoryPath: _directoryPath, name: _name, ...schemaChange } = item;
    console.log(JSON.stringify(schemaChange, null, 2));
  } else {
    collections.forEach((definition, index) => assertCollectionDirectory(definition, payload[index]));
    const aliases = payload.map((entry) => entry.alias);
    const readAliases = payload.filter((entry) => entry.access === "read").map((entry) => entry.alias);
    const streams = streamManifest(await loadAppStreams(root, aliases, { readAliases }), aliases);
    const output = { version: 3, collections: payload, streams };
    if (flags.has("--seeds")) {
      output.seeds = Object.fromEntries(collections.map((definition) => [definition.alias, [...(definition.seed ?? [])]]));
    }
    console.log(JSON.stringify(output, null, 2));
  }
} catch (error) {
  const code = error && typeof error === "object" && "code" in error && typeof error.code === "string" && /^[A-Z_]+$/.test(error.code) ? `${error.code}: ` : "";
  console.error(`[data:schema] ${code}${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
