import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { LOCALE_TAG, readAppLanguage } from "../../scripts/app-language.mjs";

// Role contracts (issue #55): the scaffold reserves no role names and grants
// nothing implicitly. Every role — "admin" included, if the business defines
// one — is an ordinary business role that must travel the full chain:
// PERMISSION_MATRIX -> ROLE_METADATA (entry route) -> roles.json (names and
// descriptions in every App language) -> platform registration.

describe("no preset or reserved roles", () => {
  it("reserves no built-in role and no implicit grant", () => {
    for (const file of ["src/lib/permissions.ts", "src/lib/auth.ts", "src/start.ts"]) {
      const source = readFileSync(join(process.cwd(), file), "utf8");
      assert.doesNotMatch(
        source,
        /ADMIN_ROLE/,
        `${file} reintroduces a reserved built-in role. The scaffold must not reserve role names or grant a fallback role — define business roles in PERMISSION_MATRIX and register them via roles.json.`,
      );
    }
  });

  it("does not ship a template role.json file", () => {
    assert.equal(
      existsSync(join(process.cwd(), "role.json")),
      false,
      "Role definitions must come from src/lib/permissions.ts and roles.json, not a root role.json file.",
    );
  });
});

function permissionMatrixKeys(source) {
  const block = source.match(/PERMISSION_MATRIX[^=]*=\s*\{([\s\S]*?)\n?\};/);
  if (!block) return null;

  const keys = [];
  for (const line of block[1].split("\n")) {
    const match = line.match(/^\s*(?:"([^"]+)"|([\p{L}\p{N}_]+))\s*:/u);
    if (!match) continue;
    keys.push(match[1] ?? match[2]);
  }
  return keys;
}

function roleMetadataKeys(source) {
  const block = source.match(/ROLE_METADATA\s*=\s*\{([\s\S]*?)\n?\}\s*as const/);
  if (!block) return null;

  const keys = [];
  for (const line of block[1].split("\n")) {
    const match = line.match(/^\s{2}(?:"([^"]+)"|([\p{L}\p{N}_]+))\s*:\s*\{/u);
    if (!match) continue;
    keys.push(match[1] ?? match[2]);
  }
  return keys;
}

// roles.json as the platform reads it on import/fork: agent-platform
// parseRolesJSON (uns-swe apps/agent-platform/internal/service/
// business_role_package.go) takes `role_key` (or the legacy `key` when
// `role_key` is blank), `default_locale` (empty for historical roles the
// workspace has no default language for), and the per-locale maps
// `role_name_i18n` / `role_description_i18n`, all trimmed.
function platformRoles() {
  const { roles } = JSON.parse(readFileSync(join(process.cwd(), "roles.json"), "utf8"));
  const text = (value) => (typeof value === "string" ? value.trim() : "");
  return roles.map((role, index) => ({
    index,
    roleKey: text(role.role_key) || text(role.key),
    defaultLocale: typeof role.default_locale === "string" ? role.default_locale.trim() : role.default_locale,
    names: role.role_name_i18n,
    descriptions: role.role_description_i18n,
  }));
}

const isTextMap = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value) &&
  Object.values(value).every((text) => typeof text === "string");
const filled = (map, locale) => typeof map?.[locale] === "string" && map[locale].trim() !== "";

/**
 * The declared locales `texts` lacks once it has text in at least one of
 * them; none when it has no text in any declared locale.
 */
function missingLocales(texts, supportedLocales) {
  const missing = supportedLocales.filter((locale) => !filled(texts, locale));
  return missing.length < supportedLocales.length ? missing : [];
}

/**
 * What is wrong with the role texts of roles.json for the App's declared
 * languages: `default_locale` is a locale tag, or empty / absent for a
 * historical role the platform exports without one; `role_name_i18n` has a name
 * for every supported locale; `role_description_i18n`, once any supported
 * locale is filled, covers the same locales. Languages the App does not
 * declare are kept (a reused workspace role brings them). A role with no text
 * in any declared locale but some in others passes as it is: the platform
 * exports such a role with all its languages rather than none.
 */
