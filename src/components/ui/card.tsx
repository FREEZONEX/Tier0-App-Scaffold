import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Card — Tier0 panel: white surface, compact header aligned with the body,
 * roomy body. Keeps the scaffold Card API (title / actions / footer / accent /
 * flush). Put a lucide icon before the title text; it renders muted.
 *
 * Variants: "panel" (default — white header flush into white body),
 * "frame" (muted shell + inset panel for a toolbar-heavy work surface),
 * "plain" (compact nested cards for repeated objects such as lines or workshops).
 *
 * Headers stay compact (min-h-10, extra top padding), unfilled, and without a hairline —
 * depth comes from the workspace canvas and fine borders. Keep plain cards
 * on the card surface. Put status on the badge, keeping the readings clear.
 * KPI surfaces stay neutral; semantic tints belong to the icon tile or trend.
 * Exception rows use a semantic left bar (not a gray ring, and not an
 * accent on the outer Card). Routine work cards stay white.
 */
export interface CardProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  title?: ReactNode;
  /** Page sections follow the h1. Use h3 or h4 when nesting sections. */
  headingLevel?: 2 | 3 | 4;
  /**
   * Header extra actions. Use `Button size="sm" variant="outline"`
   * (e.g. 维保中心 / 全部模具). Do not put brand-green `TextButton`s here.
   */
  actions?: ReactNode;
  footer?: ReactNode;
  accent?: "running" | "paused" | "error" | "info";
  /** Remove default body padding (e.g. to place a table flush). */
  flush?: boolean;
  variant?: "panel" | "frame" | "plain";
}

const accentClass: Record<NonNullable<CardProps["accent"]>, string> = {
  running: "border-l-[3px] border-l-[color:var(--state-running-fg)]",
  paused: "border-l-[3px] border-l-[color:var(--state-paused-fg)]",
  error: "border-l-[3px] border-l-[color:var(--state-error-fg)]",
  info: "border-l-[3px] border-l-[color:var(--state-info-fg)]",
};

/**
 * Nested exception rows: semantic left bar + soft fill, no extra ring.
 * error = severe (red), paused = mid (amber), info = low (graphite).
 * Put these inside a plain Card — do not also accent the outer shell.
 */
export const exceptionItemClass = {
  error:
    "rounded-[4px] border-l-[3px] border-l-[color:var(--state-error-fg)] bg-state-error-wash p-3",
  paused:
    "rounded-[4px] border-l-[3px] border-l-[color:var(--state-paused-fg)] bg-state-paused-wash p-3",
  info:
    "rounded-[4px] border-l-[3px] border-l-[color:var(--state-info-fg)] bg-state-info-wash p-3",
} as const;

export function Card({
  title,
  headingLevel = 2,
  actions,
  footer,
  accent,
  flush = false,
  variant = "panel",
  className,
  children,
  ...props
}: CardProps) {
  const Heading = `h${headingLevel}` as const;
  const framed = variant === "frame";
  const panel = variant === "panel";
  const hasHeader = Boolean(title || actions);

  return (
    <div
      data-slot="card"
      data-variant={variant}
      className={cn(
        "group/card flex min-w-0 flex-col rounded-[4px] text-sm text-card-foreground",
        framed && "gap-1 border border-border bg-workspace p-1",
        panel &&
          "overflow-hidden rounded-xl border border-border/80 bg-card shadow-card",
        variant === "plain" && "overflow-hidden bg-card border border-border/70",
        !framed && accent && accentClass[accent],
        className,
      )}
      {...props}
    >
      {hasHeader && (
        <div
          data-slot="card-header"
          className={cn(
            "flex flex-wrap items-center justify-between gap-x-3 gap-y-2",
            framed && "min-h-10 px-3 pb-2 pt-3",
            panel && "min-h-10 px-3 pt-3 pb-1 sm:px-4 sm:pt-3.5 sm:pb-2",
            variant === "plain" && "px-3 pt-2.5 pb-0 sm:px-4",
          )}
        >
          {title && (
            <Heading
              data-slot="card-title"
              className={cn(
                "flex min-w-0 max-w-full items-center gap-2 [overflow-wrap:anywhere] font-semibold tracking-tight text-foreground",
                "[&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.75] [&_svg]:text-muted-foreground",
                framed && "text-sm",
                panel && "text-base leading-snug",
                variant === "plain" && "text-sm font-semibold leading-snug",
              )}
            >
              {title}
            </Heading>
          )}
          {actions && (
            <div
              data-slot="card-action"
              className="flex min-w-0 max-w-full flex-wrap items-center justify-end gap-2 [&>*]:max-w-full"
            >
              {actions}
            </div>
          )}
        </div>
      )}
      <div
        data-slot="card-content"
        className={cn(
          "min-w-0",
          footer != null && "grow",
          framed &&
            "grow overflow-hidden rounded-[4px] border border-border bg-card shadow-xs",
          framed && accent && accentClass[accent],
          flush &&
            "[&_[data-slot=data-grid]]:rounded-none [&_[data-slot=data-grid]]:border-0",
          !flush &&
            (panel
              ? (hasHeader ? "px-3 pb-3 pt-2 sm:px-4 sm:pb-4" : "p-3 sm:p-4")
              : hasHeader
                ? "p-3 sm:px-4 sm:pb-4"
                : "p-3 sm:p-4"),
        )}
      >
        {children}
      </div>
      {footer != null && (
        <div
          data-slot="card-footer"
          className={cn(
            "min-w-0 text-xs leading-5 text-muted-foreground [overflow-wrap:anywhere]",
            framed ? "px-3 py-1" : "border-t border-border/70 px-3 py-2.5 sm:px-4",
          )}
        >
          {footer}
        </div>
      )}
    </div>
  );
}
