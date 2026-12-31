// App Stream declarations — platform contract (DO NOT modify).
//
// An App's own Streams are declared in src/streams/<name>.ts and listed in
// src/streams/index.ts. The platform deploys them twice from the same
// declaration: the Builder agent deploys a draft Stream bound to the tables'
// draft faces, and every publish deploys a published Stream bound to their
// published faces. Declarations therefore never name a collection ID; they
// write `{{collection:<alias>}}` with an alias declared in
// src/data/collections.ts (any access) and the platform (or
// `npm run streams:render` for the draft Stream) substitutes the ID. A
// table declared `access: "read"` may only be read by a Stream: opening it
// with `access: "write"` is STREAM_WRITES_READ_COLLECTION.
//
// `npm run data:schema` prints these declarations for the platform, which
// renders them with the same rules as renderStream() below and compares
// digests computed with canonicalJson(). Test vectors shared with the
// platform live in tests/fixtures/stream-render/.
import { createHash } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";

export const STREAM_NAME_PATTERN = /^[a-z][a-z0-9_-]{0,62}$/;
export const PLACEHOLDER_PREFIX = "{{collection:";
const PLACEHOLDER = /\{\{collection:([A-Za-z][A-Za-z0-9_-]*)\}\}/g;
const ALLOWED_KEYS = new Set(["name", "description", "script", "extensions"]);
const SCRIPT_KEYS = new Set(["code", "timeoutMs"]);
const NUMERIC_ID = /^[0-9]{6,}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const QUOTED_LITERAL = /(["'`])((?:\\.|(?!\1)[^\\\n])*)\1/g;
const COLLECTION_ID_LITERAL = /\bcollectionId\s*:\s*(["'`])((?:\\.|(?!\1)[^\\\n])*)\1/g;
const PLACEHOLDER_ID = /\bcollectionId\s*:\s*(["'`])\{\{collection:([A-Za-z][A-Za-z0-9_-]*)\}\}\1/g;
const WRITE_ACCESS = /\baccess\s*:\s*(["'`])(?:write|readwrite)\1/;
/** A hard-coded Stream request code: the platform's codes differ between Preview and the deployed App. */
export const STREAM_CODE_LITERAL = /\bstream\.[0-9a-f]{32}\b/;

export class StreamDeclarationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "StreamDeclarationError";
    this.code = code;
  }
}

function isPlainObject(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isCollectionIdShape(value) {
  return NUMERIC_ID.test(value) || UUID.test(value);
}

/** Every string value (not key) in a JSON value, with its JSON path. */
function* strings(value, path) {
  if (typeof value === "string") {
    yield [path, value];
  } else if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) yield* strings(value[i], `${path}[${i}]`);
  } else if (isPlainObject(value)) {
    for (const [key, item] of Object.entries(value)) yield* strings(item, `${path}.${key}`);
  }
}

function assertJson(value, path, problems) {
  if (value === null || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) problems.push(`${path} must be a finite number`);
    return;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      if (!(i in value) || value[i] === undefined) problems.push(`${path}[${i}] must be JSON (no holes or undefined)`);
      else assertJson(value[i], `${path}[${i}]`, problems);
    }
    return;
  }
  if (isPlainObject(value)) {
    for (const [key, item] of Object.entries(value)) {
      if (item !== undefined) assertJson(item, `${path}.${key}`, problems);
    }
    return;
  }
  problems.push(`${path} must be JSON (got ${typeof value})`);
}

/** The aliases a declaration references through placeholders, as written. */
function placeholderAliases(value) {
  const found = [];
  for (const [, text] of strings(value, "$")) {
    for (const match of text.matchAll(PLACEHOLDER)) found.push(match[1]);
  }
  return found;
}

/** The `{ ... }` object literal around `index`, in code whose placeholders are masked. */
function enclosingObject(masked, index) {
  let start = -1;
  for (let i = index - 1, depth = 0; i >= 0; i -= 1) {
    if (masked[i] === "}") depth += 1;
    else if (masked[i] === "{") {
      if (depth === 0) {
        start = i;
        break;
      }
      depth -= 1;
    }
  }
  if (start < 0) return "";
  for (let i = start + 1, depth = 0; i < masked.length; i += 1) {
    if (masked[i] === "{") depth += 1;
    else if (masked[i] === "}") {
      if (depth === 0) return masked.slice(start, i + 1);
      depth -= 1;
    }
  }
  return masked.slice(start);
}

/** Read-declared aliases that script.code opens with `access: "write"` (e.g. `api.uns.use({ collectionId, access })`). */
function writesToReadCollections(code, readAliases) {
  if (readAliases.size === 0) return [];
  const masked = code.replace(PLACEHOLDER, (whole) => "x".repeat(whole.length));
  const problems = [];
  for (const match of code.matchAll(PLACEHOLDER_ID)) {
    if (!readAliases.has(match[2].toLowerCase())) continue;
    if (WRITE_ACCESS.test(enclosingObject(masked, match.index))) {
      problems.push(`script.code: {{collection:${match[2]}}} is declared access: "read" in src/data/collections.ts; a Stream may only read it (access: "read")`);
    }
  }
  return problems;
}

/**
 * The JSON definition the platform deploys: `{name, description?, script, extensions?}`
 * with placeholders as written. Throws StreamDeclarationError when the declaration
 * cannot be deployed as an App Stream: STREAM_WRITES_READ_COLLECTION when it only
 * writes a table declared `access: "read"` (`options.readAliases`), otherwise
 * STREAM_DECLARATION_INVALID.
 */
export function streamDefinition(declaration, collectionAliases, options = {}) {
  const label = isPlainObject(declaration) && typeof declaration.name === "string" ? declaration.name : "(unnamed)";
  if (!isPlainObject(declaration)) {
    throw new StreamDeclarationError("STREAM_DECLARATION_INVALID", "A Stream declaration must be a plain object from defineStream().");
  }
  const problems = [];
  const writes = [];
  for (const key of Object.keys(declaration)) {
    if (key === "sources" || key === "sourceBindings") {
      problems.push(`${key} is not allowed: App Streams do not bind a Source (device data is collected by workspace Streams)`);
    } else if (!ALLOWED_KEYS.has(key)) {
      problems.push(`unknown field "${key}" (allowed: name, description, script, extensions)`);
    }
  }
  if (typeof declaration.name !== "string" || !STREAM_NAME_PATTERN.test(declaration.name)) {
    problems.push(`name must match ${STREAM_NAME_PATTERN}`);
  }
  if (declaration.description !== undefined && typeof declaration.description !== "string") {
    problems.push("description must be a string");
  }
  const script = declaration.script;
  if (!isPlainObject(script)) {
    problems.push("script must be { code, timeoutMs }");
  } else {
    for (const key of Object.keys(script)) {
      if (!SCRIPT_KEYS.has(key)) problems.push(`script.${key} is not allowed (script is { code, timeoutMs })`);
    }
    if (typeof script.code !== "string" || script.code.trim() === "") problems.push("script.code must be the Stream program source");
    if (!Number.isSafeInteger(script.timeoutMs) || script.timeoutMs < 1 || script.timeoutMs > 30000) {
      problems.push("script.timeoutMs must be an integer from 1 to 30000");
    }
  }
  if (declaration.extensions !== undefined && !isPlainObject(declaration.extensions)) {
    problems.push("extensions must be a plain object");
  }
  const definition = {
    name: declaration.name,
    ...(declaration.description === undefined ? {} : { description: declaration.description }),
    script: isPlainObject(script) ? { code: script.code, timeoutMs: script.timeoutMs } : script,
    ...(declaration.extensions === undefined ? {} : { extensions: declaration.extensions }),
  };
  if (problems.length === 0) assertJson(definition, "$", problems);

  if (problems.length === 0) {
    const declared = new Map(collectionAliases.map((alias) => [alias.toLowerCase(), alias]));
    for (const [path, text] of strings(definition, "$")) {
      const withoutPlaceholders = text.replace(PLACEHOLDER, "");
      if (withoutPlaceholders.includes(PLACEHOLDER_PREFIX)) {
        problems.push(`${path}: malformed placeholder; write {{collection:<alias>}} with a declared alias`);
      }
      for (const match of text.matchAll(PLACEHOLDER)) {
        if (!declared.has(match[1].toLowerCase())) {
          problems.push(`${path}: {{collection:${match[1]}}} names no collection in src/data/collections.ts`);
        }
      }
      if (isCollectionIdShape(text)) {
        problems.push(`${path}: looks like a collection ID; reference collections only as {{collection:<alias>}}`);
      }
      if (STREAM_CODE_LITERAL.test(text)) {
        problems.push(`${path}: contains a Stream request code; codes differ between Preview and the deployed App`);
      }
    }
    if (typeof definition.script.code === "string") {
      for (const match of definition.script.code.matchAll(QUOTED_LITERAL)) {
        if (isCollectionIdShape(match[2])) {
          problems.push(`script.code: the literal ${match[0]} looks like a collection ID; use {{collection:<alias>}}`);
        }
      }
      for (const match of definition.script.code.matchAll(COLLECTION_ID_LITERAL)) {
        if (!/^\{\{collection:[A-Za-z][A-Za-z0-9_-]*\}\}$/.test(match[2])) {
          problems.push(`script.code: collectionId ${match[1]}${match[2]}${match[1]} must be a {{collection:<alias>}} placeholder`);
        }
      }
      const readAliases = new Set((options.readAliases ?? []).map((alias) => alias.toLowerCase()));
      writes.push(...writesToReadCollections(definition.script.code, readAliases));
    }
  }
  if (problems.length > 0) {
    throw new StreamDeclarationError(
      "STREAM_DECLARATION_INVALID",
      `Stream "${label}": ${[...problems, ...writes].join("; ")}`,
    );
  }
  if (writes.length > 0) {
    throw new StreamDeclarationError("STREAM_WRITES_READ_COLLECTION", `Stream "${label}": ${writes.join("; ")}`);
  }
  return definition;
}

/** Referenced collection aliases, spelled as declared in collections.ts, deduplicated and sorted. */
export function referencedAliases(definition, collectionAliases) {
  const declared = new Map(collectionAliases.map((alias) => [alias.toLowerCase(), alias]));
  const found = new Set(placeholderAliases(definition).map((alias) => declared.get(alias.toLowerCase()) ?? alias));
  return [...found].sort();
}

/**
 * Canonical JSON: object keys sorted by UTF-16 code units, no whitespace,
 * numbers and strings exactly as JSON.stringify writes them. Arrays keep
 * their order; undefined object members are omitted.
 */
export function canonicalJson(value) {
  if (value === null || typeof value === "boolean" || typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("canonicalJson: non-finite number");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  if (isPlainObject(value)) {
    const keys = Object.keys(value).filter((key) => value[key] !== undefined).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(",")}}`;
  }
  throw new TypeError(`canonicalJson: unsupported ${typeof value}`);
}

export function streamDigest(definition) {
  return createHash("sha256").update(canonicalJson(definition), "utf8").digest("hex");
}

/**
 * Collection IDs by alias from an ensure result (the whole tier0 response
 * `{data: {results}}`, or `{results}`), a dataAppContext result (the whole
 * response `{data: {collections}}`, or `{collections}`), an array of
 * `{alias, collectionId}`, or a plain `{alias: collectionId}` map. Entries
 * without a collection ID (e.g. an unbound read declaration) are skipped.
 */
export function collectionIdsFrom(input) {
  let entries = input;
  if (isPlainObject(entries) && isPlainObject(entries.data)) entries = entries.data;
  if (isPlainObject(entries) && Array.isArray(entries.results)) entries = entries.results;
  if (isPlainObject(entries) && Array.isArray(entries.collections)) entries = entries.collections;
  const ids = new Map();
  if (Array.isArray(entries)) {
    for (const entry of entries) {
      if (isPlainObject(entry) && typeof entry.alias === "string" && typeof entry.collectionId === "string" && entry.collectionId) {
        ids.set(entry.alias.toLowerCase(), entry.collectionId);
      }
    }
  } else if (isPlainObject(entries)) {
    for (const [alias, id] of Object.entries(entries)) {
      if (typeof id === "string" && id) ids.set(alias.toLowerCase(), id);
    }
  } else {
    throw new TypeError("collections must be an ensure result, a list of {alias, collectionId} or an {alias: id} map");
  }
  return ids;
}

function renderValue(value, ids) {
  if (typeof value === "string") {
    return value.replace(PLACEHOLDER, (whole, alias) => ids.get(alias.toLowerCase()) ?? whole);
  }
  if (Array.isArray(value)) return value.map((item) => renderValue(item, ids));
  if (isPlainObject(value)) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, renderValue(item, ids)]));
  }
  return value;
}

/**
 * Replace every `{{collection:<alias>}}` in string values (object keys stay
 * as written; aliases match case-insensitively). Any `{{collection:` left
 * afterwards is STREAM_COLLECTION_ALIAS_UNKNOWN.
 */
export function renderStream(definition, collectionIds) {
  const ids = collectionIds instanceof Map ? collectionIds : collectionIdsFrom(collectionIds);
  const rendered = renderValue(definition, ids);
  for (const [path, text] of strings(rendered, "$")) {
    if (text.includes(PLACEHOLDER_PREFIX)) {
      throw new StreamDeclarationError(
        "STREAM_COLLECTION_ALIAS_UNKNOWN",
        `${path}: no collection ID for ${text.slice(text.indexOf(PLACEHOLDER_PREFIX)).split("}}")[0]}}}`,
      );
    }
  }
  return rendered;
}

/**
 * Load src/streams/index.ts of the App at `root` (`options.readAliases`: the
 * aliases declared `access: "read"`). Returns [] when the App has
 * no src/streams/ (older Apps: the platform leaves their Streams alone).
 * Every src/streams/<name>.ts must default-export a declaration named <name>
 * that index.ts lists; names are unique.
 */
export async function loadAppStreams(root, collectionAliases, options = {}) {
  const directory = join(root, "src/streams");
  if (!existsSync(directory)) return [];
  const indexPath = join(directory, "index.ts");
  if (!existsSync(indexPath)) {
    throw new StreamDeclarationError("STREAM_DECLARATION_INVALID", "src/streams/ needs an index.ts that exports `streams`.");
  }
  const { streams } = await import(pathToFileURL(indexPath).href);
  if (!Array.isArray(streams)) {
    throw new StreamDeclarationError("STREAM_DECLARATION_INVALID", "src/streams/index.ts must export `streams` as an array of declarations.");
  }
  const seen = new Set();
  const definitions = streams.map((declaration) => {
    const definition = streamDefinition(declaration, collectionAliases, options);
    if (seen.has(definition.name)) {
      throw new StreamDeclarationError("STREAM_DECLARATION_INVALID", `Stream "${definition.name}" is declared twice.`);
    }
    seen.add(definition.name);
    return definition;
  });
  for (const file of readdirSync(directory).filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)).sort()) {
    if (file === "index.ts") continue;
    const name = basename(file).replace(/\.tsx?$/, "");
    const module = await import(pathToFileURL(join(directory, file)).href);
    const declaration = module.default;
    if (!isPlainObject(declaration) || declaration.name !== name) {
      throw new StreamDeclarationError(
        "STREAM_DECLARATION_INVALID",
        `src/streams/${file} must default-export defineStream({ name: "${name}", ... }).`,
      );
    }
    if (!streams.includes(declaration)) {
      throw new StreamDeclarationError(
        "STREAM_DECLARATION_INVALID",
        `src/streams/${file} is not listed in src/streams/index.ts \`streams\`.`,
      );
    }
  }
  return definitions.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

/** The `streams` section of `npm run data:schema`. */
export function streamManifest(definitions, collectionAliases) {
  return definitions.map((definition) => ({
    name: definition.name,
    definition,
    collectionAliases: referencedAliases(definition, collectionAliases),
    digest: streamDigest(definition),
  }));
}
