# Tier0 Industrial App Scaffold

This repository is a TanStack Start 1.x application scaffold (Vite 8,
TanStack Router, React 19, Zod, TailwindCSS 4, and Tier0 UNS collections as
the only data store). It is not Next.js:
do not use `next/*`, App Router conventions, `next/headers`, or Next metadata.
Do not re-initialize the project.

Build a usable industrial application, not a demo. Prefer a small number of
complete workflows over a wide read-only shell.

This file holds the rules that always apply. Task references live in `docs/`;
read the named file **before** that kind of work:

| Before you… | Read |
|---|---|
| declare/change collections, write services that touch records, add live updates, evolve a schema | `docs/app-data.md` |
| build or rework routes, pages, forms, dialogs, data loading, responsive layouts | `docs/ui-rules.md`, `docs/component-kit.md`, `docs/operator-ux.md`（生成前勾选第四节走查） |
| register or change roles | `docs/role-registration.md` |
| use the Tier0 SDK, notifications, MQTT, files, env vars, scaffold version | `docs/platform-integration.md` |
| add AI features (LLM calls, chat, agent tools) | `docs/platform-integration.md` ("Calling the workspace LLM") |

## Global Interface Constraint

**Avoid unnecessary secondary labels and descriptions. Let the layout do the explaining.**

Apply this throughout design, development, prototyping, and UI review. Use
grouping, alignment, spacing, and visual hierarchy to communicate relationships
before adding explanatory copy. Omit redundant subtitles, helper paragraphs,
and labels that repeat an already clear layout. Retain necessary field/action
labels, accessible names, and information needed to understand conditions,
errors, or consequences. Before delivery, remove secondary copy whose absence
does not reduce understanding or correct use.

## Delivery Floor: Complete the Legal Lifecycle

Infer each business object's lifecycle from the domain. Do not mechanically add
CRUD to every collection: a valid termination, correction, or operational
command is often safer than direct update/delete.

| Object kind | Expected first-slice lifecycle |
|---|---|
| Master data and configuration | create, view/search, edit, deactivate/archive; hard-delete only when safe |
| Transaction document | create, view, edit while draft, submit, cancel/void/correct after submission |
| Inventory, balance, ledger, or genealogy | view plus domain commands such as receive, issue, adjust, freeze, release, reverse; no arbitrary row editing |
| Task, approval, alert, or case | create/raise when applicable, assign/process, decide, close/reopen or cancel |
| Audit event or derived result | read-only unless the domain defines an explicit acknowledgement or recalculation action |

Only implement actions that have business meaning, but finish every applicable
path end to end: reachable UI → validation → permission check → service/API
mutation → persisted result → visible success/error feedback. Refreshing the
page must preserve successful changes. A visible capability without that path
is incomplete.

- Management applications are not read-only unless the user asks for a monitor,
  report, or prototype. Intentional read-only workspace pages carry a
  `READ_ONLY_SURFACE: <reason>` comment explaining why.
- Every mutation handler under `src/routes/api/**` has a UI caller using
  `apiUrl()`. External-only handlers carry an `EXTERNAL_CALLER` comment naming
  the caller.
- Seed data starts the experience; it does not replace operations. Use coherent,
  populated records across relevant lifecycle states (declared once as
  collection `seed`, see App Data).
- Avoid placeholder modules and copy such as “Coming soon”, “Demo mode”, or
  “can be added later”.
- Dangerous or irreversible operations show impact, ask for confirmation, and
  leave an audit trail when the domain requires one.

## Managed Preview Workflow

The platform runs the preview (install + dev server) and shows its status in
the Builder. Do not run `npm install` manually or start a dev server yourself;
both race the managed preview. Your only preview tool is `preview_restart`: it
reruns install + dev and returns as soon as the restart is triggered, with no
URL and no logs. Code edits hot-reload in the running preview.

Facts inside the sandbox:

- Status: `/dev/shm/.tier0/preview/state.json` — `state` goes
  `installing` → `starting` → `ready` or `failed` (`error` says why); `port` is
  the dev-server port on `127.0.0.1` (default 5173).
- Log: `/dev/shm/.tier0/preview/preview.log` (previous run in `preview.log.1`);
  a ready server logs `[tier0-preview] ready on port <PORT>`.

1. After adding a dependency, or when the preview failed or is not running,
   call `preview_restart`.
2. Wait for a final state:
   ```sh
   S=/dev/shm/.tier0/preview/state.json
   for i in $(seq 150); do grep -Eq '"state": *"(ready|failed)"' "$S" && break; sleep 2; done; cat "$S"
   ```
3. On `failed`, read `tail -n 100 /dev/shm/.tier0/preview/preview.log`, fix the
   cause, then `preview_restart` again.
4. When `ready`, run the route smoke against the sandbox port:
   ```sh
   npm run smoke:routes -- "http://127.0.0.1:$(node -p 'require("/dev/shm/.tier0/preview/state.json").port || 5173')"
   ```
   It checks `/` and every sidebar target and exits non-zero on failure.
   Append changed key routes that are intentionally outside the sidebar as
   extra arguments (`... /station/receiving`).
5. Tell the user the preview is ready in the Builder; never paste the
   container-local URL.

If the same error recurs three times, stop patching and report the blocker.

## Sources of Truth

- `specs/spec.md`: durable product intent when present. Update only affected
  business fields, roles, rules, workflows, or terminology; skip it for visual
  polish and build repairs.
- `DESIGN.md` and `src/styles/globals.css`: visual tokens and product feel.
- Component types/JSDoc under `src/components/**`: point-of-use composition
  guidance.
- `docs/*.md`: the task references listed above.

Platform-injected Builder guidance may own orchestration, UI generation,
responsive review, locale/copy, industrial patterns, and Tier0 SDK workflows.
Keep this scaffold Skill-name agnostic. `.agents/skills/` is an empty platform
placeholder; do not vendor Skills here.

## Scaffold Map

