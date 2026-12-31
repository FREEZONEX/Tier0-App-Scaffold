# Platform Integration and Deployment

## Tier0 SDK (`@tier0/sdk-v2`)

The unified `@tier0/sdk-v2` defaults to `0.22.0` in
`package.json` (an exact npm release; keep the installed version unless a task,
bug fix or scaffold alignment requires a newer compatible release, in which case
you may upgrade `@tier0/sdk-v2` directly without requiring a full scaffold
alignment first — update `package.json` and `package-lock.json` together, adapt
affected calls and verify the build; honor an explicit user request to keep a
version). It keeps the 0.10.1 data and platform contracts, accepts Stream
request contracts that omit both `sideEffect` and `idempotency`, and accepts
only employee visitors, and adds read / readwrite table declarations over the
draft / published table faces (Backend `collection-faces/1`). The lockfile records its registry URL and
integrity, and tests check both; installation alone does not prove a live
deployment.
For local verification before SDK publication, install the exact SDK
tarball through the local npm cache. Verify the registry artifact and refresh
the lockfile integrity before distributing the scaffold.
The SDK must preserve `directoryPath` in collection ensure payloads (Backend
`app-collections/2`); follow [the directory rollout plan](collection-directory-release.md)
before distributing the template or deploying its backend dependency.

Read `node_modules/@tier0/sdk-v2/skills/tier0-sdk-v2/SKILL.md` before SDK
work, then follow its nested domain Skill for the operation. The installed
package's types and Skills describe this version; an SDK repository update
alone neither upgrades the App nor refreshes platform-managed Skills.

### Platform text size

New Apps mount `PlatformTextSizeSync` in `src/routes/__root.tsx` to read the
embedded platform host's S, M or L preference through `@tier0/sdk-v2/page-runtime`.
This requires front door runtime 2.3.0 or later. Direct opens and older hosts
use the App's default style. The preference changes typography in place and
keeps the current route, focus and unsubmitted form state.

Use the shared semantic text classes and control tokens for visible headings,
labels, tables, inputs, buttons and dialogs. When a design needs a custom
font size, apply `var(--tier0-platform-text-offset, 0px)` to its base size and
allow long text to wrap. Keep print layouts and custom chart rendering on their
own layout contracts.

To align an existing App, pin the SDK and update its lockfile, then copy
`src/lib/platform-text-size.ts` and mount `<PlatformTextSizeSync />` once in
its root document. Keep the front door script in the root head and adapt the
existing typography tokens in `src/styles/globals.css`, including mobile
variants. Open the App through Launchpad and verify S, L and M with an active
form and a dialog. Verify that a direct open uses the App defaults. Redeploy
the aligned App through its existing release workflow.

HTTP Sources use `http-api` with `config.role: client | server`. New Source
configurations omit `configVersion`; native Stream documents use
`script: { code, timeoutMs }` without `sdkVersion`. The separate Runtime
program input retains a complete script string. Source/Stream management
uses `source.documents.*`, `stream.documents.*` and `stream.programs.*`;
there is no legacy protocol, facade or interpreter-selector fallback.
Load the SDK only on the server through the lazy helpers in `@/lib/tier0`:

| Helper | Module | Use |
|---|---|---|
| `loadTier0Sdk()` | `@tier0/sdk-v2` | `createClient()`: `tier0.system.info()`, `members.listWorkspace()`, `notifications`, `files`, `uns` (see the availability note below) |
| `loadTier0OpenApi()` | `@tier0/sdk-v2/openapi` | `createOpenAPI()` / `configureClient()` for the raw generated operations |
| `loadTier0Files()` | `@tier0/sdk-v2/files` | `createFilesClient()` |
| `loadTier0Mq()` | `@tier0/sdk-v2/mq` | `Tier0MQClient`, `appTopic()`, `toWebSocketUrl()`, `parseMqttBroker()`; server only |

```ts
import { loadTier0Sdk } from "@/lib/tier0";

const { createClient } = await loadTier0Sdk();
const tier0 = createClient(); // reads TIER0_API_HOST and the App's key TIER0_API_KEY
const info = await tier0.system.info();
```

