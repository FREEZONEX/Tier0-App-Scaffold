import { useId } from "react";
import { sourceProps } from "@/lib/source-location";
import { ChartDetail } from "@/components/charts/chart-detail";
import { ProgressBar, ProgressRing } from "@/components/kit/ui/feedback";

/** Compact observed series for the footer of a StatCard. */
export function MetricHistory({
  values,
  label,
  compact = false,
  variant = compact ? "line" : "area",
  ...rest
}: {
  values: readonly number[];
  label: string;
  compact?: boolean;
  variant?: "area" | "line" | "bars" | "step";
}) {
  const fade = useId();
  if (values.length < 2 || !values.every(Number.isFinite)) return null;

  // One min/max pair per two viewBox units keeps narrow peaks visible at any sample count.
  const stride = Math.ceil(values.length / 100);
  const indices: number[] = [0];
  let low = values[0];
  let high = values[0];
  for (let start = 1; start < values.length - 1; start += stride) {
    const end = Math.min(start + stride, values.length - 1);
    let minIndex = start;
    let maxIndex = start;
    for (let index = start + 1; index < end; index++) {
      if (values[index] < values[minIndex]) minIndex = index;
      if (values[index] > values[maxIndex]) maxIndex = index;
    }
    low = Math.min(low, values[minIndex]);
    high = Math.max(high, values[maxIndex]);
    indices.push(Math.min(minIndex, maxIndex));
    if (minIndex !== maxIndex) indices.push(Math.max(minIndex, maxIndex));
  }
  const last = values.length - 1;
  indices.push(last);
  low = Math.min(low, values[last]);
  high = Math.max(high, values[last]);
  // Bars use a zero baseline. Switch long series to a peak-preserving line.
  const bars = variant === "bars" && values.length <= 40;
  if (bars) {
    low = Math.min(low, 0);
    high = Math.max(high, 0);
  }
  // Halve before subtracting only when opposite finite extremes overflow their range.
  const scale = Number.isFinite(high - low) ? 1 : 0.5;
  const range = high * scale - low * scale;
  const project = (value: number) => (range === 0 ? 18 : 32 - ((value * scale - low * scale) / range) * 28);
  const yAt = (index: number) => project(values[index]);
  const ink = "var(--metric-ink, var(--progress-fill))";
  const bin = 200 / values.length;
  const points = indices
    .map((index, i) => {
      const x = 2 + (index / last) * 196;
      const y = yAt(index);
      const corner = variant === "step" && i ? x + "," + yAt(indices[i - 1]) + " " : "";
      return corner + [x, y].join(",");
    })
    .join(" ");
  return (
    <svg
      {...sourceProps(rest)}
      viewBox="0 0 200 36"
      preserveAspectRatio="none"
      data-history-variant={bars ? "bars" : variant}
      role="img"
      aria-label={label}
      className={compact ? "block h-7 w-full" : "block h-9 w-full"}
    >
      {bars ? (
        values.map((value, i) => (
          <rect
            key={i}
            x={bin * (i + 0.14)}
            width={bin * 0.72}
            y={Math.min(project(0), project(value))}
            height={Math.abs(project(0) - project(value))}
            rx="1.5"
            fill={i === last ? "var(--metric-emphasis, " + ink + ")" : ink}
            fillOpacity={i === last ? 1 : 0.65}
          />
        ))
      ) : (
        <>
          {variant === "area" && (
            <>
              <defs>
                <linearGradient id={fade} x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor={ink} stopOpacity=".26" />
                  <stop offset="1" stopColor={ink} stopOpacity=".02" />
                </linearGradient>
              </defs>
              <polygon points={"2,36 " + points + " 198,36"} fill={"url(#" + fade + ")"} />
            </>
          )}
          <polyline
            points={points}
            fill="none"
            stroke={ink}
            strokeWidth="2"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          {compact && <circle cx="198" cy={yAt(last)} r="2" fill={ink} />}
        </>
      )}
    </svg>
  );
}

/** Progress toward a positive target in the same unit as the actual value. */
export function MetricTarget({
  value,
  target,
  unit,
  targetLabel = "目标",
  showTarget = false,
  variant = "bar",
  ...rest
}: {
  value: number;
  target: number;
  unit: string;
  targetLabel?: string;
  /** Display the absolute target alongside the bar when it is not already in view. */
  showTarget?: boolean;
  /** A compact ratio dial for the visual slot beside an absolute metric. */
  variant?: "bar" | "ring";
}) {
  if (!Number.isFinite(value) || !Number.isFinite(target) || target <= 0) return null;
  const percent = (value / target) * 100;
  if (!Number.isFinite(percent)) return null;
  const rounded = percent.toFixed(1);
  const percentage = percent > 0 && percent < 0.1 ? "<0.1%"
    : percent < 100 && rounded === "100.0" ? "<100%"
    : rounded + "%";
  const ringLabel = percent >= 1000 ? "≥10×" : percentage.replace(".0%", "%");
  return (
    <ChartDetail
      block
      title={targetLabel}
      rows={[
        { label: "实际", value: value.toLocaleString() + " " + unit },
        { label: targetLabel, value: target.toLocaleString() + " " + unit },
        { label: "占比", value: percentage },
      ]}
    >
      <div
        {...sourceProps(rest)}
        tabIndex={0}
        data-target-variant={variant}
        aria-label={targetLabel + " " + target + " " + unit + "，占比 " + percentage}
        className={
          "flex min-h-6 w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-1 rounded text-xs tabular-nums focus-visible:outline-2 focus-visible:outline-ring " +
          (variant === "ring" ? "justify-end" : "")
        }
      >
        {variant === "ring" ? (
          <ProgressRing
            size={46}
            strokeWidth={5}
            percent={percent}
            label={targetLabel + "占比"}
            strokeColor="var(--tier0-highlight)"
            format={() => (
              <span className="text-[11px] font-semibold">
                {ringLabel}
              </span>
            )}
          />
        ) : (
          <ProgressBar
            className="flex-[1_1_4rem]"
            label={targetLabel + "占比"}
            percent={percent}
            size="sm"
            showInfo={false}
          />
        )}
        {showTarget && (
          <span className="text-muted-foreground">
            {targetLabel} {target.toLocaleString()} {unit}
          </span>
        )}
      </div>
    </ChartDetail>
  );
}