```text
src/
  start.ts                     visitor header + CSRF middleware (do not modify)
  router.tsx                   router factory (do not modify)
  routes/
    __root.tsx                 root document + Toaster
    _app.tsx                   sidebar workspace layout
    _app.index.tsx             pre-generation Preview placeholder; replace or redirect
    station.tsx / review.tsx / monitor.tsx   task-first / evidence / passive-board layouts
    login.tsx                  hidden platform-auth error bridge
    api/**                     thin HTTP wrappers
    api/uns/subscribe.ts       record change stream for useRecordChanges (do not modify)
    api/ai/chat.ts             example AI chat reply stream for useChat (POST)
  services/**                  domain logic, state machines, data access
  services/ai/provider.ts      tier0Model(): the workspace LLM (default | fast), server only
  services/ai/chat.ts          example agent loop with per-user tools
  data/collections.ts          collection declarations + seed (source of truth)
  data/seed-utils.ts           seed date/reference helpers
  components/{ui,forms,overlays,data,actions,layouts,kit}   shipped primitives
  components/ai/chat-panel.tsx ChatPanel (useChat); mounted nowhere by default
  lib/                         auth, permissions, routing and runtime helpers
  lib/data/                    App instance of the @tier0/sdk-v2/data client (locked)
  lib/record-changes.ts        useRecordChanges(): live record changes in the browser
  lib/change-visibility.ts     which record changes a user hears about (adapt to the App's roles)
server.mjs                     production entry (do not modify)
artifact.toml                  platform build/run contract
```

Do not modify generated `src/routeTree.gen.ts`. Preserve `src/start.ts`,
`src/router.tsx`, `src/lib/data/**`, Gateway/auth helpers, the health,
manifest, auth and `api/uns/subscribe` routes, the root document structure,
production entry, existing Vite SSR policy and the Preview source-locations
plugin (`scripts/source-locations.mjs`) unless the user explicitly asks for
platform/runtime work.

Write temporary source copies, backups, and reports to `.tier0-output/` at the
workspace root. It is not committed and is left out of source downloads.

## Architecture and Domain Rules

Use three layers:

1. `src/routes/api/**`: authenticate, parse with Zod, call a service, return a
   response through `withErrors`.
2. `src/services/**`: business invariants, lifecycle transitions, data
   access through `@/lib/data`, and audit side effects when the domain requires
   them.
3. `src/data/collections.ts`: collection declarations (Zod schemas, unique
   and TTL indexes, seed) and the types derived from them.

Hard invariants:

- Import `@/lib/data` (and values from `@tier0/sdk-v2/data`) only from
  `src/services/**`; the data client is server-only and must not reach the
  browser bundle. ESLint and the locked `src/lib/data-contracts.test.mjs` flag
  accidental violations (static guard rails, not a security boundary). Any
  file may import declarations from `@/data/collections` and from
  `@tier0/sdk-v2/data/define`, and types from `@tier0/sdk-v2/data`.
- Keep `Request`, `Response`, and `Headers` out of services. Services return
  typed values and throw `HttpError` for caller-facing failures.
- Define lifecycle transitions once in the owning service. Reject illegal
  transitions with a conflict/error instead of silently rewriting state.
- Never fetch Tier0 UNS paths yourself and never put a platform credential in the
  browser; the data layer is the only UNS client.
- App server code calls the LLM only through `@/services/ai/provider` and
  never reads, writes or logs any LLM key: the platform's egress adds the
  workspace key on the way out, so App code never holds an LLM key.

## App Data

Business data lives in Tier0 UNS data tables (collections) of the workspace;
the App links the tables it uses through its data policy. There is no SQL
database, ORM, connection string, migration or `db:push` step. Every table has
a **draft face** and a **published face**: Preview, the tier0 MCP and draft
Streams only touch draft data; the published App and published Streams use
published data. The App key decides the face; App code never chooses one.
Publishing ships structure only, never draft records. The full API, limits,
examples, error codes and tier0 MCP operations are in `docs/app-data.md`; read
it before data work. Rules that always hold:

- Declare **every** table the App uses in `src/data/collections.ts` with
  `defineCollection({ alias, access, name, directoryPath, schema, ... })` and
  list it in `collections`. `access` is `"readwrite"` (the default: ensure
  creates the table when the alias is not linked yet, links it to this App
  read/write, and only ever widens it safely) or `"read"` (a read link to an
  existing table: ensure only checks that the table has the declared fields,
  never changes it). A read declaration never has `seed` or `indexes` (the
  SDK rejects both) and its writes fail locally with `COLLECTION_READ_ONLY`
  (403); declare only the fields the App reads. Storage schemas use the
  supported Zod subset only; `npm run build` fails with the replacement for
  anything else. Never declare `_id` / `_meta`, and never hard-code a physical
  `collectionId` in App source code; time-series `sample*` calls use
  `await data.resolveCollectionId(<declaration>)`.
- A declaration is not a grant. Links (read or readwrite) live in the App data
  policy, keyed by the same alias. A read declaration nobody linked yet fails
  with `COLLECTION_UNBOUND` (503; the legacy undeclared `{ alias }` form says
  `EXTERNAL_COLLECTION_UNBOUND`, treat both as "not linked"): show a clear
  "data source not linked yet" empty state and ask the user to link an
  existing table in App settings → Data; the client checks again every 30 s.
  A readwrite alias whose name already exists in that folder fails with
  `NAME_IN_USE`: pick another name or ask the user to link the existing table;
  never guess a binding.
- Preview, the tier0 MCP and draft Streams never read or write published data,
  under any grant (`PREVIEW_PUBLISHED_READ_DENIED` /
  `PREVIEW_PUBLISHED_WRITE_DENIED`). Every alias, including a read link,
  resolves to its draft face in Preview; verify published reads and writes
  after publishing.
- A table only this App links read/write is exclusive: ensure widens it
  automatically. A table other Apps also link read/write is shared: a
  widening comes back as `needsConfirmation`, and Preview fails calls on that
  alias with `SCHEMA_CONFIRMATION_REQUIRED` (409, with the affected Apps and a
  `requestId`) until the user confirms. Ask the user to confirm it with
  `tier0_schema_confirm` (it always asks them; you cannot confirm yourself),
  then retry. Do not rename the alias or copy the table to get around it.
  Narrowing a shared table is the user's job in the UNS console.