In Preview and deployments the platform puts the App's key into the App's
process environment as `TIER0_API_KEY` (a secret; Preview runs with the App's
preview key, deployments with the deployed one, so notifications sent from
Preview count as test), next to `TIER0_API_HOST`. The SDK uses them by itself
and sends the key as its single `X-API-Key` header. App code never reads,
copies, logs or returns the key, and calls the platform through the SDK
rather than a hand-written `fetch`. Which routes the App's key may call is a
fixed allowlist (see the availability note below). Every App has the same
fixed platform capabilities: `openapi.base`, `platform.users.read`,
`notifications.send`, `asset.file.upload` / `download` / `delete`,
`stream.requests.read` / `invoke` / `write` and `stream.messages.publish` /
`subscribe`. What takes effect is their intersection with the key's own
permissions, its mode and the workspace plan (`uns.dataAppContext({})` returns
it as `platformPermissions`); a plan without Stream still refuses Stream
requests and messages. Nothing is configured or approved per App.
Besides these, every App can call the workspace LLM from its server (see
[Calling the workspace LLM](#calling-the-workspace-llm)); that path does not
use the App's key.

`createClient()` instances share no configuration. Reuse one for work done as
the App.
The App's key represents the App, never the current user, and never reaches
the browser — browser pages call the App's own server routes. Every platform
call is the App's own and carries no visitor: the platform does not narrow
the App's data by user, so the App's services apply its role rules.

v2 has no UNS v1, legacy Flow, project member queries or `getCurrentProjectId()`.
Workspace members are not the members who can use this App: use
`tier0.members.listApp({ appId: resolveAppId() })` for App-scoped member pickers.
Locally `resolveAppId()` is the `local-app` placeholder, so the platform rejects
the call; that failure is expected — App-scoped calls only work in Preview and
deployed runs, where `TIER0_APP_ID` is injected.
The SDK sends `scope` from the platform-injected `TIER0_RUNTIME`: Preview
(`preview`) lists members of the current draft roles, even before the first
publish, and a deployed App (`deployed`) lists its published roles. Do not pass
`scope`, set `TIER0_RUNTIME` in `artifact.toml` or `.env`, or block on the
response's `published` flag; render the returned roles with a normal empty
state for a role nobody holds. The App's key may call it like
`listWorkspace` and gets no email: `email` is empty, so label members by
`userName`.

**Availability in Preview and deployments.** The App's key may call only
`uns` data operations, files (`client.files`, routes `assets/files/**` only;
`assets/upload` is refused), `notifications.send`,
`members.listWorkspace()` (`platform/getMembers`), `members.listApp()`
(`apps/access-members/list`), `client.streams.requests`
(`stream-requests/discover`, `stream-requests/<code>/describe|invoke`),
`client.streams.messages` (`stream-messages/connect`), `capabilities.discover()`
and `system.info()`; Backend enforces this on every entry. `system.whoami()`,
`notifications.get`, `mqttAuth` and `agent` are not supported for Apps (403
`hosted_app_key_route_forbidden`); `source` and `stream` management is refused
for the App's key (403). Do not build App features on them.
App records still go through `@/lib/data` (see [App Data](#app-data)).
Updating injected guidance alone does not upgrade an application's installed SDK.

### Current user's display name

The layout server functions enrich the visitor through
`src/services/user-display.ts`. This is display metadata only: authentication,
`requireAuth()` and `/api/auth/me` continue to use the visitor header without
depending on a member lookup, and the roles always come from the header.
`useVisitor()` returns the user in route context, the same object the Shell
shows, so the page holds one copy of the roles.

The roles can change while a page is open: the platform revokes or grants a
role, and the front door then refuses writes the old roles allowed and ends
the visitor's long connections to the App. `reloadVisitor()` re-runs the
layouts' `beforeLoad`, which reads the header again; it runs when a write
through `requestJson` is refused with 401/403, when the change stream of
`useRecordChanges` reconnects, and on the runtime's `resumed`. The role line,
the navigation and every gate on `useVisitor()` then change together. Reads
refused with 401/403 do not reload (a page may read what the visitor may not),
and neither does a platform authorization failure (`grant_expired`,
`signed_out`, `need_role`, `unavailable`): the runtime handles it and its
`resumed` reloads. Calls during a reload join it, and nothing polls.

Existing generated Apps need these changes when they align:

- `useVisitor()` returns `{ visitor }`: `isLoading` and `error` are gone, and
  `visitor` is `null` (not `undefined`) outside the layouts. Remove code that
  waited on `isLoading` or showed `error`; under the layouts the visitor is
  always there.
- `src/routes/__root.tsx` must call `useVisitorSync()` in its component.
  Without it `reloadVisitor()` reaches no router and the page keeps the roles
  it loaded with.
- Take `src/lib/use-visitor.ts`, `requestJson` in `src/lib/utils.ts` and
  `src/lib/record-changes.ts` from the scaffold together.

The service queries `members.listWorkspace({ keyword: user.id, page, size })`
and accepts only an exact `userId` match, following pages for keyword
collisions. The Workspace query deliberately finds the current caller even
when a Builder is not assigned to the preview's business roles; it is not a
member picker and returns no other members to the browser. Member pickers
must continue to use `listApp` as described above.

Display uses nonblank `nickName`, then `userName`, matching platform account
chrome. Missing names, unavailable membership and SDK failures retain the
visitor ID. A two-second deadline bounds the whole lookup; failures log a
sanitized message, not member data or SDK response bodies. No name cache is
shared between requests: a refresh resolves the name again after an account
switch or rename. Member roles never replace the visitor's effective roles.

The same lookup carries the member's `avatarUrl` into `AppUser`, and the
`Shell` user block shows it through the kit `Avatar`. `avatarUrl` is a
temporary image URL valid for 24h after issue, or `""` when the member has no
avatar; the field is always present, so pass it through without a fallback
value. The kit `Avatar` falls back to a User icon (white on `bg-foreground`,
as the platform shows users without an avatar) when the URL is empty
or the image fails to load (for example after expiry). Every member
query signs a new URL: query again when an avatar is needed, store only
`userId`, and never write `avatarUrl` into a record, session or browser storage.

Existing generated Apps need these layout/service changes before their user
block changes.

### Members before publication

The SDK maps platform-injected `TIER0_RUNTIME=preview` to `scope=draft` and
`deployed` to `scope=production`. Without `TIER0_RUNTIME` (local development
with a key of its own) the SDK sends no `scope` and the server's production
default applies. Any other value is a configuration error the SDK throws
before sending, unless `TIER0_API_KEY` is set. App code calls `members.listApp({ appId })`
without selecting scope or writing `TIER0_RUNTIME` to `.env` / `artifact.toml`.
Preview uses current draft roles and effective direct/group assignments even
when `published=2`; that flag is deployment metadata, not an assignment gate.
Production continues to use published-version roles.

An unexpected empty picker is not evidence that publication is required.
Check the actual installed SDK version, App ID, current role bindings, filters,
and the preview process runtime (an Agent shell is not the preview process).
When available, compare `list_app_role_members` with the App response to isolate
SDK/runtime/API drift. Preserve API errors instead of converting them to `[]`.
The no-role `allActiveMembers=1` state is distinct from no assigned members;
do not silently substitute the entire Workspace or fabricate users.

Existing Apps that need these member-picker capabilities must upgrade to a
compatible `@tier0/sdk-v2` release (updating `package.json` and
`package-lock.json` together) and restart the managed preview. Upgrading a
Skill or the default template alone does not modify an existing App.

### App Stream requests and messages

`client.streams` runs on the server only, with a client that holds a key
(`createClient()` reads `TIER0_API_HOST` / `TIER0_API_KEY`). Browser code never
calls it directly: pages call the App's own server routes, which apply the
App's role rules. There is no browser host bridge. Keep the exact SDK
version and its lockfile entry in source ZIPs.

```ts
import { loadTier0Sdk } from "@/lib/tier0";

const { createClient } = await loadTier0Sdk();
const tier0 = createClient();
const request = tier0.streams.requests.use({ code: "pump.start" });
const contract = await request.describe();
const result = await request.invoke({ speed: 10 }, { idempotencyKey: commandId });
const topic = tier0.streams.messages.use({ topic: "sdk/contract" });
const subscription = await topic.subscribe(onMessage);
await topic.publish({ state: "ready" });
// When the service stops:
await subscription.dispose();
await tier0.dispose();
```

Do not configure broker URLs, service tokens, seeds or arbitrary workspace
identities. Stream requests and messages are fixed capabilities of every App,
bounded by the workspace plan (a plan without Stream refuses them). A request
code must be granted to this App in the Stream request grants. Message topics
come from published Stream manifests: the App may subscribe to a topic a
published Stream declares it publishes, and publish to a topic an active
Stream subscribes to; there is no per-App topic list. These are logical Stream
topics, separate from the App's MQTT namespace. Requests make one attempt; resolve uncertain outcomes before
deliberately replaying with the same idempotency key. Business messages use
ephemeral NATS Core WSS credentials (Node.js 22+), with no offline queue,
replay or receiver ACK. Keep the `tier0-stream/v3` machine script contract and
current single-model shape without generation selectors; do not use retired
Control or legacy execution aliases.

The same package provides server-only `@/lib/data` and `@tier0/sdk-v2/data`.
Existing Apps pinned to older packages need an explicit migration. A request
makes one POST without automatic retries; `outcomeUnknown` is an SDK classifier,
not proof that execution did not start. Reconcile uncertain results before replay.
Installation alone does not prove Gateway, SYS or broker readiness.

Node Apps use the same SDK with automatically injected `TIER0_API_HOST`,
`TIER0_API_KEY` and `TIER0_APP_ID`. The App's key carries persisted
request/message mode ceilings; the workspace plan, the Stream request grants
and the published manifests' topics constrain every operation. Pure system
DataKeys remain data-only.

### Notification channels

`tier0.notifications.send()` expands channels before sending the HTTP request:

| Input | Reminder scope |
|---|---|
| Omitted or `undefined` | Web & Desktop plus Mobile (`['web', 'mobile']`); never adds `feishu` |
| `[]` | Inbox only |
| `['web']` | Web & Desktop |
| `['mobile']` | Mobile |
| `['feishu']` or combined (e.g. `['web', 'mobile', 'feishu']`) | Domestic CN site published live apps on paid plans (Base / Growth / Scale) with explicit `feishu` card fields |

Explicit arrays are deduplicated without adding channels. There is no `desktop`
value; any value outside `web` / `mobile` / `feishu` / `dingtalk` / `wecom`
throws a `TypeError` before the request (`dingtalk` and `wecom` are reserved
and currently unavailable; overseas sites reject office channels). The raw
backend endpoint does not share the SDK's default expansion. Do not infer a
narrower channel from the application's page layout. Reminder eligibility does
not establish actual delivery.

When `channels` includes `feishu`, pass a `feishu` card object with a safe
plain-text `summary` (1–200 chars, no HTML, external URLs, or sensitive PII/secrets;
never copy raw inbox `content` as a fallback) and a relative in-app `recordPath`
starting with `/` (1–300 chars, no `//`, `..`, `\`, external schemes, or sensitive
query/fragment parameters), plus optional `title` (≤50 chars) and `buttonText`
(≤20 chars). The platform renders the standardized Tier0 Feishu card, enforces
workspace association, member opt-in, plan eligibility, and live App access, and
deep-links back to `recordPath` inside this app without marking inbox messages
read; Preview and Trial workspaces never push Feishu business cards.

Use `type: 'inbox'` and identify the App with `sender: { type: 'app', id: resolveAppId() }`.
Do not pass `mode` or add/detect a `[Test]` title prefix; the platform derives
`test`/`live` from the injected App credential.

### MQTT broker addresses

Use the MQ module's `toWebSocketUrl()` when converting a platform `mqttBroker`
string to a WebSocket URL; `parseMqttBroker()` is available when endpoint fields
are needed. Do not concatenate a broker string into `wss://...` or reuse a TCP
port such as 1883 for WebSocket connections. Non-WebSocket inputs use the
configured `wssPort` (default 8084); existing `ws://`/`wss://` URLs retain their
scheme, port, path and query. Handle an undefined result as a configuration error.

For non-WebSocket inputs, port 8084 or an HTTPS browser context selects WSS;
other ports use WS outside HTTPS browsers. Explicit `secure: true/false`
overrides inference; explicit `ws://`/`wss://` URLs retain their transport.
A server cannot infer the eventual browser's scheme, so pass `secure: true`
when that browser requires WSS on another port.

`Tier0MQClient` accepts a bare `host:port` as a WebSocket endpoint, so
`emqx:8083` uses WS in Node.js. This differs from `toWebSocketUrl()`, which
uses its `wssPort` option for non-WebSocket inputs. Explicit TCP/MQTT URL
ports are not WebSocket ports and must not be reused.

### MQTT credentials

In Preview and deployments the platform sets `TIER0_MQTT_HOST` and
`TIER0_MQTT_PORT`, the broker entry the App's server can reach. Create
`Tier0MQClient` without `host`, `port`, `username`, `clientId` or `password`:
the SDK takes the broker from those variables and the credential from the
platform-provided environment. MQTT runs on the server only: pages never
connect to the broker.

`clean` defaults to `false`: with QoS 1 a subscriber crosses a reconnect without
losing messages. Messages beyond the broker's offline queue (`max_mqueue_len`,
EMQX default 1000) during a disconnect are still lost. A disconnected client
queues `publish`; it never opens a second client. The server reconnects forever
with a backoff of up to 5 minutes. Real-time collection data goes through
`useRecordChanges`, not MQTT.

### MQTT topics

The App's key may publish and subscribe only in the App's own namespace
`apps/<TIER0_APP_ID>/<preview|deployed>/…`: the Preview key under `preview`,
the deployed key under `deployed` (Backend takes the segment from the key).
Wildcards `+` / `#` work inside it; the broker refuses another App's topics,
the other runtime's segment and every other topic. Nothing about topics is
configured in the App settings.

Build every topic with `appTopic(suffix)` from `@tier0/sdk-v2/mq` (through
`loadTier0Mq()`): it returns `apps/<TIER0_APP_ID>/<TIER0_RUNTIME>/<suffix>`
from the platform-injected variables, and throws when either is missing or
`TIER0_RUNTIME` is not `preview` / `deployed`, so it throws in local
development. Never hard-code the App id or the runtime segment.

```ts
const { Tier0MQClient, appTopic } = await loadTier0Mq();
const mq = new Tier0MQClient();
mq.subscribe(appTopic("alarms/#"), onAlarm);
await mq.publish(appTopic("alarms/line-1"), { level: "high" }, { qos: 1 });
```

Preview and the deployed App never see each other's messages. A device or
outside system that feeds the live App publishes under
`apps/<TIER0_APP_ID>/deployed/` with its own credential (for example an
external App key issued in the App settings).

### Forwarding MQTT messages to the browser

A page that needs live messages gets them from the App's server: one
`Tier0MQClient` per server process subscribes, and an App route streams what
the current user may see as server-sent events. The route authenticates like
any other (`requireAuth()`), filters by the user's roles, and every stream
ends after a while so the reconnect is authenticated again. The browser reads
it with `openEventStream` from `@tier0/sdk-v2/event-stream`, which closes the
connection while the page is hidden and reconnects when it is visible again.
Messages are not replayed across a reconnect, so the route starts every stream
with a `reset` event and the page reloads what it shows when it gets one.

```ts
// src/services/line-alarms.ts — server only
import { loadTier0Mq } from "@/lib/tier0";
import type { AppUser } from "@/lib/users";
import { can } from "@/lib/permissions";

type Listener = (topic: string, payload: string) => void;
const listeners = new Set<Listener>();
let started: Promise<void> | undefined;

async function start() {
  const { Tier0MQClient, appTopic } = await loadTier0Mq();
  const mq = new Tier0MQClient();
  mq.on("error", (error) => console.warn("[line-alarms]", error.message));
  mq.subscribe(appTopic("alarms/#"), (topic, payload) => {
    for (const listener of listeners) listener(topic, payload);
  });
}

/** SSE of the alarm topics `user` may see; ends with `signal` or after 10 minutes. */
export async function alarmStream(user: AppUser, signal: AbortSignal): Promise<Response> {
  started ??= start();
  await started;
  const encoder = new TextEncoder();
  let stop = () => {};
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const send: Listener = (topic, payload) => {
        if (!can(user.roles, "view_alarms")) return; // the App's own rule
        controller.enqueue(encoder.encode(`event: message\ndata: ${JSON.stringify({ topic, payload })}\n\n`));
      };
      const heartbeat = setInterval(() => controller.enqueue(encoder.encode(": heartbeat\n\n")), 15_000);
      const expiry = setTimeout(() => stop(), 600_000);
      stop = () => {
        listeners.delete(send);
        clearInterval(heartbeat);
        clearTimeout(expiry);
        signal.removeEventListener("abort", stop);
        try { controller.close(); } catch {}
      };
      // Every (re)connect may follow missed messages: the page reloads on reset.
      controller.enqueue(encoder.encode("event: reset\ndata: {}\n\n"));
      listeners.add(send);
      signal.addEventListener("abort", stop, { once: true });
    },
    cancel: () => stop(),
  });
  return new Response(body, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform" } });
}
```

```ts
// src/routes/api/alarms.ts
GET: withErrors(async ({ request }) => alarmStream(await requireAuth(), request.signal)),
```

```ts
// in the page: reload the alarm list on every reset, append live messages
const stream = openEventStream({
  url: apiUrl("/api/alarms"),
  onEvent(event) {
    if (event.event === "reset") alarms.refresh();
    else if (event.event === "message") append(JSON.parse(event.data));
  },
  onResume: () => alarms.refresh(),
});
// on unmount: stream.close();
```

Messages published while a browser was disconnected or hidden are not replayed
to it; the `reset` at the start of each connection makes the page reload.

### Calling the workspace LLM

The App's server calls the workspace LLM directly at the token gateway with the
Vercel AI SDK v7 (`ai`, `@ai-sdk/openai-compatible`, and `@ai-sdk/react` for
pages; all runtime dependencies). In Preview and deployments the platform
injects `TIER0_LLM_BASE_URL` (the gateway, OpenAI-compatible) and
`TIER0_LLM_API_KEY` (a placeholder, not a secret). The platform's egress adds
the workspace key to the App's requests to the gateway and keeps it out of the
App: App code never holds an LLM key, never reads, writes or logs one, and
never configures another key, base URL or provider. Usage is billed to the
workspace; Preview and the deployed App each have a request rate and
concurrency limit, and a request over it is answered 429.

`tier0Model()` from `@/services/ai/provider` is the only way in. It creates the
provider on first use (nothing happens at import time) and throws a 503
`HttpError` ("AI is not configured") when the variables are missing: locally,
or when the platform has not enabled AI for Apps. Name models by alias only;
the gateway maps each alias to a real model of the workspace:

| Alias | Call | Use for |
|---|---|---|
| `default` | `tier0Model()` | Chat and agent loops with tools; anything that needs reasoning |
| `fast` | `tier0Model("fast")` | High-volume simple calls: classify, extract, summarize, rewrite, batch jobs, short answers |

When unsure, use `default`. Any other alias throws (the type is
`Tier0ModelAlias`). A string model id (`model: "openai/..."`) would go to the
AI SDK's own global gateway, not the workspace; never use one. In local git
development (Tier0 MCP `.env`), the platform never issues workspace LLM keys, so
`tier0Model()` throws a 503 `HttpError` ("AI is not configured") locally. If you
want to exercise AI against your own OpenAI-compatible endpoint locally, export
both variables in your shell (never write them into `.env.example`, `.env`
committed to git, or source).

```ts
// src/services/ai/summary.ts — server only
import { generateText } from "ai";
import { tier0Model } from "@/services/ai/provider";

export async function summarize(text: string, signal: AbortSignal): Promise<string> {
  const { text: summary } = await generateText({
    model: tier0Model("fast"), // a short summary: the fast model is enough
    instructions: "Summarize the shift notes in three sentences.",
    prompt: text,
    abortSignal: signal,
  });
  return summary;
}
```

Chat with tools is shipped as an example and mounted nowhere:
`src/services/ai/chat.ts` (agent loop: `streamText`, `isStepCount`,
`toUIMessageStream`), `src/routes/api/ai/chat.ts` (`POST`, `requireAuth()`,
`createUIMessageStreamResponse`) and `ChatPanel` in `src/components/ai`
(`useChat` with `new DefaultChatTransport({ api: apiUrl("/api/ai/chat") })`).
Put `<ChatPanel />` on a page and replace the example tools with the App's own.

- **Tools follow the visitor's roles.** Tools run on the App's server as the
  App, so the platform does not narrow their data by user. `chatTools(user)`
  builds the set per request: add a tool only when `can(user.roles, action)`
  allows it, call the App's services with `user`, and trim results like the
  matching API route would. Writes go through the same validated, permissioned
  and audited service as the UI.
- **No secrets in prompts.** Instructions, messages and tool output never
  contain the App's key, another secret or data the visitor may not see.
- **Stop with the request.** Pass `request.signal` as `abortSignal`; a closed
  browser tab then stops the model call and the tool loop. Bound the loop with
  `stopWhen: isStepCount(n)`.
- **Streaming in the browser.** A chat reply is a `POST` answered with a UI
  message stream, so `useChat` reads it rather than `openEventStream`. It is
  not resumed after a reload or a dropped connection; the user sends the turn
  again, and the history lives in the page unless the App stores it in a
  collection.
- **Errors.** The route answers 401/400/503 as JSON before streaming. A failure
  during the reply is logged on the server and reaches the page as a generic
  error part; `ChatPanel` shows it and logs it with `console.error`.

The installed SDK is v7: read `node_modules/ai/docs` (for example
`docs/03-agents` and `docs/04-ai-sdk-ui`) and the package types before AI work.
v4–v6 examples (`system:`, `maxSteps`, `toDataStreamResponse`,
`result.toUIMessageStreamResponse()`) no longer apply.

### Attachments

Files live in the platform File Storage; the App's key reads them on the
server only. The browser gets a file through one App route that checks the
visitor's App roles for the record that owns the file, answers 403 without
access, and streams the file with `client.files` otherwise. Preview and
download use the same route (`AttachmentUpload readOnly` and
`FilePreview` / `ImagePreview` take its URL), so the permission check lives in
one place; never hand File Storage paths or signed URLs to the browser, and a
Workspace Owner or Builder identity is no substitute for the App role.

```ts
// src/routes/api/work-orders/$id.attachments.$fileId.ts
import { createFileRoute } from "@tanstack/react-router";
import { requireAuth } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { HttpError, withErrors } from "@/lib/route-handlers";
import { loadTier0Sdk } from "@/lib/tier0";
import { getWorkOrderAttachment } from "@/services/work-orders";

// Only these open inline; anything else downloads, so an uploaded HTML or
// SVG file never runs on the App's origin.
const INLINE_TYPES = new Set(["image/jpeg", "image/png", "image/gif", "image/webp", "application/pdf"]);

/** RFC 5987 ext-value: encodeURIComponent leaves ' ( ) * unescaped. */
const encodeFilename = (name: string) =>
  encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

export const Route = createFileRoute("/api/work-orders/$id/attachments/$fileId")({
  server: {
    handlers: {
      GET: withErrors(async ({ params, request }) => {
        const user = await requireAuth();
        if (!can(user.roles, "work_order.read")) throw new HttpError(403, "No access to this attachment");
        // The service checks the file belongs to this work order and applies any per-record rule.
        const file = await getWorkOrderAttachment(params.id, params.fileId);
        const { createClient } = await loadTier0Sdk();
        // Throws for a storage error (non-2xx); withErrors answers its status.
        const stored = await createClient().files.download({ filePath: file.filePath }, { signal: request.signal });
        const inline = INLINE_TYPES.has(file.contentType);
        return new Response(stored.body, {
          headers: {
            "Content-Type": inline ? file.contentType : "application/octet-stream",
            "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeFilename(file.name)}`,
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
          },
        });
      }),
    },
  },
});
```

On the page:
`<AttachmentUpload readOnly value={attachments.map((a) => ({ uid: a.id, name: a.name, size: a.size, type: a.contentType, url: `/api/work-orders/${id}/attachments/${a.id}` }))} />`.

## Environment Variables

There is no explicit mode switch. If a variable is missing, the app uses its
local/default behavior. If the variable is present, the corresponding platform
capability is enabled.

Apps have no database connection variables: App data lives in Tier0 UNS
collections reached with `TIER0_API_HOST` and the App's key (see
[App Data](#app-data)).

### Platform-Provided

These variables are platform-driven. Local development does not need them.

| Variable | Behavior when unset | Behavior when set |
|---|---|---|
| `TIER0_APP_ID` | Falls back to `APP_ID`, then `local-app` (local-development placeholder only) | The agent-platform App id; used wherever the app identifies itself to the platform |
| `APP_ID` | `local-app` (local-development placeholder only) | Older name of `TIER0_APP_ID`; echoed by `/api/manifest` |
| `VITE_BASE_PATH` | No URL prefix | Applied by `apiUrl()` and Vite `base` |
| `NEXT_PUBLIC_BASE_PATH` | Legacy fallback only | Read by `apiUrl()` if `VITE_BASE_PATH` is missing |
| `TIER0_API_HOST` | App data calls fail with `DATA_NOT_CONFIGURED` (503) | Platform API gateway root. A bare host name means `https://` |
| `TIER0_API_KEY` | App data calls fail with `DATA_NOT_CONFIGURED` (503) | The App's key: a secret in the runtime process only, never at build. Preview gets the App's preview key, deployments the deployed one |
| `TIER0_MQTT_HOST`, `TIER0_MQTT_PORT` | `Tier0MQClient` needs an explicit `host` | MQTT broker entry the App's server can reach |
| `TIER0_WORKSPACE_ID` | — | Workspace of the App; the SDK uses it for MQTT |
| `TIER0_LLM_BASE_URL` | `tier0Model()` throws a 503 `HttpError` ("AI is not configured") | The workspace token gateway (OpenAI-compatible, ends in `/v1`); used only by `@/services/ai/provider` |
| `TIER0_LLM_API_KEY` | Same as `TIER0_LLM_BASE_URL` | A placeholder, not a secret: the platform's egress adds the workspace key, so App code never holds an LLM key |
| `TIER0_RUNTIME` | No `scope` on member queries (local development) | `deployed` or `preview`; selects the member `scope`. Without `TIER0_API_KEY` the SDK would switch to its platform proxy mode, which the platform does not use today; any other value without a key is a configuration error |

