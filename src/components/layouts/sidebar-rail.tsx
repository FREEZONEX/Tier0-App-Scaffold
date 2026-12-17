import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

interface SidebarRailProps extends ComponentPropsWithoutRef<"nav"> {
  collapsed: boolean;
  drawer?: boolean;
  as?: "nav" | "aside";
}

export function SidebarRail({ as: Element = "nav", collapsed, drawer, className, ...props }: SidebarRailProps) {
  return <Element {...props} className={cn(
    "tier0-sidebar-rail flex h-full min-h-0 shrink-0 flex-col bg-sidebar text-sidebar-foreground transition-[width] duration-200 ease-out motion-reduce:transition-none",
    drawer ? "w-full overflow-hidden rounded-[4px] border border-sidebar-border shadow-lg" : "border-r border-sidebar-border",
    !drawer && (collapsed ? "w-16" : "w-[13.5rem] xl:w-56"),
    className,
  )} />;
}

export function SidebarRailHeader({ collapsed, children }: Pick<SidebarRailProps, "collapsed" | "children">) {
  return <div className={cn("flex min-h-16 shrink-0 items-center overflow-hidden py-3",
    collapsed ? "justify-center" : "gap-2.5 pl-4 pr-3")}>{children}</div>;
}

/** Keep every destination reachable without reserving horizontal space for a scrollbar. */
export function SidebarRailMenu({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return <div {...props} className={cn("scrollbar-none min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2.5 pb-3 pt-2.5", className)} />;
}
