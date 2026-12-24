import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, it } from "node:test";
import ts from "typescript";
import { readAppLanguage } from "../../scripts/app-language.mjs";
// Not from app-chrome.ts: loading that throws on the first incomplete table.
import { copyTableProblems } from "./copy-table.ts";

// App languages (Tier0-App-Scaffold#186): artifact.toml [i18n] declares them
// and every copy table must cover them. TypeScript cannot know the declared
// languages, so this build-time check stands where the type check used to.

function walkFiles(root) {
  return readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = join(root, entry.name);
    if (entry.isDirectory()) return walkFiles(fullPath);
    return entry.isFile() && /\.(tsx|ts)$/.test(entry.name) ? [fullPath] : [];
  });
}

describe("copy tables cover the App languages", () => {
  it("finds the copy tables in source (self-check)", () => {
    const tables = defineCopyTables(
      "x.tsx",
      'const copy = defineCopy({\n  "en-US": { title: "Orders", "a-b": "x" },\n  "zh-CN": { title: "工单" },\n});\nconst dynamic = defineCopy(Object.fromEntries([]));',
    );
    assert.deepEqual(tables, [
      { where: "x.tsx:1", columns: { "en-US": { title: "", "a-b": "" }, "zh-CN": { title: "" } } },
    ]);
  });

  it("writes every copy table in every App language", () => {
    // TypeScript cannot know the languages artifact.toml [i18n] declares, so
    // this is where a copy table missing one fails before deploy (defineCopy
    // throws the same at runtime). Tables built at runtime are checked there.
    const { supportedLocales } = readAppLanguage(join(process.cwd(), "artifact.toml"));
    const offenders = walkFiles(join(process.cwd(), "src"))
      .filter((file) => !/\.(test|spec)\.tsx?$/.test(file) && !file.endsWith(".d.ts"))
      .flatMap((file) => defineCopyTables(toPosixPath(relative(process.cwd(), file)), readFileSync(file, "utf8")))
      .flatMap(({ where, columns }) => copyTableProblems(columns, supportedLocales).map((problem) => `${where}: ${problem}`));
    assert.deepEqual(
      offenders,
      [],
      `Copy tables must have a column for each artifact.toml [i18n] supportedLocales locale (${supportedLocales.join(", ")}) with the same keys:\n${offenders.join("\n")}`,
    );
  });
 });

function toPosixPath(filePath) {
  return filePath.replaceAll("\\", "/");
}

/** `defineCopy({...})` tables written as object literals: locale -> key -> "". */
function defineCopyTables(fileName, source) {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, fileName.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const literalName = (name) =>
    ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name) ? name.text : null;
  const objectKeys = (node) => {
    if (!ts.isObjectLiteralExpression(node)) return null;
    const keys = {};
    for (const property of node.properties) {
      const name = (ts.isPropertyAssignment(property) || ts.isShorthandPropertyAssignment(property)) && literalName(property.name);
      if (name === null || name === false) return null;
      keys[name] = property;
    }
    return keys;
  };
  const tables = [];
  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "defineCopy" && node.arguments[0]) {
      const localeColumns = objectKeys(node.arguments[0]);
      const columns = {};
      let literal = Boolean(localeColumns);
      for (const [locale, property] of Object.entries(localeColumns ?? {})) {
        const keys = ts.isPropertyAssignment(property) ? objectKeys(property.initializer) : null;
        if (!keys) literal = false;
        else columns[locale] = Object.fromEntries(Object.keys(keys).map((key) => [key, ""]));
      }
      if (literal) {
        const { line } = file.getLineAndCharacterOfPosition(node.getStart(file));
        tables.push({ where: `${fileName}:${line + 1}`, columns });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return tables;
}