function roleTextProblems(roles, supportedLocales) {
  const problems = [];
  for (const role of roles) {
    const at = `roles[${role.index}]`;
    const noDefault = role.defaultLocale === undefined || role.defaultLocale === null || role.defaultLocale === "";
    if (!noDefault && (typeof role.defaultLocale !== "string" || !LOCALE_TAG.test(role.defaultLocale))) {
      problems.push(`${at}.default_locale must be empty or a locale tag such as "${supportedLocales[0]}" (got ${JSON.stringify(role.defaultLocale)})`);
    }
    if (!isTextMap(role.names)) {
      problems.push(`${at}.role_name_i18n must map locales to names, e.g. {"${supportedLocales[0]}": "…"} (not \`name\` / \`display_name\`)`);
    } else {
      const named = Object.keys(role.names).some((locale) => filled(role.names, locale));
      const missing = named ? missingLocales(role.names, supportedLocales) : supportedLocales;
      if (missing.length) problems.push(`${at}.role_name_i18n has no name for ${missing.join(", ")}`);
    }
    if (role.descriptions === undefined) continue;
    if (!isTextMap(role.descriptions)) {
      problems.push(`${at}.role_description_i18n must map locales to descriptions`);
      continue;
    }
    const missing = missingLocales(role.descriptions, supportedLocales);
    if (missing.length) problems.push(`${at}.role_description_i18n has no description for ${missing.join(", ")}`);
  }
  return problems;
}

