import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { afterEach, test } from "node:test";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import {
  APP_DEFAULT_LOCALE,
  APP_NAME,
  APP_SUPPORTED_LOCALES,
  UI_COPY,
  appNameFor,
  defineCopy,
  matchLocale,
  pickAppName,
  resolveAppLocale,
  translate,
} from "../src/lib/app-chrome";
import { copyTableProblems } from "../src/lib/copy-table";
import { LocaleProvider, UiText, followAppNameTitle, useAppName, useCopy, useLocale } from "../src/lib/locale";
import { pickRoleText } from "../src/lib/role-metadata";
import { parseAppLanguage, readAppLanguage } from "../scripts/app-language.mjs";
import { META_JSON, parsePlatformAppName, readPlatformAppName } from "../scripts/app-name.mjs";

/** A copy table with one `title` per declared locale, whatever the App declares. */
function titleCopy() {
  return defineCopy(Object.fromEntries(APP_SUPPORTED_LOCALES.map((locale) => [locale, { title: `title in ${locale}` }])));
}

// The platform page runtime, as the front door installs it (2.2.0 has
// getPlatformLanguage); tests set what the host page has sent.
const RUNTIME_KEY = Symbol.for("tier0.page-runtime.v1");
afterEach(() => {
  delete (globalThis as Record<symbol, unknown>)[RUNTIME_KEY];
});
function runtimeWithLanguage(language: string | undefined) {
  (globalThis as Record<symbol, unknown>)[RUNTIME_KEY] = Object.freeze({
    version: "2.2.0",
    appId: "a",
    policy: "visible",
    getState: () => "running",
    getSleepAt: () => null,
    on: () => () => undefined,
    reportAuthError: () => undefined,
    keepAwake: () => undefined,
    getPlatformLanguage: () => language,
  });
}

test("the App languages come from artifact.toml [i18n]", () => {
  const declared = readAppLanguage();
  assert.deepEqual([...APP_SUPPORTED_LOCALES], declared.supportedLocales);
  assert.equal(APP_DEFAULT_LOCALE, declared.defaultLocale);
  assert.ok(APP_SUPPORTED_LOCALES.includes(APP_DEFAULT_LOCALE), "the default locale is a supported one");
  assert.equal(resolveAppLocale(undefined), APP_DEFAULT_LOCALE, "top-level page, older runtime or host, not sent yet");
  for (const locale of APP_SUPPORTED_LOCALES) assert.equal(resolveAppLocale(locale.toLowerCase()), locale);
});

test("reads and validates the [i18n] table", () => {
  const toml = (body: string) => `[deployment]\ndeploymentTarget = "autoscale"\n\n[i18n]\n${body}\n\n[[services]]\nname = "web"\n`;
  assert.deepEqual(parseAppLanguage(toml('supportedLocales = ["en-US", "zh-CN"] # comment\ndefaultLocale = "zh-CN"')), {
    supportedLocales: ["en-US", "zh-CN"],
    defaultLocale: "zh-CN",
  });
  assert.deepEqual(parseAppLanguage(toml('supportedLocales = [\n  "ja-JP",\n  "en-US",\n]\ndefaultLocale = "ja-JP"')).supportedLocales, ["ja-JP", "en-US"]);
  for (const [body, message] of [
    ['defaultLocale = "en-US"', /supportedLocales is missing/],
    ['supportedLocales = ["en-US"]', /defaultLocale is missing/],
    ['supportedLocales = []\ndefaultLocale = "en-US"', /at least one locale/],
    ['supportedLocales = ["en", "zh-CN"]\ndefaultLocale = "zh-CN"', /"en" is not a locale tag/],
    ['supportedLocales = ["en-US", "zh-cn"]\ndefaultLocale = "en-US"', /"zh-cn" is not a locale tag/],
    ['supportedLocales = ["en-US", "en-US"]\ndefaultLocale = "en-US"', /lists en-US twice/],
    ['supportedLocales = ["en-US"]\ndefaultLocale = "zh-CN"', /defaultLocale zh-CN is not in supportedLocales/],
    ['supportedLocales = ["en-US"]\ndefaultLocale = "en-US"\nfollowPlatformLanguage = false', /unknown keys: followPlatformLanguage/],
  ] as const) {
    assert.throws(() => parseAppLanguage(toml(body)), message, body);
  }
  assert.throws(() => parseAppLanguage('[deployment]\ndeploymentTarget = "autoscale"\n'), /no \[i18n\] table/);
});

