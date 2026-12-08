import { sourceProps } from "@/lib/source-location";
import { ChartDetail } from "@/components/charts/chart-detail";
import { ProgressBar } from "@/components/kit/ui/feedback";

/** Compact observed series for the footer of a StatCard. */
export function MetricHistory({ values, label, compact = false, ...rest }: { values: readonly number[]; label: string; compact?: boolean }) {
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
  // Halve before subtracting only when opposite finite extremes overflow their range.
  const scale = Number.isFinite(high - low) ? 1 : 0.5;
  const range = high * scale - low * scale;
  const yAt = (index: number) => range === 0 ? 18 : 32 - (values[index] * scale - low * scale) / range * 28;
  const points = indices.map(index => {
    const x = 2 + index / last * 196;
    const y = yAt(index);
    return [x, y].join(",");
  }).join(" ");
  return <svg {...sourceProps(rest)} viewBox="0 0 200 36" preserveAspectRatio="none" role="img" aria-label={label} className={compact ? "block h-7 w-full" : "block h-9 w-full"}>
    {!compact && <polygon points={`2,36 ${points} 198,36`} fill="var(--tier0-highlight-20)" />}
    <polyline points={points} fill="none" stroke={compact ? "var(--muted-foreground)" : "var(--tier0-highlight-deep)"} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    {compact && <circle cx="198" cy={yAt(last)} r="2" fill="var(--progress-fill)"/>}
  </svg>;
}

/** Progress toward a positive target in the same unit as the actual value. */
export function MetricTarget({ value, target, unit, targetLabel = "目标", ...rest }: { value: number; target: number; unit: string; targetLabel?: string }) {
  if (!Number.isFinite(value) || !Number.isFinite(target) || target <= 0) return null;
  const percent = value / target * 100;
  if (!Number.isFinite(percent)) return null;
  const percentage = percent.toFixed(1) + "%";
  return <ChartDetail block title={targetLabel} rows={[{label:targetLabel,value:target.toLocaleString()+" "+unit},{label:"占比",value:percentage}]}>
    <div {...sourceProps(rest)} tabIndex={0} aria-label={targetLabel+" "+target+" "+unit+"，占比 "+percentage} className="flex min-h-6 items-center rounded focus-visible:outline-ring">
      <ProgressBar label={targetLabel+"占比"} percent={percent} size="sm" showInfo={false}/>
    </div>
  </ChartDetail>;
}
