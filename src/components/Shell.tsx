"use client";

import { SidebarRail, SidebarRailHeader, SidebarRailMenu } from "@/components/layouts/sidebar-rail";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  createElement,
  useState,
  useEffect,
  useRef,
  useSyncExternalStore,
  type ElementType,
  type ReactNode,
} from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Lock,
  Menu,
  X,
} from "lucide-react";
import { AccountSummary } from "@/components/ui/account-summary";
import { getEffectiveActions } from "@/lib/permissions";
import { Popover } from "@/components/kit/ui/popover";
import { Tooltip } from "@/components/kit/ui/tooltip";
import { OfflineBanner } from "@/components/ui/offline-banner";
import { cn } from "@/lib/utils";
import { sourceProps } from "@/lib/source-location";
import type { AppUser } from "@/lib/users";
import { APP_ICON, APP_NAME, filterSidebarModules } from "@/lib/app-chrome";
import { NavigationSearch } from "@/components/ui/navigation-search";
import { useLocale, useUiText } from "@/lib/locale";
import { resolveNavIconComponent } from "./nav-icons";
import { getRoleMetadata } from "@/lib/role-metadata";
import {
  defaultModules,
  filterVisibleModules,
  type NavModule,
  validateNavigationModules,
} from "./shell-modules";

const COLLAPSED_STORAGE_KEY = "tier0-shell-collapsed";
const COLLAPSED_STORAGE_EVENT = "tier0-shell-collapsed-change";

const sidebarItemBase =
  "group flex items-center rounded-[4px] text-sm font-medium pointer-coarse:min-h-11 transition-[background-color,color,transform] duration-[var(--motion-fast)] ease-[var(--motion-ease)] focus:outline-none focus-visible:bg-sidebar-accent focus-visible:text-foreground";
const sidebarItemActive =
  "bg-muted text-foreground";
// Hover is a lighter fill than the selection, so hovering never looks like the current page.
const sidebarItemInactive =
  "text-muted-foreground hover:bg-muted/50 hover:text-foreground active:translate-x-px";
function normalizeMenuPath(value: string): string {
  if (!value) {
    return "/";
  }

  const withLeadingSlash = value.startsWith("/") ? value : `/${value}`;
  return withLeadingSlash === "/"
    ? "/"
    : withLeadingSlash.replace(/\/+$/, "");
}

function isMenuHrefActive(href: string, pathname: string): boolean {
  const normalizedHref = normalizeMenuPath(href);
  const normalizedPathname = normalizeMenuPath(pathname);

  if (normalizedHref === "/") {
    return normalizedPathname === "/";
  }

  return (
    normalizedPathname === normalizedHref ||
    normalizedPathname.startsWith(`${normalizedHref}/`)
  );
}

function collectActiveCandidates(
  modules: NavModule[],
  pathname: string,
  candidates: Array<{ key: string; href: string; order: number }> = [],
): Array<{ key: string; href: string; order: number }> {
  for (const module of modules) {
    if (module.href && isMenuHrefActive(module.href, pathname)) {
      candidates.push({
        key: module.key,
        href: normalizeMenuPath(module.href),
        order: candidates.length,
      });
    }

    if (module.children?.length) {
      collectActiveCandidates(module.children, pathname, candidates);
    }
  }

  return candidates;
}

function getActiveModuleKey(
  modules: NavModule[],
  pathname: string,
): string | undefined {
  return collectActiveCandidates(modules, pathname).sort((a, b) => {
    if (a.href.length !== b.href.length) {
      return b.href.length - a.href.length;
    }

    return a.order - b.order;
  })[0]?.key;
}

function isModuleInActiveBranch(
  module: NavModule,
  activeModuleKey: string | undefined,
): boolean {
  if (!activeModuleKey) {
    return false;
  }

  return (
    module.key === activeModuleKey ||
    (module.children?.some((child) =>
      isModuleInActiveBranch(child, activeModuleKey),
    ) ??
      false)
  );
}

function getCollapsedSnapshot() {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(COLLAPSED_STORAGE_KEY) === "true";
}

function getCollapsedServerSnapshot() {
  return false;
}

function subscribeCollapsed(listener: () => void) {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener("storage", listener);
  window.addEventListener(COLLAPSED_STORAGE_EVENT, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(COLLAPSED_STORAGE_EVENT, listener);
  };
}

function setStoredCollapsed(value: boolean) {
  if (typeof window === "undefined") return;
  localStorage.setItem(COLLAPSED_STORAGE_KEY, String(value));
  window.dispatchEvent(new Event(COLLAPSED_STORAGE_EVENT));
}