- `indexes` holds only genuine business unique keys and TTL — omit it by
  default. All indexes share the workspace's 500-index physical quota (each
  unique key uses 1, a business-field TTL uses 2, archived collections keep
  their indexes, and App declarations evict platform query indexes). Prefer a
  natural unique key as `_id` instead of adding a redundant `unique` index, and
  do not add `unique` on every code or label field. The platform creates,
  rebuilds and drops query indexes from real filters, sorts and `$lookup`
  joins: never declare plain or `gin` indexes for lists, and never add one
  before a `$lookup`. Slow queries show up as `slowShapes` in
  `/uns/app/context`.
- Before declarations, inspect and reuse existing business directories. Each
  collection needs its own `directoryPath` from the workspace root. Industrial
  data follows the known ISA-95 equipment hierarchy (Enterprise → Site → Area
  → Work Center → Work Unit); shared data belongs at a suitable common ancestor.
  Use only real, meaningful levels; do not force five levels, invent facilities,
  or collect unrelated data under a default root-level App directory. App or
  business-module directories are valid below the known scope, for example
  Factory → Line → MES → Work orders. Non-industrial data
  uses its business hierarchy. See `docs/app-data.md` for path limits and examples.
  New collections without a path fail; an existing alias stays in place even
  when its declaration changes. Do not move data or change access to tidy folders.
- Seed (readwrite declarations only): fixed `_id`s, coherent across lifecycle
  states, written **once** into the draft face when the table is created;
  editing `seed` never reseeds. The published face starts empty and never
  receives `seed` or draft records, including on the first publish. The
  Builder data panel resets draft data to the current `seed`
  (`npm run data:schema -- --seeds`); resetting a shared table's draft data
  needs the user's confirmation. Never insert baseline data from services.
- Model documents, not tables, and keep the collection set lean: embed bounded
  child items, approval/status history, notes and per-record details inside the
  parent document, and keep static code tables/enums in code rather than
  separate collections. Reference shared entities by ID (with a display snapshot
  when history matters, or a scoped `$lookup` for current values). Declare a
  separate collection only for an independently managed business object or an
  unbounded ledger/log that must be queried on its own — do not create join
  tables, per-page collections, unrequested `audit_logs`, or `counters`
  collections when gapless sequential numbering is not required.
- Read efficiently: push filtering, joins and statistics into the database;
  combine independent, single-page reads with `data.queryBatch`. Resolve
  dependencies first, then batch the next reads; a screen may need several
  requests. Use `get(ids)` for records by ID (`missing` = 404, never "forbidden"),
  bound visible lists and consume every page when a complete aggregate is
  required. A batch item is one page, not the whole result. Show capped counts
  as "10000+". Never call the data layer once per record or `map` item.
- Consistency: put the expected state in the filter for transitions
  (`findOneAndUpdate`, `null` → 409); send `_meta.revision` as
  `expectedRevision` for edits; use one `data.transact` for cross-document
  invariants. Never rerun a partially committed `updateMany` / `deleteMany`;
  continue from `resumeAfter`.
- Do not pass idempotency keys or wrap data calls in retry loops; let
  `DataError` reach `withErrors` and branch on `code` / `reason`, never on
  message text.
- Do not ensure collections manually, touch data at import time, or pass a
  request's abort signal yourself (`src/start.ts` does); work that must outlive
  the request runs inside `runDetached(...)` from `@/lib/data`.
- Data rules by role are the App's: every data call is the App's own, and the
  platform does not narrow it by user. Services take the current user
  (`requireAuth()`) and filter queries, refuse writes and trim fields by
  `can(user.roles, action)`.
- Live updates: pages subscribe with `useRecordChanges([alias...], reload)`
  (aliases, not declarations); an event only means "reload through the App's
  API". Which changes a user hears about is `canSeeChange(user, change)` in
  `src/lib/change-visibility.ts`: keep it in line with the services' role
  rules. Do not poll App records and never subscribe from services.
- Schema changes only widen automatically. Never `deleteMany` or recreate a
  collection to "reset" a schema. `schema:replace`, `archive` and `restore`
  are worker operations through the tier0 MCP, never runtime code.

An imported or older App's own SQL database is App-owned persistence: rewrite
its callers to collections — consolidating child, join and static lookup tables
into the document model rather than mapping SQL tables 1:1 — and remove the
driver, ORM and connection settings instead of connecting to the old database or
asking for its configuration.
`npm run build` fails while `src/` or `server.mjs` still reads `DATABASE_URL*`,
`DIRECT_DATABASE_URL`, `DB_SCHEMA`, `PG*` or `POSTGRES_*` from the environment,
or `package.json` still depends on a database driver or ORM. Only a database the user explicitly keeps as an
external system of record is declared in `package.json`
`tier0ExternalDatabases` (`package`, optional `env`, `reason`).

## Routing and Server Boundaries

TanStack Router uses file names as route structure: `_app.work-orders.index.tsx`
→ `/work-orders`, `routes/station.receiving.tsx` → `/station/receiving`,
`routes/api/work-orders.ts` → `/api/work-orders`.

Choose one coherent app chrome. Use `_app` for management/planning/admin work;
`station` for task-first execution; `review` for evidence/decisions; `monitor`
for passive boards. A custom prefixed layout is acceptable when none fits.
Do not add an empty pathless layout that conflicts with `/`.

**A resource with a detail page must use one of exactly two shapes.** The `.`
separator nests routes, so a detail page under a parent that renders no
`<Outlet />` never renders, although it type-checks, lints and builds.

- **Nested**: parent `_app.work-orders.tsx` renders `<Outlet />` only, the list
  lives in a sibling `.index.tsx`, the detail in `.$param.tsx`. A parent may
  also render its own content *plus* `<Outlet />` when a master-detail layout
  is intended.
- **Non-nested**: append `_` to the parent segment (`_app.reports_.$id.tsx`) so
  the detail page renders standalone and the list route stays a plain page.

