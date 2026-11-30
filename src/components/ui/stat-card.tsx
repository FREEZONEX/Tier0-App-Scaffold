import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { sourceProps } from "@/lib/source-location";
import { FOCUS_FILL } from "@/lib/interaction";
import { AnimatedNumber } from "@/components/ui/animated-number";

/**
 * StatCard — dashboard summary tile. Value comes from real (seeded or live)
 * data, never an invented number.
 *
 * `icon` is a muted lucide glyph (no colored chip, so a KPI row stays calm);
 * `tone` is kept for API compatibility; primary metric values remain neutral. `trend` renders a semantic arrow +
 * delta. Numeric `value`s roll to new readings on live refresh. `footer` is free for a link or scope line. Use what the metric needs.
 */
export type StatTone = "default" | "running" | "paused" | "error" | "info";

export interface StatTrend {
  /** Arrow shown before the label. Direction is the movement, not the mood. */
  direction: "up" | "down" | "flat";
  /** Short delta text, e.g. "+6" or "8%". */
  label: ReactNode;
  /**
   * Whether this movement reads as good/bad in this metric's context — a
   * rising defect count is negative, a rising throughput is positive. Colors
   * the trend; defaults to neutral so an unspecified trend never miscolors.
   */
  intent?: "positive" | "negative" | "neutral";
}

export interface StatCardProps {
  label: ReactNode;
  value: ReactNode;
  /** Unit or short qualifier rendered after the value (e.g. "kg", "项"). */
  unit?: ReactNode;
  /**
   * Explicit display rule for a numeric `value` (currency, percent, fixed
   * decimals). Omit it to show the value at its own precision — `0.04` stays
   * `0.04`; the live-update roll never rounds the business number.
   */
  format?: Intl.NumberFormatOptions;
  icon?: ReactNode;
  /** Small line under the value: trend, scope, or a link to the module. */
  footer?: ReactNode;
  /** Movement vs a prior period, rendered as a semantic arrow + delta. */
  trend?: StatTrend;
  tone?: StatTone;
  /**
   * Optional. Prefer keeping StatCards read-only (KPI glance only) and put
   * filters/actions in the toolbar below. When set, the card becomes a button.
   */
  onClick?: () => void;
  /** Selected look when `onClick` is used. */
  active?: boolean;
  className?: string;
}

const trendIntentClass = {
  positive: "text-[color:var(--tier0-success-color)]",
  negative: "text-[color:var(--state-error-fg)]",
  neutral: "text-muted-foreground",
} as const;

function TrendArrow({ direction }: { direction: StatTrend["direction"] }) {
  const d =
    direction === "up"
      ? "m5 15 7-7 7 7"
      : direction === "down"
        ? "m5 9 7 7 7-7"
        : "M5 12h14";
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-3"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

export function StatCard({
  label,
  value,
  unit,
  format,
  icon,
  footer,
  trend,
  tone = "default",
  onClick,
  active = false,
  className,
  ...rest
}: StatCardProps) {
  const interactive = typeof onClick === "function";
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="caption text-muted-foreground">{label}</p>
        {icon && (
          <span
            aria-hidden="true"
            className="flex shrink-0 text-muted-foreground [&>svg]:size-[18px] [&>svg]:stroke-[1.75]"
          >
            {icon}
          </span>
        )}
      </div>
      <p
        className={cn(
          // Sized to read as a deliberate big-number KPI even when the card
          // carries nothing but a label + value (its most common generated
          // form) — a small number floating in a wide tile reads as hollow.
          "mt-1 text-3xl font-semibold leading-9 tabular-nums",
          "text-foreground",
        )}
      >
        {typeof value === "number" ? <AnimatedNumber value={value} format={format} /> : value}
        {unit && (
          <span className="ml-1 text-base font-normal text-muted-foreground">
            {unit}
          </span>
        )}
      </p>
      {(trend || footer) && (
        <div className="mt-1.5 flex items-center gap-2">
          {trend && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 text-xs font-medium tabular-nums",
                trendIntentClass[trend.intent ?? "neutral"],
              )}
            >
              <TrendArrow direction={trend.direction} />
              {trend.label}
            </span>
          )}
          {footer && <div className="caption">{footer}</div>}
        </div>
      )}
    </>
  );

  const surface = cn(
    "group relative rounded-[4px] border bg-card p-4 text-left shadow-sm",
    "transition-[background-color,border-color,box-shadow,transform] duration-150 ease-out motion-reduce:transition-none",
    "animate-[tier0-rise_260ms_var(--motion-spring)_both]",
    interactive
      ? cn(
          "cursor-pointer",
          FOCUS_FILL,
          "hover:-translate-y-px hover:bg-[color:var(--tier0-fill-hover)] hover:shadow-card",
          "active:translate-y-0 active:scale-[0.99]",
          active ? "border-border bg-muted" : "border-border",
        )
      : // Read-only KPI — white card, no hover/selected affordance (filters live in the toolbar).
        "border-border",
    className,
  );

  if (interactive) {
    return (
      <button
        {...sourceProps(rest)}
        type="button"
        data-tone={tone}
        aria-pressed={active}
        className={surface}
        onClick={onClick}
      >
        {body}
      </button>
    );
  }

  return (
    <div {...sourceProps(rest)} data-tone={tone} className={surface}>
      {body}
    </div>
  );
}
