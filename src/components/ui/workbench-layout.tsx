import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ResponsivePage } from "@/components/ui/responsive-page";

/**
 * WorkbenchLayout is an optional arrangement for a queue or table with
 * supporting context. Omit unneeded sections. For a different reading order
 * compose the same primitives directly in ResponsivePage.
 *
 * At wide breakpoints the optional `aside` becomes a restrained 2:1 column
 * that stays in view while the main queue scrolls; on smaller screens every
 * region stacks naturally.
 */
export interface WorkbenchLayoutProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  header: ReactNode;
  /** Range or scope controls (PageToolbar), kept out of the title and KPIs. */
  scope?: ReactNode;
  /** One actionable summary, e.g. RiskBanner. Omit when nothing needs attention. */
  priority?: ReactNode;
  metrics?: ReactNode;
  /** Independent cards, one divided surface, or a caller-owned summary with its own layout. */
  metricLayout?: "cards" | "grouped" | "custom";
  aside?: ReactNode;
  /** Put intervention and context beside a wide queue, in reading order when narrow. */
  layout?: "default" | "split";
  below?: ReactNode;
  children: ReactNode;
}

export function WorkbenchLayout({
  header,
  layout = "default",
  scope,
  priority,
  metrics,
  metricLayout = "cards",
  aside,
  below,
  className,
  children,
  ...props
}: WorkbenchLayoutProps) {
  const split = layout === "split" && Boolean(priority || aside);
  return (
    <ResponsivePage data-workbench="" className={cn(className)} {...props}>
      {header}
      {scope}
      {!split && priority}

      {metricLayout === "custom"
        ? metrics
        : metrics && (
            <section
              data-metrics={metricLayout}
              className={cn("grid", metricLayout === "cards" && "gap-4")}
            >
              {metrics}
            </section>
          )}

      <div
        className={cn(
          "grid min-w-0 items-start gap-4",
          split ? "tier0-workbench-split" : aside && "tier0-workbench-aside",
        )}
      >
        {split && priority && (
          <div data-priority="" className="min-w-0">
            {priority}
          </div>
        )}
        <section className="min-w-0">{children}</section>
        {aside && (
          <aside className={cn("min-w-0 space-y-4", !split && "self-start")}>{aside}</aside>
        )}
      </div>

      {below}
    </ResponsivePage>
  );
}
