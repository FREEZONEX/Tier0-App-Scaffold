import type { ComponentPropsWithRef } from "react";
import type { WorkspaceDensity } from "@/components/shell-modules";
import { OfflineBanner } from "@/components/ui/offline-banner";
import { cn } from "@/lib/utils";
import { InWorkspace } from "./workspace-context";

/** Shared by the app and the acceptance portal. Each mounted workspace
 * keeps its own scroll position. The page chooses its own composition. */
export function WorkspaceContent({
  density = "comfortable",
  className,
  children,
  ...props
}: ComponentPropsWithRef<"main"> & { density?: WorkspaceDensity }) {
  return (
    <main
      {...props}
      data-responsive-page=""
      data-tier0-density={density}
      data-scroll-restoration-id="workspace"
      className={cn("page-y-scroll min-h-0 min-w-0 flex-1 bg-workspace", className)}
    >
      <OfflineBanner />
      <InWorkspace.Provider value={true}>{children}</InWorkspace.Provider>
    </main>
  );
}
