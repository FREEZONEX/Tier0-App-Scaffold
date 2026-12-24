import { formatAnimatedNumber } from "@/components/ui/animated-number";
import { ChartDetail } from "./chart-detail";
import { niceMax } from "./board-theme";
import { useElementSize } from "@/lib/component-kit/use-element-size";
import { useId, useRef, useState } from "react";
import { defineCopy } from "@/lib/app-chrome";
import { useCopy, useLocale } from "@/lib/locale";
import { sourceProps } from "@/lib/source-location";

/** Aligned observations in a single unit; null starts a gap in a series. */
type PeriodTrendProps = {
  guides?: boolean;
  /** Keep axis labels whole for discrete counts. */
  integerTicks?: boolean;
  /** Series id for an optional range summary, independent of cursor position. */
  summaryFor?: string;
  labels: readonly string[];
  series: readonly {
    id: string;
    label: string;
    color: string;
    /** Optional wash for a filled series. Keep the line legible on its own. */
    areaColor?: string;
    appearance?: "line" | "area" | "reference";
    values: readonly (number | null)[];
  }[];
  unit: string;
  label: string;
};

export function PeriodTrend(props: PeriodTrendProps) {
  if (!props.labels.length || !props.series.length) return null;
  return <MeasuredTrend {...props} />;
}

