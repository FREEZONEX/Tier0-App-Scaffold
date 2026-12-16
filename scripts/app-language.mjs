// App language declaration — maintenance (DO NOT modify).
//
// `[i18n]` in artifact.toml is the ONE place an App declares its languages:
//
//   [i18n]
//   supportedLocales = ["en-US", "zh-CN"]
//   defaultLocale = "en-US"
//
// The App reads it as `import APP_LANGUAGE from "#app-language"`
// (src/lib/app-chrome.ts). Under Vite (`vite dev`, `vite build`, the gallery)
// `appLanguage()` below inlines the values at build time. Under plain Node
// (tests, scripts) package.json "imports" maps `#app-language` to
// `app-language-node.mjs`, which reads the same file. The platform reads the
// same section to write `appLanguage` into the package's meta.json.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** artifact.toml at the App root, next to package.json. */
export const ARTIFACT_TOML = fileURLToPath(new URL("../artifact.toml", import.meta.url));

/**
 * A locale tag as the platform writes it: lowercase language, optional
 * title-case script, uppercase region (`en-US`, `zh-CN`, `zh-Hant-TW`).
 */
export const LOCALE_TAG = /^[a-z]{2,3}(?:-[A-Z][a-z]{3})?-[A-Z]{2}$/u;

const STRING = /^"((?:[^"\\]|\\.)*)"$/u;

function tomlString(raw, where) {
  const match = raw.trim().match(STRING);
  if (!match) throw new Error(`${where} must be a double-quoted string (got ${raw.trim()})`);
  return JSON.parse(`"${match[1]}"`);
}

function tomlStringArray(raw, where) {
  const body = raw.trim();
  if (!body.startsWith("[") || !body.endsWith("]")) {
    throw new Error(`${where} must be an array of strings such as ["en-US", "zh-CN"] (got ${body})`);
  }
  const inner = body.slice(1, -1).trim().replace(/,$/u, "");
  return inner ? inner.split(",").map((item) => tomlString(item, where)) : [];
}

/** Drops a `#` comment that is not inside a string. */
function stripComment(line) {
  let inString = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === "\\" && inString) i += 1;
    else if (char === '"') inString = !inString;
    else if (char === "#" && !inString) return line.slice(0, i);
  }
  return line;
}

/**
 * `{ supportedLocales, defaultLocale }` from the `[i18n]` table of an
 * artifact.toml source. Throws when the table is missing or invalid: an App
 * built from this scaffold always declares its languages.
 */
export function parseAppLanguage(source) {
  const lines = source.replaceAll("\r\n", "\n").split("\n");
  const start = lines.findIndex((line) => stripComment(line).trim() === "[i18n]");
  if (start === -1) {
    throw new Error(
      'artifact.toml has no [i18n] table. Declare the App languages there: supportedLocales = ["en-US", "zh-CN"] and defaultLocale = "en-US".',
    );
  }

  const values = {};
  let pending = null;
  for (const rawLine of lines.slice(start + 1)) {
    const line = stripComment(rawLine).trim();
    if (pending) {
      pending.raw += ` ${line}`;
      if (line.endsWith("]")) {
        values[pending.key] = pending.raw;
        pending = null;
      }
      continue;
    }
    if (!line) continue;
    if (line.startsWith("[")) break;
    const match = line.match(/^([A-Za-z0-9_-]+)\s*=\s*(.*)$/u);
    if (!match) throw new Error(`artifact.toml [i18n]: cannot read "${line}"`);
    const [, key, raw] = match;
    if (raw.startsWith("[") && !raw.endsWith("]")) pending = { key, raw };
    else values[key] = raw;
  }
  if (pending) throw new Error(`artifact.toml [i18n].${pending.key}: unterminated array`);

  const unknown = Object.keys(values).filter((key) => key !== "supportedLocales" && key !== "defaultLocale");
  if (unknown.length) {
    throw new Error(`artifact.toml [i18n] has unknown keys: ${unknown.join(", ")} (only supportedLocales and defaultLocale)`);
  }
  if (values.supportedLocales === undefined) throw new Error("artifact.toml [i18n].supportedLocales is missing");
  if (values.defaultLocale === undefined) throw new Error("artifact.toml [i18n].defaultLocale is missing");

  const supportedLocales = tomlStringArray(values.supportedLocales, "artifact.toml [i18n].supportedLocales");
  const defaultLocale = tomlString(values.defaultLocale, "artifact.toml [i18n].defaultLocale");

  if (supportedLocales.length === 0) {
    throw new Error("artifact.toml [i18n].supportedLocales must list at least one locale");
  }
  const badTags = [...supportedLocales, defaultLocale].filter((tag) => !LOCALE_TAG.test(tag));
  if (badTags.length) {
    throw new Error(
      `artifact.toml [i18n]: ${[...new Set(badTags)].map((tag) => JSON.stringify(tag)).join(", ")} is not a locale tag like "en-US" or "zh-CN" (language-REGION)`,
    );
  }
  const seen = new Set();
  for (const tag of supportedLocales) {
    if (seen.has(tag)) throw new Error(`artifact.toml [i18n].supportedLocales lists ${tag} twice`);
    seen.add(tag);
  }
  if (!seen.has(defaultLocale)) {
    throw new Error(`artifact.toml [i18n].defaultLocale ${defaultLocale} is not in supportedLocales`);
  }
  return { supportedLocales, defaultLocale };
}

/** The App language declaration from an artifact.toml file. */
export function readAppLanguage(path = ARTIFACT_TOML) {
  return parseAppLanguage(readFileSync(path, "utf8"));
}

const MODULE_ID = "#app-language";
const RESOLVED_ID = "\0tier0-app-language";

/**
 * Vite plugin: `#app-language` becomes the `[i18n]` values of artifact.toml,
 * inlined into the client and server bundles. Editing artifact.toml under
 * `vite dev` reloads the page.
 */
export function appLanguage() {
  return {
    name: "tier0-app-language",
    enforce: "pre",
    resolveId(source) {
      return source === MODULE_ID ? RESOLVED_ID : undefined;
    },
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      this.addWatchFile(ARTIFACT_TOML);
      return `export default ${JSON.stringify(readAppLanguage())};`;
    },
    configureServer(server) {
      server.watcher.add(ARTIFACT_TOML);
      server.watcher.on("change", (file) => {
        if (file !== ARTIFACT_TOML) return;
        for (const environment of Object.values(server.environments ?? {})) {
          const module = environment.moduleGraph?.getModuleById(RESOLVED_ID);
          if (module) environment.moduleGraph.invalidateModule(module);
        }
        server.ws.send({ type: "full-reload" });
      });
    },
  };
}
