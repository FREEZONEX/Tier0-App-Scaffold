"use client";

/**
 * PrintSheet — the printed output of the App: A4 paper with 12 mm margins,
 * one page per record, and nothing of the surrounding page. LABEL pages are
 * a compact label (title, fields, QR code); CARD pages a label/value grid
 * with an optional detail table.
 *
 * It needs no data service: pass the pages and call `window.print()` (for
 * example from a 打印 button). QR codes are drawn while rendering, so on the
 * client the print copy is complete once the sheet has mounted: an effect
 * that runs after it may print right away. `preview` shows the pages on
 * screen as well; without it the sheet only appears in print. Render one
 * PrintSheet at a time.
 * PrintDialog uses it for template-based printing.
 */
import { useMemo, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { create } from "qrcode";
import type { PrintPage, PrintTemplate } from "@/lib/component-kit/types";
import { cn } from "@/lib/utils";

export type { PrintPage };
export type PrintLayout = PrintTemplate["layout"];

export const PRINT_CSS = `
@media print {
  body > *:not([data-tier0-print-root]) { display: none !important; }
  [data-tier0-print-root] { display: block !important; position: static !important; }
  [data-tier0-print-page] { break-after: page; page-break-after: always; }
  [data-tier0-print-page]:last-child { break-after: auto; page-break-after: auto; }
  @page { size: A4; margin: 12mm; }
}
`;

/**
 * QR modules as one SVG path: a 1×1 square per dark module, each run of dark
 * modules in a row merged into one rectangle. Quiet zone of one module.
 */
export function qrPath(value: string): { size: number; path: string } {
  const { size, data } = create(value).modules;
  let path = "";
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (!data[row * size + col]) continue;
      const start = col;
      while (col + 1 < size && data[row * size + col + 1]) col++;
      path += `M${start + 1} ${row + 1}h${col - start + 1}v1h-${col - start + 1}z`;
    }
  }
  return { size: size + 2, path };
}

/** Generated in render, so the code is on the page as soon as the sheet is. */
function QrCode({ value, className }: { value: string; className: string }) {
  const { size, path } = useMemo(() => qrPath(value), [value]);
  return (
    <svg
      role="img"
      aria-label="二维码"
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className={cn("bg-white text-black", className)}
    >
      <path d={path} fill="currentColor" />
    </svg>
  );
}

function CardPage({ page }: { page: PrintPage }) {
  return (
    <article data-tier0-print-page="" className="mx-auto w-full max-w-[760px] bg-white p-6 text-[13px] text-black">
      <header className="relative mb-4 flex min-h-12 items-center justify-center border-b-2 border-black pb-3">
        <h2 className="text-center text-xl font-semibold tracking-wide">{page.title}</h2>
        {page.qrValue ? <QrCode value={page.qrValue} className="absolute top-0 right-0 size-16" /> : null}
      </header>
      {page.header.length ? (
        <table className="w-full table-fixed border-collapse [&_td]:border [&_td]:border-black [&_td]:px-2 [&_td]:py-1.5">
          <colgroup>
            <col className="w-28" />
            <col />
            <col className="w-28" />
            <col />
          </colgroup>
          <tbody>
            {Array.from({ length: Math.ceil(page.header.length / 2) }, (_, rowIndex) => page.header.slice(rowIndex * 2, rowIndex * 2 + 2)).map(
              (pair, rowIndex) => (
                <tr key={rowIndex}>
                  {pair.map((item) => (
                    <FieldCells key={item.label} label={item.label} value={item.value} />
                  ))}
                  {pair.length === 1 ? <td colSpan={2} /> : null}
                </tr>
              ),
            )}
          </tbody>
        </table>
      ) : null}
      {page.detail && page.detail.columns.length ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse [&_td]:border [&_td]:border-black [&_td]:px-2 [&_td]:py-1.5 [&_th]:border [&_th]:border-black [&_th]:bg-[#f2f2f2] [&_th]:px-2 [&_th]:py-1.5 [&_th]:text-left [&_th]:font-semibold">
            <thead>
              <tr>
                <th className="w-12 text-center">序号</th>
                {page.detail.columns.map((column) => (
                  <th key={column}>{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {page.detail.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  <td className="text-center">{rowIndex + 1}</td>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex}>{cell || ""}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </article>
  );
}

function FieldCells({ label, value }: { label: string; value: string }) {
  return (
    <>
      <td className="bg-[#f7f7f7] font-medium break-words">{label}</td>
      <td className="break-all">{value || ""}</td>
    </>
  );
}

function LabelPage({ page }: { page: PrintPage }) {
  return (
    <article
      data-tier0-print-page=""
      className="mx-auto flex w-full max-w-[380px] items-stretch gap-3 rounded border border-black bg-white p-3 text-[12px] text-black"
    >
      <div className="min-w-0 flex-1">
        <h2 className="mb-2 border-b border-black pb-1 text-base font-semibold">{page.title}</h2>
        <dl className="grid gap-1">
          {page.header.map((item) => (
            <div key={item.label} className="flex min-w-0 gap-1">
              <dt className="shrink-0 font-medium">{item.label}：</dt>
              <dd className="min-w-0 break-all">{item.value || ""}</dd>
            </div>
          ))}
        </dl>
      </div>
      {page.qrValue ? <QrCode value={page.qrValue} className="size-24 shrink-0 self-center" /> : null}
    </article>
  );
}

function PrintPages({ pages, layout }: { pages: PrintPage[]; layout: PrintLayout }) {
  return (
    <div className="flex flex-col gap-6">
      {pages.map((page, index) =>
        layout === "LABEL" ? (
          <LabelPage key={index} page={page} />
        ) : (
          <CardPage key={index} page={page} />
        ),
      )}
    </div>
  );
}

const subscribeNothing = () => () => undefined;

export interface PrintSheetProps {
  /** One page per record. */
  pages: PrintPage[];
  /** "LABEL" = compact label with QR code; "CARD" = label/value grid + optional detail table. */
  layout: PrintLayout;
  /** Also show the pages on screen (default true). */
  preview?: boolean;
  className?: string;
}

export function PrintSheet({ pages, layout, preview = true, className }: PrintSheetProps) {
  // The print copy lives directly under <body>; mount it after hydration.
  const mounted = useSyncExternalStore(subscribeNothing, () => true, () => false);
  return (
    <>
      <style>{PRINT_CSS}</style>
      {preview ? (
        <div className={cn("min-w-0 overflow-auto rounded-[4px] bg-muted p-4 sm:p-6", className)}>
          <PrintPages pages={pages} layout={layout} />
        </div>
      ) : null}
      {mounted
        ? createPortal(
            <div data-tier0-print-root="" className="hidden">
              <PrintPages pages={pages} layout={layout} />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
