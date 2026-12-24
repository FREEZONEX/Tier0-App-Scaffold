"use client";

import { useContext, type ReactNode } from "react";
import { APP_ICON } from "@/lib/app-chrome";
import { useAppName, useLocale, useUiText } from "@/lib/locale";
import { getRoleMetadata } from "@/lib/role-metadata";
import type { AppUser } from "@/lib/users";
import { BackButton, type BackTarget } from "@/components/ui/back-button";
import { OfflineBanner } from "@/components/ui/offline-banner";
import { PageHeader } from "@/components/ui/page-header";
import { ResponsivePage } from "@/components/ui/responsive-page";
import { InWorkspace } from "./workspace-context";

export interface TaskLayoutProps {
  user?: AppUser | null;
  /** The App name in the current language (`useAppName()`) when omitted. */
  title?: ReactNode;
  /** Station, shift, lot or queue. */
  context?: ReactNode;
  actions?: ReactNode;
  /** Explicit parent, including when opened from a bookmark. */
  back?: BackTarget;
  children: ReactNode;
}

/** One account and one scroll surface whether a task is embedded or standalone. */
export function TaskLayout({
  user,
  title: titleProp,
  context,
  actions,
  back,
  children,
  touch,
}: TaskLayoutProps & { touch?: boolean }) {
  const ui = useUiText();
  const locale = useLocale();
  const appName = useAppName();
  const title = titleProp ?? appName;
  const embedded = useContext(InWorkspace);
  const density = touch ? "touch" : undefined;
  if (embedded) {
    return (
      <ResponsivePage data-tier0-density={density}>
        <PageHeader title={title} context={context} actions={actions} back={back} />
        {children}
      </ResponsivePage>
    );
  }
  const roles = user?.roles?.map((role) => getRoleMetadata(role, locale).label).join(" · ");
  return (
    <div
      data-tier0-density={density}
      className="flex h-dvh flex-col overflow-hidden bg-background text-foreground"
    >
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b bg-card px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {back && <BackButton {...back} className="size-10" />}
          <img src={APP_ICON} alt="" className="size-8 shrink-0 rounded-md" />
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold leading-6">{title}</h1>
            {context && <p className="caption truncate">{context}</p>}
          </div>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          {actions}
          <div role="group" aria-label={ui("signedInAs")} className="min-w-0 text-right">
            <p className="truncate text-sm font-medium">{user?.displayName ?? ui("loading")}</p>
            {roles && (
              <p title={roles} className="caption truncate">
                {roles}
              </p>
            )}
          </div>
        </div>
      </header>
      <OfflineBanner />
      <main className="page-y-scroll min-h-0 flex-1 bg-workspace">{children}</main>
    </div>
  );
}

/** Pair two panel cards. Keep the primary operation first in DOM and touch order. */
export function TaskSplit({ children }: { children: ReactNode }) {
  return (
    <div className="tier0-task-pair">
      <div data-task-split="" className="grid min-w-0 gap-4">
        {children}
      </div>
    </div>
  );
}
