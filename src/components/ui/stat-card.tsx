import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { sourceProps } from "@/lib/source-location";
import { FOCUS_FILL } from "@/lib/interaction";
import { AnimatedNumber } from "@/components/ui/animated-number";
/**
 * StatCard — dashboard summary tile. Value comes from real (seeded or live)
 * data, never an invented number.
 *
 * Icon, tabular value and an optional bottom detail. Use footer for a
 * target, scope or observed history; trend for a short period comparison.
 * Filters and actions belong in the toolbar.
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
  /** Default to the upper end of the label row. Use leading for a list-like entry. */
  iconPlacement?: "corner" | "leading";
  /** Small line under the value: trend, scope, or a link to the module. */
  footer?: ReactNode;
  /** Optional MetricHistory. Supply a short footer, never a fabricated series. */
  history?: ReactNode;
  /** Movement vs a prior period, rendered as a semantic arrow + delta. */
  trend?: StatTrend;
  tone?: StatTone;
  /** Optional series identity for the history. A status always takes priority. */
  accent?: "brand" | "blue" | "violet" | "teal";
  /** Featured emphasizes the label and history. All standard icons share a neutral tile. */
  surface?: "default" | "featured" | "muted";
  /**
   * Optional. Prefer keeping StatCards read-only (KPI glance only) and put
   * filters/actions in the toolbar below. When set, the card becomes a button.
   */
  onClick?: () => void;
  /** Selected look when `onClick` is used. */
  active?: boolean;
  className?: string;
}

function TrendArrow({ direction }: { direction: StatTrend["direction"] }) {
  const d = direction === "up" ? "m5 15 7-7 7 7" : direction === "down" ? "m5 9 7 7 7-7" : "M5 12h14";
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-3.5"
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
  history,
  trend,
  tone = "default",
  accent,
  surface = "default",
  onClick,
  active,
  iconPlacement = "corner",
  className,
  ...rest
}: StatCardProps) {
  const interactive = typeof onClick === "function";
  const body = (
    <>
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        {icon ? (
          <span
            data-stat-icon={iconPlacement}
            aria-hidden="true"
            className={cn(
              iconPlacement === "corner" && "order-last ml-auto self-start",
              "grid size-7 shrink-0 place-items-center rounded-lg [&>svg]:size-[18px] [&>svg]:stroke-[1.8]",
              "bg-[var(--kpi-wash)] text-[color:var(--kpi-icon)]",
            )}
          >
            {icon}
          </span>
        ) : null}
        <p
          data-stat-label=""
          className="min-w-0 text-sm font-medium leading-5 text-muted-foreground [overflow-wrap:anywhere]"
        >
          {label}
        </p>
        {interactive && iconPlacement === "leading" && (
          <ChevronRight
            aria-hidden="true"
            className="ml-auto size-4 shrink-0 text-muted-foreground motion-safe:transition-transform group-hover:translate-x-0.5"
          />
        )}
      </div>
      <div className="tier0-kpi-value mt-2 flex min-w-0 flex-wrap items-center gap-2">
        <p className="min-w-0 shrink-0 max-w-full [overflow-wrap:anywhere] text-[2rem] font-semibold leading-none tracking-tight tabular-nums text-foreground sm:text-4xl sm:leading-none">
          {typeof value === "number" ? <AnimatedNumber value={value} format={format} /> : value}
          {unit && (
            <span
              data-unit=""
              className="ml-1.5 inline-block text-base leading-none font-normal tracking-normal text-muted-foreground"
            >
              {unit}
            </span>
          )}
        </p>
        {history && (
          <div data-stat-history="" className="ml-auto w-1/3 min-w-16 max-w-36">
            {history}
          </div>
        )}
      </div>
      {(footer != null || trend) && (
        <div
          data-stat-footer=""
          className="mt-auto w-full min-w-0 space-y-1 pt-2 text-sm leading-5 text-muted-foreground tabular-nums [overflow-wrap:anywhere]"
        >
          {footer}
          {trend && (
            <p
              className={cn(
                "flex items-center gap-1 tabular-nums",
                trend.intent === "positive" && "text-state-running-fg",
                trend.intent === "negative" && "text-state-error-fg",
              )}
            >
              <TrendArrow direction={trend.direction} />
              {trend.label}
            </p>
          )}
        </div>
      )}
    </>
  );

  const cardClass = cn(
    "group relative flex h-full min-h-[7.25rem] min-w-0 flex-col rounded-xl border p-4 text-left",
    "border-border/80 bg-card shadow-card",
    interactive
      ? cn(
          "cursor-pointer touch-manipulation transition-[box-shadow,border-color,background-color] duration-150 motion-reduce:transition-none",
          FOCUS_FILL,
          !active && "hover:border-hover-line hover:shadow-card",
          "active:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          active && "bg-selected-surface",
        )
      : null,
    className,
  );

  if (interactive) {
    return (
      <button
        {...sourceProps(rest)}
        type="button"
        data-slot="stat-card"
        data-surface={surface}
        data-tone={tone}
        data-accent={tone === "default" ? accent : undefined}
        aria-pressed={active}
        className={cardClass}
        onClick={onClick}
      >
        {body}
      </button>
    );
  }

  return (
    <div
      {...sourceProps(rest)}
      data-slot="stat-card"
      data-surface={surface}
      data-tone={tone}
      data-accent={tone === "default" ? accent : undefined}
      className={cardClass}
    >
      {body}
    </div>
  );
}
