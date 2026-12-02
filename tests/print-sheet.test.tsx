import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { PRINT_CSS, PrintSheet, type PrintPage } from "../src/components/kit/ui/print-sheet";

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
  assert.ok(html.includes("<h2"));
  assert.ok(html.includes(">XJ-001<"));
  assert.ok(html.includes(">巡检人<"));
  assert.equal(count(html, /<th[ >]/), 3, "序号 + two detail columns");
  assert.ok(html.includes(">偏高<"));
});

test("PrintDialog prints through PrintSheet and keeps no print rules of its own", () => {
  const dialog = readFileSync("src/components/kit/meta/print-dialog.tsx", "utf8");
  assert.match(dialog, /import \{ PrintSheet \} from "@\/components\/kit\/ui\/print-sheet";/);
  assert.match(dialog, /<PrintSheet pages=\{pages\} layout=\{previewTemplate\.layout\}/);
  assert.match(dialog, /onClick=\{\(\) => window\.print\(\)\}/);
  assert.ok(!dialog.includes("@page"), "the paper rule lives in PrintSheet only");
  assert.ok(!dialog.includes("data-tier0-print-root"));
});
