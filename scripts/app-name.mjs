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

function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * `{ name, nameI18n }` from a meta.json source: the trimmed default-language
 * name and the non-empty names by locale tag. Anything that is not a JSON
 * object, and any value that is not a string, counts as no name.
 */
export function parsePlatformAppName(source) {
  let meta;
  try {
    meta = JSON.parse(source);
  } catch {
    return NO_NAME;
  }
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return NO_NAME;
  const names = meta.name_i18n && typeof meta.name_i18n === "object" && !Array.isArray(meta.name_i18n) ? meta.name_i18n : {};
  const nameI18n = {};
  for (const [locale, value] of Object.entries(names)) {
    if (text(value)) nameI18n[locale] = text(value);
  }
  return { name: text(meta.name), nameI18n };
}

/** The platform's App name from a meta.json file; no name when the file is absent. */
export function readPlatformAppName(path = META_JSON) {
  let source;
  try {
    source = readFileSync(path, "utf8");
  } catch {
    return NO_NAME;
  }
  return parsePlatformAppName(source);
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
