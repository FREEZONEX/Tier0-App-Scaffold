import type { ReactNode } from "react";
import { BackButton, type BackTarget } from "@/components/ui/back-button";
import { cn } from "@/lib/utils";
import { sourceProps } from "@/lib/source-location";

/** Single page heading inside the Shell. Keep operational context inline.
 * Only a real child route uses a back button. Avoid repeating navigation above the title. */
export interface PageHeaderProps {
  title: ReactNode;
  /** A short scope beside the title, e.g. current shift or lot. */
  context?: ReactNode;
  actions?: ReactNode;
  /** Parent level for the back button left of the title. */
  back?: BackTarget;
  className?: string;
}

export function PageHeader({ title, context, actions, back, className, ...rest }: PageHeaderProps) {
  return (
    <div
      {...sourceProps(rest)}
      data-slot="page-header"
      data-level={back ? "detail" : undefined}
      className={cn(
        "flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 sm:gap-x-6 sm:gap-y-3 sm:pb-1",
        className,
      )}
    >
      <div className={cn("flex min-w-0 max-w-full items-center gap-3", context && actions && !back && "max-sm:flex-[1_1_10rem]")}>
        {back ? <BackButton {...back} /> : null}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="typo-h3 text-balance [overflow-wrap:anywhere] tracking-tight text-foreground">
              {title}
            </h1>
            {context && (
              <span className="inline-flex min-w-0 max-w-full flex-wrap items-center gap-1.5 text-xs text-muted-foreground [overflow-wrap:anywhere] sm:text-sm">
                {context}
              </span>
            )}
          </div>
        </div>
      </div>
      {actions && (
        <div data-slot="page-action" className="ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-2">{actions}</div>
      )}
    </div>
  );
}
