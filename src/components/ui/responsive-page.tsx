import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Ordinary workspace page. Add PageHeader and the work in reading order.
 * Supply a space-y-* class for a different rhythm or space-y-0 for a custom grid.
 */
export type ResponsivePageProps = HTMLAttributes<HTMLDivElement>;

export function ResponsivePage({
  className,
  children,
  ...props
}: ResponsivePageProps) {
  return (
    <div
      data-responsive-page="true"
      className={cn("page-shell space-y-[var(--tier0-page-gap)]", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export interface PageToolbarProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Search, filters, and view controls. */
  children?: ReactNode;
  /** Table actions such as export. Put page-level creation in PageHeader.actions. */
  actions?: ReactNode;
}

/**
 * PageToolbar — responsive filter/action composition. At narrow widths and
 * high browser zoom, actions move below the filters instead of shrinking the
 * controls or pushing the page wider than the viewport.
 */
export function PageToolbar({
  children,
  actions,
  className,
  ...props
}: PageToolbarProps) {
  return (
    <div
      data-page-toolbar="true"
      className={cn(
        "flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between",
        className,
      )}
      {...props}
    >
      {children && (
        <div className="tier0-filter-row flex min-w-0 max-w-full flex-wrap items-center gap-2 sm:flex-1 sm:basis-56">
          {children}
        </div>
      )}
      {actions && (
        <div className="ml-auto flex w-full min-w-0 flex-wrap items-center justify-end gap-2 sm:w-auto [&>*]:max-w-full">
          {actions}
        </div>
      )}
    </div>
  );
}
