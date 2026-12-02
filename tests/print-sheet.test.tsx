import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { create } from "qrcode";
import { renderToStaticMarkup } from "react-dom/server";
import { PRINT_CSS, PrintSheet, qrPath, type PrintPage } from "../src/components/kit/ui/print-sheet";

const devices: PrintPage[] = ["QA-A001", "QA-A002", "QA-A003"].map((code, index) => ({
  title: "设备标签",
  qrValue: code,
  header: [
    { label: "设备编号", value: code },
    { label: "设备名称", value: `测试泵${index + 1}号` },
  ],
  detail: null,
}));

function count(html: string, pattern: RegExp): number {
  return html.match(new RegExp(pattern.source, "g"))?.length ?? 0;
}

test("print rules: A4 with 12 mm margins, one page per record, nothing else of the page", () => {
  const print = /@media print \{([\s\S]*)\}\s*$/.exec(PRINT_CSS.trim())?.[1] ?? "";
  assert.match(print, /@page \{ size: A4; margin: 12mm; \}/);
  assert.match(print, /body > \*:not\(\[data-tier0-print-root\]\) \{ display: none !important; \}/);
  assert.match(print, /\[data-tier0-print-root\] \{ display: block !important;/);
  assert.match(print, /\[data-tier0-print-page\] \{ break-after: page; page-break-after: always; \}/);
  assert.match(print, /\[data-tier0-print-page\]:last-child \{ break-after: auto; page-break-after: auto; \}/);
});

test("PrintSheet ships the print rules and renders one page per record", () => {
  const html = renderToStaticMarkup(<PrintSheet pages={devices} layout="LABEL" />);
  assert.ok(html.includes("<style>"), "the sheet carries its own print rules");
  assert.ok(html.includes("@page { size: A4; margin: 12mm; }"));
  assert.equal(count(html, /data-tier0-print-page=""/), devices.length);
  for (const device of devices) {
    assert.ok(html.includes(`<dd class="min-w-0 break-all">${device.header[0].value}</dd>`), device.header[0].value);
  }
  // The print copy is mounted under <body> on the client, never in server markup.
  assert.ok(!html.includes("data-tier0-print-root=\"\""));
});

test("QR codes are part of the first render: nothing to wait for before printing", () => {
  // renderToStaticMarkup runs no effects and awaits nothing: what it returns is
  // what the sheet holds at the moment it mounts.
  const html = renderToStaticMarkup(<PrintSheet pages={devices} layout="LABEL" />);
  const paths = [...html.matchAll(/<svg role="img" aria-label="二维码"[^>]*><path d="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(paths.length, devices.length, "one QR code per label");
  assert.deepEqual(paths, devices.map((device) => qrPath(device.qrValue!).path), "each label carries its own code");
  assert.ok(!html.includes("<img"), "no image to load");
});

test("the QR path draws exactly the symbol of the value, inside a one-module quiet zone", () => {
  for (const value of ["QA-A001", "https://example.com/devices/QA-A001?x=1", "设备-泵-001"]) {
    const { size, data } = create(value).modules;
    const drawn = qrPath(value);
    assert.equal(drawn.size, size + 2);
    const grid = new Uint8Array(size * size);
    for (const [, x, y, width] of drawn.path.matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g)) {
      for (let col = Number(x) - 1; col < Number(x) - 1 + Number(width); col++) grid[(Number(y) - 1) * size + col] += 1;
    }
    assert.deepEqual([...grid], [...data], value);
  }
});

test("PrintSheet without preview only prints", () => {
  const html = renderToStaticMarkup(<PrintSheet pages={devices} layout="LABEL" preview={false} />);
  assert.ok(html.includes("@page { size: A4; margin: 12mm; }"));
  assert.equal(count(html, /data-tier0-print-page=""/), 0);
});

test("CARD pages render the field grid and the detail table", () => {
  const page: PrintPage = {
    title: "巡检单",
    qrValue: null,
    header: [
      { label: "单号", value: "XJ-001" },
      { label: "设备", value: "QA-A001" },
      { label: "巡检人", value: "张三" },
    ],
    detail: { columns: ["项目", "结果"], rows: [["外观", "正常"], ["振动", "偏高"]] },
  };
  const html = renderToStaticMarkup(<PrintSheet pages={[page]} layout="CARD" />);
  assert.equal(count(html, /data-tier0-print-page=""/), 1);
  assert.equal(count(html, /aria-label="二维码"/), 0, "no QR code without a value");
  assert.ok(html.includes("<h2"));
  assert.ok(html.includes(">XJ-001<"));
  assert.ok(html.includes(">巡检人<"));
  assert.equal(count(html, /<th[ >]/), 3, "序号 + two detail columns");
  assert.ok(html.includes(">偏高<"));
});

test("PrintDialog prints through PrintSheet and keeps no print rules of its own", () => {
  const dialog = readFileSync("src/components/kit/meta/print-dialog.tsx", "utf8");
  assert.match(dialog, /const loadPrintSheet = \(\) => import\("@\/components\/kit\/ui\/print-sheet"\);/);
  assert.match(dialog, /<PrintSheet pages=\{pages\} layout=\{previewTemplate\.layout\}/);
  assert.match(dialog, /onClick=\{\(\) => window\.print\(\)\}/);
  // The 打印 button and the sheet share one Suspense boundary: no button before the sheet.
  assert.match(dialog, /<Suspense fallback=\{null\}>[\s\S]*window\.print\(\)[\s\S]*<PrintSheet [\s\S]*<\/Suspense>/);
  // The render request also loads the sheet, so the preview opens with it.
  assert.match(dialog, /await Promise\.all\(\[\s*api\.sendJson[\s\S]*loadPrintSheet\(\),\s*\]\)/);
  assert.ok(!dialog.includes("@page"), "the paper rule lives in PrintSheet only");
  assert.ok(!dialog.includes("data-tier0-print-root"));
});

/** Modules reached from `entry` through static (non-type) imports and re-exports. */
function staticImports(entry: string): Set<string> {
  const seen = new Set<string>();
  const resolve = (from: string, spec: string): string | null => {
    const base = spec.startsWith("@/") ? join("src", spec.slice(2)) : spec.startsWith(".") ? join(dirname(from), spec) : null;
    if (!base) return spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0];
    for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
      if (/\.tsx?$/.test(candidate) && existsSync(candidate)) return candidate;
    }
    throw new Error(`cannot resolve ${spec} from ${from}`);
  };
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    if (!/\.tsx?$/.test(file)) return;
    const source = readFileSync(file, "utf8");
    const specs = [
      ...source.matchAll(/^\s*(?:import|export)\s+(?!type\b)[^;]*?\sfrom\s+["']([^"']+)["']/gm),
      ...source.matchAll(/^\s*import\s+["']([^"']+)["']/gm),
    ].map((match) => match[1]);
    for (const spec of specs) {
      const target = resolve(file, spec);
      if (target) visit(target);
    }
  };
  visit(entry);
  return seen;
}

test("qrcode stays out of the barrels and of list pages: only PrintSheet imports it", () => {
  // qrcode is CommonJS and cannot be tree-shaken: a static path to it from a
  // barrel puts it in the entry chunk of every App that imports any component.
  for (const barrel of ["src/components/kit/index.ts", "src/components/kit/ui/index.ts", "src/components/kit/meta/index.ts"]) {
    assert.ok(!readFileSync(barrel, "utf8").includes("print-sheet"), `${barrel} does not re-export PrintSheet`);
  }
  for (const entry of [
    "src/components/kit/index.ts",
    "src/components/kit/ui/index.ts",
    "src/components/kit/meta/index.ts",
    "src/components/kit/meta/meta-list-page.tsx",
    "src/components/kit/meta/print-dialog.tsx",
  ]) {
    const reached = staticImports(entry);
    assert.ok(!reached.has("qrcode"), `${entry} reaches qrcode statically`);
    assert.ok(!reached.has(join("src/components/kit/ui/print-sheet.tsx")), `${entry} reaches print-sheet statically`);
  }
  assert.ok(staticImports("src/components/kit/ui/print-sheet.tsx").has("qrcode"), "the walker does find qrcode");
});
