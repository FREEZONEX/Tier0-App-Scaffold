"use client";

import { SidebarRail, SidebarRailHeader, SidebarRailMenu } from "@/components/layouts/sidebar-rail";
import { WorkspaceContent } from "@/components/layouts/workspace-content";
import { WorkspaceHeader } from "@/components/layouts/workspace-header";
import { useOverlayLifecycle } from "@/components/overlays/overlay-lifecycle";
import { Link, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import {
  createElement,
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type ElementType,
  type ReactNode,
} from "react";
import {
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Lock,
  ExternalLink,
  X,
} from "lucide-react";
import type { DropdownMenuProps } from "@/components/kit/ui/dropdown-menu";
import { AccountSummary } from "@/components/ui/account-summary";
import { getEffectiveActions } from "@/lib/permissions";
import { Popover } from "@/components/kit/ui/popover";
import { Tooltip } from "@/components/kit/ui/tooltip";
import { cn } from "@/lib/utils";
import { sourceProps } from "@/lib/source-location";
import type { AppUser } from "@/lib/users";
import { APP_ICON as DEFAULT_APP_ICON, filterSidebarModules } from "@/lib/app-chrome";
import { NavigationSearch } from "@/components/ui/navigation-search";
import { useAppName, useLocale, useUiText } from "@/lib/locale";
import { resolveNavIconComponent } from "./nav-icons";
import { getRoleMetadata } from "@/lib/role-metadata";
import {
  defaultModules,
  filterVisibleModules,
  type NavModule,
  type NavigationMode,
  usesTopNavigation,
  resolveWorkspaceDensity,
  type WorkspaceDensity,
  validateNavigationModules,
} from "./shell-modules";

const COLLAPSED_STORAGE_KEY = "tier0-shell-collapsed";
const COMPACT_RAIL = "(min-width: 48rem) and (max-width: 67.99rem)";
const COLLAPSED_STORAGE_EVENT = "tier0-shell-collapsed-change";

const sidebarItemBase =
  "tier0-nav-link group flex items-center rounded-[4px] text-sm font-medium pointer-coarse:min-h-11 transition-[background-color,color,transform] duration-[var(--motion-fast)] ease-[var(--motion-ease)] focus:outline-none focus-visible:bg-sidebar-accent focus-visible:text-foreground";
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
  if (window.matchMedia?.(COMPACT_RAIL).matches) return sessionStorage.getItem(COLLAPSED_STORAGE_KEY) !== "false";
  return localStorage.getItem(COLLAPSED_STORAGE_KEY) === "true";
}

function getCollapsedServerSnapshot() {
  return false;
}

function subscribeCollapsed(listener: () => void) {
  if (typeof window === "undefined") return () => undefined;
  const media = window.matchMedia?.(COMPACT_RAIL);
  media?.addEventListener?.("change", listener);
  window.addEventListener("storage", listener);
  window.addEventListener(COLLAPSED_STORAGE_EVENT, listener);
  return () => {
    media?.removeEventListener?.("change", listener);
    window.removeEventListener("storage", listener);
    window.removeEventListener(COLLAPSED_STORAGE_EVENT, listener);
  };
}