Only `TIER0_API_KEY` is a secret; the others are identifiers, addresses or
placeholders.

`TIER0_APP_ID` is platform-owned: the agent-platform App UUID the platform can
resolve back to the app's name, icon and Open button. Read it at runtime
through `resolveAppId()` (`src/lib/app-id.ts`) — never hard-code the value at
generation time, because an imported copy of the app gets a new UUID and a
hard-coded value keeps pointing at the source app. Without injection it
resolves to `local-app`, a placeholder that must never be treated as the app's
identity; Preview and deployed runs always carry the platform value. Tier0 SDK
variables are injected by the platform during deployment. Do not place them in
`.env.example`, and do not generate application UI for end users to edit them.

### Local Development (`.env` via Tier0 MCP)

When developing an App locally through the Tier0 git workflow, obtain a
dedicated local development Key and `.env` from Tier0 MCP
(`/apps/dev-credentials/create`). The generated `.env` sets `TIER0_API_HOST`,
`TIER0_WORKSPACE_ID`, `TIER0_APP_ID`, `TIER0_API_KEY`, and `PREVIEW_USER_ID`
(plus an optional commented `PREVIEW_USER_ROLE` for local RBAC testing):

- **Automatic `.env` loading under local `npm run dev` / `npm run dev:local`**:
  when running `vite dev` outside a platform session (`TIER0_RUNTIME` unset),
  `vite.config.ts` loads `.env` / `.env.local` via Vite's `loadEnv` and
  populates unset keys into `process.env` before `devFrontDoor()` runs (so
  `npm run dev` and `npm run dev:local` work directly without manually sourcing
  `.env`). Host environment variables always take precedence, `vite build`
  never loads `.env` into `process.env`, and `TIER0_RUNTIME` is explicitly
  ignored even if present in `.env`.