`npm run build` fails on any other shape (locked
`src/lib/route-nesting-contracts.test.mjs`). An API-only subtree (parent and
dynamic children declare `server` handlers and no `component`) renders no page,
so `api/orders.ts` + `api/orders.$id.ts` needs no index route. `Route.useParams()` and
`Route.useSearch()` are synchronous; define `validateSearch` when reading query
strings.

TanStack Start does not use React Server Components. Components and route files
enter the client bundle; server-only APIs belong inside API handlers,
middleware, or `createServerFn().handler(...)`. Never import or call
`@tanstack/react-start/server` APIs from client render code or effects.
Inspect `Headers` with `.get()` or `Object.fromEntries(headers.entries())`,
not `JSON.stringify(headers)`.

## Visitor Identity and Roles

The platform front door owns login and sets the visitor in `X-Tier0-Visitor`
on every request, after stripping any `X-Tier0-*` the client sent. The App
does not manage passwords, users, cookies, local sessions, login/register
APIs, or logout, and reads no other identity header.

- `src/start.ts` reads the header on every request; a missing or invalid one
  is a 401.
- The App uses the visitor and its roles to apply its own data rules: what
  the current user may see or change is decided in the App's services, not
  by the platform.
- `app_roles` in the header is the complete role set. Effective permissions are
  the union of all roles. The active role / `user.primaryRole` is display
  metadata only; never choose one "highest" role for authorization.
- In Preview the set holds the roles selected for "view as", and the App's
  own role rules apply to them. No selected role means zero roles and zero
  permissions. Unknown roles contribute zero permissions.
- Server functions require an employee by default. One that truly needs no
  visitor is named `publicServerFn<Name>`; do not add one without a reason the
  user agreed to. Only employee visitors are supported; there is no
  machine identity or webhook authentication exception.
- Server code uses `requireAuth()` / `requireRole(...)`; client code uses
  `useVisitor()` from `@/lib/use-visitor`. The header has no name or email.
- `useVisitor()` reads the `user` the layout put in route context, the one the
  Shell shows; gate UI on it and keep no other copy of the roles. Roles can
  change while a page is open: a write the App refused with 401/403
  (`requestJson`) and a reconnect of the change stream (`useRecordChanges`)
  reload it, so the role line and every gate follow the server together. Do
  not poll for roles. It returns `{ visitor }` only (no `isLoading` / `error`;
  `null` outside the layouts), and `src/routes/__root.tsx` must keep
  `useVisitorSync()` or nothing reloads.
- `npm run dev` sets a local visitor for `PREVIEW_USER_ID` (roles from
  `PREVIEW_USER_ROLE`) in `vite.config.ts`.

The scaffold ships with no roles (`PERMISSION_MATRIX`, `ROLE_METADATA` and
`roles.json` start empty; no role name is reserved, define `admin` only if the
business needs it). Default the first version to no more than three roles with
materially different permission scopes; never one role per page, action, or job
title. This is generation guidance, not a build limit: define more roles when
the business needs distinct permission scopes. Register roles in one pass:

1. Define actions and `PERMISSION_MATRIX` in `src/lib/permissions.ts`.
2. Mirror every matrix role in `src/lib/role-metadata.ts` (`defaultRoute`) and
   `roles.json` — every role, no exceptions. Each `roles.json` entry has
   `role_key` (ASCII snake_case), `default_locale` (the App's `defaultLocale`
   for a new role; a historical workspace role keeps it empty) and
   `role_name_i18n` with a name for every `[i18n]`
   language; `role_description_i18n` is optional but, once filled, covers the
   same languages. There is no single-language `name`. Format and reuse rules:
   `docs/role-registration.md`.
3. Guard APIs with `requireAuth(...)` and UI actions with
   `can(user.roles, action)`; both use permission-union semantics.
4. Verify each role's reachable navigation and actions.

Role display belongs to the global `Shell` user block only. Do not add page-body copy explaining what Admin, Operator, Member, or another role can do;
show permission differences through real visibility and access behavior.
Role names and descriptions come from `roles.json` in the current App language
(`getRoleMetadata(role, useLocale())`); the Shell account panel lists them.
A role name is shared by every App in the workspace: when the user wants a
different name in this App only, create a new `role_key`, never rename the
shared role.
Do not modify `src/start.ts`, `src/lib/{visitor,auth,server-fn-policy}.ts`,
or `src/routes/api/auth/**`.

## UI and Client Runtime

Design around the user's task and device. The gallery, layout recipes and
component examples are starting points. When a different arrangement makes
the work clearer, reduces steps or keeps essential evidence in view, use it.
You can reorder or omit sections, compose primitives directly, or build a
purpose-specific component. Verify the main task and a likely interruption.
When changing navigation, use the existing Shell's `navigation` prop. Keep
the same workspace, page components and user state in both modes. The
sidebar is the default. An explicit top bar supports flat navigation.

Keep user-defined visual choices, the shared tokens in `DESIGN.md` and
`src/styles/globals.css`, and consistent action semantics. Preserve accessible
interaction, responsive behavior, error recovery, permissions and data integrity.
See `docs/ui-rules.md` and `docs/component-kit.md` for the shipped toolkit.

- Prefer scaffold-built components for new or changed controls; inspect their
  props and examples before writing a replacement. For option filters use kit
  `Select`, for supplied record options use `RecordSelect`, and for action
  menus use `DropdownMenu`. These are the scaffold's components, not the
  browser's native widgets. See `docs/component-kit.md` → 选择与操作菜单 for
  selection guidance and examples. This is non-blocking guidance: preserve
  hidden native form controls and allow explicit user or workflow exceptions;
  do not add component-use gates or bulk-migrate existing pages.
- List-type pages default to `MetaListPage` (`@/components/kit/meta/meta-list-page`)
  with an application-scoped provider and real data adapter; extend its hooks
  instead of rebuilding the list shell. Render list content directly on the page
  canvas; do not wrap it in a decorative `Card` / `PageCard`. Keep the single
  `page-shell` inset. Other compositions can reuse the same data and action
  behavior when they improve the task, for example a queue beside its evidence.
  Put page-level creation at the right of the title (`onCreate` + `createLabel`
  or `PageHeader.actions`). Keep quick filters together below the heading and
  table commands next to the results. Wrap whole filters at narrow widths.
