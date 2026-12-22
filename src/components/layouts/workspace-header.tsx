import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Menu } from "lucide-react";
import { APP_ICON } from "@/lib/app-chrome";
import { useAppName, useUiText } from "@/lib/locale";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Measure a stable first-row gap so moving the links to a second row cannot
 * change the fit calculation. Long translations fall back to the same drawer. */
export function WorkspaceHeader({
  children,
  account,
  actions,
  onMenu,
  name: nameProp,
  brandIcon = APP_ICON,
}: {
  children?: ReactNode;
  account?: ReactNode;
  actions?: ReactNode;
  onMenu: () => void;
  /** The App name in the current language (`useAppName()`) when omitted. */
  name?: string;
  brandIcon?: string;
}) {
  const ui = useUiText();
  const appName = useAppName();
  const name = nameProp ?? appName;
  const gap = useRef<HTMLDivElement>(null);
  const links = useRef<HTMLElement>(null);
  const hasLinks = children != null;
  const [layout, setLayout] = useState<"inline" | "stack" | "menu">("menu");
  useLayoutEffect(() => {
    const box = gap.current;
    const nav = links.current;
    const header = box?.parentElement;
    if (!box || !nav || !header || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const width = nav.scrollWidth;
      const room = header.clientWidth - 2 * parseFloat(getComputedStyle(header).paddingLeft);
      setLayout(width <= box.clientWidth ? "inline" : width <= room ? "stack" : "menu");
    });
    [box, nav, header].forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [hasLinks]);

  const menu = !hasLinks || layout === "menu";
  return (
    <header
      className={cn(
        "relative grid shrink-0 grid-rows-[minmax(3.5rem,auto)] items-center gap-x-2 overflow-hidden border-b bg-card px-3 lg:gap-x-4 lg:px-5 md:grid-rows-[minmax(4rem,auto)]",
        actions
          ? "grid-cols-[minmax(0,auto)_minmax(2.75rem,1fr)_auto_auto]"
          : "grid-cols-[minmax(0,auto)_minmax(2.75rem,1fr)_auto]",
      )}
    >
      <div
        className={cn(
          "col-start-1 row-start-1 flex min-w-0 max-w-52 items-center gap-2.5",
          hasLinks && "sm:pr-3 lg:mr-1 lg:max-w-64 lg:pr-5",
          layout === "inline" && hasLinks && "sm:shadow-[inset_-1px_0_var(--border)]",
        )}
      >
        <img className="size-8 shrink-0 rounded-md" src={brandIcon} alt="" />
        <strong className="truncate text-base font-semibold tracking-tight" title={name}>
          {name}
        </strong>
      </div>
      <div ref={gap} className="col-start-2 row-start-1 flex min-w-0">
        {menu && (
          <Button
            className="ml-auto size-11"
            variant="ghost"
            size="icon"
            onClick={onMenu}
            aria-label={ui("openNavigation")}
            aria-haspopup="dialog"
          >
            <Menu />
          </Button>
        )}
      </div>
      {children && (
        <nav
          ref={links}
          aria-label={name}
          className={cn(
            "tier0-top-nav flex w-max items-center gap-1",
            menu ? "invisible fixed" : "relative",
            layout === "inline" ? "col-start-2 row-start-1" : "col-span-full row-start-2 pb-2",
          )}
        >
          {children}
        </nav>
      )}
      {actions && <div className="col-start-3 row-start-1">{actions}</div>}
      {account && (
        <div
          className={cn(
            "row-start-1 max-w-44 border-l pl-3 lg:pl-4",
            actions ? "col-start-4" : "col-start-3",
            menu && "hidden md:block",
          )}
        >
          {account}
        </div>
      )}
    </header>
  );
}