- **Draft data only**: the dedicated local development Key (`usage_type=local_dev`,
  a preview-scoped App credential bound to this App with a TTL) is restricted
  by the gateway allowlist to this App's draft data operations (`dataAppContext`,
  `appCollectionsEnsure`, `dataDiscover`, `collectionDescribe`, `catalog`, and
  draft record/sample reads and writes). Published reads/writes,
  `schema:replace` / `archive` / `restore`, files, members, notifications,
  Sources, and Streams are blocked with 403 (`local_dev_key_route_forbidden`).
- **Do not set `TIER0_RUNTIME`**: it is platform-only. Leaving it unset lets
  `@tier0/sdk-v2/data` follow `NODE_ENV !== "production"` preview behavior and
  ensures `appTopic()` throws outside Preview and deployments so local runs
  cannot connect to cluster MQTT.
- **No local workspace AI**: the platform never issues workspace LLM keys to
  local machines; `tier0Model()` throws a 503 `HttpError` locally.
- **Keep secrets out of git**: `.env*` is gitignored (`!.env.example` only).
  Never commit `.env`, API keys, git tokens, or private keys; `git push` runs
  secret scanning across all newly introduced blobs.

### Agent-registered visual assets

File-based App Icon and Cover updates use workspace paths. Keep the final
registration sources at stable project-root paths so the same files remain in
Download Source Code and in Snapshots created after the update:

