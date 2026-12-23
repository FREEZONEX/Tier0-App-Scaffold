// App name from the platform — maintenance (DO NOT modify).
//
// The platform keeps the App's name in every language it declares. When it
// publishes or exports the App it writes them into `meta.json` at the package
// root, next to package.json, and the build reads them from there:
//
//   {
//     "name": "巡检台",
//     "name_i18n": { "zh-CN": "巡检台", "en-US": "Inspection Desk" },
//     ...
//   }
//
// `name_i18n` holds only the declared languages (artifact.toml [i18n]
// supportedLocales) that have a name; `name` is the name in the default
// language. The App reads them as `import PLATFORM_APP_NAME from "#app-name"`
// (src/lib/app-chrome.ts). Under Vite `appName()` below inlines them at build
// time; under plain Node package.json "imports" maps `#app-name` to
// `app-name-node.mjs`, which reads the same file.
//
// The source tree has no meta.json (the platform strips it from the App's
// Git and replaces it in every package), so Builder Preview and local runs
// read no name and the App shows APP_NAME.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** meta.json at the App root, next to package.json. */
export const META_JSON = fileURLToPath(new URL("../meta.json", import.meta.url));

const NO_NAME = Object.freeze({ name: "", nameI18n: Object.freeze({}) });

function isObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * `{ name, nameI18n }` from a meta.json source: the trimmed default-language
 * name and the non-blank names by locale tag. `name` and `name_i18n` may be
 * absent (an App without names, an undeclared App). Throws when the file the
 * platform wrote is not what it promises: not JSON, not an object, `name` not
 * a string, `name_i18n` not an object of strings.
 */
export function parsePlatformAppName(source, where = "meta.json") {
  let meta;
  try {
    meta = JSON.parse(source);
  } catch (error) {
    throw new Error(`${where} is not valid JSON: ${error.message}`);
  }
  if (!isObject(meta)) throw new Error(`${where} must be a JSON object (got ${JSON.stringify(meta)})`);
  if (meta.name !== undefined && typeof meta.name !== "string") {
    throw new Error(`${where}: name must be a string (got ${JSON.stringify(meta.name)})`);
  }
  if (meta.name_i18n !== undefined && !isObject(meta.name_i18n)) {
    throw new Error(`${where}: name_i18n must be an object of names by locale (got ${JSON.stringify(meta.name_i18n)})`);
  }
  const nameI18n = {};
  for (const [locale, value] of Object.entries(meta.name_i18n ?? {})) {
    if (typeof value !== "string") {
      throw new Error(`${where}: name_i18n.${locale} must be a string (got ${JSON.stringify(value)})`);
    }
    if (value.trim()) nameI18n[locale] = value.trim();
  }
  return { name: (meta.name ?? "").trim(), nameI18n };
}

/**
 * The platform's App name from a meta.json file. No file is the normal case
 * outside a package (Builder Preview, local runs): no name. A file that is
 * there but wrong fails the build (`parsePlatformAppName`).
 */
export function readPlatformAppName(path = META_JSON) {
  let source;
  try {
    source = readFileSync(path, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") return NO_NAME;
    throw error;
  }
  return parsePlatformAppName(source, path);
}

const MODULE_ID = "#app-name";
const RESOLVED_ID = "\0tier0-app-name";

/** Vite plugin: `#app-name` becomes the platform's App name from meta.json, inlined at build time. */
export function appName() {
  return {
    name: "tier0-app-name",
    enforce: "pre",
    resolveId(source) {
      return source === MODULE_ID ? RESOLVED_ID : undefined;
    },
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      return `export default ${JSON.stringify(readPlatformAppName())};`;
    },
  };
}
