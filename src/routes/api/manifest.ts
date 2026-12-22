/**
 * App manifest endpoint — declares available roles for diagnostics.
 *
 * Role registration itself flows through root `roles.json` (read by the
 * platform on import/fork) or the builder's `sync_business_roles` tool — the
 * platform does not discover roles from this endpoint. It remains a cheap,
 * always-current view of the app's role surface for debugging and tooling.
 *
 * Data source: PERMISSION_MATRIX from permissions.ts.
 * When the Agent adds/removes roles, this endpoint auto-updates.
 *
 * Scaffold-provided. DO NOT modify unless extending manifest capabilities.
 */

import { createFileRoute } from "@tanstack/react-router";
import { resolveAppId } from "@/lib/app-id";
import { APP_DEFAULT_LOCALE } from "@/lib/app-chrome";
import { PERMISSION_MATRIX } from "@/lib/permissions";
import { getRoleMetadata } from "@/lib/role-metadata";

export const Route = createFileRoute("/api/manifest")({
  server: {
    handlers: {
      GET: async () => {
        const roles = Object.keys(PERMISSION_MATRIX).map((key) => ({
          key,
          label: getRoleMetadata(key, APP_DEFAULT_LOCALE).label,
        }));

        return Response.json({
          appId: resolveAppId(),
          roles,
          defaultRole: roles[0]?.key ?? null,
        });
      },
    },
  },
});
