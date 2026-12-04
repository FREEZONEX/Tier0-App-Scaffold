/**
 * App Stream declarations — platform contract (DO NOT modify).
 *
 * A declaration is the JSON Stream program the platform deploys for this
 * App: a draft Stream bound to the tables' draft faces (deployed by the
 * Builder agent through the tier0 MCP) and a published Stream bound to their
 * published faces (deployed by every publish). Reference tables only as
 * `{{collection:<alias>}}` with an alias from src/data/collections.ts (any
 * access; a table declared `access: "read"` is opened with `access: "read"`
 * only); never write a collection ID or a Stream request code. Rules:
 * AGENTS.md → App Stream requests and messages. Checked by
 * scripts/app-streams-contract.mjs (`npm run data:schema`, `npm run build`).
 */

/** Same shape as `program.script` of streamDocumentCreate. */
export interface StreamScript {
  /** Program source, e.g. `module.exports = api => { api.stream.onRequest({ id: "approve" }, ...) }`. */
  code: string;
  /** Per-run limit in milliseconds, 1–30000. */
  timeoutMs: number;
}

type StreamJSON = null | boolean | number | string | StreamJSON[] | { [key: string]: StreamJSON };

export interface AppStreamDeclaration {
  /** `^[a-z][a-z0-9_-]{0,62}$`, unique in the App; the UNS Stream name and the `{ stream }` of `streams.requests.use`. */
  name: string;
  description?: string;
  script: StreamScript;
  extensions?: Record<string, StreamJSON>;
  /** App Streams never bind a Source; device data is collected by workspace Streams. */
  sources?: never;
  /** App Streams never bind a Source; device data is collected by workspace Streams. */
  sourceBindings?: never;
}

export function defineStream<const D extends AppStreamDeclaration>(declaration: D): D {
  return declaration;
}