- Print with `PrintSheet` (import it from `@/components/kit/ui/print-sheet`,
  not a kit barrel; A4, 12 mm margins, one page per record, nothing of the
  surrounding page) or, for template printing, `PrintDialog`; never write
  print CSS yourself. Show
  attachments with `AttachmentUpload readOnly` (image and PDF preview,
  download), each file served by one App route that checks the App role first.
  See `docs/component-kit.md` → 打印与附件 and `docs/platform-integration.md`
  → Attachments.
- Use one page inset. `ResponsivePage`, `WorkbenchLayout`, `PageContainer`
  and `MetaListPage` already supply it. A custom workspace can use
  `<div className="page-shell ...">`. Station, review and monitor layouts
  own their spacing. Choose `NavModule.workspace` by task for automatic density.
- Required fields use `FieldGroup required` / `FieldLabel required` (one red
  asterisk, right of the title); keep forms controlled and stable.
- Never call browser-native `alert()`, `confirm()` or `prompt()` (also via
  `window` / `globalThis` / `self`). Use `toast()`, `Dialog`, `ConfirmDialog`
  (named object and consequence, `destructive`, `pending`) and `FormDialog`.
- Load local APIs with `requestJson()` (applies `apiUrl()`) through
  `useRequest()` / `usePolling()` with stable keys and `AsyncView`. Refresh App
  records with `useRecordChanges`, not routine Refresh buttons or polling.
- A failed request must reach `console.error`; never catch and drop a
  `requestJson()` error. Route `errorComponent`s render `RouteErrorBoundary`
  and nothing else. `src/router.tsx` already sets it as
  `defaultErrorComponent`, so new pages need no `errorComponent` of their own.
- Start workspace content with one task title. Leave navigation to the Shell.
  Omit secondary mastheads, breadcrumb strips, all-caps category labels and
  decorative status dots. Keep necessary scope or freshness by the data it qualifies.
- Do not add a page-introduction subtitle that explains navigation or repeats
  the title. Shell `defaultModules` starts empty; declare real routes through
  `defineNavigationModules`, one unique href per clickable leaf. Keep the
  sidebar flat; use `children` only for 3+ related destinations in one
  business area. Assign every group and leaf a business-appropriate icon
  imported from `lucide-react`. Card header extras and row "处理" actions
  use outline buttons, not green `TextButton`s. Keep header links muted and regular
  until hover or keyboard focus. Use shaded table headers and space status
  indicators with `gap-2`. For SMT equipment illustrations prefer the same
  `SmtEquipmentMap` as the gallery (`@/components/visualization/smt-equipment-map`).
  Match the neutral canvas, white metal and graphite details for custom models.
- Interactive pages remain usable at 375px without page-level overflow; wide
  tables own their horizontal scroll region and search/filter controls have a
  bounded width. Check affected pages at a real 375px viewport when browser
  tooling is available, and report when it could not be run.
- Use `ClientOnly` for Recharts, dnd-kit, motion layout and browser-only
  render paths. Keep `.tsx` modules component-only; use TailwindCSS 4 through
  `src/styles/globals.css`, no `tailwind.config.js` or second design system.
- Never import `gallery/fixtures.ts` into an app; enabled inputs use white
  surfaces, gray fill only for disabled controls.
- In Preview (`vite dev`) every JSX element of App code carries
  `data-tier0-src="<path>:<line>:<column>"`. When the user picks an element in
  the Preview, it reaches you with that location: open that line first. Never
  write, read or style on `data-tier0-src`; production builds never have it.
  When you change a shipped component's root element, keep its
  `{...sourceProps(rest)}` (`src/lib/source-location.ts`).

## Tier0 SDK and Platform

Read `node_modules/@tier0/sdk-v2/skills/tier0-sdk-v2/SKILL.md` before SDK
work, then follow its nested domain Skill for the operation. The installed
package's types and Skills describe this version; an SDK repository update
alone neither upgrades the App nor refreshes platform-managed Skills.

