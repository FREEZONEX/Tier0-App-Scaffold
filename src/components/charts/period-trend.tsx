import { formatAnimatedNumber } from "@/components/ui/animated-number";
import { ChartDetail } from "./chart-detail";
import { useState } from "react";
import { sourceProps } from "@/lib/source-location";

/** Aligned observations in a single unit; null starts a gap in a series. */
export function PeriodTrend({ labels, series, unit, label, ...rest }: {
  labels: readonly string[];
  series: readonly { id: string; label: string; color: string; appearance?: "line" | "area" | "reference"; values: readonly (number | null)[] }[];
  unit: string;
  label: string;
}) {
  const [selection, setSelection] = useState<number | null>(null);
  if (!labels.length || !series.length) return null;
  const last = labels.length - 1;
  const active = Math.min(selection ?? last, last);
  const x = (index: number) => last ? 4 + index / last * 392 : 200;
  let scale = 0;
  for (const row of series) {
    for (let i = 0; i < Math.min(labels.length, row.values.length); i++) {
      const value = row.values[i];
      if (value != null && Number.isFinite(value)) scale = Math.max(scale, Math.abs(value));
    }
  }
  const negative = series.some(row => row.values.slice(0, labels.length).some(v => v != null && Number.isFinite(v) && v < 0));
  const y = (value: number) => negative ? 50 - value / (scale || 1) * 45 : 95 - value / (scale || 1) * 90;
  const reading = (v: number | null | undefined) => v != null && Number.isFinite(v) ? formatAnimatedNumber(v, [v]) + " " + unit : "—";
  return <div {...sourceProps(rest)} className="min-w-0 space-y-2">
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm tabular-nums">
      <strong>{labels[active]}</strong>
      {series.map(row => <span key={row.id} className="inline-flex items-center gap-1.5">
        <i aria-hidden="true" className="w-3 border-t-2" style={{ borderColor: row.color, borderTopStyle: row.appearance === "reference" ? "dashed" : "solid" }}/>
        {row.label} {reading(row.values[active])}
      </span>)}
    </div>
    <ChartDetail block title={labels[active]} rows={series.map(row => ({label: row.label, color: row.color, value: reading(row.values[active])}))}>
    <div className="relative rounded focus-within:outline-2 focus-within:outline-ring">
      <svg viewBox="0 0 400 100" aria-hidden="true" preserveAspectRatio="none" className="block h-32 w-full">
        <path d={`M4 ${y(0)}H396`} stroke="var(--border)"/>
        <path d={`M${x(active)} 2V98`} stroke="var(--muted-foreground)" strokeDasharray="2 4"/>
        {series.map(row => {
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
          return <g key={row.id} stroke={row.color} className="chart-series-reveal">
            {segments.map(segment => <g key={segment.start}>
              {row.appearance === "area" && <path
                d={segment.path + " L" + x(segment.end) + " " + y(0) + " H" + x(segment.start) + " Z"}
                fill={row.color} fillOpacity={0.1} stroke="none"/>}
              {segment.start === segment.end
                ? <circle cx={x(segment.start)} cy={y(row.values[segment.start]!)} r="2" fill={row.color}/>
                : <path d={segment.path} fill="none" strokeWidth="2" strokeDasharray={row.appearance === "reference" ? "5 4" : undefined} vectorEffect="non-scaling-stroke"/>}
            </g>)}
            {v != null && Number.isFinite(v) && <circle cx={x(active)} cy={y(v)} r="3" fill="var(--card)"/>}
          </g>;
        })}
      </svg>
      <input type="range" min="0" max={last} value={active} aria-label={label}
        aria-valuetext={[labels[active], ...series.map(row => row.label + " " + reading(row.values[active]))].join("，")}
        onChange={e => setSelection(e.currentTarget.valueAsNumber)}
        onPointerMove={e => {
          if (e.pointerType !== "mouse") return;
          const box = e.currentTarget.getBoundingClientRect();
          setSelection(Math.max(0, Math.min(last, Math.round(((e.clientX - box.left) / box.width * 400 - 4) / 392 * last))));
        }}
        className="absolute inset-0 m-0 h-full w-full cursor-crosshair opacity-0"/>
    </div>
    </ChartDetail>
    <div className="flex justify-between text-xs text-muted-foreground"><span>{labels[0]}</span>{last > 0 && <span>{labels[last]}</span>}</div>
  </div>;
}
