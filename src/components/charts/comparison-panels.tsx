import { useState } from "react";
import { formatAnimatedNumber } from "@/components/ui/animated-number";
import { ChartDetail } from "./chart-detail";
import { sourceProps } from "@/lib/source-location";
import { ProgressRing } from "@/components/kit/ui/feedback";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export interface MetricSeriesItem {
  id: string;
  label: string;
  value: number;
  color: string;
}

function formatReading(value: number, format?: Intl.NumberFormatOptions) {
  return format ? value.toLocaleString(undefined, format) : formatAnimatedNumber(value, [value]);
}

export function ComparisonTile({
  item,
  unit,
  baseline,
  better,
  format,
  surface = "plain",
  ...rest
}: {
  item: MetricSeriesItem;
  /** Omit when the surrounding comparison header already names the shared unit. */
  unit?: string;
  format?: Intl.NumberFormatOptions;
  baseline?: { label: string; value: number };
  better?: "lower" | "higher";
  /** Use a faint category tint when several comparable metrics share a panel. */
  surface?: "plain" | "tinted";
}) {
  const valid = Number.isFinite(item.value);
  const delta =
    valid && baseline && Number.isFinite(baseline.value) && baseline.value !== 0
      ? ((item.value - baseline.value) / Math.abs(baseline.value)) * 100
      : undefined;
  const good = better === "lower" ? (delta ?? 0) < 0 : (delta ?? 0) > 0;
  return (
    <Card
      {...sourceProps(rest)}
      variant="plain"
      className={surface === "tinted" ? "border-transparent" : undefined}
      style={
        surface === "tinted"
          ? {
              backgroundColor: `color-mix(in srgb, ${item.color} 9%, var(--card))`,
            }
          : undefined
      }
    >
      <div className="flex items-start justify-between gap-3 text-sm text-muted-foreground">
        <span className="[overflow-wrap:anywhere]">{item.label}</span>
        <span
          aria-hidden="true"
          className="mt-1 size-2.5 shrink-0"
          style={{ backgroundColor: item.color }}
        />
      </div>
      <strong className="mt-2 block text-2xl tabular-nums [overflow-wrap:anywhere]">
        {valid ? formatReading(item.value, format) : "—"}
      </strong>
      {unit && <span className="text-xs text-muted-foreground">{unit}</span>}
      {valid && format?.style === "percent" && item.value >= 0 && item.value <= 1 && (
        <div aria-hidden="true" className="mt-3 h-[var(--progress-thickness)] overflow-hidden rounded-full bg-[var(--progress-track)]">
          <div className="chart-bar-enter h-full rounded-full motion-safe:transition-[width]" style={{width: item.value * 100 + "%", backgroundColor: item.color}}/>
        </div>
      )}
      {baseline && delta !== undefined && Number.isFinite(delta) && (
        <p
          className="mt-3 flex flex-wrap items-baseline gap-x-1.5 border-t border-border/60 pt-2 text-xs"
          style={{
            color:
              better && delta !== 0
                ? good
                  ? "var(--state-running-fg)"
                  : "var(--state-error-fg)"
                : "var(--muted-foreground)",
          }}
        >
          <span className="text-muted-foreground">较{baseline.label}</span> <strong className="tabular-nums">{delta > 0 ? "+" : ""}{delta.toFixed(1)}%</strong>
        </p>
      )}
    </Card>
  );
}

function summarize(items: readonly MetricSeriesItem[]) {
  if (!items.length) return { error: "暂无分类数据" } as const;
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (
    !Number.isFinite(total) ||
    items.some((item) => !Number.isFinite(item.value) || item.value < 0)
  ) {
    return { error: "分类数据异常，无法汇总" } as const;
  }
  return { total } as const;
}

/** Parts of one whole, in a single unit. Category colors remain keyed to item IDs. */
function ringSector(start: number, end: number) {
  const point = (percent: number, radius: number) => {
    const angle = (percent % 100) * Math.PI / 50;
    return [50 + radius * Math.cos(angle), 50 + radius * Math.sin(angle)].join(" ");
  };
  const large = end - start > 50 ? 1 : 0;
  return `M ${point(start, 47.5)} A 47.5 47.5 0 ${large} 1 ${point(end, 47.5)}
    L ${point(end, 36.5)} A 36.5 36.5 0 ${large} 0 ${point(start, 36.5)} Z`;
}