- Icon: root `icon.png` is the registration/export source and matches the
  platform import/export package name. Copy it byte-for-byte to
  `public/app-icon.png` for the App runtime, set
  `APP_ICON = "/app-icon.png"`, and register `icon_path: "icon.png"`.
- Designed/generated Cover: save root `cover.png`, matching the platform
  package name, and register `cover_path: "cover.png"`.

Do not use a temporary directory, a workspace-external path, or a separately
generated file as the only registration source. On replacement, persist every
root/runtime copy before calling `update_app_info`; if persistence fails, do not
leave the platform pointing at an asset the App source does not retain. This is a
Scaffold/Agent contract for file-based `update_app_info` calls; the platform
remains authoritative for uploads and automatic captures performed outside the
Agent workspace.

---

## Authentication Model

Authentication belongs to the platform front door. The App has no passwords,
accounts or session cookie. It trusts one thing: the `X-Tier0-Visitor` header
the front door sets on every request it forwards, after stripping every
`X-Tier0-*` the client sent. The front door is the only way into the App, so
the header is not signed: it is the unpadded base64url of a JSON object of at
most 8192 bytes.

```text
{ws, app, runtime: deployed|preview, sub_type: employee, sub, grant,
 app_roles, active_role?}
```

```text
Browser -> front door authorizes the visitor and sets X-Tier0-Visitor -> App
        -> src/start.ts:

            mutating request with cross-origin Origin  -> 403
            public path (/login, /api/health, /api/manifest, assets) -> allow
            server function -> an employee, unless named publicServerFn<Name>
            no header, malformed header or non-employee identity -> 401
            otherwise -> continue
```

`src/lib/visitor.ts` parses it with the SDK's `parseVisitorHeader`: an unknown
or missing field, a wrong type or length, a non-employee identity, an empty
grant, or an `app` other than `TIER0_APP_ID` makes the request a 401.
Without `TIER0_APP_ID` the App answers 503. There is no machine identity,
call-token route or webhook whitelist exception; public health/build paths
remain unauthenticated, not a separate identity mechanism.

`app_roles` is the complete role set and permissions are its union. An empty set
means zero permissions. `active_role` appears only in Preview's "view as" and is
display metadata. The header has no name or email; read them through
`tier0.members` under `platform.users.read`.