test("maps platform language tags to supported App locales, else the default", () => {
  const supported = ["en-US", "zh-CN"];
  const match = (language: string | undefined) => matchLocale(language, supported, "en-US");
  assert.equal(match("zh-cn"), "zh-CN");
  assert.equal(match("ZH-CN"), "zh-CN");
  assert.equal(match("zh-tw"), "zh-CN", "same primary language");
  assert.equal(match("en"), "en-US", "a bare language picks its regional locale");
  assert.equal(match("en-gb"), "en-US");
  for (const unsupported of ["ja", "ko", "th", "ru"]) assert.equal(match(unsupported), "en-US", unsupported);
  assert.equal(match(undefined), "en-US");
  assert.equal(matchLocale("en-US", ["zh-CN"], "zh-CN"), "zh-CN", "an App declaring one language always shows it");
});

test("translate fills placeholders and leaves unknown ones visible", () => {
  const copy = {
    "en-US": { min: "At least {count} characters", plain: "Name" },
    "zh-CN": { min: "至少 {count} 个字符", plain: "名称" },
  };
  assert.equal(translate(copy, "en-US", "min", { count: 3 }), "At least 3 characters");
  assert.equal(translate(copy, "zh-CN", "min", { count: 3 }), "至少 3 个字符");
  assert.equal(translate(copy, "zh-CN", "min"), "至少 {count} 个字符");
  assert.equal(translate(copy, "en-US", "plain", { count: 3 }), "Name");
});

test("defineCopy requires a column for every declared locale with the same keys", () => {
  const locales = ["en-US", "zh-CN"];
  assert.deepEqual(copyTableProblems({ "en-US": { a: "A" }, "zh-CN": { a: "甲" }, "ja-JP": { a: "ア" } }, locales), [], "an undeclared extra column is allowed");
  assert.deepEqual(copyTableProblems({ "en-US": { a: "A" } }, locales), [
    "no column for zh-CN (declared in artifact.toml [i18n] supportedLocales)",
  ]);
  assert.deepEqual(copyTableProblems({ "en-US": { a: "A", b: "B" }, "zh-CN": { a: "甲" } }, locales), ["zh-CN is missing b"]);
  assert.doesNotThrow(() => titleCopy());
  assert.throws(() => defineCopy({ "xx-XX": { title: "x" } }), /defineCopy \(keys title…\): no column for/);
});

test("role names and descriptions follow the current locale, then the role default", () => {
  const names = { "zh-CN": "质检员", "en-US": "Quality Inspector", "ja-JP": " " };
  assert.equal(pickRoleText(names, "en-US", "zh-CN"), "Quality Inspector", "current locale");
  assert.equal(pickRoleText(names, "ja-JP", "zh-CN"), "质检员", "blank counts as missing: the role default");
  assert.equal(pickRoleText(names, "th-TH", "fr-FR"), "Quality Inspector", "no default text: en-US");
  assert.equal(pickRoleText({ "zh-CN": "质检员", "de-DE": "Prüfer" }, "th-TH", "fr-FR"), "Prüfer", "else the first by locale tag");
  assert.equal(pickRoleText(names, "th-TH", ""), "Quality Inspector", "historical role without default_locale: en-US");
  assert.equal(pickRoleText({ "zh-CN": "质检员", "de-DE": "Prüfer", "": "x" }, "th-TH", ""), "Prüfer", "then the first by locale tag");
  assert.equal(pickRoleText({}, "en-US", "zh-CN"), "");
  assert.equal(pickRoleText(undefined, "en-US", "zh-CN"), "", "no description");
});