/**
 * Sidebar icons: a lucide component import, a name from the curated
 * `NAV_ICON_LIBRARY`, or — when neither is given or usable — an icon matched
 * from the label (「报修单」→ Wrench). See `./nav-icons`. Anything else falls
 * through to the letter mark, so the collapsed rail never shows an empty entry.
 */
function resolveNavIcon(icon: unknown, label: string): ElementType | null {
  return resolveNavIconComponent(icon, label);
}

/** Collapsed-rail tooltip: the name, plus why the entry is locked. */
function navTitle(module: NavModule): string {
  return module.disabledReason ? `${module.label}：${module.disabledReason}` : module.label;
}

const navIconMotion =
  "transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]";

function NavIcon({
  icon,
  label,
  className,
}: {
  icon: unknown;
  label: string;
  className: string;
}) {
  const component = resolveNavIcon(icon, label);
  if (component) {
    return createElement(component, {
      "aria-hidden": true,
      className: cn("shrink-0", navIconMotion, className),
    });
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[3px] border border-current text-[10px] font-semibold leading-none",
        navIconMotion,
        className,
      )}
    >
      {Array.from(label.trim())[0] ?? "·"}
    </span>
  );
}

export function Shell({
  modules = defaultModules,
  user,
  children,
  /** Gallery / chrome demos: render only the collapsible sidebar rail. */
  sidebarOnly = false,
  ...rest
}: {
  modules?: NavModule[];
  user?: AppUser | null;
  children?: ReactNode;
  sidebarOnly?: boolean;
}) {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const uiText = useUiText();
  const locale = useLocale();
  const navigate = useNavigate();
  validateNavigationModules(modules);
  const sidebarModules = filterVisibleModules(
    filterSidebarModules(modules),
    user?.roles,
  );
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const fade = mainRef.current?.lastElementChild?.animate?.([{ opacity: 0.8 }, { opacity: 1 }], {
      duration: 140, easing: "ease-out",
    });
    return () => fade?.cancel();
  }, [pathname]);
  const activeModuleKey = getActiveModuleKey(sidebarModules, pathname);
  const assignedRoles = user?.roles ?? [];
  const roleLabel = assignedRoles
    .map((role) => getRoleMetadata(role).label)
    .join(" · ");
  const collapsed = useSyncExternalStore(
    subscribeCollapsed,
    getCollapsedSnapshot,
    getCollapsedServerSnapshot,
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(
    {},
  );
  /** Collapsed rail: the group whose children are shown in a flyout beside it. */
  const [flyoutGroup, setFlyoutGroup] = useState<string | null>(null);

  function toggleCollapsed() {
    setStoredCollapsed(!collapsed);
  }

  function toggleGroup(key: string) {
    setExpandedGroups((current) => ({
      ...current,
      [key]: !current[key],
    }));
  }

  function destinations(modules: NavModule[], group?: string): { id: string; label: string; group?: string; open: () => void }[] {
    return modules.filter(mod => !mod.locked).flatMap(mod => [
      ...(mod.href ? [{id: mod.key, label: mod.label, group, open: () => {setMobileOpen(false); void navigate({to: mod.href as never});}}] : []),
      ...destinations(mod.children ?? [], mod.label),
    ]);
  }

  /** One child entry; used by the expanded group list and by the collapsed-rail flyout. */
  function renderChildLink(child: NavModule, onNavigate: () => void, nested = false) {
    const childTitle = navTitle(child);
    const isChildActive = child.key === activeModuleKey;

    return (
      <Link
        key={child.key}
        to={child.href as never}
        // router-core 1.171.14: https://github.com/TanStack/router/issues/7759
        preload={false}
        activeOptions={{ exact: true }}
        title={childTitle}
        aria-disabled={child.locked || undefined}
        aria-current={isChildActive ? "page" : undefined}
        onClick={(event) => {
          if (child.locked) {
            event.preventDefault();
            return;
          }
          onNavigate();
        }}
        className={cn(
          sidebarItemBase,
          nested ? "min-h-9 gap-2 py-1 pl-3 pr-3" : "min-h-9 gap-2 px-3",
          isChildActive
            ? sidebarItemActive
            : sidebarItemInactive,
          child.locked ? "opacity-70" : "",
        )}
      >
        {!nested && (
          <NavIcon icon={child.icon} label={child.label} className="size-3.5 shrink-0 text-muted-foreground" />
        )}
        <span className={cn("min-w-0 truncate whitespace-nowrap", isChildActive && "font-normal text-black dark:text-foreground")}>
          {child.label}
        </span>
        {child.badge ? (
          <span className="ml-auto shrink-0 rounded-[4px] border border-border bg-background px-1.5 py-0.5 font-mono text-xs leading-none text-muted-foreground">
            {child.badge}
          </span>
        ) : null}
        {child.locked ? (
          <Lock
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground",
              child.badge ? "" : "ml-auto",
            )}
          />
        ) : null}
      </Link>
    );
  }

  function renderSidebar({
    isCollapsed,
    showCollapseControl,
    showCloseControl = false,
  }: {
    isCollapsed: boolean;
    showCollapseControl: boolean;
    showCloseControl?: boolean;
  }) {
    const showBrandIdentity = !isCollapsed || showCloseControl;

    return (
      <SidebarRail collapsed={isCollapsed} drawer={showCloseControl}>
        <SidebarRailHeader collapsed={!showBrandIdentity}>
          {showBrandIdentity && (
            <div className="flex shrink-0 items-center">
              <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-[4px] bg-sidebar-primary">
                <img
                  src={APP_ICON}
                  alt={`${APP_NAME} icon`}
                  className="size-full rounded-[inherit] object-cover dark:opacity-90"
                />
              </div>
            </div>
          )}
          {!isCollapsed && showBrandIdentity && (
            <div
              className={cn(
                "overflow-hidden animate-in fade-in-0 duration-200",
                // Desktop rail animates its width: lay the name out at the expanded width (w-60 minus icon, button, gaps, padding) so it never reflows mid-transition.
                showCloseControl ? "min-w-0" : "w-[126px] shrink-0",
              )}
            >
              <p
                className="line-clamp-2 break-words text-sm font-semibold leading-5"
                title={APP_NAME}
              >
                {APP_NAME}
              </p>
            </div>
          )}
          {(showCollapseControl || showCloseControl) && (
            <div
              className={cn(
                "flex shrink-0 items-center gap-2",
                isCollapsed ? "" : "ml-auto",
              )}
            >
              {showCollapseControl && (
                <button
                  type="button"
                  onClick={toggleCollapsed}
                  aria-expanded={!isCollapsed}
                  aria-label={isCollapsed ? uiText("expandSidebar") : uiText("collapseSidebar")}
                  title={isCollapsed ? uiText("expandSidebar") : uiText("collapseSidebar")}
                  className="inline-flex size-8 items-center justify-center rounded-[4px] border border-transparent bg-transparent text-muted-foreground transition-[background-color,color,transform] duration-[var(--motion-fast)] ease-[var(--motion-ease)] hover:bg-sidebar-accent hover:text-foreground focus:outline-none focus-visible:bg-sidebar-accent focus-visible:text-foreground active:scale-95 pointer-coarse:size-11"
                >
                  {isCollapsed ? (
                    <ChevronRight className="size-4" />
                  ) : (
                    <ChevronLeft className="size-4" />
                  )}
                </button>
              )}
              {showCloseControl && (
                <button
                  type="button"
                  aria-label={uiText("closeNavigation")}
                  className="inline-flex size-8 items-center justify-center rounded-[4px] border border-transparent bg-transparent text-muted-foreground transition-[background-color,color,transform] duration-[var(--motion-fast)] ease-[var(--motion-ease)] hover:bg-sidebar-accent hover:text-foreground focus:outline-none focus-visible:bg-sidebar-accent focus-visible:text-foreground active:scale-95 pointer-coarse:size-11"
                  onClick={() => setMobileOpen(false)}
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          )}
        </SidebarRailHeader>

        {/* Modules */}
        {destinations(sidebarModules).length > 5 && <div className="px-2 pt-2"><NavigationSearch destinations={destinations(sidebarModules)} english={locale==="en"} compact={isCollapsed}/></div>}
        <SidebarRailMenu>
          {sidebarModules.map((mod) => {
            const hasChildren = Boolean(mod.children?.length);
            const isDirectActive = mod.key === activeModuleKey;
            const hasActiveDescendant =
              mod.children?.some((child) =>
                isModuleInActiveBranch(child, activeModuleKey),
              ) ??
              false;
            const isExpanded =
              !isCollapsed &&
              (expandedGroups[mod.key] ??
                (isDirectActive || hasActiveDescendant));

            if (hasChildren) {
              const groupTitle = navTitle(mod);
              return (
                <div key={mod.key} className="mb-1">
                  <Popover
                    trigger="click"
                    placement="right-start"
                    offset={10}
                    disabled={!isCollapsed || Boolean(mod.locked)}
                    open={isCollapsed && flyoutGroup === mod.key}
                    onOpenChange={(open) => setFlyoutGroup(open ? mod.key : null)}
                    aria-label={mod.label}
                    anchorClassName="flex w-full"
                    className="min-w-48 p-1.5"
                    content={({ close }) => (
                      <div className="flex flex-col gap-0.5">
                        <p className="px-3 pb-1 pt-1 text-xs font-medium text-muted-foreground">{mod.label}</p>
                        {mod.children?.map((child) => renderChildLink(child, close))}
                      </div>
                    )}
                  >
                  <Tooltip title={groupTitle} disabled={!isCollapsed || flyoutGroup === mod.key} placement="right" anchorClassName="flex w-full">
                  <button
                    type="button"
                    aria-expanded={isCollapsed ? flyoutGroup === mod.key : isExpanded}
                    aria-disabled={mod.locked || undefined}
                    aria-current={isDirectActive ? "page" : undefined}
                    title={isCollapsed ? undefined : mod.disabledReason}
                    aria-label={isCollapsed ? mod.label : undefined}
                    onClick={() => {
                      // Collapsed: the surrounding Popover opens the child flyout.
                      if (mod.locked || isCollapsed) {
                        return;
                      }

                      toggleGroup(mod.key);
                    }}
                    className={cn(
                      sidebarItemBase,
                      "min-h-10 w-full",
                      isDirectActive || (hasActiveDescendant && !isExpanded) ? sidebarItemActive : sidebarItemInactive,
                      mod.locked ? "opacity-70" : "",
                      isCollapsed ? "justify-center px-0" : "gap-2.5 pl-4 pr-3",
                    )}
                  >
                    <NavIcon icon={mod.icon} label={mod.label} className="size-4 shrink-0 text-muted-foreground" />
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate whitespace-nowrap text-left transition-[max-width,opacity,transform] duration-200 ease-[cubic-bezier(0.2,0,0,1)]",
                        isDirectActive || (hasActiveDescendant && !isExpanded) ? "font-normal text-black dark:text-foreground" : "",
                        isCollapsed
                          ? "max-w-0 -translate-x-1 opacity-0"
                          : "max-w-36 translate-x-0 opacity-100",
                      )}
                      aria-hidden={isCollapsed}
                    >
                      {mod.label}
                    </span>
                    {!isCollapsed && mod.badge ? (
                      <span className="shrink-0 rounded-[4px] border border-border bg-background px-1.5 py-0.5 font-mono text-xs leading-none text-muted-foreground">
                        {mod.badge}
                      </span>
                    ) : null}
                    {!isCollapsed && mod.locked ? (
                      <Lock className="size-3.5 shrink-0 text-muted-foreground" />
                    ) : null}
                    {!isCollapsed && (
                      <ChevronDown
                        className={cn(
                          "size-3.5 shrink-0 text-muted-foreground transition-transform duration-150",
                          isExpanded ? "rotate-180" : "rotate-0",
                        )}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                  </Tooltip>
                  </Popover>
                  {!isCollapsed && isExpanded && (
                    <div className="relative ml-7">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-2 bottom-2 left-0 w-px bg-sidebar-border"
                      />
                      <div className="pl-3">
                        {mod.children?.map((child) =>
                          renderChildLink(child, () => setMobileOpen(false), true),
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            }

            return (
              <Tooltip key={mod.key} title={navTitle(mod)} disabled={!isCollapsed} placement="right" anchorClassName="flex w-full">
              <Link
                // `as never`: defaultModules is mutated by the Agent at build time,
                // so the router-typed `to` prop cannot statically know the routes
                // an agent will introduce. Type-safety is preserved everywhere
                // else Link is used directly.
                to={mod.href as never}
                // router-core 1.171.14: https://github.com/TanStack/router/issues/7759
                preload={false}
                activeOptions={{ exact: true }}
                title={isCollapsed ? undefined : mod.disabledReason}
                aria-label={isCollapsed ? mod.label : undefined}
                aria-disabled={mod.locked || undefined}
                aria-current={isDirectActive ? "page" : undefined}
                onClick={(event) => {
                  if (mod.locked) {
                    event.preventDefault();
                    return;
                  }
                  setMobileOpen(false);
                }}
                className={cn(
                  sidebarItemBase,
                  "mb-1 min-h-10 w-full",
                  isDirectActive ? sidebarItemActive : sidebarItemInactive,
                  mod.locked ? "opacity-70" : "",
                  isCollapsed ? "justify-center px-0" : "gap-2.5 pl-4 pr-3",
                )}
              >
                <NavIcon icon={mod.icon} label={mod.label} className="size-4 shrink-0 text-muted-foreground" />
                <span
                  className={cn(
                    "min-w-0 truncate whitespace-nowrap transition-[max-width,opacity,transform] duration-200 ease-[cubic-bezier(0.2,0,0,1)]",
                    isDirectActive && "font-normal text-black dark:text-foreground",
                    isCollapsed
                      ? "max-w-0 -translate-x-1 opacity-0"
                      : "max-w-40 translate-x-0 opacity-100",
                  )}
                  aria-hidden={isCollapsed}
                >
                  {mod.label}
                </span>
                {!isCollapsed && mod.badge ? (
                  <span className="ml-auto shrink-0 rounded-[4px] border border-border bg-background px-1.5 py-0.5 font-mono text-xs leading-none text-muted-foreground">
                    {mod.badge}
                  </span>
                ) : null}
                {!isCollapsed && mod.locked ? (
                  <Lock
                    className={cn(
                      "size-3.5 shrink-0 text-muted-foreground",
                      mod.badge ? "" : "ml-auto",
                    )}
                  />
                ) : null}
              </Link>
              </Tooltip>
            );
          })}
        </SidebarRailMenu>

        {/* Account — always visible at the bottom of the rail. */}
        <div className={cn("shrink-0 border-t border-sidebar-border bg-sidebar py-3", isCollapsed ? "px-2" : "px-3")}>
          <AccountSummary name={user?.displayName ?? uiText("loading")} avatar={user?.avatarUrl}
            compact={isCollapsed} role={roleLabel} title={uiText("roleDetails")}>
            <p className="mb-2 text-sm font-medium">{uiText("permissions")}</p>
            {getEffectiveActions(assignedRoles).length ? <ul className="space-y-1 text-sm">{getEffectiveActions(assignedRoles).map(action => <li key={action}>{action}</li>)}</ul> : <p className="text-sm text-muted-foreground">{uiText("noPermissions")}</p>}
          </AccountSummary>
        </div>
      </SidebarRail>
    );
  }

  if (sidebarOnly) {
    return (
      <div {...sourceProps(rest)} className="flex h-full min-h-[560px] overflow-hidden rounded-[4px] border border-border bg-background text-foreground shadow-xs">
        {renderSidebar({ isCollapsed: collapsed, showCollapseControl: true })}
      </div>
    );
  }

  return (
    <div {...sourceProps(rest)} className="flex h-dvh overflow-hidden bg-background text-foreground">
      <div className="hidden md:block">
        {renderSidebar({ isCollapsed: collapsed, showCollapseControl: true })}
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <button
            type="button"
            aria-label={uiText("closeNavigation")}
            className="absolute inset-0 bg-black/40 supports-[backdrop-filter]:bg-black/30 supports-[backdrop-filter]:backdrop-blur-[2px] animate-[tier0-fade_160ms_ease-out]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full w-full max-w-[min(18rem,calc(100vw-0.75rem))] p-2 animate-[tier0-drawer-left_220ms_var(--motion-ease)]">
            {renderSidebar({
              isCollapsed: false,
              showCollapseControl: false,
              showCloseControl: true,
            })}
          </div>
        </div>
      )}

      <main ref={mainRef} className="page-y-scroll min-h-0 min-w-0 flex-1 bg-workspace">
        <OfflineBanner />
        <div className="flex h-14 items-center bg-card px-4 md:hidden">
          <button
            type="button"
            aria-label={uiText("openNavigation")}
            className="inline-flex size-10 items-center justify-center rounded-[4px] border border-border bg-card pointer-coarse:size-11 text-foreground shadow-sm transition-[background-color,border-color,box-shadow,transform] duration-[var(--motion-fast)] ease-[var(--motion-ease)] hover:border-border-strong hover:bg-muted hover:shadow-md focus:outline-none focus-visible:border-border-strong focus-visible:bg-muted active:scale-95"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="size-4" />
          </button>
        </div>
        {/* Operational pages fill the available workspace width. Forms and
            long text may constrain their own content blocks for readability;
            wide tables/boards keep horizontal scrolling inside the page. */}
        <div className="w-full min-w-0">{children}</div>
      </main>
    </div>
  );
}
