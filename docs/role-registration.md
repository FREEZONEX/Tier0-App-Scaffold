# Role Registration — Conventions and Handoff Guide

This document is the single source of truth for how business roles flow between
the platform (UNS-SWE) and this app. Read it before adding, renaming, or
removing any role. It exists so an agent picking up unfinished role work can see
the full picture without re-deriving it from the code.

## The one thing to understand first: two planes, not one

A role lives on **two independent planes**. They are updated by different
mechanisms and neither one syncs the other automatically:

| Plane | Where it lives | What it controls | Who writes it |
|---|---|---|---|
| **Registration plane** (platform) | Platform DB (`workspace_business_roles`, `app_business_role_bindings`) | Whether the platform *knows* the role exists, shows it in the Roles tab / preview role picker, and can assign it to members | `roles.json` at import/fork, or the agent's `sync_business_roles` tool; new or reused roles, changed role texts and removals from a live app after Builder confirmation |
| **Permission plane** (this app) | `src/lib/permissions.ts` `PERMISSION_MATRIX` (+ `role-metadata.ts`) | What the role is *allowed to do* once a request carrying it reaches the app | The agent editing this app's source |

**The classic failure:** a role is visible everywhere in the platform UI
(Roles tab, preview dropdown) but the running app rejects it. That means the
registration plane has the role but the permission plane does not. Fixing one
plane never fixes the other — you must update both. See
[Handoff checklist](#handoff-checklist).

## The three files that must stay in sync

When you add a business role, edit **all three**. A role missing from any one of
them is a half-finished role.

1. **`src/lib/permissions.ts`** — add the role key to `PERMISSION_MATRIX` and
   map it to the `ACTIONS` it may perform. This is the permission plane. A role
   absent here resolves to **zero permissions** via `can()`.
2. **`src/lib/role-metadata.ts`** — add a `ROLE_METADATA` entry with the
   role's `defaultRoute` (landing route). Names and descriptions are not
   written here. An unknown role falls back to the app home route, so this is
   about polish, not access.
3. **`roles.json`** (repo root) — mirror the role so the platform registers it,
   with its name (and optional description) in every App language. This is the
   registration plane's input and the only source of role names and
   descriptions the App shows (`getRoleMetadata(role, locale)`).

There is no built-in or reserved role. Every role in `PERMISSION_MATRIX` —
including one named `admin`, if the business defines it — must appear in all
three files and be registered like any other business role.

For the first generated version, prefer at most three business roles as a
starting point. This is generation guidance, not a build limit. Define more
roles when their permission scopes materially differ; do not mirror every
page, action, or organizational job title as a separate role. Role counts do
not block builds; registration, metadata and permission checks still apply.

## `roles.json` format

```json
{
  "roles": [
    {
      "role_key": "quality_inspector",
      "default_locale": "en-US",
      "role_name_i18n": { "en-US": "Quality Inspector", "zh-CN": "质检员" },
      "role_description_i18n": { "en-US": "Releases final inspections", "zh-CN": "负责终检放行" }
    }
  ]
}
```

The App languages are `[i18n]` in `artifact.toml` (`supportedLocales`,
`defaultLocale`). Locale tags are always language-REGION (`en-US`, `zh-CN`),
the same as in `artifact.toml`.

- `role_key` — **required**. Lowercase snake_case letters only:
  `^[a-z]+(_[a-z]+)*$` — the platform rejects digits, hyphens, uppercase, and
  leading/trailing/double underscores (`hello_world` OK; `role2`, `AItest_x`
  rejected). Must match the `PERMISSION_MATRIX` key **exactly**
  (`operator` ≠ `Operator`).
- `default_locale` — the language the role was created in; its text there is
  the role's default name and description. For a new role always write the
  App's `defaultLocale`. For a reused workspace role keep the workspace's
  value: changing the App's default language never changes it. A historical
  workspace role has no default language, so the platform writes it empty
  (`""`) on publish and export; keep it empty, do not invent one. An empty or
  absent `default_locale` passes the contract tests and the App picks that
  role's texts from `en-US` on.
- `role_name_i18n` — **required**. One non-empty name for **every**
  `supportedLocales` language. Write the business term the user gave in their
  language and translate it for the others. Languages the App does not declare
  are allowed (a reused workspace role brings them). The one exception is a
  role the platform exported with no name in any declared language: it keeps
  the names it has and passes the contract tests as it is.
- `role_description_i18n` — optional. Leave it out (or every language empty)
  for no description; once any `supportedLocales` language has one, every
  `supportedLocales` language needs one. For a role that already exists in
  the workspace, send each language's complete description (start from the
  platform's current one, see `list_business_roles`; a historical role with an
  empty `default_locale` keeps its original text in `description_original`,
  which is its current en-US description, so build en-US from it instead of
  treating it as empty); the platform compares it line by line with the
  shared description: the same lines are no change, keeping every current
  line and adding lines appends only the new lines, and changing or removing
  a current line replaces that language's description (a revision, for
  example a corrected translation). Every change waits for the Builder's
  confirmation; per role the Builder can take the change or keep the current
  description (a change you proposed in the conversation is selected by
  default, an imported or forked package's is not), and a taken change
  applies to every app using the role. Only change or remove current lines
  when the user asked to revise the description.
- There is no single-language `name` / `description` and no `display_name` or
  `label`; the contract tests reject a role without `role_name_i18n`.
- The template ships with `roles.json` as `{ "roles": [] }`. Keep it empty until
  the app actually defines business roles; never add demo/test fixtures.

**A role name is shared across the workspace.** Every App bound to the same
`role_key` shows the same workspace name. When the user wants a different
name in this App only, create a new `role_key` with that name; do not rename
the shared role to suit one App.

### How the App shows roles

`getRoleMetadata(role, locale)` returns `label`, `description` and
`defaultRoute`; pass `useLocale()`. A text is picked per field in this order:
the current App language, the role's `default_locale` (skipped when empty),
`en-US`, then the first non-empty language by tag. A blank text counts as missing. With no name at all
the label is the `role_key`; with no description it is empty and nothing is
shown.

Role display belongs to the Shell user block: the account panel
(“Role details”) lists each assigned role's name and description above the
effective permissions. Task layouts (`/station`, `/review`) show names only.
Do not explain roles in page content.

### How the platform consumes it

- **Role plan first.** Before every sync the platform computes a role plan:
  roles it would create in the workspace, existing workspace roles it would
  newly bind to this app (reuse), and bindings the app already has. When the
  plan creates a role, newly reuses one, changes a role's texts (fills a
  missing language, renames it in a language it already has, or appends to
  or replaces its description — also for a role this app already binds or
  shares with other apps), or removes any binding of a live app, nothing is
  written until a Builder confirms it; any other plan applies directly. The
  plan card lists each text change per language (fill, rename, append or
  replace) with every app it affects. A rename can be proposed for a reused,
  bound or shared role alike; for each one the Builder chooses on the plan
  card to rename it or keep its current name. Missing description languages
  (fill) are written on confirmation; for an append or replace the Builder
  chooses to take it or keep the current description. If the Builder kept a
  name or a description, change it in `roles.json` back to the platform value
  (see `list_business_roles`) so the next sync does not propose it again. The
  `role_key` never changes. If the Builder cancels the plan, nothing is
  written; do not sync the same roles again on your own. If the user
  explicitly asks again later, sync them as usual for a new confirmation,
  even if it is the same plan. An app with a pending role plan cannot be
  published, whether it was created in the conversation, imported or forked.
