/**
 * App Streams — this App's own Stream programs, deployed by the platform.
 *
 * Each Stream lives in `src/streams/<name>.ts` as the default export of
 * `defineStream(...)` and is listed in `streams` below. The platform deploys
 * every declaration twice: a draft Stream (bound to the tables' draft faces,
 * deployed by the Builder agent) and a published Stream (bound to their
 * published faces, deployed by publishing). Tables are named only as
 * `{{collection:<alias>}}` with an alias declared in src/data/collections.ts;
 * a table declared `access: "read"` is opened with `access: "read"` only
 * (STREAM_WRITES_READ_COLLECTION otherwise). App server code calls an entry with
 * `client.streams.requests.use({ stream: "<name>", entry: "<entry id>" })`;
 * never write a request code. Entries are only ever added: removing one
 * waits one release. Rules: AGENTS.md → App Stream requests and messages.
 *
 * Example — src/streams/orders.ts:
 *
 *   import { defineStream } from "../lib/streams/define";
 *
 *   export default defineStream({
 *     name: "orders",
 *     description: "Approves work orders",
 *     script: {
 *       timeoutMs: 10000,
 *       code: `module.exports = api => {
 *         const orders = api.uns.use({ collectionId: "{{collection:work_orders}}", access: "write" });
 *         api.stream.onRequest({ id: "approve" }, async ctx => {
 *           // validate ctx.input, write through `orders`, return the business result
 *           return { accepted: true };
 *         });
 *       };`,
 *     },
 *   });
 *
 * Then list it: `import orders from "./orders";` and `export const streams = [orders] ...`.
 */
import type { AppStreamDeclaration } from "../lib/streams/define";

export const streams = [] as const satisfies readonly AppStreamDeclaration[];
