import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  INJECTED_LOCATION_PATTERN,
  SHIPPED_SOURCES,
  SOURCE_ATTRIBUTE,
  injectSourceLocations,
  sourceLocations,
} from "../scripts/source-locations.mjs";

// Preview source locations (Tier0-Frontend#3620): what `vite dev` writes on
// App JSX so a picked Preview element leads the agent to its source line.
const root = "/work/app";
const inject = (code, path = "src/routes/orders.tsx") => injectSourceLocations(code, join(root, path), root)?.code ?? null;
/** 1-based line:column of the n-th occurrence of `needle`, the way an editor shows it. */
function positionOf(code, needle, nth = 0) {
  let offset = -1;
  for (let i = 0; i <= nth; i++) offset = code.indexOf(needle, offset + 1);
  assert.ok(offset >= 0, needle);
  const before = code.slice(0, offset).split("\n");
  return `${before.length}:${before.at(-1).length + 1}`;
}
const values = (code) => [...code.matchAll(/data-tier0-src=\{"([^"]*)"\}/g)].map((match) => match[1]);

test("native elements and component elements are both tagged with path:line:column", () => {
  const code = [
    'import { Button } from "@/components/ui";',
    "export function Orders() {",
    "  return (",
    '    <section className="p-4">',
    "      <Button onClick={save}>Save</Button>",
    "      <Tabs.Root><motion.div /></Tabs.Root>",
    "    </section>",
    "  );",
    "}",
  ].join("\n");
  assert.deepEqual(values(inject(code)), [
    `src/routes/orders.tsx:${positionOf(code, "<section")}`,
    `src/routes/orders.tsx:${positionOf(code, "<Button")}`,
    `src/routes/orders.tsx:${positionOf(code, "<Tabs.Root>")}`,
    `src/routes/orders.tsx:${positionOf(code, "<motion.div")}`,
  ]);
  assert.deepEqual(values(inject(code)), [
    "src/routes/orders.tsx:4:5",
    "src/routes/orders.tsx:5:7",
    "src/routes/orders.tsx:6:7",
    "src/routes/orders.tsx:6:18",
  ]);
});

test("the location goes after every other attribute, so the innermost App code wins over spread props", () => {
  assert.equal(
    inject("const Card = (props) => <div className=\"card\" {...props}>x</div>;"),
    'const Card = (props) => <div className="card" {...props} data-tier0-src={"src/routes/orders.tsx:1:25"}>x</div>;',
  );
});

test("self-closing, multi-line and generic elements stay valid JSX", () => {
  const code = 'const a = <Select<string>\n  options={opts}\n  value="x"\n/>;\nconst b = <br/>;\nconst c = <input disabled />;\n';
  const out = inject(code);
  assert.equal(
    out,
    'const a = <Select<string>\n  options={opts}\n  value="x"\n data-tier0-src={"src/routes/orders.tsx:1:11"}/>;\n' +
      'const b = <br data-tier0-src={"src/routes/orders.tsx:5:11"}/>;\n' +
      'const c = <input disabled  data-tier0-src={"src/routes/orders.tsx:6:11"}/>;\n',
  );
});

test("Fragments and elements that already carry the attribute are left alone, and a second pass adds nothing", () => {
  const code = [
    "const a = <Fragment><i /></Fragment>;",
    "const b = <React.Fragment key={k}><b /></React.Fragment>;",
    "const c = <><u /></>;",
    'const d = <p data-tier0-src="kept">x</p>;',
  ].join("\n");
  const once = inject(code);
  assert.deepEqual(values(once), ["src/routes/orders.tsx:1:21", "src/routes/orders.tsx:2:35", "src/routes/orders.tsx:3:13"]);
  assert.match(once, /<Fragment>/);
  assert.match(once, /<React\.Fragment key=\{k\}>/);
  assert.match(once, /<p data-tier0-src="kept">/);
  assert.equal(inject(once), null, "already tagged");
});

test("shipped components, the root document and files outside src/ are not tagged", () => {
  const code = "export const X = () => <div />;";
  for (const entry of SHIPPED_SOURCES) {
    const path = entry.endsWith("/") ? `${entry}some/file.tsx` : entry;
    assert.equal(inject(code, path), null, path);
  }
  assert.equal(inject(code, "scripts/tool.tsx"), null);
  assert.equal(inject(code, "gallery/preview.tsx"), null);
  // App code next to the shipped directories is still tagged.
  for (const path of ["src/components/orders/order-table.tsx", "src/components/ui-extra/x.tsx", "src/components/MyShell.tsx", "src/routes/_app.tsx"]) {
    assert.deepEqual(values(inject(code, path)), [`${path}:1:24`], path);
  }
});

test("the shipped list covers the component library and the root document", () => {
  assert.deepEqual([...SHIPPED_SOURCES].sort(), [
    "src/components/Shell.tsx",
    "src/components/TemplatePreviewPlaceholder.tsx",
    "src/components/actions/",
    "src/components/ai/",
    "src/components/charts/",
    "src/components/client-only.tsx",
    "src/components/data/",
    "src/components/editors/",
    "src/components/forms/",
    "src/components/kit/",
    "src/components/layouts/",
    "src/components/overlays/",
    "src/components/toaster.tsx",
    "src/components/ui/",
    "src/routes/__root.tsx",
  ]);
  assert.equal(inject("export const R = () => <html><body /></html>;", "src/routes/__root.tsx"), null);
});

test("every shipped entry exists in the template", () => {
  for (const entry of SHIPPED_SOURCES) assert.ok(existsSync(join(process.cwd(), entry)), entry);
});

test("paths are relative to the project root with / separators, TanStack route names included", () => {
  const code = "export const X = () => <h1>x</h1>;";
  for (const path of ["src/routes/orders.$id.tsx", "src/routes/(auth)/login.tsx", "src/routes/script[.]js.tsx", "src/routes/a&b.jsx"]) {
    assert.deepEqual(values(inject(code, path)), [`${path}:1:24`], path);
  }
});

test("columns count UTF-16 code units, like editors, past Chinese text and emoji", () => {
  const code = 'const t = "名称，中文";\nconst X = () => <div>泵站 🚀 <span title="中文">x</span></div>;\n';
  assert.deepEqual(values(inject(code)), ["src/routes/orders.tsx:2:17", "src/routes/orders.tsx:2:28"]);
  assert.deepEqual(values(inject(code)), [`src/routes/orders.tsx:${positionOf(code, "<div")}`, `src/routes/orders.tsx:${positionOf(code, "<span")}`]);
});

test("a file without JSX is returned unchanged, and the sourcemap keeps every line", () => {
  assert.equal(inject("export const n = 1;\n"), null);
  const result = injectSourceLocations("const a = 1;\nconst X = () => <div>x</div>;\n", join(root, "src/routes/x.tsx"), root);
  assert.equal(result.code.split("\n").length, 3);
  assert.deepEqual(result.map.sources, [join(root, "src/routes/x.tsx")]);
  assert.ok(result.map.mappings.split(";").length >= 2);
});

test("the plugin only runs under vite dev, before route splitting", () => {
  const plugin = sourceLocations();
  assert.equal(plugin.apply, "serve", "never in vite build");
  assert.equal(plugin.enforce, "pre");
  const config = readFileSync(join(process.cwd(), "vite.config.ts"), "utf8");
  const plugins = config.slice(config.indexOf("plugins: ["));
  assert.ok(plugins.indexOf("    sourceLocations(),") >= 0, "registered in vite.config.ts");
  assert.ok(plugins.indexOf("    sourceLocations(),") < plugins.indexOf("    tanstackStart({"), "before tanstackStart()");
  assert.doesNotMatch(readFileSync(join(process.cwd(), "gallery/vite.config.ts"), "utf8"), /sourceLocations/);
});

test("the attribute name matches the helper shipped components forward with", () => {
  const helper = readFileSync(join(process.cwd(), "src/lib/source-location.ts"), "utf8");
  assert.match(helper, new RegExp(`export const SOURCE_ATTRIBUTE = "${SOURCE_ATTRIBUTE}";`));
});

test("the build check pattern finds injected values in compiled output, not the bare attribute name", () => {
  for (const compiled of [
    '"data-tier0-src":"src/routes/orders.tsx:12:7"',
    '"data-tier0-src": "src/routes/orders.$id.tsx:3:5"',
    "'data-tier0-src':'src/a.tsx:1:1'",
    '<div data-tier0-src="src/routes/index.tsx:42:7">',
    'data-tier0-src={"src/routes/index.tsx:42:7"}',
  ]) {
    assert.match(compiled, INJECTED_LOCATION_PATTERN, compiled);
  }
  for (const helperOutput of [
    'const SOURCE_ATTRIBUTE="data-tier0-src";',
    'function sourceProps(e){const t=e["data-tier0-src"];return typeof t=="string"?{"data-tier0-src":t}:{}}',
    '"data-tier0-src":t',
  ]) {
    assert.doesNotMatch(helperOutput, INJECTED_LOCATION_PATTERN, helperOutput);
  }
});

test("the build check reports output files with injected locations and passes the helper", async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { findInjectedLocations } = await import("../scripts/source-location-build-check.mjs");
  const dist = mkdtempSync(join(tmpdir(), "source-location-build-"));
  try {
    mkdirSync(join(dist, "client/assets"), { recursive: true });
    mkdirSync(join(dist, "server"), { recursive: true });
    writeFileSync(join(dist, "client/assets/helper.js"), 'function s(e){const t=e["data-tier0-src"];return typeof t=="string"?{"data-tier0-src":t}:{}}');
    writeFileSync(join(dist, "server/page.mjs"), 'jsx("div",{"data-tier0-src":"src/routes/orders.tsx:4:5",children:"x"})');
    const found = findInjectedLocations([join(dist, "client"), join(dist, "server")]);
    assert.deepEqual(found.map(({ file }) => file), [join(dist, "server/page.mjs")]);
  } finally {
    rmSync(dist, { recursive: true, force: true });
  }
});