The visitor is the App's to authorize: platform calls are the App's own and
carry no visitor, so which records the current user may read or change by
role is decided in the App's services (`requireAuth()`, `can(user.roles,
action)`), and which record changes a browser hears about in
`src/lib/change-visibility.ts`.

Under `npm run dev` the development front door in `vite.config.ts` sets the
header for `PREVIEW_USER_ID` and `PREVIEW_USER_ROLE` (comma-separated). Inside a
platform session it only sets it on loopback requests that came without one,
for the route smoke.

### Role Management

Role definitions belong to the app. Role assignment belongs to the platform.

1. The agent defines `PERMISSION_MATRIX` in `permissions.ts` and mirrors the
   roles in `roles.json`
2. The platform registers the `roles.json` roles on import/fork (or via the
   builder's `sync_business_roles` tool). It computes a role plan first:
   creating or newly reusing a role, changing a role's texts (fill, rename,
   append or replace, also for a bound or shared role) and removing a live app's binding
   are written only after a Builder confirms the plan (on import, an extra
   Confirm roles step). An app with a
   pending role plan cannot be published, however it was created
3. The platform assigns one or more registered roles to each user in its admin UI
4. The front door puts all assigned App roles into `app_roles`
5. The app unions permissions across every role for the current request

Each role key should match a `PERMISSION_MATRIX` key exactly (`"Operator"` ≠
`"operator"`). A role with no matrix entry contributes zero permissions. Full
rules are in [`role-registration.md`](./role-registration.md).

---

### Page runtime and sleep

`src/routes/__root.tsx` loads `/__tier0/runtime.js` from the front door. It owns
presence and the sleep and reauthorization banners; App code does not send
heartbeats. `requestJson`, `useRequest`, `usePolling` and `useRecordChanges` follow
it: nothing refreshes while the App sleeps, `resumed` reloads, and authorization
failures go to the runtime. Keep client timeouts at 20 seconds or more: the front
door holds a request for up to 15 seconds while the App starts.

---

## Platform Resource Model

```text
Workspace
  ├─ App (APP_ID = agent-platform App UUID)
  │    ├─ App API key                      <- issued by the platform, in the App's process as TIER0_API_KEY
  │    └─ App data policy (UNS)            <- links: alias → table, read | readwrite
  └─ UNS
       └─ North Plant                     <- verified business scope, shared directory
            ├─ Assembly Line 1
            │    └─ MES                    <- App/module directory within that scope
            │         └─ table work_orders       <- published face + draft face
            └─ table quality_records       <- plant-wide data at the common ancestor
