import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { readAppLanguage } from "../scripts/app-language.mjs";

// The fixture roles are written in the languages this App declares, read from
// the same artifact.toml the contract runs against, so the contract cases hold
// whatever [i18n] the App settles on.
const { supportedLocales, defaultLocale } = readAppLanguage("artifact.toml");
const textsIn = (locales, text) => Object.fromEntries(locales.map(locale => [locale, text(locale)]));
// The declared language a negative case leaves out.
const unnamedLocale = supportedLocales.at(-1);
const undescribedLocale = supportedLocales[0];
// A language the App does not declare, for a role the platform exported in
// other languages only.
const undeclaredLocale = ["ja-JP", "de-DE", "fr-FR", "ko-KR", "es-ES"].find(locale => !supportedLocales.includes(locale));

function runContract({ count = 4, missingMetadata = false, missingRegistration = false, invalidKey = false, missingName = false, legacyName = false, partialDescription = false, noDefaultLocale = false, undeclaredOnly = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), "scaffold-role-contract-"));
  try {
    mkdirSync(join(root, "src/lib"), { recursive: true });
    mkdirSync(join(root, "scripts"), { recursive: true });
    for (const file of ["src/lib/permissions.test.mjs", "src/lib/auth.ts", "src/start.ts", "scripts/app-language.mjs", "artifact.toml"]) {
      writeFileSync(join(root, file), readFileSync(file));
    }
    const roles = Array.from({ length: count }, (_, i) => `role_${String.fromCharCode(97 + i)}`);
    if (invalidKey) roles[0] = "role2";
    writeFileSync(join(root, "src/lib/permissions.ts"), `const PERMISSION_MATRIX = {\n${roles.map(key => `  ${key}: [],`).join("\n")}\n};`);
    writeFileSync(join(root, "src/lib/role-metadata.ts"), `const ROLE_METADATA = {\n${roles.slice(missingMetadata ? 1 : 0).map(key => `  ${key}: {\n  },`).join("\n")}\n} as const;`);
    const entries = roles.slice(missingRegistration ? 1 : 0).map(role_key => ({
      role_key,
      default_locale: defaultLocale,
      role_name_i18n: textsIn(supportedLocales, locale => `${role_key} (${locale})`),
      role_description_i18n: textsIn(supportedLocales, locale => `${role_key} work (${locale})`),
    }));
    // With a single declared language this leaves the role with no name at all.
    if (missingName) delete entries[1].role_name_i18n[unnamedLocale];
    if (legacyName) entries[1] = { role_key: entries[1].role_key, name: entries[1].role_key };
    if (partialDescription) delete entries[1].role_description_i18n[undescribedLocale];
    if (noDefaultLocale) {
      entries[1].default_locale = "";
      delete entries[2].default_locale;
      entries[3].default_locale = null;
    }
    if (undeclaredOnly) {
      // A role the platform exported in the languages it has: none of them
      // declared by this App.
      entries[1].role_name_i18n = { [undeclaredLocale]: "Inspector" };
      entries[1].role_description_i18n = { [undeclaredLocale]: "Releases final inspections" };
    }
    writeFileSync(join(root, "roles.json"), JSON.stringify({ roles: entries }));
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    return spawnSync(process.execPath, ["--test", "src/lib/permissions.test.mjs"], { cwd: root, encoding: "utf8", env });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("valid role models above three pass the real contract", () => {
  for (const count of [4, 8]) {
    const result = runContract({ count });
    assert.equal(result.status, 0, result.stdout + result.stderr);
  }
});

test("historical roles without a default_locale pass the real contract", () => {
  const result = runContract({ noDefaultLocale: true });
  assert.equal(result.status, 0, result.stdout + result.stderr);
});

test("a role with names only outside the declared languages passes the real contract", () => {
  const result = runContract({ undeclaredOnly: true });
  assert.equal(result.status, 0, result.stdout + result.stderr);
});

for (const [option, message, skip] of [
  ["missingMetadata", /Roles missing a ROLE_METADATA entry/],
  ["missingRegistration", /PERMISSION_MATRIX roles missing from roles.json/],
  ["invalidKey", /role_key must match/],
  ["missingName", new RegExp(`roles\\[1\\]\\.role_name_i18n has no name for ${unnamedLocale}\\b`)],
  ["legacyName", /roles\[1\]\.role_name_i18n must map locales/],
  // With one declared language a description is either there or not; a
  // partial one needs a second language.
  [
    "partialDescription",
    new RegExp(`roles\\[1\\]\\.role_description_i18n has no description for ${undescribedLocale}\\b`),
    supportedLocales.length < 2 && `artifact.toml declares one language (${supportedLocales[0]}), so no description can be partial`,
  ],
]) {
  test(`role contract still rejects ${option}`, { skip }, () => {
    const result = runContract({ [option]: true });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, message);
  });
}