function MeasuredTrend({
  labels,
  series,
  unit,
  label,
  guides = false,
  integerTicks = false,
  summaryFor,
  ...rest
}: PeriodTrendProps) {
  const id = useId();
  const plot = useRef<HTMLDivElement>(null);
  const width = useElementSize(plot).width || 400;
  const [selection, setSelection] = useState<number | null>(null);
  const last = labels.length - 1;
  const summary = series.find((row) => row.id === summaryFor);
  const active = Math.min(selection ?? last, last);
  let scale = 0;
  for (const row of series) {
    for (let i = 0; i < Math.min(labels.length, row.values.length); i++) {
      const value = row.values[i];
      if (value != null && Number.isFinite(value)) scale = Math.max(scale, Math.abs(value));
    }
  }
  const negative = series.some((row) =>
    row.values.slice(0, labels.length).some((v) => v != null && Number.isFinite(v) && v < 0),
  );
  const rounded = integerTicks && scale <= 1 ? 1 : niceMax(scale, 2, integerTicks);
  if (guides && rounded >= scale && Number.isFinite(rounded)) scale = rounded;
  scale ||= 1;
  const levels = negative ? [scale, 0, -scale] : integerTicks && scale === 1 ? [1, 0] : [scale, scale / 2, 0];
  const tick = (value: number) =>
    value && (Math.abs(value) >= 1e6 || Math.abs(value) < 0.001)
      ? value.toExponential(1)
      : Number(value.toPrecision(5)).toLocaleString(undefined, { maximumFractionDigits: 5 });
  const left = guides ? Math.min(width / 4, Math.max(...levels.map((v) => tick(v).length)) * 6.5 + 10) : 6;
  const tickWidth = labels.reduce((max, label) => Math.max(max, Math.min(96, label.length * 8 + 6)), 44);
  const right = Math.min(width / 6, tickWidth / 2);
  const span = Math.max(1, width - left - right);
  const x = (index: number) => left + (last ? index / last : 0.5) * span;
  const y = (value: number) => (negative ? 64 - (value / scale) * 54 : 118 - (value / scale) * 108);
  const slots = Math.max(1, Math.floor(span / (tickWidth + 10)));
  const intervals = guides && slots >= last ? last : Math.min(last, guides ? slots : 1, 4);
  // Only show labels when rounded sampling positions still have enough room.
  const tickIndices = [0];
  for (let i = 1; i < intervals; i++) {
    const index = Math.round((i * last) / intervals);
    if (x(index) - x(tickIndices.at(-1)!) >= tickWidth + 6 && x(last) - x(index) >= tickWidth + 6)
      tickIndices.push(index);
  }
  if (last) tickIndices.push(last);
  const reading = (v: number | null | undefined) =>
    v != null && Number.isFinite(v) ? formatAnimatedNumber(v, [v]) + " " + unit : "—";
  return (
    <div {...sourceProps(rest)} className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm tabular-nums">
        <strong>{labels[active]}</strong>
        {series.map((row) => (
          <span key={row.id} className="inline-flex items-center gap-1.5 text-muted-foreground">
            <i
              aria-hidden="true"
              className="w-3 border-t-2"
              style={{
                borderColor: row.color,
                borderTopStyle: row.appearance === "reference" ? "dashed" : "solid",
              }}
            />
            {row.label} <span className="font-semibold text-foreground">{reading(row.values[active])}</span>
          </span>
        ))}
      </div>
      <ChartDetail
        block
        title={labels[active]}
        rows={series.map((row) => ({
          label: row.label,
          color: row.color,
          value: reading(row.values[active]),
        }))}
      >
        <div ref={plot} className="relative rounded focus-within:outline-2 focus-within:outline-ring">
          <svg
            viewBox={"0 0 " + width + " 128"}
            aria-hidden="true"
            preserveAspectRatio="none"
            className="block h-32 w-full"
          >
            {(guides ? levels : [0]).map((value) => (
              <g key={value}>
                <path
                  d={"M" + left + " " + y(value) + "h" + span}
                  stroke="var(--border)"
                  strokeDasharray={value ? "3 4" : undefined}
                />
                {guides && (
                  <text
                    x={left - 7}
                    y={y(value)}
                    dy=".35em"
                    fontSize="11"
                    fill="var(--muted-foreground)"
                    textAnchor="end"
                  >
                    {tick(value)}
                  </text>
                )}
              </g>
            ))}
            <path
              d={"M" + x(active) + " 6V122"}
              stroke="var(--muted-foreground)"
              opacity=".65"
              strokeDasharray="2 3"
            />
            {series.map((row, seriesIndex) => {
              const fillId = id + "-" + seriesIndex;
              const segments: { start: number; end: number; path: string }[] = [];
              labels.forEach((_, index) => {
                const value = row.values[index];
                if (value == null || !Number.isFinite(value)) return;
                const point = x(index) + " " + y(value);
                const segment = segments[segments.length - 1];
                if (segment && segment.end === index - 1) {
                  segment.end = index;
                  segment.path += " L" + point;
                } else {
                  segments.push({ start: index, end: index, path: "M" + point });
                }
              });
              const v = row.values[active];
              return (
                <g key={row.id} stroke={row.color} className="chart-series-reveal">
                  {row.appearance === "area" && (
                    <defs>
                      <linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1">
                        <stop
                          offset="0%"
                          stopColor={row.areaColor ?? row.color}
                          stopOpacity={row.areaColor ? ".46" : ".24"}
                        />
                        <stop offset="100%" stopColor={row.areaColor ?? row.color} stopOpacity=".02" />
                      </linearGradient>
                    </defs>
                  )}
                  {segments.map((segment) => (
                    <g key={segment.start}>
                      {row.appearance === "area" && (
                        <path
                          d={
                            segment.path + " L" + x(segment.end) + " " + y(0) + " H" + x(segment.start) + " Z"
                          }
                          fill={"url(#" + fillId + ")"}
                          stroke="none"
                        />
                      )}
                      {segment.start === segment.end ? (
                        <circle
                          cx={x(segment.start)}
                          cy={y(row.values[segment.start]!)}
                          r="2"
                          fill={row.color}
                        />
                      ) : (
                        <path
                          d={segment.path}
                          fill="none"
                          strokeWidth={row.appearance === "reference" ? 1.5 : 2}
                          strokeLinejoin="round"
                          strokeDasharray={row.appearance === "reference" ? "5 4" : undefined}
                          vectorEffect="non-scaling-stroke"
                        />
                      )}
                    </g>
                  ))}
                  {guides &&
                    row.appearance !== "reference" &&
                    series.length <= 2 &&
                    span / Math.max(1, last) >= 28 &&
                    row.values
                      .slice(0, labels.length)
                      .map((n, i) =>
                        n != null && Number.isFinite(n) && i !== active ? (
                          <circle key={i} cx={x(i)} cy={y(n)} r="2.75" strokeWidth="1.6" fill="var(--card)" />
                        ) : null,
                      )}
                  {v != null && Number.isFinite(v) && (
                    <g transform={"translate(" + x(active) + " " + y(v) + ")"}>
                      <circle r="6" stroke="none" fill={row.color} opacity=".16" />
                      <circle r="3.5" strokeWidth="1.75" fill={row.areaColor ?? "var(--card)"} />
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
          <input
            type="range"
            min="0"
            max={last}
            value={active}
            aria-label={label}
            onPointerLeave={(e) => {
              if (e.pointerType === "mouse" && !e.currentTarget.matches(":focus")) setSelection(null);
            }}
            aria-valuetext={[
              labels[active],
              ...series.map((row) => row.label + " " + reading(row.values[active])),
            ].join("，")}
            onChange={(e) => setSelection(e.currentTarget.valueAsNumber)}
            onPointerMove={(e) => {
              if (e.pointerType !== "mouse") return;
              const box = e.currentTarget.getBoundingClientRect();
              setSelection(
                Math.max(0, Math.min(last, Math.round(((e.clientX - box.left - 6) / span) * last))),
              );
            }}
            style={{ left: Math.max(0, left - 6), width: span + 12 }}
            className="absolute inset-y-0 m-0 h-full cursor-crosshair opacity-0"
          />
        </div>
      </ChartDetail>
      <div aria-hidden className="relative h-4 text-xs tabular-nums text-muted-foreground">
        {tickIndices.map((i) => (
          <span
            key={i}
            className="absolute truncate"
            style={{
              left: (Math.min(width - right, Math.max(right, x(i))) / width) * 100 + "%",
              maxWidth: Math.min(tickWidth, span / (intervals || 1)),
              transform: "translateX(-50%)",
            }}
          >
            {labels[i]}
          </span>
        ))}
      </div>
      {summary && (
        <TrendSummary
          unit={unit}
          seriesLabel={summary.label}
          values={summary.values.slice(0, labels.length)}
        />
      )}
    </div>
  );
}

const summaryCopy = defineCopy({
  "en-US": { min: "Min {series}", avg: "Avg {series}", max: "Max {series}" },
  "zh-CN": { min: "{series}最低值", avg: "{series}平均值", max: "{series}最高值" },
});
const SUMMARY_KEYS = ["min", "avg", "max"] as const;

function TrendSummary({
  values,
  seriesLabel,
  unit,
}: {
  values: readonly (number | null)[];
  seriesLabel: string;
  unit: string;
}) {
  const locale = useLocale();
  const t = useCopy(summaryCopy);
  const valid = values.filter((v): v is number => v != null && Number.isFinite(v));
  if (valid.length < 2) return null;
  const low = valid.reduce((a, b) => Math.min(a, b));
  const high = valid.reduce((a, b) => Math.max(a, b));
  const mean = valid.reduce((a, b) => a + b / valid.length, 0);
  return (
    <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-border/70 pt-3 tabular-nums">
      {[low, mean, high].map((value, i) => (
        <div key={SUMMARY_KEYS[i]} className="min-w-0">
          <dt className="flex items-center gap-1 text-xs text-muted-foreground">
            {t(SUMMARY_KEYS[i], { series: seriesLabel })}
          </dt>
          <dd className="mt-0.5 text-base font-semibold [overflow-wrap:anywhere]">
            {i === 1
              ? value.toLocaleString(locale, { maximumFractionDigits: 2 })
              : formatAnimatedNumber(value, [value])}{" "}
            <span className="text-xs font-normal text-muted-foreground">{unit}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