```

Data tables belong to the workspace; an App uses the tables linked to it.
Every table the App uses is declared in `src/data/collections.ts` with its
`access` (`readwrite` by default, or `read`); a declaration is not a grant.
A readwrite declaration whose alias is not linked yet creates the table under
its `directoryPath` from the workspace root (the backend reuses or creates
those business directories) and links it to this App read/write in the same
transaction; the platform shows which App created a table, but that confers
nothing. A read declaration never creates or changes a table. Every table has a
published face and a draft face: Preview (the App's preview key) works on the
draft face, the published App on the published face, and the App key decides
which, so the App never hard-codes an ID. Preview, the Builder Agent and draft
Streams never read or write published data under any grant; every alias,
including read links, resolves to its draft face in Preview. Widening a table
other Apps also link read/write waits for the
user's confirmation. Before linking an existing table or changing a link, follow
the incremental Builder grant workflow in `AGENTS.md`. A link or its removal
applies from the next request. The diagram assumes
its business scopes are verified; its names are examples, not defaults. An
App/module directory such as MES is valid within the known factory/line scope, and shared data
belongs at a suitable common ancestor. Use only known, meaningful levels;
do not force five levels or default to a root-level App container.

Directories are shared business structure, not App resources. Links are
independent of location. Ensure preserves the location and name of an existing
alias; moving or renaming an existing table requires a separate authorized
metadata operation. Moving an App to the trash only stops its credentials;
deleting it for good unlinks its tables (the last read/write App may choose to
soft-delete a table) and never reclaims shared business directories.

### App Container Startup

```bash
npm ci
npm run build           # outputs dist/{client,server}; postbuild runs the gates
node server.mjs         # equivalent to npm start, listens on PORT (default 3000)
```

There is no migration or seed step: the App ensures and seeds its collections
on first data access.

---

## App Data

App records go through `data` from `@/lib/data`, the App's instance of the
`@tier0/sdk-v2/data` client (Mongo-driver style) built from
`src/data/collections.ts`; services never use `tier0.uns` or fetch UNS for
App records. All calls are `POST {TIER0_API_HOST}/openapi/v2/...` with the
App's key `TIER0_API_KEY` as the single `X-API-Key` header; responses use the `{ code, msg, requestId, data }`
envelope, errors add `error` (below). The data layer's call policy:

- 25 s per attempt (the gateway gives UNS at most 20 s);
- at most 6 data requests in flight per server process, the rest queue;
- a failed call is resent at most twice, only when UNS (or, for a read
  without an answer, the SDK) marks it `retry.safe`, after `retry.afterMs`
  or a jittered exponential backoff; a `retry.afterMs` over 5 s is not waited
  for — the error surfaces at once;
- every write that takes an idempotency key gets a fresh UUID per call,
  reused by its resends, so a resend never applies the write twice.

| Data layer | UNS operation |
|---|---|
| first access (bootstrap) | `appCollectionsEnsure` `POST /uns/app/collections/ensure` `{ collections: [{ alias, name, directoryPath, recordSchema, indexes, description }] }` (≤64 declarations); `directoryPath` is the business directory path from the workspace root, required for new aliases; existing aliases never move during ensure |
| `find` / `findOne` | `recordFind` `records:find` (cursor pages ≤200) |
| `get` | `recordGet` `records:get` (≤100 IDs per request, chunked) → `{ items, missing }` |
| `data.queryBatch` | `recordQueryBatch` `POST /uns/records:queryBatch`: ≤20 reads built with `collection.query.*`, one request, one snapshot |
| `aggregate` | `records:aggregate`: cursor pages for `$match`/`$sort`-only pipelines, offset pages otherwise, no page for a final `$count`; `$lookup.from` (declared collection or alias) becomes `collectionId` |
| `findPage` | `recordAggregatePipeline` (offset page) with `count: { max? }`: page and `total: { count, capped }` in one request and snapshot |
| `countDocuments` | `records:count` with `maxCount?` → `{ count, capped }` |
| `countBy` | `records:aggregate` with `$group` + `$sort` by count |
| `distinct` | `records:aggregate` with `$match` + `$group` (offset pages) |
| `insertOne` / `insertMany` | `records` (`returnDocument: "after"` answers the created record) / `records:bulkWrite` with `insertOne` operations (`atomic: true`, ≤200 documents) |
| `updateOne` / `updateMany` / `replaceOne` | `records:updateOne` / `records:updateMany` (`atomic: false` like Mongo, follows `resumeAfter`) / `records:replaceOne` |
| `deleteOne` / `deleteMany` | `records:deleteOne` / `records:deleteMany` (`atomic: false`, follows `resumeAfter`; soft delete; needs `uns.delete`) |
| `findOneAndUpdate` / `findOneAndReplace` / `findOneAndDelete` | `records:updateOne` / `records:replaceOne` with `returnDocument` (default `"after"`) / `records:deleteOne` with `returnDocument: "before"` |
| `bulkWrite` | `records:bulkWrite` (`atomic: true`, ≤200 operations) |
| `data.transact` | `recordTransactionExecute` `POST /uns/records:transact` with `mode: "sync"` (≤200 steps) |
| `data.subscribe` | `GET /uns/records:subscribe` (server-sent events; every declared collection, ≤64, listed by ID; see Change stream) |

The 200-item limits are UNS's synchronous atomic batch size (`SyncItems`); the
data layer rejects larger batches with `BATCH_LIMIT_EXCEEDED` before sending.

Record bodies are flattened: `{ id, data, revision, createdAt, updatedAt }`
reads as `{ _id, ...data, _meta: { revision, createdAt, updatedAt } }`.
Filters are passed through unchanged; `queryRequestToFind` maps the kit's
`LIKE` to UNS `$contains`, a 1–256 byte substring match that folds case for
ASCII letters only, never matches missing / null / non-string values, cannot
use an index, and fails with `INVALID_REQUEST` on non-string fields.

### Bootstrap

The first data access of a server process sends every declaration of
`src/data/collections.ts` in one ensure call:

- ensure creates missing collections and widens existing ones (join of the
  stored and declared schema); it never narrows, so builds of different ages
  can cold-start in any order. Results are `created`, `unchanged` or
  `widened`, with `ignored` notes and `warnings` (`REQUIRED_NOT_ENFORCED`,
  `INDEX_BUILD_FAILED`).
- ensure never writes annotations: `title` / `description` of existing nodes
  and the collection description keep their stored values (otherwise builds
  of different ages would overwrite each other), and a differing declaration
  comes back in `ignored` as `ANNOTATION_NOT_APPLIED`. New fields and new
  collections take their annotations on creation. The bootstrap logs those
  notes as a warning pointing at `schema:replace`, in Preview too, and never
  fails on them; other `ignored` notes (storage wider than the declaration,
  retired paths) are logged as info. The normalizer is deterministic, so an
  unchanged declaration sends the stored annotations back unchanged and
  produces no note.
- The result is memoized per data client, i.e. per server process; a Vite dev
  reload of `src/data/collections.ts` creates a new client and ensures again.
  A failed ensure is not memoized; the next data access retries it.
- Seed documents (≤1000 per collection) are inserted only for collections
  reported `created`: fixed IDs, atomic `records:bulkWrite` chunks of 200, each with a
  stable idempotency key, so a chunk whose outcome is unknown is replayed
  (up to three times) instead of duplicated. A chunk that still fails is
  logged; the collection is not reseeded later.
- Self-healing: a Preview reset hard-deletes the App's collections and a
  worker or admin may archive one, while the process still holds the old IDs.
  Every record call (including `aggregate` with its `$lookup` targets and
  `data.transact`) runs through `recover`. It decides by the stable
  `data.reason` code UNS adds to App data-access refusals (the top-level
  code stays `FORBIDDEN` / `NOT_FOUND`; never the message text):
  `COLLECTION_NOT_FOUND` (403 or 404: archived or hard-deleted) and
  `COLLECTION_NOT_GRANTED` (403: archive and purge remove the App grant) make
  the data layer drop the ensure memo, ensure again (seeding collections
  reported `created`) and retry the call once — only if some collection ID
  changed, so a rebuild that finds nothing new never repeats a write.
  `APP_PERMISSION_MISSING` (the key lacks e.g. `uns.delete`) does not
  rebuild. The codes appear only on whole-request errors, not on per-item
  results of a batch or transaction. Concurrent failures share one
  rebuild, and a process rebuilds at most once per 30 s
  (`REBUILD_INTERVAL_MS`). `APP_GRANT_REVOKED` is not retried, and an ensure
  error during the rebuild (e.g. `APP_GRANT_REVOKED`) is what the caller
  sees. Calls that continue a cursor or `resumeAfter` token of the old
  collection rebuild but do not retry.
- Preview (`NODE_ENV` ≠ `production`) fails the request on `SCHEMA_CONFLICT`
  (every reason, including `JOIN_UNSUPPORTED`, with a hint per reason) and on warnings. A deployment logs them, re-ensures the
  non-conflicting declarations and serves conflicting ones with their
  existing collection ID.

Schemas are converted from Zod 4 by `compileCollection` (`@tier0/sdk-v2/data/define`)
into the stored subset: `type`, `properties`, `required` (sorted),
`additionalProperties: false` on every object, `items`, `enum`, `minimum`,
`maximum`, a declared `format` (`int32`, `float`, `double`, `date-time`),
`title`, `description`. `npm run data:schema` prints the exact
ensure payload. Evolution rules and the worker's tier0 MCP operations
(`schema:replace`, `archive`, `restore`, dry runs, error codes) are in
[app-data.md](app-data.md).

### Errors

UNS error envelopes carry
`error: { code, reason, details, execution, retry: { safe, afterMs? }, repair? }`.
Failures become `DataError { status, code, reason, upstreamStatus, requestId,
execution, retry, outcomeUnknown, attempts, details }`, with the SDK's
`UnsV2Error` as `cause`; `details` holds the `data` object of the UNS error
envelope (or data-layer details), `outcomeUnknown` is
`execution === "unknown"`, and `attempts` counts the requests sent, resends
included.

| `execution` | Meaning |
|---|---|
| `notStarted` | Refused before running (admission, authorization, data-layer checks before sending) |
| `rolledBack` | Ran and rolled back; nothing changed |
| `committed` | Took effect (e.g. ensure applied, only its warnings failed) |
| `unknown` | Writes only: no answer, or the connection broke while committing; it may have landed |

`withErrors` answers `{ error, code, requestId }` with `status`, plus
`Retry-After` (seconds, rounded up from `retry.afterMs`) only on a 429 / 503
that is safe to repeat: `retry.safe` is true, `execution` is not `unknown`,
and `retry.afterMs` is set. `execution` and
`retry.safe` stay on the server: an App request may span several data calls,
so one call being safe to repeat does not make the request safe to resend.

| UNS answer | App status |
|---|---|
| 400 / 403 / 404 / 409 / 413 / 422 / 429 | same (except the platform states below) |
| 401 (credential rejected) | 502 — a platform credential problem, not the user's session |
| `APP_NOT_READY`, `DEPENDENCY_UNAVAILABLE`, `CREDENTIAL_CHANGED`, `OUTCOME_UNKNOWN`, `TEMPORARILY_UNAVAILABLE`, `INDEX_PREPARING` | 503 — a platform state, not a denied action or a conflict |
| 502 / 503 / 504 with the UNS envelope (`QUERY_TIMEOUT` is 504) | 503 |
| 502 / 503 / 504 without the envelope (ingress or load balancer during a rollout) | 503 `HTTP_502` / `HTTP_503` / `HTTP_504` |
| timeout / network failure | 503 `DATA_TIMEOUT` / `DATA_UNREACHABLE`; the message never contains the gateway address |
| other invalid response | 502 `DATA_BAD_RESPONSE` |
| other 5xx | 502 |
| missing `TIER0_API_HOST` or `TIER0_API_KEY` | 503 `DATA_NOT_CONFIGURED` |
| batch over 200 items | 400 `BATCH_LIMIT_EXCEEDED` (not sent) |

Without an error body (timeouts, network failures, unenveloped 502/503/504)
a read counts as `rolledBack` and safe to resend, a write as `unknown` and
never resent. `OVERLOADED` (429) is the workspace's data concurrency share
being full; the data layer waited and resent, and a 429 that still reaches the
App means it sends too many requests (merge page reads with
`data.queryBatch`). `QUERY_TIMEOUT` is not resent: narrow the query as
`repair` suggests. `INDEX_PREPARING` (503, `execution: "notStarted"`,
`retry.safe`) means a `$lookup` target's join index is being built by the
platform; its `retry.afterMs` (about 30 s) is over the 5 s the data layer
waits, so it reaches the App and `withErrors` answers 503 with
`Retry-After`. It needs no index declaration.

`DataError.reason` carries `data.reason`. `APP_PERMISSION_MISSING` with
`data.missingPermission: "uns.delete"` explains that deletes need
`uns.delete` on the App key; `COLLECTION_NOT_GRANTED` / `COLLECTION_NOT_FOUND`
explain the grant or the missing collection when recovery cannot help.
`APP_QUOTA_EXCEEDED` explains the limit named by `data.resource`
(`collections` or `archivedCollections`, 64 each per App);
`COLLECTION_TOO_LARGE` (archive / restore over 2000 records) and
`DUPLICATE_KEY` (a unique index, also from a restore that collides with an
active record) carry their own hints. Structured details stay in
`DataError.details`. Validation failures against the declaration are
`ZodError`s (400) raised before any call.

### Request abort signal

`src/start.ts` hands every request's abort signal to the data layer
(`runWithAbortSignal(request.signal, ...)` from `@tier0/sdk-v2/data`): when the
caller goes away, data calls still waiting for a slot are dropped unsent and
those in flight are cancelled. Ensure, seed writes and the change stream never
take a request's signal; work that must outlive the request runs inside
`runDetached(...)`. Every call is the App's own, with the App's key.

Preview behaves exactly like a deployment: the App reads and writes its own
data as the App, seeds are written by ensure as the App, and `useRecordChanges`
shares one upstream per server process.

## Employee-only visitor cutover

SDK `0.11.0` and later reject all non-employee visitors. The scaffold
removes the machine branch and `src/lib/webhooks.ts`; it has no `[[webhooks]]`
artifact field. The platform App Key remains the App's outbound identity and
is not an inbound visitor or a replacement call token.

Already deployed Apps keep their bundled SDK and old parsing code. This
cutover does not rebuild or republish them: the platform front door must
close the machine/token entry points and strip client-supplied identity
headers before forwarding employee requests. Old call tokens then have no
entry path. An alternate ingress that bypasses that boundary remains unsafe;
updating the template alone does not update deployed code.

When an App is explicitly upgraded later, set its `@tier0/sdk-v2` dependency
to the exact npm version in the current scaffold's `package.json`, run
`npm install` so the lockfile points at that npm release, delete any old
local SDK archive and its directory, remove machine/webhook branches and keep
its employee role checks. Do not automatically republish other people's Apps.

## Migrating an existing App to scaffold v28

Scaffold v28 follows the platform's App key model: fixed platform
capabilities, no per-App platform policy, MQTT limited to the App's
namespace. An App made from a scaffold older than v27 first applies the v27
steps below. From v27:

- **SDK**: set `@tier0/sdk-v2` to the exact npm version in the current
  scaffold's `package.json`, run `npm install`, and delete any old local SDK
  archive. The SDK has no App platform policy operation: capabilities are
  fixed.
- **MQTT topics**: the broker refuses every topic outside
  `apps/<TIER0_APP_ID>/<preview|deployed>/`. Build each topic with
  `appTopic(suffix)` (see [MQTT topics](#mqtt-topics)), and have devices or
  outside systems that feed the live App publish under
  `apps/<TIER0_APP_ID>/deployed/`.
- **Stream requests and messages** now work from the App's server (see
  [App Stream requests and messages](#app-stream-requests-and-messages)).

Then `npm install` and `npm run build`, and check that every `subscribe` /
`publish` on a `Tier0MQClient` takes its topic from `appTopic`.

## Migrating an existing App to scaffold v27

Scaffold v27 changes how the App reads its visitor and calls the platform.
Upgrading the SDK alone breaks the build of an App made from an older
scaffold: its code still imports removed APIs. Bring these over from v27 in
one change, then `npm install` and `npm run build`:

- **SDK**: set `@tier0/sdk-v2` to the exact npm version in the current
  scaffold's `package.json` and delete any old local SDK archive.
- **Visitor**: the front door now sets a plain `X-Tier0-Visitor` (base64url
  JSON) instead of a signed token. Replace `src/lib/visitor.ts` and
  `src/lib/visitor.test.ts` (it uses `parseVisitorHeader` from
  `@tier0/sdk-v2/server`; `createVisitorTokenVerifier`, `visitorReady`,
  `DEV_SIGNER_KEY`, `TIER0_JWKS_DIR` and `TIER0_JWKS_URL` are gone) and
  `src/lib/auth.ts` (no `await visitorReady()`).
- **Local front door**: delete `src/lib/dev-signer.ts` and replace
  `vite.config.ts`; its dev front door sets the plain header and detects a
  platform session by `TIER0_RUNTIME`.
- **Request context**: replace `src/start.ts` (`runWithAbortSignal` instead of
  `runWithRequestContext`) and `eslint.config.mjs`. Employee delegation
  (`X-Tier0-Delegation`, `runWithRequestContext`,
  `runWithRequiredEmployeeContext`, `currentDataSubject`) is removed: every
  platform call is the App's own, so the App's services apply its role rules.
  In App code, `runAsApp(fn)` becomes `runDetached(fn)` (exported from
  `@/lib/data`) for work that must outlive the request; take
  `src/lib/data/index.ts` from v27.
- **Record changes**: replace `src/lib/data/changes.ts`,
  `src/lib/record-changes.ts` and `src/routes/api/uns/subscribe.ts`, and add
  `src/lib/change-visibility.ts` (`canSeeChange`, where the App decides which
  changes a user hears about). Change events have no `restricted` flag and no
  collection-level event any more.
- **Browser MQTT**: `getMqttToken` and the browser token source are removed;
  browsers never connect to the broker. Subscribe with `Tier0MQClient` on the
  server and forward what the visitor may see through an App route (see
  [Forwarding MQTT messages to the browser](#forwarding-mqtt-messages-to-the-browser)).
- **Browser Stream calls**: `@tier0/sdk-v2/runtime` and browser
  `client.streams` are removed; call `client.streams` from server code only.
- **Credentials**: the platform injects the App's key as `TIER0_API_KEY`;
  replace hand-written platform calls (and their node-proxy headers) with SDK
  calls.
- **Gates**: take `scripts/gate-integrity.json` and `scripts/gate-integrity.mjs`
  from v27 together with the locked files above; do not regenerate the hashes
  over App-edited copies.

Then check that nothing still references the removed names:
`grep -rnE "createVisitorTokenVerifier|dev-signer|visitorReady|runWithRequestContext|runAsApp|getMqttToken|sdk-v2/runtime" src vite.config.ts`
must print nothing.
