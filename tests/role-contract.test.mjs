import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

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
      default_locale: "en-US",
      role_name_i18n: { "en-US": role_key, "zh-CN": role_key, "ja-JP": role_key },
      role_description_i18n: { "en-US": `${role_key} work`, "zh-CN": `${role_key} 工作` },
    }));
    if (missingName) delete entries[1].role_name_i18n["zh-CN"];
    if (legacyName) entries[1] = { role_key: entries[1].role_key, name: entries[1].role_key };
    if (partialDescription) delete entries[1].role_description_i18n["en-US"];
    if (noDefaultLocale) {
      entries[1].default_locale = "";
      delete entries[2].default_locale;
      entries[3].default_locale = null;
    }
    if (undeclaredOnly) {
      // An App that declares only zh-CN, with a role the platform exported in
      // the languages it has: none of them declared.
      const toml = readFileSync("artifact.toml", "utf8")
        .replace(/^supportedLocales = .*$/mu, 'supportedLocales = ["zh-CN"]')
        .replace(/^defaultLocale = .*$/mu, 'defaultLocale = "zh-CN"');
      writeFileSync(join(root, "artifact.toml"), toml);
      for (const entry of entries) {
        entry.role_name_i18n = { "zh-CN": entry.role_name_i18n["zh-CN"] };
        entry.role_description_i18n = { "zh-CN": entry.role_description_i18n["zh-CN"] };
      }
      entries[1].role_name_i18n = { "en-US": "Inspector" };
      entries[1].role_description_i18n = { "en-US": "Releases final inspections" };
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

for (const [option, message] of [
  ["missingMetadata", /Roles missing a ROLE_METADATA entry/],
  ["missingRegistration", /PERMISSION_MATRIX roles missing from roles.json/],
  ["invalidKey", /role_key must match/],
  ["missingName", /roles\[1\]\.role_name_i18n has no name for zh-CN/],
  ["legacyName", /roles\[1\]\.role_name_i18n must map locales/],
  ["partialDescription", /roles\[1\]\.role_description_i18n has no description for en-US/],
]) {
  test(`role contract still rejects ${option}`, () => {
    const result = runContract({ [option]: true });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, message);
  });
}
