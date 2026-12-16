import { sourceProps } from "@/lib/source-location";
import { measureTolerance, type ToleranceReading } from "./tolerance";

export interface ToleranceBarProps extends ToleranceReading {
  /** Include the reading, limits and unit in the current app locale. */
  label: string;
}

/** The middle half shows the specification band. Keep exact numbers alongside. */
export function ToleranceBar({ lower, upper, value, label, ...rest }: ToleranceBarProps) {
  const state = measureTolerance({ lower, upper, value });
  if (!state || value == null) return <span {...sourceProps(rest)} role="img" aria-label={label}>—</span>;
  const scale = Number.isFinite(upper - lower) ? 1 : 0.5;
  const ratio = (value * scale - lower * scale) / (upper * scale - lower * scale);
  const location = Math.min(98, Math.max(2, 25 + 50 * ratio));
  return (
    <span
      {...sourceProps(rest)}
      role="img"
      aria-label={label}
      data-tolerance={state}
      className="relative block h-2 w-full rounded-full bg-[var(--progress-track)]"
    >
      <span className="absolute inset-y-0 inset-x-1/4 border-x border-brand bg-[var(--tier0-highlight-bg-accent)]" />
      <span
        className={
          state === "within"
            ? "absolute top-1/2 h-4 w-1 -translate-x-1/2 -translate-y-1/2 rounded-sm bg-foreground"
            : "absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-state-error-fg"
        }
        style={{ left: location + "%" }}
      />
    </span>
  );
}
