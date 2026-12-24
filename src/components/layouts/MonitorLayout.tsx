"use client";

import { useContext, type ReactNode } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { ResponsivePage } from "@/components/ui/responsive-page";
import type { BackTarget } from "@/components/ui/back-button";
import { BackButton } from "@/components/ui/back-button";
import { InWorkspace } from "./workspace-context";
import type { AppUser } from "@/lib/users";
import { OfflineBanner } from "@/components/ui/offline-banner";
import { APP_ICON } from "@/lib/app-chrome";
import { useAppName, useUiText } from "@/lib/locale";

function formatClock(value: Date | string | number): string | null {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

/**
 * MonitorLayout — passive board chrome for wall screens (现场大屏). Title
 * defaults to the app name; `subtitle` names the area (「一号线 · 实时概览」).
 * Pass `updatedAt` (the time of the data on screen, not the wall clock) so
 * viewers can tell live data from stale data at a distance.
 *
 * Board content: `.monitor-board` > `.monitor-kpis` (`.monitor-kpi-tile` with
 * `.monitor-label` + `.monitor-kpi`) then `.monitor-columns` (`.monitor-panel`
 * lists of `.monitor-row`). Tiles size to content and wrap by width; do not
 * place KPIs in fixed `.monitor-grid` rows, which stretch them into empty boxes.
 */
export function MonitorLayout({
  title: titleProp,
  subtitle,
  filters,
  back,
  dataState,
  updatedAt,
  children,
}: {
  user?: AppUser | null;
  /** The App name in the current language (`useAppName()`) when omitted. */
  title?: ReactNode;
  /** Area or scope shown under the title. Omitted when not given. */
  subtitle?: ReactNode;
  /** Read-only scope or equipment status selection. */
  filters?: ReactNode;
  back?: BackTarget;
  /** Feed health from the application. Never infer freshness from the wall clock. */
  dataState?: "current" | "stale" | "unavailable";
  /** Last sample time, even when delayed. */
  updatedAt?: Date | string | number | null;
  children: ReactNode;
}) {
  const uiText = useUiText();
  const appName = useAppName();
  const title = titleProp ?? appName;
  const clock = updatedAt === undefined || updatedAt === null ? null : formatClock(updatedAt);
  const meta =
    (dataState && dataState !== "current") || clock ? (
      <div className="flex flex-wrap items-center gap-3 monitor-header-meta">
        {dataState && dataState !== "current" && (
          <strong
            role="status"
            className={dataState === "stale" ? "text-state-paused-fg" : "text-state-error-fg"}
          >
            {uiText(dataState === "stale" ? "staleData" : "feedUnavailable")}
          </strong>
        )}
        {clock ? (
          <p className="monitor-header-meta shrink-0 tabular-nums" aria-live="off">
            {uiText("updatedAt")} {clock}
          </p>
        ) : null}
      </div>
    ) : undefined;
  const actions = filters ? (
    <div className="flex max-w-full flex-wrap items-center gap-3 md:gap-6">
      {filters}
      {meta}
    </div>
  ) : (
    meta
  );
  if (useContext(InWorkspace)) {
    return (
      <ResponsivePage className="monitor-frame">
        <PageHeader title={title} context={subtitle} actions={actions} back={back} />
        <div className="monitor-embedded">{children}</div>
      </ResponsivePage>
    );
  }
  return (
    <div className="monitor-frame flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <header className="monitor-header flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-border bg-card">
        <div className="flex min-w-0 items-center gap-3">
          {back && <BackButton {...back} />}
          <img className="monitor-header-icon shrink-0 rounded-md" src={APP_ICON} alt="" />
          <div className="min-w-0">
            <h1 className="monitor-header-title truncate font-semibold">{title}</h1>
            {subtitle ? <p className="monitor-header-subtitle truncate">{subtitle}</p> : null}
          </div>
        </div>
        {actions}
      </header>
      <OfflineBanner />
      <main className="monitor-stage page-y-scroll min-h-0 flex-1 bg-workspace">{children}</main>
    </div>
  );
}