describe("role definition sync", () => {
  it("parses matrix and metadata keys (self-check)", () => {
    assert.deepEqual(
      permissionMatrixKeys(
        `const PERMISSION_MATRIX: Record<string, Action[]> = {\n  老板: [...ACTIONS],\n  test_role_a: [],\n};`,
      ),
      ["老板", "test_role_a"],
    );
    assert.deepEqual(
      permissionMatrixKeys(`const PERMISSION_MATRIX: Record<string, Action[]> = {\n};`),
      [],
    );
    assert.deepEqual(
      roleMetadataKeys(
        `const ROLE_METADATA = {\n  老板: {\n    defaultRoute: "/",\n  },\n} as const satisfies X;`,
      ),
      ["老板"],
    );
    assert.deepEqual(roleMetadataKeys(`const ROLE_METADATA = {\n} as const satisfies X;`), []);
  });

  it("keeps PERMISSION_MATRIX, ROLE_METADATA, and roles.json in sync", () => {
    const matrixKeys = permissionMatrixKeys(
      readFileSync(join(process.cwd(), "src/lib/permissions.ts"), "utf8"),
    );
    const metadataKeys = roleMetadataKeys(
      readFileSync(join(process.cwd(), "src/lib/role-metadata.ts"), "utf8"),
    );
    const platformKeys = platformRoles().map((role) => role.roleKey);

    assert.ok(matrixKeys !== null, "PERMISSION_MATRIX block not found in permissions.ts");
    assert.ok(metadataKeys !== null, "ROLE_METADATA block not found in role-metadata.ts");

    // Every matrix role needs metadata (defaultRoute); the silent
    // getRoleMetadata fallback otherwise hides the omission.
    const missingMetadata = matrixKeys.filter(
      (key) => !metadataKeys.includes(key),
    );
    assert.deepEqual(
      missingMetadata,
      [],
      `Roles missing a ROLE_METADATA entry: ${missingMetadata.join(", ")}`,
    );

    // A roles.json role absent from PERMISSION_MATRIX is NOT a build failure.
    // The gateway injects it as an authoritative Tier0 runtime role, so it
    // ENTERS the app and resolves to zero permissions via can() until the
    // permission plane defines it — see docs/role-registration.md
    // ("Zero permissions is entry, not access") and src/start.ts. The platform
    // also *regenerates* roles.json from its DB on export, so such roles appear
    // with no source edit at all; hard-failing here would break deploys for a
    // state the runtime deliberately supports. Surface it as a non-blocking
    // advisory instead so the drift is still visible without gating the build.
    const rolesAwaitingPermissions = platformKeys.filter(
      (key) => !matrixKeys.includes(key),
    );
    if (rolesAwaitingPermissions.length > 0) {
      console.warn(
        `[role-sync] roles.json roles not yet in PERMISSION_MATRIX (enter with zero permissions): ${rolesAwaitingPermissions.join(", ")}`,
      );
    }

    // A matrix role absent from roles.json is unreachable: the platform can
    // only assign registered roles. No role is exempt from registration.
    const unreachableRoles = matrixKeys.filter(
      (key) => !platformKeys.includes(key),
    );
    assert.deepEqual(
      unreachableRoles,
      [],
      `PERMISSION_MATRIX roles missing from roles.json (platform cannot assign them; register every role, no exceptions): ${unreachableRoles.join(", ")}`,
    );
  });

  it("role_key values satisfy the platform key format", () => {
    // Platform-side SyncAppRoles validates ^[a-z]+(_[a-z]+)*$ (lowercase
    // letters + single underscores; digits/hyphens/uppercase rejected).
    // A non-conforming key deploys fine locally but the platform refuses to
    // register it — and refuses the whole roles.json on import. Catch it here.
    const PLATFORM_ROLE_KEY = /^[a-z]+(?:_[a-z]+)*$/u;
    const badKeys = platformRoles()
      .filter((role) => !PLATFORM_ROLE_KEY.test(role.roleKey))
      .map((role) => `roles[${role.index}].role_key ${JSON.stringify(role.roleKey)}`);
    assert.deepEqual(
      badKeys,
      [],
      `role_key must match ^[a-z]+(_[a-z]+)*$ (platform rejects them otherwise): ${badKeys.join(", ")}`,
    );
  });

  it("checks role texts against the declared languages (self-check)", () => {
    const role = (fields) => ({ index: 0, roleKey: "inspector", defaultLocale: "zh-CN", ...fields });
    const locales = ["en-US", "zh-CN"];
    const names = { "zh-CN": "质检员", "en-US": "Inspector" };
    assert.deepEqual(roleTextProblems([role({ names: { ...names, "ja-JP": "検査員" } })], locales), [], "extra languages are kept");
    assert.deepEqual(roleTextProblems([role({ names, descriptions: { "zh-CN": " ", "en-US": "" } })], locales), [], "no description at all");
    assert.deepEqual(roleTextProblems([role({ names: { "zh-CN": "质检员", "en-US": " " } })], locales), [
      "roles[0].role_name_i18n has no name for en-US",
    ]);
    assert.deepEqual(roleTextProblems([role({ names, descriptions: { "zh-CN": "终检" } })], locales), [
      "roles[0].role_description_i18n has no description for en-US",
    ]);
    assert.match(roleTextProblems([role({ names: undefined })], locales)[0], /role_name_i18n must map locales/);
    assert.deepEqual(roleTextProblems([role({ names: {} })], locales), ["roles[0].role_name_i18n has no name for en-US, zh-CN"]);
    assert.deepEqual(
      roleTextProblems([role({ names: { "ja-JP": "検査員" }, descriptions: { "ja-JP": "最終検査" } })], locales),
      [],
      "no text in any declared locale: kept as exported, in every language",
    );
    assert.deepEqual(roleTextProblems([role({ names: { "zh-CN": "质检员", "ja-JP": "検査員" } })], locales), [
      "roles[0].role_name_i18n has no name for en-US",
    ], "one declared locale filled: all of them");
    assert.deepEqual(roleTextProblems([role({ names, descriptions: { "ja-JP": "最終検査" } })], locales), [], "description only outside the declared locales");
    assert.match(roleTextProblems([role({ names, defaultLocale: "en" })], locales)[0], /default_locale must be empty or a locale tag/);
    assert.match(roleTextProblems([role({ names, defaultLocale: 1 })], locales)[0], /default_locale must be empty or a locale tag/);
    for (const defaultLocale of ["", null, undefined]) {
      assert.deepEqual(roleTextProblems([role({ names, defaultLocale })], locales), [], `historical role, default_locale ${JSON.stringify(defaultLocale)}`);
    }
  });

  it("every role has a name in every App language", () => {
    // The App languages are artifact.toml [i18n] supportedLocales. The
    // platform checks each role against the same declaration, and the App
    // shows `role_name_i18n` in its current language.
    const { supportedLocales } = readAppLanguage(join(process.cwd(), "artifact.toml"));
    const problems = roleTextProblems(platformRoles(), supportedLocales);
    assert.deepEqual(
      problems,
      [],
      `roles.json role texts are incomplete for artifact.toml [i18n] supportedLocales (${supportedLocales.join(", ")}):\n${problems.join("\n")}`,
    );
  });
});