export function CategoryMix({
  items,
  unit,
  label,
  layout = "ring",
  ...rest
}: {
  items: readonly MetricSeriesItem[];
  unit: string;
  label: string;
  layout?: "ring" | "stacked";
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const summary = summarize(items);
  if (summary.total === undefined)
    return (
      <EmptyState {...sourceProps(rest)} size="sm" title={summary.error} />
    );
  const { total } = summary;
  const totalText = formatAnimatedNumber(total, items.map(item => item.value));
  let cumulative = 0;
  const slices = [];
  for (const item of items) {
    const share = total > 0 ? (item.value / total) * 100 : 0;
    slices.push({ item, share, offset: cumulative });
    cumulative += share;
  }

  const active = slices.find(s => s.item.id === selected);
  const centerValue = active?.item.value ?? total;
  const shareText = (value: number) => total ? Number(value.toFixed(1)) + "%" : "—";
  return (
    <ChartDetail block title={active?.item.label ?? label} rows={active ? [
      {label: "分类值", value: formatReading(active.item.value) + " " + unit, color: active.item.color},
      {label: "占比", value: shareText(active.share)},
      {label: "合计", value: totalText + " " + unit},
    ] : [{label: "合计", value: totalText + " " + unit}, {label: "分类数", value: String(items.length)}]}>
    <div
      {...sourceProps(rest)}
      role="group"
      aria-label={label}
      className={layout === "stacked" ? "grid min-w-0 gap-4" : "flex flex-wrap items-center justify-center gap-x-6 gap-y-4"}
    >
      {layout === "stacked" ? <div>
        <p className="mb-2 flex items-baseline gap-2"><strong className="text-2xl tabular-nums">{totalText}</strong><span className="text-xs text-muted-foreground">{unit}</span></p>
        <div aria-hidden="true" className="flex h-[var(--progress-thickness)] overflow-hidden rounded-full bg-[var(--progress-track)]">
          {slices.map(({item,share}) => <span key={item.id} onPointerEnter={() => setSelected(item.id)} onPointerLeave={() => setSelected(null)} onPointerDown={() => setSelected(item.id)}
            style={{width: share + "%", backgroundColor: item.color, opacity: active && active.item.id !== item.id ? 0.45 : 1}}
            className="motion-safe:transition-[width,opacity]"/>)}
        </div>
      </div> : <div className="relative size-28 shrink-0" aria-hidden="true">
        <svg
          viewBox="0 0 100 100"
          className="chart-slice-enter size-full -rotate-90"
          fill="none"
          strokeWidth="11"
        >
          <circle cx="50" cy="50" r="42" stroke="var(--progress-track)" />
          {slices
            .filter((s) => s.share > 0)
            .map(({ item, share, offset }) => (
              <g key={item.id}
                onPointerLeave={() => setSelected(null)}
                onPointerEnter={() => setSelected(item.id)}
                onPointerDown={() => setSelected(item.id)}
                opacity={active && active.item.id !== item.id ? 0.45 : 1}
                className="motion-safe:transition-opacity">
                {share === 100 ? <circle cx="50" cy="50" r="42" stroke={item.color}/> :
                  <path d={ringSector(offset, offset + share)} fill={item.color}/>}
              </g>
            ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <strong className="text-xl tabular-nums">
            {centerValue >= 1000
              ? centerValue.toLocaleString(undefined, { notation: "compact", maximumFractionDigits: 1 })
              : active ? formatReading(centerValue) : totalText}
          </strong>
          <span className="max-w-[5rem] truncate text-xs text-muted-foreground">
            {active ? active.item.label : unit}
          </span>
        </div>
      </div>}
      <span className="sr-only">
        合计 {totalText} {unit}
      </span>
      <ul className="grid min-w-0 max-w-full justify-self-start grid-cols-[auto_minmax(0,max-content)_minmax(0,max-content)_auto] gap-x-2.5 gap-y-3 text-sm">
        {slices.map(({ item, share }) => (
          <li
            key={item.id}
            onPointerLeave={() => setSelected(null)}
            onPointerEnter={() => setSelected(item.id)}
            onPointerDown={() => setSelected(item.id)}
            className="col-span-full grid grid-cols-subgrid items-baseline"
          >
            <span
              aria-hidden="true"
              className="size-2 self-center"
              style={{ backgroundColor: item.color }}
            />
            <button type="button" onBlur={() => setSelected(null)} onFocus={() => setSelected(item.id)} onClick={() => setSelected(item.id)} className="max-w-48 text-left [overflow-wrap:anywhere]">
              {item.label}
            </button>
            <span className="text-right tabular-nums [overflow-wrap:anywhere]">
              {formatReading(item.value)} {unit}
            </span>
            <small className="text-right text-xs tabular-nums text-muted-foreground">
              {total ? `${Number(share.toFixed(1))}%` : "—"}
            </small>
          </li>
        ))}
      </ul>
    </div>
    </ChartDetail>
  );
}

/** Nonnegative contributions share a linear scale. Optional target uses the same unit. */
export function ContributionPanel({
  title,
  items,
  unit,
  target,
  targetLabel = "目标完成率",
  layout = "progress",
  ...rest
}: {
  title: string;
  items: readonly MetricSeriesItem[];
  unit: string;
  target?: number;
  targetLabel?: string;
  layout?: "progress" | "bars";
}) {
  const summary = summarize(items);
  if (summary.total === undefined)
    return (
      <Card {...sourceProps(rest)} title={title}>
        <EmptyState size="sm" title={summary.error} />
      </Card>
    );
  const values = items.map(item => item.value);
  const totalText = formatAnimatedNumber(summary.total, values);
  const differenceText = target === undefined ? "" :
    formatAnimatedNumber(Math.abs(target - summary.total), [...values, target]);
  const maximum = items.reduce((max, item) => Math.max(max, item.value), 0);
  const percent =
    target !== undefined && Number.isFinite(target) && target > 0
      ? (summary.total / target) * 100
      : undefined;
  const hasTarget = percent !== undefined && Number.isFinite(percent);
  const singleTarget = hasTarget && items.length === 1;
  return (
    <Card
      {...sourceProps(rest)}
      title={title}
      actions={!singleTarget &&
        <span className="text-sm text-muted-foreground">
          合计 {totalText} {unit}
        </span>
      }
    >
      <div className="@container">
        <div
          className={
            singleTarget
              ? "grid gap-4 @xs:grid-cols-[minmax(0,1fr)_7rem]"
              : hasTarget ? "grid gap-5 @sm:grid-cols-[minmax(0,1fr)_8rem]"
              : undefined
          }
        >
          {singleTarget && target !== undefined ? <div className="space-y-3 self-center">
            <div className="text-sm text-muted-foreground">{items[0].label}</div>
            <p className="text-3xl font-semibold tabular-nums">{totalText} <small className="text-sm font-normal text-muted-foreground">{unit}</small></p>
            <p className="flex flex-wrap items-baseline gap-2 text-sm"><span className="text-muted-foreground">{summary.total > target ? "超出目标" : "距目标"}</span>
              <strong className="tabular-nums">{differenceText} {unit}</strong></p>
          </div> : <div className="space-y-4">
            {items.map((item) => (
              <ChartDetail block key={item.id} title={item.label} rows={[
                {label: title, value: formatReading(item.value) + " " + unit, color: item.color},
                {label: "占所列合计", value: summary.total ? Number((item.value / summary.total * 100).toFixed(1)) + "%" : "—"},
              ]}>
              {layout === "bars" ? <button type="button" className="grid w-full cursor-help grid-cols-[minmax(4rem,1fr)_minmax(4rem,2fr)_auto] items-center gap-3 text-left text-sm">
                <span className="truncate" title={item.label}>{item.label}</span>
                <span className="border-l border-border py-1"><span className="chart-bar-enter block h-4 rounded-r-sm" style={{width:(maximum ? item.value / maximum * 100 : 0)+"%",backgroundColor:item.color}}/></span>
                <span className="tabular-nums">{formatReading(item.value)} {unit}</span>
              </button> : <button type="button" className="block w-full cursor-help text-left">
                <span className="mb-1 flex flex-wrap justify-between gap-x-3 text-sm">
                  <span className="[overflow-wrap:anywhere]">{item.label}</span>
                  <strong className="tabular-nums">
                    {formatReading(item.value)} {unit}
                  </strong>
                </span>
                <span aria-hidden="true" className="block h-[var(--progress-thickness)] rounded-full bg-[var(--progress-track)]">
                  <span
                    className="block chart-bar-enter h-full rounded-full motion-safe:transition-[width]"
                    style={{
                      width: `${maximum ? item.value / maximum * 100 : 0}%`,
                      backgroundColor: item.color,
                    }}
                  />
                </span>
              </button>}
              </ChartDetail>
            ))}
          </div>}
          {hasTarget && target !== undefined && (
            <div className="flex flex-col items-center justify-center gap-2">
              <span className="text-sm">{targetLabel}</span>
              <ChartDetail title={targetLabel} rows={[
                {label: "目标", value: formatReading(target) + " " + unit},
                {label: "已完成", value: totalText + " " + unit},
                {label: summary.total > target ? "超出" : "剩余", value: differenceText + " " + unit},
              ]}><button type="button" aria-label={targetLabel + "详情"} className="inline-flex cursor-help">
              <ProgressRing
                percent={percent}
                label={`${targetLabel} ${Math.round(percent)}%`}
                size={88}
                strokeWidth={6}
                format={() => `${Math.round(percent)}%`}
              />
              </button></ChartDetail>
              <small className="text-muted-foreground">
                目标 {formatReading(target)} {unit}
              </small>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
