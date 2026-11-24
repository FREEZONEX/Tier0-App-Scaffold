/**
 * App Streams — this App's own Stream programs, deployed by the platform.
 *
 * Each Stream lives in `src/streams/<name>.ts` as the default export of
 * `defineStream(...)` and is listed in `streams` below. The platform deploys
 * every declaration twice: a development copy (bound to the development
 * collections, deployed by the Builder agent) and a deployed copy (bound to
 * the deployed collections, deployed by publishing). Collections are named
 * only as `{{collection:<alias>}}`. App server code calls an entry with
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