test("every UI label exists in every supported locale", () => {
  const keys = Object.keys(UI_COPY[APP_DEFAULT_LOCALE]).sort();
  for (const locale of APP_SUPPORTED_LOCALES) {
    assert.deepEqual(Object.keys(UI_COPY[locale]).sort(), keys, locale);
    for (const key of keys) assert.ok((UI_COPY[locale] as Record<string, string>)[key], `${locale}.${key}`);
  }
});

test("the server and the first client render use the default locale, whatever the platform sent", () => {
  const copy = titleCopy();
  function Page() {
    const t = useCopy(copy);
    return createElement("p", { "data-locale": useLocale() }, t("title"), " ", createElement(UiText, { id: "save" }));
  }
  const expected = `<p data-locale="${APP_DEFAULT_LOCALE}">${translate(copy, APP_DEFAULT_LOCALE, "title")} ${translate(UI_COPY, APP_DEFAULT_LOCALE, "save")}</p>`;
  for (const sent of [undefined, "zh-cn", "en"]) {
    runtimeWithLanguage(sent);
    const html = renderToString(createElement(LocaleProvider, null, createElement(Page)));
    assert.equal(html.replace(/<!-- -->/g, ""), expected, String(sent));
  }
});

// Switching language must keep unsaved input: only the provider's value
// changes. These are the ways to lose it that the scaffold rules out.
test("switching language never remounts, reloads or re-navigates", () => {
  const source = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
  const locale = source("src/lib/locale.tsx");
  const root = source("src/routes/__root.tsx");
  assert.match(locale, /useSyncExternalStore\(onPlatformLanguage, platformLocale, firstScreenLocale\)/);
  assert.match(locale, /document\.documentElement\.lang = locale/);
  for (const [name, text] of [["locale.tsx", locale], ["__root.tsx", root]] as const) {
    assert.doesNotMatch(text, /key=\{[^}]*locale/i, `${name}: no element keyed on the locale`);
    assert.doesNotMatch(text, /location\.reload|router\.invalidate|navigate\(/, `${name}: no reload or navigation`);
  }
  assert.match(root, /<html lang=\{APP_DEFAULT_LOCALE\}/, "<html lang> renders the first-screen locale only");
  assert.match(root, /<LocaleProvider>\s*<Outlet \/>/, "one provider around the whole app, in the root document");
});

test("the App name comes from the platform's meta.json, then APP_NAME", () => {
  const platform = { name: "巡检台", nameI18n: { "zh-CN": "巡检台", "en-US": "Inspection Desk" } };
  assert.equal(pickAppName(platform, "en-US", "zh-CN"), "Inspection Desk", "current locale");
  assert.equal(pickAppName(platform, "ja-JP", "zh-CN"), "巡检台", "missing locale: the default locale");
  assert.equal(pickAppName({ name: "Old Name", nameI18n: {} }, "en-US", "zh-CN"), "Old Name", "no names by locale: the scalar name");
  assert.equal(pickAppName({ name: "", nameI18n: {} }, "en-US", "zh-CN"), APP_NAME, "no platform name: APP_NAME");

  // The source tree has no meta.json: the platform strips it from Git and writes it into packages.
  assert.equal(existsSync(META_JSON), false, "the template ships without meta.json");
  for (const locale of APP_SUPPORTED_LOCALES) assert.equal(appNameFor(locale), APP_NAME);
  runtimeWithLanguage(undefined);
  function Brand() {
    return createElement("strong", null, useAppName());
  }
  assert.equal(renderToString(createElement(LocaleProvider, null, createElement(Brand))), `<strong>${APP_NAME}</strong>`);
});

test("reads the App name from meta.json and fails on a malformed file", () => {
  assert.deepEqual(
    parsePlatformAppName(
      JSON.stringify({
        name: " 巡检台 ",
        name_i18n: { "zh-CN": "巡检台", "en-US": " Inspection Desk ", "ja-JP": " " },
        appLanguage: { supportedLocales: ["zh-CN", "en-US"], defaultLocale: "zh-CN" },
      }),
    ),
    { name: "巡检台", nameI18n: { "zh-CN": "巡检台", "en-US": "Inspection Desk" } },
    "blank names count as missing",
  );
  assert.deepEqual(parsePlatformAppName(JSON.stringify({ name: "Old Name" })), { name: "Old Name", nameI18n: {} }, "undeclared App");
  assert.deepEqual(parsePlatformAppName("{}"), { name: "", nameI18n: {} }, "no names");
  for (const [source, message] of [
    ["", /meta\.json is not valid JSON/],
    ["{", /meta\.json is not valid JSON/],
    ["[]", /meta\.json must be a JSON object/],
    ["null", /meta\.json must be a JSON object/],
    [JSON.stringify({ name: 1 }), /meta\.json: name must be a string \(got 1\)/],
    [JSON.stringify({ name_i18n: ["x"] }), /meta\.json: name_i18n must be an object/],
    [JSON.stringify({ name_i18n: "x" }), /meta\.json: name_i18n must be an object/],
    [JSON.stringify({ name_i18n: { "en-US": "A", "ko-KR": 3 } }), /meta\.json: name_i18n\.ko-KR must be a string \(got 3\)/],
    [JSON.stringify({ name_i18n: { "en-US": null } }), /meta\.json: name_i18n\.en-US must be a string \(got null\)/],
  ] as const) {
    assert.throws(() => parsePlatformAppName(source), message, source);
  }
  const dir = mkdtempSync(join(tmpdir(), "app-name-"));
  const file = join(dir, "meta.json");
  try {
    assert.deepEqual(readPlatformAppName(file), { name: "", nameI18n: {} }, "no meta.json: no name");
    writeFileSync(file, JSON.stringify({ name: "A", name_i18n: { "en-US": "A" } }));
    assert.deepEqual(readPlatformAppName(file), { name: "A", nameI18n: { "en-US": "A" } });
    writeFileSync(file, "{ broken");
    assert.throws(() => readPlatformAppName(file), (error: Error) => error.message.startsWith(`${file} is not valid JSON`));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the tab title follows the language while it is the App name", () => {
  const globals = globalThis as Record<string, unknown>;
  const saved = { document: globals.document, MutationObserver: globals.MutationObserver };
  let notify = () => undefined as void;
  let observing = false;
  globals.document = { title: "", head: {} };
  globals.MutationObserver = class {
    constructor(callback: () => void) {
      notify = callback;
    }
    observe() {
      observing = true;
    }
    disconnect() {
      observing = false;
    }
  };
  const doc = globals.document as { title: string };
  const nameFor = (locale: string) => `name in ${locale}`;
  try {
    const locale = APP_SUPPORTED_LOCALES.find((tag) => tag !== APP_DEFAULT_LOCALE) ?? APP_DEFAULT_LOCALE;
    doc.title = nameFor(APP_DEFAULT_LOCALE);
    const stop = followAppNameTitle(locale, nameFor);
    assert.equal(doc.title, nameFor(locale), "the server's default-language name");
    assert.ok(observing);
    doc.title = "Order 42";
    notify();
    assert.equal(doc.title, "Order 42", "a page's own title stays");
    doc.title = nameFor(APP_DEFAULT_LOCALE);
    notify();
    assert.equal(doc.title, nameFor(locale), "the router wrote the default name again");
    doc.title = nameFor("xx-XX");
    notify();
    assert.equal(doc.title, nameFor("xx-XX"), "only names in the supported locales count");
    stop();
    assert.equal(observing, false);
  } finally {
    globals.document = saved.document;
    globals.MutationObserver = saved.MutationObserver;
  }
});

test("names and titles come from the App name, never the APP_NAME constant directly", () => {
  const source = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
  assert.match(source("src/routes/__root.tsx"), /\{ title: appNameFor\(APP_DEFAULT_LOCALE\) \}/);
  for (const path of [
    "src/routes/__root.tsx",
    "src/components/Shell.tsx",
    "src/components/layouts/workspace-header.tsx",
    "src/components/layouts/task-layout.tsx",
    "src/components/layouts/MonitorLayout.tsx",
  ]) {
    assert.doesNotMatch(source(path), /\bAPP_NAME\b/, path);
  }
});