function setStoredCollapsed(value: boolean) {
  if (typeof window === "undefined") return;
  const storage = window.matchMedia?.(COMPACT_RAIL).matches ? sessionStorage : localStorage;
  storage.setItem(COLLAPSED_STORAGE_KEY, String(value));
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
  navigation = "sidebar",
  density = "auto",
  brandIcon,
  headerActions,
  accountDetails,
  accountMenu,
  name: nameProp,
  ...rest
}: {
  modules?: NavModule[];
  user?: AppUser | null;
  children?: ReactNode;
  sidebarOnly?: boolean;
  /** Sidebar by default. Use top for an explicit flat top bar, auto for up to three links. */
  navigation?: NavigationMode;
  density?: WorkspaceDensity | "auto";
  brandIcon?: string;
  /** Utilities for the top bar or rail, e.g. station selector. */
  headerActions?: ReactNode;
  /** Content in the anchored account panel. User and role display still come from the visitor. */
  accountDetails?: ReactNode;
  accountMenu?: { label: string; items: DropdownMenuProps["items"] };
  /** The App name in the current language (`useAppName()`) when omitted. */
  name?: string;
}) {
  const appName = useAppName();
  const name = nameProp ?? appName;
  const APP_ICON = brandIcon ?? DEFAULT_APP_ICON;
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const uiText = useUiText();
  const locale = useLocale();
  const navigate = useNavigate();
  const router = useRouter();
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
  const roleDetails = assignedRoles.map((role) => ({ role, ...getRoleMetadata(role, locale) }));
  const roleLabel = roleDetails.map((role) => role.label).join(" · ");
  const collapsed = useSyncExternalStore(
    subscribeCollapsed,
    getCollapsedSnapshot,
    getCollapsedServerSnapshot,
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const pageDensity = resolveWorkspaceDensity(sidebarModules, activeModuleKey, density);
  const top = usesTopNavigation(sidebarModules, navigation);
  const { closeButtonRef } = useOverlayLifecycle({ open: mobileOpen, onOpenChange: setMobileOpen });
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(
    {},
  );
  /** Collapsed rail: the group whose children are shown in a flyout beside it. */
  const [flyoutGroup, setFlyoutGroup] = useState<string | null>(null);

  // Keep each destination's list position without caching page trees or dialogs.
  const scroll = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    main.scrollTop = scroll.current.get(pathname) ?? 0;
    const remember = () => {
      const positions = scroll.current;
      if (!positions.has(pathname) && positions.size >= 40) {
        const oldest = positions.keys().next().value;
        if (oldest !== undefined) positions.delete(oldest);
      }
      positions.set(pathname, main.scrollTop);
    };
    main.addEventListener("scroll", remember);
    return () => main.removeEventListener("scroll", remember);
  }, [pathname]);

  useEffect(() => router.subscribe("onBeforeNavigate", ({ pathChanged }) => {
    if (!pathChanged) return;
    setMobileOpen(false);
    setFlyoutGroup(null);
    setExpandedGroups({});
  }), [router]);

  function toggleCollapsed() {
    setFlyoutGroup(null);
    setStoredCollapsed(!collapsed);
  }

  function toggleGroup(key: string, expanded: boolean) {
    setExpandedGroups((current) => ({
      ...current,
      [key]: !expanded,
    }));
  }

  function destinations(modules: NavModule[], group?: string): { id: string; label: string; group?: string; open: () => void }[] {
    return modules.filter(mod => !mod.locked).flatMap(mod => [
      ...(mod.href && !mod.children?.length ? [{ id: mod.key, label: mod.label, group, open: () => {
        setMobileOpen(false);
        if (mod.newTab) {
          const href = router.history.createHref(router.buildLocation({ to: mod.href as never }).href);
          window.open(href, "_blank", "noopener,noreferrer");
        } else if (mod.href !== pathname) {
          void navigate({ to: mod.href as never });
        }
      }}] : []),
      ...destinations(mod.children ?? [], mod.label),
    ]);
  }

  /** One child entry; used by the expanded group list and by the collapsed-rail flyout. */
  function renderChildLink(child: NavModule, onNavigate: () => void, nested = false, horizontal = false) {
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
        target={child.newTab && !child.locked ? "_blank" : undefined}
        rel={child.newTab ? "noopener noreferrer" : undefined}
        disabled={child.locked}
        aria-disabled={child.locked || undefined}
        aria-current={isChildActive ? "page" : undefined}
        onClick={(event) => {
          if (child.locked) {
            event.preventDefault();
            return;
          }
          if (child.newTab || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          if (child.href === pathname) event.preventDefault();
          onNavigate();
        }}
        className={cn(
          sidebarItemBase,
          horizontal ? "tier0-top-link gap-2 px-3" : nested ? "min-h-9 gap-2 py-1 pl-3 pr-3" : "min-h-9 gap-2 px-3",
          isChildActive
            ? sidebarItemActive
            : sidebarItemInactive,
          child.locked ? "opacity-70" : "",
        )}
      >
        {!nested && (
          <NavIcon icon={child.icon} label={child.label} className="size-4 shrink-0" />
        )}
        <span className={cn("min-w-0 truncate whitespace-nowrap", isChildActive && !horizontal && "font-semibold")}>
          {child.label}
        </span>
        {child.badge ? (
          <span className="ml-auto shrink-0 rounded-[4px] border border-border bg-background px-1.5 py-0.5 font-mono text-xs leading-none text-muted-foreground">
            {child.badge}
          </span>
        ) : null}
        {child.newTab && !child.locked && <ExternalLink className="size-3.5" aria-hidden="true" />}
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

  function account(isCollapsed: boolean, inHeader = false) {
    const actions = getEffectiveActions(assignedRoles);
    return (
      <AccountSummary name={user?.displayName ?? uiText("loading")} avatar={user?.avatarUrl}
        placement={inHeader ? "bottom-end" : undefined}
        menu={accountMenu} compact={isCollapsed} role={roleLabel} title={uiText("roleDetails")}>
        {accountDetails ?? (
          <>
            {roleDetails.length > 0 && (
              <ul className="mb-3 space-y-2 border-b pb-3">
                {roleDetails.map((role) => (
                  <li key={role.role}>
                    <p className="text-sm font-medium">{role.label}</p>
                    {role.description && <p className="caption">{role.description}</p>}
                  </li>
                ))}
              </ul>
            )}
            <p className="mb-2 text-sm font-medium">{uiText("permissions")}</p>
            {actions.length ? (
              <ul className="space-y-1 text-sm">{actions.map(action => <li key={action}>{action}</li>)}</ul>
            ) : <p className="text-sm text-muted-foreground">{uiText("noPermissions")}</p>}
          </>
        )}
      </AccountSummary>
    );
  }

  const searchDestinations = destinations(sidebarModules);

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
      <SidebarRail aria-label={name} collapsed={isCollapsed} drawer={showCloseControl}>
        <SidebarRailHeader collapsed={!showBrandIdentity}>
          {showBrandIdentity && (
            <div className="flex shrink-0 items-center">
              <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-[4px] bg-card">
                <img
                  src={APP_ICON}
                  alt=""
                  className="size-full rounded-[inherit] object-cover dark:opacity-90"
                />
              </div>
            </div>
          )}
          {!isCollapsed && showBrandIdentity && (
            <div className="min-w-0 flex-1 overflow-hidden">
              <p
                className="line-clamp-2 break-words text-base font-semibold leading-5 tracking-tight"
                title={name}
              >
                {name}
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
                    <PanelLeftOpen className="size-4" />
                  ) : (
                    <PanelLeftClose className="size-4" />
                  )}
                </button>
              )}
              {showCloseControl && (
                <button
                  type="button"
                  ref={closeButtonRef}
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

        {!top && !showCloseControl && headerActions && (
          <div data-compact-rail={isCollapsed || undefined} className="flex min-w-0 flex-wrap items-center justify-center gap-2 p-2">
            {headerActions}
          </div>
        )}
        {/* Modules */}
        {searchDestinations.length > 5 && <div className="px-3 pt-2"><NavigationSearch destinations={searchDestinations} english={locale.split("-")[0] === "en"} compact={isCollapsed}/></div>}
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
                    data-active-branch={hasActiveDescendant && !isExpanded || undefined}
                    aria-current={isDirectActive ? "page" : undefined}
                    title={isCollapsed ? undefined : mod.disabledReason}
                    aria-label={isCollapsed ? mod.label : undefined}
                    onClick={() => {
                      // Collapsed: the surrounding Popover opens the child flyout.
                      if (mod.locked || isCollapsed) {
                        return;
                      }

                      toggleGroup(mod.key, isExpanded);
                    }}
                    className={cn(
                      sidebarItemBase,
                      "min-h-10 w-full",
                      isDirectActive || (hasActiveDescendant && !isExpanded) ? sidebarItemActive : sidebarItemInactive,
                      mod.locked ? "opacity-70" : "",
                      isCollapsed ? "justify-center px-0" : "gap-2.5 px-3",
                    )}
                  >
                    <NavIcon icon={mod.icon} label={mod.label} className="size-4 shrink-0" />
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate whitespace-nowrap text-left transition-[max-width,opacity,transform] duration-200 ease-[cubic-bezier(0.2,0,0,1)]",
                        isDirectActive || (hasActiveDescendant && !isExpanded) ? "font-semibold" : "",
                        isCollapsed
                          ? "hidden"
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
                target={mod.newTab && !mod.locked ? "_blank" : undefined}
                rel={mod.newTab ? "noopener noreferrer" : undefined}
                disabled={mod.locked}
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
                  if (mod.newTab || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  if (mod.href === pathname) event.preventDefault();
                  setMobileOpen(false);
                }}
                className={cn(
                  sidebarItemBase,
                  "mb-1 min-h-10 w-full",
                  isDirectActive ? sidebarItemActive : sidebarItemInactive,
                  mod.locked ? "opacity-70" : "",
                  isCollapsed ? "justify-center px-0" : "gap-2.5 px-3",
                )}
              >
                <NavIcon icon={mod.icon} label={mod.label} className="size-4 shrink-0" />
                <span
                  className={cn(
                    "min-w-0 truncate whitespace-nowrap transition-[max-width,opacity,transform] duration-200 ease-[cubic-bezier(0.2,0,0,1)]",
                    isDirectActive && "font-semibold",
                    isCollapsed
                      ? "hidden"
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
                {!isCollapsed && mod.newTab && !mod.locked && <ExternalLink className="size-3.5" aria-hidden="true" />}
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
        <div className={cn("shrink-0 border-t border-sidebar-border bg-sidebar py-2.5", isCollapsed ? "px-2" : "px-2.5")}>
          {account(isCollapsed)}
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
    <div {...sourceProps(rest)} data-navigation={top ? "top" : "sidebar"} data-tier0-density={density === "auto" ? undefined : density}
      className={cn("flex h-dvh flex-col overflow-hidden bg-background text-foreground", !top && "md:flex-row")}>
      {!top && <div className="hidden min-h-0 shrink-0 md:block">
        {renderSidebar({ isCollapsed: collapsed, showCollapseControl: true })}
      </div>}
      {top && (
        <WorkspaceHeader name={name} brandIcon={APP_ICON} account={account(false, true)} actions={headerActions} onMenu={() => setMobileOpen(true)}>
          {sidebarModules.map(item => renderChildLink(item, () => setMobileOpen(false), false, true))}
        </WorkspaceHeader>
      )}

        {!top && <div className="md:hidden">
          <WorkspaceHeader name={name} brandIcon={APP_ICON} actions={headerActions} onMenu={() => setMobileOpen(true)} />
        </div>}

      {mobileOpen && (
        <div role="dialog" aria-modal="true" aria-label={name} data-state="open" className="fixed inset-0 z-40 flex">
          <button
            type="button"
            tabIndex={-1} aria-hidden="true"
            data-overlay-backdrop=""
            className="absolute inset-0 animate-[tier0-fade_160ms_ease-out]"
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

      <WorkspaceContent ref={mainRef} density={pageDensity}>
        {/* Operational pages fill the available workspace width. Forms and
            long text may constrain their own content blocks for readability;
            wide tables/boards keep horizontal scrolling inside the page. */}
        <div className="w-full min-w-0">{children}</div>
      </WorkspaceContent>
    </div>
  );
}
