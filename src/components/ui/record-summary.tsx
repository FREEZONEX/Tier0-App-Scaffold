import type { ReactNode } from "react";
import { sourceProps } from "@/lib/source-location";
import { cn } from "@/lib/utils";

type DetailItem = { label: string; value: ReactNode };

/** Aligned fields in a document or dialog. Use columns for short comparable
 * values, rows for longer values. The available width is local to the panel. */
export function RecordDetails({
  items,
  layout = "rows",
  className,
  ...rest
}: {
  items: readonly DetailItem[];
  layout?: "rows" | "columns";
  className?: string;
}) {
  if (!items.length) return null;
  const columns = layout === "columns";
  return (
    <dl
      {...sourceProps(rest)}
      data-slot="record-details"
      data-layout={layout}
      className={cn(
        "grid min-w-0 text-sm [overflow-wrap:anywhere]",
        columns ? "gap-px overflow-hidden rounded-lg border bg-border" : "divide-y divide-border",
        className,
      )}
    >
      {items.map(({ label, value }) => (
        <div key={label} className={columns ? "min-w-0 bg-card p-3" : "grid min-w-0 grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-baseline gap-3 py-2.5 first:pt-0 last:pb-0"}>
          <dt className={cn("text-muted-foreground", columns && "mb-1 text-xs")}>{label}</dt>
          <dd className={cn("min-w-0 text-foreground tabular-nums", columns ? "font-semibold" : "text-end font-medium")}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Compact object identity and comparable values above a drawer, task or review. */
export function RecordSummary({
  title,
  subtitle,
  media,
  status,
  items,
  ...rest
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  media?: ReactNode;
  status?: ReactNode;
  items?: readonly DetailItem[];
}) {
  return (
    <section {...sourceProps(rest)} className="tier0-record min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2 [overflow-wrap:anywhere]">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold leading-6 tracking-tight">{title}</h3>
            {status}
          </div>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {media && <div className="w-1/3 min-w-24 max-w-44">{media}</div>}
      </div>
      {items && <RecordDetails items={items} layout="columns" />}
    </section>
  );
}