- **On import / template fork**, the platform reads root `roles.json` (the
  upload reports `contents.roles: true`) and shows the plan in an extra
  **Confirm roles** wizard step, or in the Use template dialog. Confirming
  creates or reuses each `role_key` and binds it to the new app in one
  transaction. A reused role keeps its workspace description unless the
  Builder takes the package's description change; missing languages are
  filled in.
- **Via `sync_business_roles`**, always copy `artifact.toml` `[i18n]`
  unchanged into `app_language`
  (`{"supportedLocales": [...], "defaultLocale": "..."}`); omit it only when
  `artifact.toml` has no `[i18n]`. There is no dry run: every call is a real
  request. When you cannot make a valid call (for example you do not know a
  role's name in a declared language), tell the user what is missing; never
  send placeholder or test values to probe the platform. A plan that needs
  confirmation is stored on the app and the tool returns
  `confirmation_required`. Ask the user to
  confirm it in the role card and end the turn. Do not retry or switch
  `role_key`s to get around it; that replaces the pending plan, which still
  needs confirmation. Check the outcome next turn with `list_business_roles`.
- **On publish, snapshot and export**, the platform *regenerates* `roles.json`
  from its DB — the file you shipped is overwritten with the authoritative
  registered set and the workspace's current names and descriptions in the
  languages `artifact.toml` `[i18n]` declares; other languages are dropped,
  except that a role with no name in any declared language keeps its names
  in every language, and a role with no description in any declared language
  keeps its descriptions in every language. A published App therefore shows
  the workspace names as of that publish. Do not treat a hand-edited
  `roles.json` inside an exported package as durable; it is an output of the
  registration plane, not the source.
- **Reusing a workspace role.** `list_business_roles` returns its
  `role_name_i18n`, `role_description_i18n` and `default_locale`. Copy them
  into `roles.json` unchanged and add only the `supportedLocales` languages
  the role does not have yet; the role plan shows them for confirmation.
  `sync_business_roles` takes the same three fields as `roles.json`.

## Runtime: how assigned roles reach the app

All traffic arrives through the platform front door, which puts the visitor's
complete role set into the `app_roles` field of `X-Tier0-Visitor`. In Preview it
holds the roles selected for "view as". `src/lib/visitor.ts` reads the header;
`can()` and `requireAuth()` work on the union in `AppUser.roles`.

### Multiple roles use permission union

Do not invent role priority or choose one "highest" role. For a user assigned
roles A and B, the effective action set is `permissions(A) ∪ permissions(B)`.
This applies consistently to `can(user.roles, action)`, navigation filtering,
`requireAuth(...)`, pages, and APIs. Unknown trusted Tier0 roles contribute no
actions; they never erase permissions granted by another known assigned role.
`user.primaryRole` exists only for display metadata; never authorize with it.

### Trust model (why an unregistered-in-matrix role can still enter)

`src/start.ts` admits a visitor by the signature of the token, not by its roles.
The only role source is the verified token (`visitorRoles()` in `visitor.ts`).

A signed role is trusted **even if it is not yet in `PERMISSION_MATRIX`**: it
simply resolves to zero permissions until the matrix is updated.

A signed role with no matrix entry can *load* the app but sees an empty
shell: `canViewModule()` hides every permissioned module and `requireAuth("…")`
server routes still `403` it. Entry ≠ capability. The role only becomes useful
once its actions are defined in `PERMISSION_MATRIX`.

## Handoff checklist

When you add/finish a business role (worked example: guest `youke` / 游客):

- [ ] `permissions.ts`: `youke` added to `PERMISSION_MATRIX` with its exact
      allowed `ACTIONS` (for a read-only guest, the read actions only).
- [ ] `role-metadata.ts`: `ROLE_METADATA.youke = { defaultRoute: "/" }`.
- [ ] `roles.json`: `{ "role_key": "youke", "default_locale": "zh-CN", "role_name_i18n": { "zh-CN": "游客", "en-US": "Guest" } }`
      — key identical to the matrix key, a name for every `[i18n]` language.
- [ ] Server routes enforce it via `requireAuth("youke")` where appropriate; UI gates via `can(user.roles, action)`.
- [ ] Decide and document what a guest may actually see/do — this is a product
      decision the tooling cannot infer.
- [ ] Verify: `npm run typecheck`, `npm run lint`, `npm run runtime:audit`.

### Common pitfalls

- **Editing only `roles.json`** registers the role on the platform but leaves it
  with zero permissions and no metadata in the app. It will appear in the Roles
  tab and preview picker yet do nothing until `permissions.ts` is updated.
- **Editing only `permissions.ts`** gives the app the capability but the platform
  never learns the role exists, so no member can be assigned it and the front door
  never injects it.
- **Key casing / spelling drift** between the three files silently breaks the
  join — `role_key` must equal the `PERMISSION_MATRIX` key byte-for-byte.
- **Relying on a hand-edited `roles.json` surviving export** — export
  regenerates it from the platform DB.
- **Renaming a shared role for one App** — the name changes in every App bound
  to it. Create a new `role_key` instead.

## Related files

- `src/lib/permissions.ts` — `PERMISSION_MATRIX`, `ACTIONS`, `can()`
- `src/lib/role-metadata.ts` — `ROLE_METADATA` (entry routes), `getRoleMetadata(role, locale)`
- `src/lib/visitor.ts` — `readVisitor()`, `visitorRoles()`
- `src/start.ts` — request middleware / role authority decision
- `src/lib/auth.ts` — `getCurrentUser()`, `isValidRole()`, `requireAuth()`
- `roles.json` — platform registration input; role names and descriptions
- `artifact.toml` `[i18n]` — the App languages every role name covers
- [`platform-integration.md`](./platform-integration.md) — full platform/deploy integration
