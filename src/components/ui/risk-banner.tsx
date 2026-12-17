import type { ReactNode } from "react";
import { AlertTriangle, Info, OctagonAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { sourceProps } from "@/lib/source-location";

/**
 * RiskBanner — page-level summary of risk states in the data ("2 项物料即将
 * 过期，1 项已过期"). Render it at the top of a list/ledger page whenever the
 * dataset contains warning/error states; it carries the page's aggregate
 * signal so individual rows can stay calm (badge + accent, no red frames).
 */
export interface RiskBannerProps {
  severity: "info" | "warning" | "error";
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}

const severityConfig = {
  info: {
    icon: Info,
    tone: "bg-state-info-wash text-foreground [&>svg]:text-state-info-fg",
  },
  warning: {
    icon: AlertTriangle,
    tone: "bg-state-paused-wash text-foreground [&>svg]:text-state-paused-fg",
  },
  error: {
    icon: OctagonAlert,
    tone: "bg-state-error-wash text-foreground [&>svg]:text-state-error-fg",
  },
} as const;

export function RiskBanner({
  severity,
  children,
  action,
  className,
  ...rest
}: RiskBannerProps) {
  const { icon: Icon, tone } = severityConfig[severity];
  return (
    <div
      {...sourceProps(rest)}
      data-slot="risk-banner"
      role="status"
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border-0 px-4 py-3",
        tone,
        className,
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <div className="typo-body min-w-0 flex-[1_1_12rem] [overflow-wrap:anywhere]">{children}</div>
      {action && <div className="ml-auto flex max-w-full flex-wrap gap-2">{action}</div>}
    </div>
  );
}