Use `@tier0/sdk-v2` (exact version declared in `package.json`) for platform info (`tier0.system.info()`),
workspace members (`tier0.members.listWorkspace`), App-scoped member pickers
(`tier0.members.listApp({ appId: resolveAppId() })`), notifications, files and
MQTT (`Tier0MQClient`, server only). Keep the installed version when no upgrade
is needed or when the user asks to keep a specific version; when a feature, bug
fix or scaffold alignment requires a newer compatible release, you may upgrade
`@tier0/sdk-v2` directly without requiring a full scaffold alignment first —
update `package.json` and `package-lock.json` together, adapt affected calls
and verify the build. Load it lazily inside the
server action through `@/lib/tier0` (`loadTier0Sdk()`, `loadTier0Mq()`); never
top-level import or invoke it on SSR startup paths, and keep `vite.config.ts`
`ssr.external: ["@tier0/sdk-v2", "mqtt"]`. App records use `@/lib/data`, not
`tier0.uns`. The platform injects `TIER0_RUNTIME` (`preview` in Builder
preview, `deployed` online) and the SDK sends the matching `scope`, so preview
lists the draft roles' members and the live App its published roles'. Never
pass `scope` by hand, set `TIER0_RUNTIME` in `artifact.toml` or `.env`, or block
on the response's `published` flag; the hosted key's response has no email
(`email` is empty, show `userName`). Members carry `avatarUrl`, a 24h temporary
image URL (`""` without an avatar): show it with the kit `Avatar` (`src`), which
falls back to a User icon; store only `userId`, never the URL.
Notification channels, MQTT and credential handling:
`docs/platform-integration.md`.
MQTT runs on the App's server only; pages never connect to the broker. When a
page needs live messages, one server-side subscription per process forwards
what the current user may see through an App route as server-sent events
(example in `docs/platform-integration.md`, "Forwarding MQTT messages to the
browser"). The App's key may publish and subscribe only in the App's own
namespace `apps/<TIER0_APP_ID>/<preview|deployed>/…`: build every topic with
`appTopic(suffix)` from the same module (`const { Tier0MQClient, appTopic } =
await loadTier0Mq()`, e.g. `appTopic("alarms/#")`), never a hand-written app
id, runtime segment or topic outside it (the broker refuses those). Preview
and the deployed App use separate segments and never see each other's
messages. Outside Preview and deployments `appTopic` throws.
Preview member queries use draft roles automatically through the SDK and the
platform-injected `TIER0_RUNTIME`; publishing is not a prerequisite. Do not
block assignment on `published`, hard-code members, set runtime variables in
App code, or replace App membership with the whole Workspace. Diagnose an
unexpected empty list using the installed SDK, preview runtime and role bindings.
- **Not supported for the App in Preview and deployments**, so do not use or
  recommend them: `tier0.system.whoami`, `tier0.notifications.get`,
  `tier0.mqttAuth` and `tier0.agent`. `tier0.source` and `tier0.stream`
  management is refused for the App's key (403).

- The platform provides the SDK's hosts and the App's identity
  (`TIER0_API_HOST`, `TIER0_MQTT_HOST`, `TIER0_MQTT_PORT`, `TIER0_WORKSPACE_ID`, `TIER0_APP_ID`,
  `TIER0_RUNTIME`, `VITE_BASE_PATH`); see `docs/platform-integration.md`. Do not add them to
  `.env.example`, collections or user-facing settings. Apps have no database
  connection variables.
- For AI features the platform also provides `TIER0_LLM_BASE_URL` (the
  workspace token gateway, OpenAI-compatible) and `TIER0_LLM_API_KEY` (a
  placeholder, not a secret: the platform's egress replaces it with the
  workspace key). Only `@/services/ai/provider` uses them; do not add them to
  `.env.example`, collections or user-facing settings, and never configure a
  real LLM key or another gateway in App code.
- **In Preview and deployments the App's key is in the App's process
  environment** as `TIER0_API_KEY` (a secret: Preview runs with the App's
  preview key, deployments with the deployed one), and the SDK uses it by
  itself. Never read, copy, log or return it from App code, put it into
  `.env.example`, collections, pages or user-facing settings, or generate or
  hard-code a key.
- **Local git development (external Agent)**: request a dedicated local
  development Key and gitignored `.env` via Tier0 MCP
  (`/apps/dev-credentials/create`, setting `TIER0_API_HOST`,
  `TIER0_WORKSPACE_ID`, `TIER0_APP_ID`, `TIER0_API_KEY`, and `PREVIEW_USER_ID`,
  plus optional `PREVIEW_USER_ROLE` for local RBAC testing). Pure local
  `npm run dev` (or `npm run dev:local`) loads `.env` / `.env.local`
  automatically into `process.env` (preserving host env vars and ignoring
  `TIER0_RUNTIME`). That key accesses this App's **draft data** only
  (`dataAppContext`, `ensure`, discovery/catalog, and draft record/sample
  reads/writes); published reads/writes, `schema:replace`/`archive`/
  `restore`, files, members, notifications, Sources, and Streams are blocked
  with 403. Never set
  `TIER0_RUNTIME` locally (platform-only; leaving it unset makes `appTopic()`
  throw to block local cluster MQTT), and never commit `.env*` files, keys, or
  secrets (git pushes are scanned across all new blobs). App AI (`tier0Model()`)
  is unavailable locally (503 `HttpError`) because the platform never issues
  workspace LLM keys to local machines.
- Scripts and App code call the platform through the SDK, never with a
  hand-written `fetch` / `curl` to `TIER0_API_HOST`.
- Every App has the same fixed platform capabilities: members, notifications
  (send), files, Stream requests and Stream messages, and the workspace LLM
  (see AI Features), bounded by the workspace plan. Nothing is configured or
  approved per App and there is no permission request to file from code.
- Data: the App uses the data tables linked to it, read or readwrite (readwrite
  includes delete), each declared in `src/data/collections.ts` with the
  matching `access`. For task-required access to existing tables, built-in Builder uses its
  injected management identity and the installed SDK grant workflow. Verify the
  real target App and collection in the same workspace; use only required access.
  Read the current policy, apply incremental `changes` with `expectedRevision`,
  preserve other grants and disabled status, then verify the committed receipt,
  policy readback and effective access with the App identity. A revision conflict
  requires rereading; an unknown write outcome requires reconciliation before retry.
  Do not request an Owner/Admin role or repeat confirmation solely because this is
  Builder; clarify ambiguous targets or access outside the requested task.
  Backend authorization still applies. Never use an App runtime key to manage
  grants or bypass a 403 by changing credentials or copying collections.
  A grant or its removal applies from the next request, without republishing.
- Real-time data in the browser: use `useRecordChanges`; any other stream of
  the App's own routes uses `openEventStream` from `@tier0/sdk-v2/event-stream`,
  never a hand-written `EventSource`. It closes the connection while the page
  is hidden and resumes from the last event id when the page is visible again,
  and it comes back after the App sleeps (`EventSource` never retries a 503). A hand-written WebSocket does not come back
  after a node agent restart either; reconnect it yourself.
  The one exception is an AI chat reply: a POST to the App's own route
  answered with a UI message stream, read with `useChat` from `@ai-sdk/react`
  (see AI Features). It is not resumed after a reload or a dropped
  connection; the user sends the turn again.
- `GET /api/health` stays free of dependencies (contract in `artifact.toml`).
- `.tier0ignore` (gitignore syntax) keeps local files out of the published source.
- Do not use the sandbox file system for application-generated or uploaded
  data; use the platform File Storage API.

## App Identity and Product Copy

The App name is kept on the platform, one name per `supportedLocales`
language. Set and rename it with `update_app_info({ name_i18n: { "en-US":
"…", "zh-CN": "…" } })`, a name for every supported locale (descriptions the
same way with `description_i18n`). When the App is published or exported the
platform writes those names into the package's `meta.json`; the sidebar brand,
layout titles and the browser tab show the one for the current App language
(`useAppName()`), from the next deploy on. Builder Preview and local runs have
no `meta.json` and show `APP_NAME` from `src/lib/app-chrome.ts`: set it to the
name in `defaultLocale` in the same closeout. Layouts take the name by
default; never hard-code it elsewhere.

The App follows the platform language. Its languages are declared once in
`artifact.toml`:

```toml
[i18n]
supportedLocales = ["en-US", "zh-CN"]
defaultLocale = "en-US"
```

`supportedLocales` lists the languages every copy table and every role name
covers; `defaultLocale` is the product language (first screen, top-level
visits, unsupported platform languages) and must be one of them. Tags are
language-REGION (`en-US`, `zh-CN`), never `en`. Decide both from the App's
actual content, never by keeping the scaffold's values: `defaultLocale` is the
language its name and copy are written in, and `supportedLocales` lists the
languages it actually ships, including those the user asks for. A new App
starts with the scaffold's declaration; set the real one as soon as its
languages are known. `src/lib/app-chrome.ts` reads it at build time as
`APP_SUPPORTED_LOCALES` / `APP_DEFAULT_LOCALE`; never declare languages
anywhere else. Rules (details: `docs/ui-rules.md` → Product copy and
language):

- Every visible UI string comes from a `defineCopy` table through
  `useCopy(copy)` → `t(key, params?)`, written in every supported locale;
  shared labels use `useUiText()`. No string literals in JSX, `aria-label`,
  `placeholder`, `title` or toasts.
- Keep a message for later (field validation errors, inline notices) as
  `CopyMessage` (`{ key, params }`) and translate it while rendering, never
  the translated string.
- Format dates and numbers while rendering with `useLocale()`; never cache the
  formatted text.
- Never reload, remount, re-key, `router.invalidate()` or re-navigate to
  change language; unsaved input must survive a switch. `LocaleProvider` in
  `__root.tsx` owns the language; do not add another.
- Render navigation labels in the current App locale for top-level items,
  groups and nested items. Use the same labels for the sidebar, collapsed
  menus, accessible names and navigation search (see `docs/ui-rules.md`).
- Business data (record values, names users typed) is shown as stored, not
  translated. The App name and role names follow the current language (from
  the platform's `meta.json` and from `roles.json`).
- Adding a language means filling it in every copy table, every role and the
  App name in the same change; the checklist is in `docs/ui-rules.md` →
  Product copy and language.

`APP_ID` is a platform-owned runtime identifier: the agent-platform App UUID,
injected into Preview and deployed runs. Never hard-code, rename, or surface
it as the app's name or business identity; read it at runtime with
`resolveAppId()` from `@/lib/app-id` (e.g. notification `sender.id`). Without
injection it resolves to `local-app` — a local-development placeholder only.

On first generation and every rebrand, complete all steps before reporting App
Identity finished; registered images keep a stable source copy at the project
root, never a temporary or workspace-external file:

1. Create a domain-specific icon following `DESIGN.md` → App Icons, exported
   as root `icon.png` (512×512, ≤2 MB). Coded artwork is allowed: SVG,
   Canvas, Node, HTML/browser rendering, or another deterministic drawing path
   may produce the PNG. Do not leave the scaffold placeholder unchanged.
2. Copy that exact file byte-for-byte to `public/app-icon.png` (also 512×512,
   ≤2 MB) and set `APP_ICON = "/app-icon.png"` in `src/lib/app-chrome.ts`.
   Never generate the two copies independently.
3. Sync with `update_app_info({ icon_path: "icon.png" })`, including
   `name_i18n` / `description_i18n` when changed. If either copy failed, do not register the
   icon or report App Identity complete.
4. A designed cover is saved as root `cover.png` (PNG, ≤8 MB) before
   `update_app_info({ cover_path: "cover.png" })`. When icon and cover both
   change, persist both files before one `update_app_info` call.

Page titles name the work. Visible copy describes business data, state, action,
or consequence—not design-system commentary or implementation notes. Remove
scaffold/default branding from the finished app.

## App Stream requests and messages

`client.streams.requests` (invoke a Stream's request code) and
`client.streams.messages` (live Stream business messages) are fixed
capabilities of every App, used from the App's server only through
`createClient()` with the App's key; pages call the App's own routes. The
workspace plan must include Stream; a request code must be granted to this
App in the Stream request grants; a message topic must be declared by a
published Stream manifest (subscribe to what a Stream publishes, publish to
what an active Stream subscribes to). There is no per-App topic list. When a
call is refused for one of these, tell the user what is missing; do not work
around it: no retired Control APIs, interpreter selectors, second control
credential, browser-side platform call or synthesized identity. Persisted
business data stays in `@/lib/data` (with `useRecordChanges` for live
updates). Usage: `docs/platform-integration.md`, "App Stream requests and
messages".

### This App's own Streams

Stream logic that belongs to this App (approvals, scheduled jobs on its
records) is declared in code, not created by hand:

- One file per Stream, `src/streams/<name>.ts`, default-exporting
  `defineStream({ name, description?, script: { code, timeoutMs }, extensions? })`
  from `src/lib/streams/define.ts`, listed in `streams` in
  `src/streams/index.ts`. `name` matches `^[a-z][a-z0-9_-]{0,62}$` and the
  file name. No `sources` / `sourceBindings`: device data comes from
  workspace Streams.
- Name tables only as `{{collection:<alias>}}` with an alias declared in
  `src/data/collections.ts` (any `access`), e.g.
  `api.uns.use({ collectionId: "{{collection:work_orders}}", access: "write" })`.
  An undeclared alias is `STREAM_COLLECTION_ALIAS_UNKNOWN`. A table declared
  `access: "read"` is opened with `access: "read"` only; writing it is
  `STREAM_WRITES_READ_COLLECTION`. Never write a collection ID or a request
  code (`stream.<32 hex>`) anywhere in `src/`: draft and published Streams
  have different ones.
- App server code calls an entry by name:
  `client.streams.requests.use({ stream: "<name>", entry: "<entry id>" })`.
  The SDK looks the code up in `TIER0_STREAM_REQUEST_CODES`, which the
  platform injects; `STREAM_REQUEST_ENTRY_UNMAPPED` means the Stream or entry
  is not deployed in this environment yet (or Preview was not restarted).
- You deploy only the draft Stream, through the tier0 MCP: ensure the tables
  with `npm run data:schema` output, read this App's `dataAppContext`
  (it returns each table's draft face, including read links), render with
  `npm run streams:render -- <name> --collections <dataAppContext response>`
  (an `{alias: id}` map or the ensure response work too), create or update
  the Stream with the rendered `program`, deploy it, grant its entries to
  this App, then restart Preview. Never create, deploy or change the
  published Stream: every publish deploys it from `src/streams/` against the
  published faces before the new web version goes live. Streams you create
  by hand are not published.
- Draft Streams cannot publish business messages: topics are shared by
  the whole workspace, so a draft Stream would reach published
  subscribers. Deploying a draft Stream that declares
  `api.stream.messages.use({ topic, access: "publish" })` fails with
  `PREVIEW_EXTERNAL_WRITE_DENIED`; subscribing works. Do not rely on
  publishing in Preview and do not try to work around the refusal: put
  message publishing in its own Stream so the rest stays testable in
  Preview, tell the user that publishing is verified only after publishing
  the App, and check it there.
- Entries and their inputs/outputs only grow: the previous web version keeps
  calling the new Stream while the new one builds. Add fields; never rename
  an entry or change a field's meaning. To remove an entry, first stop
  calling it; then delete it in a change that adds nothing else to that
  Stream. Publishing keeps the old Stream for one release and removes the
  entry on the next; adding and removing entries of one Stream in the same
  release blocks the publish. Removing a whole declaration likewise waits one
  release, then disables it.
- `npm run data:schema` and `npm run build` reject declarations that break
  these rules.

## AI Features

Add AI only when the user asks for it. The scaffold ships the pieces and mounts
none of them: `tier0Model()` in `src/services/ai/provider.ts`, an example agent
loop with tools in `src/services/ai/chat.ts`, the route
`src/routes/api/ai/chat.ts` and `ChatPanel` in `src/components/ai`. Adapt them
in place instead of adding a second AI stack. Details:
`docs/platform-integration.md`, "Calling the workspace LLM".

- Call the LLM on the App's server only (API routes, services, server
  functions). Pages use `useChat` with
  `new DefaultChatTransport({ api: apiUrl("/api/ai/chat") })` or call another
  App route; the browser never reaches the gateway.
- Name models only by alias; the gateway maps it to a real model. There are
  two: `tier0Model()` (`default`) for chat and agent loops with tools, and
  `tier0Model("fast")` for high-volume simple calls (classify, extract,
  summarize, rewrite, batch jobs, short answers). When unsure, use `default`.
  Any other alias throws. Never pass a string model id (`model: "..."`): the
  AI SDK resolves a bare string through its own global gateway, not the
  workspace. Do not add another provider package, base URL or key.
- Tools run as the App, with the App's data access; the platform does not
  narrow it by user. Build the tool set per request from `requireAuth()` and
  include a tool only when `can(user.roles, action)` allows it; filter and trim
  what a tool returns the same way, and send writes through the same service,
  validation and audit path as the UI.
- Never put the App's key, another secret or data the visitor may not see into
  instructions, messages or tool output.
- Pass the request's `signal` as the model call's `abortSignal` (the data
  layer gets it from `src/start.ts`, the model call does not) and bound the
  loop with `stopWhen: isStepCount(n)`.
- The installed AI SDK is v7 (`ai`, `@ai-sdk/react`,
  `@ai-sdk/openai-compatible`, runtime dependencies). Read
  `node_modules/ai/docs` and the package types before AI work; v4–v6 examples
  (`system:`, `maxSteps`, `toDataStreamResponse`,
  `result.toUIMessageStreamResponse()`) are outdated.

## Build, Gates, and Deployment

Run `npm run build` for completion. Its postbuild verifies the client/SSR
bundle, gate integrity, TypeScript, ESLint, contracts, runtime safety, and
first-load behavior. UI advisories are review prompts rather than failures.

Generation guidance (role count, page copy, lifecycle/caller heuristics,
component choices, visual recipes and static layout heuristics) is non-blocking.
Review findings against the requested workflow; do not add fake actions,
confirmation copy or marker comments just to silence an advisory. Equivalent
implementations and intentional read-only pages are valid. A malformed or
missing scaffold version marker also warns in App builds. Authentication,
permission registration, data contracts, server boundaries, route correctness
and actual runtime failures remain hard checks. Scaffold CI separately runs
`SCAFFOLD_GUIDANCE_STRICT=1` to test the template's own defaults.
Do not bypass completion with `vite build` alone.

- `src/lib/template-state.test.mjs` describes the blank template. Only scaffold
  CI runs it (`npm run test:template`); it is not part of the App build, so
  adding business navigation or pages never needs it changed.
- Every other test under `src/lib/`, the data-layer wiring `src/lib/data/**`,
  gate/verify/audit scripts and `scripts/gate-integrity.json` are locked. Do
  not edit, weaken, or delete them. Use documented opt-outs such as
  `EXTERNAL_CALLER` / `READ_ONLY_SURFACE`, or report a genuine conflict.
- `artifact.toml` `args` are literal POSIX argv (shell semantics need an
  explicit `["sh", "-c", "..."]`). Leave build/run args unchanged unless the
  task is deployment work.
- `package.json.tier0Scaffold` records the scaffold version; never edit or
  remove it by hand (only the align-platform-app Skill updates it).

## Completion Check

- The requested core workflows satisfy their legal lifecycle rather than
  blanket CRUD or read-only listing.
- Every exposed action is reachable, permissioned, validated, persisted, and
  reports success/error; dangerous actions confirm impact.
- Service boundaries, state transitions, consistency patterns (conditional
  updates, `expectedRevision`, `data.transact`) and required audit effects hold;
  the collection and index set stays lean and every collection is declared,
  listed and seeded in `src/data/collections.ts`.
- Role matrix, metadata, `roles.json`, navigation, UI actions, and API guards
  agree; multiple roles grant the permission union.
- Loading, error/retry, empty, and populated states are visible and usable.
- App identity, locale, platform metadata, navigation, responsive behavior,
  and visible copy form one coherent product.
- `npm run build` and route smoke pass before completion is reported.
