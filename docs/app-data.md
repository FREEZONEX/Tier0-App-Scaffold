# App Data

Full reference for App records (Tier0 UNS collections). `AGENTS.md` → App Data
keeps the rules that always apply; read this file before declaring or changing
collections, writing services that read or write records, adding live updates,
or evolving a schema. Runtime wiring (UNS operations, call policy, error
mapping) is in [platform-integration.md → App Data](platform-integration.md#app-data).

Business data lives in Tier0 UNS data tables (collections) of the workspace.
The App links each table it uses through its data policy, read or readwrite,
and declares every one of them in `src/data/collections.ts`. There is no SQL
database, ORM, connection string, migration or `db:push` step.

Every table has two faces. Preview, the tier0 MCP and draft Streams only touch
the **draft face** (draft data); the published App and published Streams use
the **published face** (published data), whose structure publishing creates or
widens before the new version goes live. Draft records never reach the
published App: a published face starts empty, also on the first publish, and
never receives `seed`. The App key decides the face; App code never chooses
one. Preview, the tier0 MCP and draft Streams cannot read or write published
data under any grant (`PREVIEW_PUBLISHED_READ_DENIED` /
`PREVIEW_PUBLISHED_WRITE_DENIED`); every alias, including a read link,
resolves to its draft face in Preview.

| `access` in the declaration | ensure | Records |
|---|---|---|
| `"readwrite"` (default) | alias not linked yet: creates the table (draft face in Preview) and links it to this App read/write; linked: widens it safely (a shared table waits for the user's confirmation) | read and write |
| `"read"` | only checks that the linked table has the declared fields; never changes it; not linked yet: `COLLECTION_UNBOUND` | read only (`COLLECTION_READ_ONLY` locally on writes) |

## Declare collections

First inspect existing directories through the authorized tier0 metadata tools,
reuse their exact business names, and decide the scope of each collection.
Set `directoryPath` to an array of directory names starting at the workspace
root (1–16 segments, each 1–63 Unicode characters, without leading/trailing
whitespace, `/` or NUL). Names are preserved exactly. The backend reuses those directories
and creates missing levels in the same transaction as the collection. These
are business directories shared by the workspace, not App containers; which
Apps may use a table is decided by their links, not by its directory.

For industrial data use the actual ISA-95 equipment hierarchy: Enterprise →
Site → Area → Work Center (line, process cell, production unit or storage zone)
→ Work Unit. Include only known, meaningful levels; do not force all five,
invent factories/equipment, or substitute control activity Levels 0–4. Put
shared data at its appropriate common ancestor. Non-industrial apps use their
real business hierarchy. App and business-module directories are valid within
that scope: Factory → Line → MES → Work orders uses MES as the App directory.
Do not default to one root-level App container for unrelated data.

For example, **if these business scopes are known**, line work orders can use
`["North Plant", "Assembly", "Line 1", "MES"]`, plant-wide quality records can use
`["North Plant", "Quality"]`, and shared product master data can use
`["Product Management"]`. These are examples, not default folders. If the
necessary scope is unknown, resolve that business detail before first creation.

Every declaration generated with this scaffold includes a path so the App can
also initialize in a new environment. A missing path for a new alias fails
explicitly; there is no automatic root-level App directory. Existing aliases may omit the
path in older Apps, and ensure never moves or renames an existing collection
when the declared path changes. Moving existing data is a separate authorized
metadata operation. Keep stable aliases; never create a second collection to
work around a directory or permission error.

Declare every collection in `src/data/collections.ts` and list it in
`collections`:

```ts
import { z } from "zod";
import { defineCollection, type Doc } from "@tier0/sdk-v2/data/define";
import { seedTimestamp } from "./seed-utils";

export const workOrders = defineCollection({
  alias: "work_orders",                     // unique per App, case-insensitive
  name: "Work orders",                      // required business name
  directoryPath: ["North Plant", "Assembly"], // replace with verified business scope
  description: "Production work orders",
  schema: z.object({
    code: z.string(),
    status: z.enum(["DRAFT", "RELEASED", "DONE", "CANCELLED"]),
    targetQty: z.number().int().min(1),
    line: z.object({ id: z.string(), name: z.string() }),
    items: z.array(z.object({ sku: z.string(), qty: z.number().int().min(1) })),
    notes: z.string().optional(),
    dueAt: z.string(),                        // ISO instant from toISOString()
  }),
  indexes: [{ path: "code", unique: true }],  // optional; omit unless a true business uniqueness rule or TTL is needed
  seed: [
    { _id: "wo-001", code: "WO-001", status: "RELEASED", targetQty: 50,
      line: { id: "line-1", name: "Line 1" }, items: [], dueAt: seedTimestamp(2) },
  ],
});
export type WorkOrder = Doc<typeof workOrders>;   // { _id, ...fields, _meta }

export const collections = [workOrders] as const;
```

The collection schema is a **storage** schema. UNS stores this subset only, and
`npm run build` fails with the replacement for anything else:

| Use | Instead of |
|---|---|
| `z.string()`, `z.number()`, `z.number().int()`, `z.boolean()` | `z.date()`, `z.bigint()`, `z.any()`, `z.unknown()` |
| `.min()` / `.max()` on numbers (inclusive) | `.positive()`, `.gt()`, `.lt()`, `.multipleOf()` |
| `z.enum([...])` | `z.literal()`, unions, `.nullable()`, `.nullish()` |
| `.optional()` (field may be absent) | `null` values — leave the field out, clear with `$unset` |
| `z.object({...})` (always closed), `z.array(item)` | `z.record()`, `z.looseObject()`, `.catchall()`, `z.tuple()` |
| plain `z.string()`; validate format/length in the API input schema | `z.email()`, `z.uuid()`, `z.iso.datetime()`, `.regex()`, `.min(1)` on strings |
| type annotations via `.meta({ format })`: `"int32"` on `z.number().int()`, `"float"` / `"double"` on `z.number()`, `"date-time"` on `z.string()` | any other `format`; the annotation shows the type in UNS but checks and converts nothing |
| defaults applied in the service | `.default()`, `.catch()`, `.transform()` |

Store dates as `"YYYY-MM-DD"` strings and instants as ISO-8601 UTC strings
from `toISOString()`; both sort and range-filter as strings (a TTL field is
the exception: Unix milliseconds, see TTL below). Record IDs (`_id`)
and `_meta` (`revision`, `createdAt`, `updatedAt` in Unix ms) are system
fields: never declare them. Objects nest at most 8 levels, 128 properties per
object, 100 enum values per field; `.describe()` text is at most 2048 UTF-8
bytes (about 680 CJK characters). An App declares at most 64 collections, and
a collection `description` is at most 512 characters. Descriptions are stored
when a collection or field is first created; changing one later takes
`schema:replace` (see Schema evolution).

API input schemas derive from the declaration and add input rules:

```ts
export const createWorkOrderInput = workOrders.schema
  .omit({ status: true })
  .extend({ code: z.string().trim().min(1).max(32) });
```

Indexes declare genuine business rules only: unique keys and TTL. Omit
`indexes` by default. A unique key is `{ path, unique: true }` or compound
`{ paths, unique: true }` (≤3 distinct paths); paths follow object properties
only, so `items.sku` (a field inside array items) cannot be a key — keep such a
value in a top-level field. Do not declare indexes for queries. The platform
watches the App's real filters, sorts and `$lookup` joins and creates, rebuilds
and drops the query indexes itself; a plain `{ path }` or `kind: "gin"` entry is
accepted only as a hint (older Apps keep working; `indexStatus` reports it
`managedBy: "platform"` and `ready`, unique and TTL entries `managedBy: "app"`).
A workspace holds at most 500 physical indexes in total (unique, TTL and the
platform's query indexes), with no per-collection or per-App limit: each unique
declaration uses 1 physical index, a TTL declaration on a business field uses 2
(`_j` and `_v`), archived collections keep their indexes, and App-declared
indexes evict platform query indexes when the workspace approaches 500. Prefer
storing a natural unique key in `_id` instead of adding a redundant `unique`
index, and declare `unique` only for true concurrent-write uniqueness invariants
rather than every code or display label. To see why a query is slow, read the
collection's `slowShapes` in `/uns/app/context` (see Collections through the
tier0 MCP) instead of adding indexes.

TTL: only when records must disappear on their own (login codes, short-lived
reservations, transient sensor alerts), use one TTL index instead of a cleanup
job — `{ path: "issuedAt", expireAfterSeconds: 300 }` on a
`z.number().int()` field holding Unix milliseconds (`Date.now()`; ISO strings
cannot expire). Remember that a TTL index on a business field consumes 2
physical indexes from the shared 500-index workspace quota. UNS deletes a record
`expireAfterSeconds` (60–31536000) after that instant, physically and with up to
minutes of delay, so reads still compare the time themselves; records without
the field never expire. One TTL index per collection, on a single `path` and not
`unique`. ensure may add a TTL or lengthen it; shortening or removing it takes
`schema:replace`.

Seed: baseline records with fixed `_id`s, coherent across lifecycle states,
referencing each other by those IDs (`requireSeedRef()`), dates from
`seedDate()` / `seedTimestamp()`; at most 1000 documents per collection. Seeds
are written **once**, into the draft face when a readwrite declaration creates the table (in atomic chunks of 200,
retried safely); editing `seed` never changes an existing collection. A read
declaration cannot have `seed` (nor `indexes`). The
build validates every seed document against its schema and unique indexes.
Never insert baseline data from services (on startup, or when a list is empty).

## Model documents, not tables

- Keep the collection set minimal for the business scope. Do not map relational
  tables 1:1 into collections: merge child tables, join tables and static lookup
  tables into the owning document or application code.
- Embed what belongs to one record and changes with it (order lines, checklist
  steps, comments, approval/status history) as bounded arrays inside that
  document; one write keeps it consistent.
- Keep static dictionaries, categories and enums in code unless users must
  create and edit them at runtime.
- Do not create a standalone `audit_logs` or `history` collection unless the
  domain explicitly requires cross-record audit queries; for single-record
  history, embed a bounded history array on the document or rely on
  `_meta.updatedAt` / `_meta.revision`.
- Reference shared entities by ID. Store a display snapshot
  (`customer: { id, name }`) when the business needs the historical value.
  A scoped `$lookup` can read current related values. Keep authorization
  filters in the query, join on the related record's `_id` or business key and
  project only needed fields; the join needs no index declaration.
  List pages may use scoped joins within the pipeline's row and byte budgets;
  do not replace a database join with one network request per record.
- Declare a separate collection only for an independently managed business
  object kind or an unbounded ledger/log queried on its own — never per screen.
- Use `_meta.createdAt` / `_meta.updatedAt` for "newest first"; they are kept by
  UNS.

## Read and write

Data access happens only in services:

```ts
import { data } from "@/lib/data";
import { workOrders } from "@/data/collections";

const orders = data.collection(workOrders);

await orders.find({ status: { $in: ["RELEASED", "DONE"] } }, { sort: { "_meta.createdAt": -1 }, limit: 50 }).toArray();
await orders.findOne({ _id: id });
await orders.get([id1, id2]);                              // { items (in request order), missing }
await orders.findPage(filter, { sort, page, pageSize });   // { items, total: { count, capped }, page, pageSize }
await orders.countDocuments({ status: "RELEASED" });       // { count, capped }
await orders.countBy("status", { "line.id": lineId });     // [{ value, count }], largest first
await orders.insertOne({ code, status: "DRAFT", ... });     // optional _id
await orders.insertOne(doc, { returnDocument: "after" });  // { insertedId, value }: the created record with _meta.revision, no extra read
await orders.updateOne({ _id: id }, { $set: { notes } }, { expectedRevision });
await orders.findOneAndUpdate({ _id: id, status: "DRAFT" }, { $set: { status: "RELEASED" } });
await orders.aggregate([{ $match: { status: "DONE" } }, { $group: { _id: "$line.id", total: { $sum: "$targetQty" } } }]).toArray();
```

Also available: `insertMany`, `updateMany`, `replaceOne`, `deleteOne`,
`deleteMany`, `findOneAndReplace`, `findOneAndDelete`, `bulkWrite`
(`insertOne` / `updateOne` / `replaceOne` / `deleteOne`), `distinct`, and
`data.transact(...)`.

### Linked tables: read and readwrite

Every table the App uses is declared, also a workspace table or a table
another App created. A declaration is not a grant: the user (or Builder, see
`AGENTS.md`) links the table to this App in `appDataPolicy` under the same
`alias`, read or readwrite. **Never hard-code a physical `collectionId`** in
source code (it breaks template preview, cross-workspace import and
relinking); Preview and the published App resolve the same alias to different
faces.

```ts
// src/data/collections.ts
import { z } from "zod";
import { defineCollection } from "@tier0/sdk-v2/data/define";

// A read link to an existing table: declare only the fields the App reads.
export const equipment = defineCollection({
  alias: "equipment_master",
  access: "read",
  name: "Equipment",
  directoryPath: ["North Plant"], // where an import creates its own copy
  schema: z.object({ code: z.string(), name: z.string() }),
});
```

```ts
// a service
import { data } from "@/lib/data";
import { equipment } from "@/data/collections";

export async function listEquipment() {
  return data.collection(equipment).find({}, { limit: 50 }).toArray();
}

// time-series sample* operations take the current face's physical ID:
export async function equipmentCollectionId() {
  return data.resolveCollectionId(equipment);
}
```

- Read declarations work everywhere a declaration does: `queryBatch`,
  `transact` (reads only), `aggregate` (`$lookup.from` / `$unionWith.from`),
  live updates (`useRecordChanges(["equipment_master"], reload)`) and
  `src/streams/` placeholders (opened with `access: "read"` only).
- Writes through a read declaration fail before anything is sent with
  `COLLECTION_READ_ONLY` (403). If the App must write the table, declare it
  `"readwrite"` and ask the user for a readwrite link.
- Not linked yet (e.g. a new App, or an import that left it open): calls fail
  with `COLLECTION_UNBOUND` (HTTP 503, `details: { alias, access }`), which
  `withErrors` forwards as `{ error, code, requestId }`; the client checks
  again at most every 30 s. Render a clear "data source not linked yet" state
  and ask the user to link an existing table in App settings → Data. The
  legacy undeclared form `data.collection({ alias })` still works and fails
  with `EXTERNAL_COLLECTION_UNBOUND` instead; treat both codes alike.
- The linked table lacks a declared field or has another type: Preview fails
  calls on that alias with `COLLECTION_SCHEMA_INCOMPATIBLE` (409,
  `details.missingPaths` / `typeConflicts`); the published App logs it and
  keeps serving. Declare only fields the table has.
- A readwrite declaration on a read link logs `GRANT_LEVEL_READ`; its writes
  are refused by the platform.
- Shared tables: when other Apps also link a table read/write, a widening
  declaration is not applied automatically. ensure reports
  `needsConfirmation`; Preview fails calls on that alias with
  `SCHEMA_CONFIRMATION_REQUIRED` (409, `details.requestId`, `revision`,
  `changes`, `affectedApps`) while other aliases keep working, and the
  published App keeps serving the stored structure. Ask the user to confirm
  with `tier0_schema_confirm` (it always asks; the agent cannot confirm by
  itself), then retry. Publishing asks the user again for the published face.
  A table only this App links read/write widens automatically.

Combine independent, single-page reads (a list with its total, status chips,
a lookup list) with `data.queryBatch`: up to 20 reads in
one request, all from the same snapshot, typed by name. Resolve the service's
authorized `filter` before constructing the batch. When one read needs a
previous read's result, await that result before building the next batch;
there is no one-request-per-screen requirement.

```ts
const { list, byStatus } = await data.queryBatch({
  list: orders.query.findPage(filter, { sort, page, pageSize }),
  byStatus: orders.query.countBy("status", filter),
});
```

`collection.query` builds `find` (first page; `maxCount` adds a capped
total), `findPage`, `count`, `countBy`, `distinct`, `aggregate` and `get`;
each item returns one page (≤200 rows; `query.get` takes 1–100 IDs and
throws a `TypeError` for none, so add it only when there is an ID). A refused item
rejects the whole call with its `DataError`; pass `{ settle: true }` to get
`{ ok: true, value } | { ok: false, error }` per item instead. A statement
timeout or more than 2000 rows / 8 MiB in total fails the batch. Batch only
reads that fit those budgets; do not truncate results to fit one request.

When the selected order determines which line to read, resolve it first.
Both reads retain the service's authorized `filter`; a missing or hidden
order produces no related read:

```ts
const selected = await orders.findOne({ $and: [filter, { _id: selectedId }] });
const related = selected
  ? await orders.findPage(
      { $and: [filter, { "line.id": selected.line.id }] },
      { sort, page, pageSize },
    )
  : null;
```

For a complete grouped result, use the ordinary `aggregate()` cursor. Unlike
`query.aggregate()` inside a batch, it follows all pages. `batchSize(200)`
sets the per-request size, not a total-result cap. This example loads an
independent visible page and complete line totals after `filter` has been
resolved by the service:

```ts
const [list, totalsByLine] = await Promise.all([
  orders.findPage(filter, { sort, page, pageSize }),
  orders.aggregate([
    { $match: filter },
    { $group: { _id: "$line.id", total: { $sum: "$targetQty" } } },
    { $sort: { _id: 1 } },
  ]).batchSize(200).toArray(),
]);
```

The database computes the totals; the App does not fetch every order to sum
them. Keep a deterministic sort when paging aggregates. `toArray()` retains
all output groups in memory; use the same cursor with `for await` when they
must be processed incrementally. Separate requests, including cursor pages,
do not share one snapshot; preserve business revision checks when required.

Read records by ID with `get(ids)`: IDs that do not exist or are deleted are
listed in `missing`; treat them as not found (404). Records the current user
may not see by the App's own role rules are the service's to filter out, the
same way. More than 100 IDs
are read in chunks.

Batch sizes and atomicity:

| Call | Limit | Atomic |
|---|---|---|
| `insertMany`, `bulkWrite`, `data.transact` | ≤200 items per call; more fails with `BATCH_LIMIT_EXCEEDED` before sending | yes, all or nothing |
| `updateMany`, `deleteMany` | none; pages through every match | no — like Mongo: UNS commits chunks of 50 documents; a failure after some committed is `execution: "committed"` (see below) |

Write more than 200 records in chunks of 200 (a loop over chunks is fine). When
several documents must change all or nothing, use one `data.transact` (≤200
steps), not `updateMany`.

When `updateMany` / `deleteMany` fails after part of it committed, the
`DataError` keeps the failing `code` but has `execution: "committed"`,
`retry.safe: false`, and `details` with the totals so far
(`status: "partiallyCommitted"`, `resumeAfter`). Never rerun the whole call —
`$inc` / `$push` would apply twice to the committed records; continue from
the failure point instead:

```ts
try {
  await orders.updateMany(filter, update);
} catch (error) {
  const resumeAfter = error instanceof DataError && error.execution === "committed" ? error.details.resumeAfter : undefined;
  if (typeof resumeAfter !== "string") throw error;
  await orders.updateMany(filter, update, { resumeAfter });
}
```

`insertMany` and `bulkWrite` never commit part of a batch: when UNS rejects
an item, the whole batch is rolled back and the error is `WRITE_ERRORS` with
`execution: "rolledBack"` and only `details.writeErrors` (no `resumeAfter`).
Fix or drop the rejected items and send the batch again.

Do not pass idempotency keys: the data layer gives every write call its own
and reuses it when it resends the call, so a retry never applies a write
twice. A new call is a new write; when you re-run work after
`outcomeUnknown`, fixed `_id`s and conditional updates keep it from
duplicating.

- Filters use field paths without `data.` (`status`, `line.id`, `_id`,
  `_meta.updatedAt`) with `$eq $ne $gt $gte $lt $lte $in $nin $exists $all $size
  $elemMatch $not $and $or $nor` and `$contains`. `$contains` is a substring
  match (1–256 bytes, no wildcards or regex) that ignores case for ASCII
  letters only (`É` and `é` differ); missing, null and non-string values never
  match, and it works on fields declared as strings only — on an array or
  number field it fails with `INVALID_REQUEST`. It cannot use an index: on
  large collections it can hit the query time limit (`QUERY_TIMEOUT`),
  so combine it with an equality or range condition on another field (the
  platform indexes those from real queries). `$in` takes at most 200 values.
  Sort by at most 4 fields.
- `find()` returns a cursor that pages 200 at a time; always give list reads a
  `limit`. For numbered list pages (MetaListPage `meta/query`) convert the
  request with `queryRequestToFind(request, { paths, instantFields })`, call
  `findPage(...)` (one request: the page and its total from the same
  snapshot) and answer `toQueryResult(page, { map, groups })`. Kit `LIKE` /
  `NOT_LIKE` become `$contains` / `$nor`, so offer them only on string fields.
- Counts are capped: `findPage` counts up to 10000 (`maxCount` up to 100000),
  `countDocuments` up to 100000. `capped: true` means "at least `count`" —
  show it as "10000+" (`toQueryResult` sets `totalCapped`, which the kit
  renders that way); never page through records to count them.
- Statistics (status chips, per-line totals, dashboard tiles) are one
  `countBy(field, filter)` or one `aggregate` with `$group`, never one count
  per value.
- `aggregate()` supports `$match`, `$sort` (`{ field: 1 | -1 }`), `$group`,
  `$project`, `$set`, `$unwind`, `$skip`, `$limit`, `$count` and `$lookup`. Write
  `$lookup` with `from` set to a declared collection (or its alias):
  `{ $lookup: { from: customers, localField: "customer.id", foreignField: "_id", as: "customer" } }`;
  the data layer turns it into the collection ID. Do not declare an index for
  `foreignField`: the platform indexes a join key when joins need it, and a
  join it will not index runs without one. While that index is queued or
  building, a join into a large collection answers `INDEX_PREPARING` (503,
  nothing ran, `retry.afterMs` about 30 s); the data layer does not wait that
  long, so the App answers its caller 503 with `Retry-After`. Let the user
  retry shortly instead of changing `indexes` or replacing the join. The
  `$exists`, `$distinct` and `$frequencies` stages are not executed for
  records; use `countBy`, `countDocuments`, `distinct` or `$group`.
- Writes are validated against the declaration before they are sent: unknown
  fields, wrong types and undeclared update paths fail with 400. Reads are
  **not** strictly parsed: a record may hold fields written by another code
  version, a newer enum value, or lack a field added later. Render enums with a
  fallback label and treat fields added later as possibly absent.
- Update with `updateOne` + `$set` / `$inc` / `$push` / `$unset`.
  `replaceOne` rewrites the whole body and drops fields written by other code
  versions.
- Never call the data layer once per loop iteration or per `map` item (ESLint
  flags it): read with one `get` / `$in` or `data.queryBatch`, write with
  `insertMany` / `updateMany` / `bulkWrite`, or use `data.transact`. Looping
  over 200-item chunks of a batch call is the exception and is not flagged.
- Deletes are soft and need `uns.delete` on the App key; without it the call
  fails with a 403 that says so (`error.reason` `APP_PERMISSION_MISSING`). Business records usually end with a status
  (`CANCELLED`, `ARCHIVED`) rather than a delete.

## Consistency

- One document is written atomically: keep data that must change together in
  one document.
- State transitions: put the expected state in the filter,
  `findOneAndUpdate({ _id, status: "DRAFT" }, { $set: { status: "RELEASED" } })`.
  `null` means the record is missing or already moved — answer 409.
- Concurrent edits: send `_meta.revision` from the edit form as
  `expectedRevision`; `VERSION_CONFLICT` (409) means reload and retry.
- Cross-document invariants (e.g. stock + reservation, balance + movement
  ledger): one `data.transact([...])` (≤200 steps) with `record.check` /
  `record.update` / `record.create` steps, `dependsOn` and `bindings`; a
  `record.query` step can assert `expectCount: { min, max }`. It commits all or
  nothing; it is not a session, so there is no read-then-decide inside it. Step
  `data` never holds `_id` (set `id` on the step); fields filled by `bindings`
  are checked when UNS commits, every literal field is validated before sending.
- Counters and sequence numbers: declare a single shared counters collection
  (`findOneAndUpdate({ _id: "work_orders" }, { $inc: { value: 1 } }, { upsert: true })`)
  only when the business genuinely requires strictly contiguous sequential
  numbers (reuse one collection across document types via `_id`, never one
  collection per sequence). When gapless numbering is not required, generate
  readable IDs (e.g. prefix + date/timestamp + short random suffix) without
  adding a counter collection.
- An upsert filter must contain `_id` or every field of a **ready** unique index
  (`UPSERT_REQUIRES_UNIQUE_INDEX` otherwise; a new unique index builds
  asynchronously).
- `DUPLICATE_KEY` (409) means a unique index rejected the value; show it as a
  field error.

## Live updates

Pages that must show other users' changes without a reload (boards, queues,
station screens) subscribe in the browser instead of polling:

```tsx
import { useRecordChanges } from "@/lib/record-changes";

const list = useRequest("work-orders", (signal) => requestJson<WorkOrder[]>("/api/work-orders", { signal }));
useRecordChanges(["work_orders"], () => list.refresh());
useRecordChanges(["work_orders"], () => detail.refresh(), { recordIds: [id] });
```

Pass collection aliases, not declarations: importing `@/data/collections`
into a page ships its schemas and seeds to the browser.

- An event says only which record changed (`collection`, `recordId`,
  `revision`, `change: "record" | "delete"`), never its data. Reload through
  the App's own API: that is where the App's role rules apply. The
  callback receives the events of the last 300 ms as one batch
  (`batch.changes`); `batch.reset: true` means changes may have been missed,
  so reload everything the view shows (sent when UNS dropped the resume
  position, access changed or a collection was recreated, when the App
  server lost its upstream, and when the stream itself was closed for good,
  e.g. a 401 after the session expired).
- Use an event only as "reload this". Changes of one record may arrive out
  of order: the data layer drops a `record` change older than what it
  already passed on, but passes every `delete`, even one that arrives after
  a newer change, and a record deleted and written again under the same ID
  starts over at revision 1. Never compare `revision`s, remove a row on
  `delete` without reloading, or rebuild state from the order of events.
- The App server holds one upstream subscription per process for every
  declared collection (`/api/uns/subscribe`, `src/lib/data/changes.ts` over
  the SDK's `createChangeRelay`) and fans it out to all browsers; subscribing
  per page is cheap. Browsers reconnect and resume on their own; the server
  ends each stream after about 10 minutes so the reconnect is authenticated
  again. A hidden page (background tab, minimized window) closes its stream
  and resumes from the last event when it is visible again: missed changes
  are replayed, or `batch.reset` asks for a reload when they cannot be (UNS
  no longer has the position). When the App server cannot reach UNS (e.g.
  over the subscription limit) the stream sends `unavailable` and the server
  keeps retrying; the hook logs it, and a `reset` follows if changes were
  missed.
- The upstream runs as the App and sees every change of its collections.
  Which changes a signed-in user hears about is the App's rule:
  `canSeeChange(user, change)` in `src/lib/change-visibility.ts` (every change
  until you change it). When a role may not read a collection, or may not
  learn that certain records exist, return false for those changes there,
  from the user's roles and the change alone.
- App records are always covered by a subscription: do not poll them with
  `refetchInterval` / `usePolling`, and never subscribe from services.

## Who the call acts as

Every call acts as the App: the SDK sends the App's key `TIER0_API_KEY`, which
the platform puts into the App's process in Preview (the preview key) and
deployments (the deployed key); in local development you set it yourself. The platform does not
narrow the App's data by user, and record leases, idempotency keys and jobs are
the App's. Who may read or change which records by role is decided in the
App's services, from the current user (`requireAuth()` / `getCurrentUser()`,
which read the front door's `X-Tier0-Visitor`) and `can(user.roles, action)`:
filter queries, refuse writes and trim fields there.

`src/start.ts` hands each request's abort signal to the data layer
(`runWithAbortSignal(request.signal, ...)` from `@tier0/sdk-v2/data`): when the
caller goes away, its data calls still queued are dropped and those in flight
are cancelled. Work that must outlive the request (timers, queues,
fire-and-forget follow-ups) runs inside `runDetached(() => ...)` from
`@/lib/data`. Collection ensure and seed writes never take a request's signal.

## First load

The first data access in a server process ensures every declared collection in
one batch: missing collections are created (then seeded), wider declarations
widen storage, and nothing is ever narrowed. A failed ensure is retried by the
next request (a freshly imported App may briefly answer `APP_NOT_READY`,
which the data layer retries and the App answers as 503). Do not ensure
manually, do not touch data at import time, and do not cache your own
"initialized" flags.

A running process also recovers when a collection it uses disappears (a
draft data reset recreates draft faces; a worker or admin may archive one): a call
that UNS refuses with `COLLECTION_NOT_FOUND` or `COLLECTION_NOT_GRANTED` (the
`data.reason` code) makes the data layer ensure again — recreating and reseeding what is missing — and retry the
call once when a collection ID changed. This happens at most once per 30 s per
process; `APP_GRANT_REVOKED` (an admin decision) is never retried. Cursor
pages and `updateMany` / `deleteMany` continuations of the old collection fail
instead of retrying; the next request uses the new collection.

In Preview, a schema conflict or an ensure warning fails the request with the
details; fix the declaration. The published App logs them and keeps serving.
`needsConfirmation`, `incompatible` and `unbound` fail only calls on their own
alias (see Linked tables above).
`ignored` notes never fail a request: parts of storage wider than the
declaration are logged as info, and `ANNOTATION_NOT_APPLIED` (an edited
`.describe()` or collection `description` that ensure does not write) as a
warning that points at `schema:replace`.

Runtime data failures are `DataError`s (`status`, `code`, `reason`,
`execution`, `retry`, `outcomeUnknown`, `attempts`, `details` = the UNS
envelope `data`, `cause`); let them reach `withErrors`. The data layer has
already resent the call when `retry.safe` allowed it (overload `OVERLOADED`
429, `APP_NOT_READY`, temporary failures, a read whose answer did not arrive
— not `QUERY_TIMEOUT`, which needs a narrower query, and not
`INDEX_PREPARING`, whose ~30 s wait is longer than the data layer waits;
`withErrors` answers it 503 with `Retry-After`), so do not
wrap data calls in retry loops of your own. Branch on `code` / `reason`, never
on message text. `execution` says how far the request got: `notStarted` /
`rolledBack` changed nothing, `unknown` (`outcomeUnknown: true`, writes only)
means it may have landed — read back before writing again. `withErrors`
answers `{ error, code, requestId }` and, for a 429 / 503 that is safe to
repeat, `Retry-After`. Frequent `OVERLOADED` indicates concurrency pressure:
remove per-record requests and combine independent page reads with
`data.queryBatch` within its budgets. Full mapping:
`docs/platform-integration.md` → Errors.

## Schema evolution

Preview applies declarations to draft faces; publishing applies them to the
published faces (after the user confirms changes to shared tables), and an
older published build (still serving during a publish, or after a rollback)
cold-starts with its older declaration at any time. ensure therefore only
**widens**: storage is the union of every declaration that ever ran, and every
version's writes stay valid. Plan each change by its row:

| Change | How |
|---|---|
| Add an optional field (any depth, also inside array items), add an enum value, make a field optional, `int` → `number`, widen or remove `min`/`max`, add a unique key or a TTL index | Edit `collections.ts`; ensure applies it on next access. |
| Change a `.describe()` text or the collection `description` | Edit `collections.ts`, then `schema:replace` through the tier0 MCP with `npm run data:schema -- <alias>` (`dryRun` first: expect `widened`; `narrowed` means storage holds more than this declaration, e.g. fields of another version — merge them into the body or stop). ensure keeps stored annotations and reports `ANNOTATION_NOT_APPLIED`; new fields and new collections take their descriptions on creation. |
| Add a field every record must have | Add it `.optional()`, write it everywhere, backfill old records, then make it required with `schema:replace` once the published App writes it. |
| Remove or rename a field | Stop using the old field in code (it may stay in storage); a new name is a new optional field. Backfill once through the tier0 MCP (`records:updateMany` with `$rename` / `$set`). |
| Change a field's type | Use a new field name, backfill, read the old field as fallback. ensure never converts types (`SCHEMA_CONFLICT`). |
| Remove an enum value, make an optional field required, drop a field from storage, remove a unique key or the TTL index, tighten `min`/`max` | Only after the published App no longer writes the old shape: `schema:replace` through the tier0 MCP, `dryRun` first. Only for a table this App alone links read/write; a shared table is changed by the user in the UNS console (`SHARED_SCHEMA_CHANGE_REQUIRES_USER`). |

Never `deleteMany` or recreate a collection to "reset" a schema. To start
Preview over, the user resets draft data in the Builder data panel (published
data is untouched). Changing `seed` does not reseed. Read declarations never
change a table; drop or widen fields of a read link freely in code.

## Collections through the tier0 MCP

Workers inspect and change this App's collections with `tier0_execute`
(`tier0.request({ method: "POST", path, body })`); runtime code must not call
these (the build flags `schema:replace`, `archive` and `restore` paths in App
code to catch mistakes).

| Need | Call (`/openapi/v2` prefix) |
|---|---|
| App ID, collections, grants, current schemas, revisions, index status, TTL and limits; per collection the platform's query indexes (`autoIndexes`) and up to 5 slow query shapes (`slowShapes`, each with an `advice.code`: `notIndexable` means rewrite the query, `indexed` / `building` name the covering index in `indexId`) | `POST /uns/app/context` with `{}` (whoami does not return the App ID) |
| Preview a declaration change | `npm run data:schema` (version 3, includes every `directoryPath`; read declarations carry `access: "read"`), then `POST /uns/app/collections/ensure` with its `collections` plus `"dryRun": true`; check each result's `status` (`needsConfirmation` lists `confirmation.affectedApps`) and verify planned scopes before first creation. Never send `expectedRevision`: App keys are refused (`EXPECTED_REVISION_NOT_ALLOWED`) |
| A shared table's widening waits (`needsConfirmation`) | `tier0_schema_confirm` with the `requestId` from the ensure result: the user confirms or rejects in the card; then ensure again |
| Narrow a schema | `npm run data:schema -- <alias>` for the target, then `POST /uns/app/collections/schema:replace` with `{ alias, recordSchema, indexes, expectedRevision, dryRun: true }`; repeat with `dryRun: false` |
| Change descriptions of existing fields or the collection | Same as narrowing: `schema:replace` with the `npm run data:schema -- <alias>` body (status `widened`) |
| Retire / bring back a collection | `POST /uns/app/collections/archive` or `restore` with `{ alias }` (this face only; a shared table answers `SHARED_SCHEMA_CHANGE_REQUIRES_USER`); at most 2000 records each (archive tombstones them, restore brings that batch back) |
| One-off data fix or backfill | `POST /uns/collections/{collectionId}/records:updateMany` (collection ID from the context) |

`expectedRevision` is the collection `revision` from `/uns/app/context` or an
ensure result (a `dryRun: true` ensure returns it without changing anything). Schema paths in
`ignored`, `warnings`, `conflicts` and `violations` join properties with `.`
and array items with `[]` (`items.[].qty`). The spec may take up to 10 minutes
to list new operations in `tier0_search`.

| Error | Meaning and action |
|---|---|
| `INVALID_REQUEST` at `collections/<index>/directoryPath` | A new alias needs a valid business path. Inspect existing directories and resolve the actual scope; do not fall back to a root-level App folder. An App/module directory is valid within the known scope. |
| `SCHEMA_CONFLICT` with `data.reason=DIRECTORY_PATH_CONFLICT` | A directory segment conflicts with existing metadata. Inspect it; do not overwrite, move or rename unrelated data, or append random suffixes. |
| `DIRECTORY_PATH_NOT_APPLIED` (`ignored` note) | The alias already exists at another location. Ensure preserves it; a move requires a separate authorized metadata operation. |
| `SCHEMA_CONFLICT` (409) | The declaration cannot be joined with storage; nothing changed. `data.conflicts` lists `{ alias, path, reason, current?, declared? }`: `TYPE_CONFLICT` → use a new field name; `LIMIT_EXCEEDED` → split the structure; `JOIN_UNSUPPORTED` → storage holds a node the declaration cannot widen (e.g. enum values outside its `min`/`max`), repair it with `schema:replace`; `OPEN_OBJECT` → use the generated body; `ALIAS_IN_USE` → pick another alias; `NAME_IN_USE` → a table with this name exists in that folder: pick another name, or ask the user to link the existing table (never guess a binding); `INVALID_INDEX` → fix the index. |
| `ANNOTATION_NOT_APPLIED` (`ignored` note) | Not an error: ensure keeps stored titles/descriptions. Apply the change with `schema:replace`. |
| `REQUIRED_NOT_ENFORCED` (warning) | The declaration requires a field storage keeps optional. Make it optional again, or narrow with `schema:replace` after the backfill. |
| `INDEX_BUILD_FAILED` (warning) | Existing records violate a new unique index. Fix the duplicates; the next ensure retries. |
| `OLD_WRITERS_REJECTED` (warning, replace) | Code that still writes the removed shape will now fail; deploy the new code first. |
| `SCHEMA_DATA_VIOLATION` (409, replace) | Records do not fit the narrower schema; `data.violations` lists up to 20 `{ recordId, path }`. Fix them first. |
| `SCHEMA_MIGRATION_TOO_LARGE` (409, replace) | More than 10,000 records or 16 MB. Keep the field optional in storage; enforce the rule in code. |
| `VERSION_CONFLICT` (409, replace) | The collection changed; read the context again and retry with its revision. |
| `REFERENCED` (409, replace) | A topic field still uses the path; remove that use first. |
| `TEMPORARILY_UNAVAILABLE` | Retry the same request later. |
| `APP_GRANT_REVOKED` (403) | A workspace admin removed this App's access (ensure, replace, archive); ensure does not re-grant. Ask the admin. |
| `APP_QUOTA_EXCEEDED` (409) | `data.reason=APP_LINK_LIMIT_EXCEEDED`: the App links 128 tables already; drop links it no longer uses. Otherwise `data.resource` names the limit: `archivedCollections` (archive) → restore one or ask an admin to clean up. |
| `INDEX_QUOTA_EXCEEDED` (409) | Unique and TTL indexes alone fill the workspace's 500 (the platform gives up its own query indexes first; archiving keeps unique indexes). Drop unique keys or TTL indexes that are no longer needed with `schema:replace`. |
| `INDEX_PREPARING` (503, `retry.safe`) | A `$lookup` into a large collection waits for the platform to build its join index (`retry.afterMs` about 30 s, nothing ran). Retry after that; do not add an index or rewrite the join. |
| `COLLECTION_TOO_LARGE` (409, archive / restore) | More than 2000 records (`data.maxRecords`). Do not archive large collections; stop using them in code. |
| `DUPLICATE_KEY` (409, restore) | A restored record collides with an active record on a unique index; nothing was restored. Fix the active record first. |
| `NOT_FOUND` (404) | The alias is not linked to this App. |
| `data.reason` on record calls | `COLLECTION_NOT_GRANTED` (403): the grant does not cover the collection or operation; `COLLECTION_NOT_FOUND` (403/404): archived or deleted — the App's data layer re-ensures on both; `APP_PERMISSION_MISSING` (403, `data.missingPermission`): the key lacks e.g. `uns.delete`. Judge by these codes, never by message text. |
| `DUPLICATE` (409, restore) | An active collection already uses the alias (`data.activeCollectionId`); archive it first. |
| `FORBIDDEN` (403) | The key may not do this, or it was revoked. |
| `PREVIEW_PUBLISHED_WRITE_DENIED` (403) | Preview tried to write published data. No grant allows it; write in Preview to draft data only and verify published writes after publishing. Never retry. |
| `PREVIEW_PUBLISHED_READ_DENIED` (403) | Preview tried to read published data (e.g. a published physical collection ID). No grant allows it; Preview, Builder Agent and draft Streams only read draft data, and published reads are verified after publishing. Never retry. |
| `DEPLOYED_DRAFT_ACCESS_DENIED` (403) | The published App touched a draft face, e.g. an ID copied from Preview. Use declarations, never IDs. |
| `COLLECTION_NOT_PUBLISHED` (409) | The table has no published face yet; publishing the App activates it. |
| `SHARED_SCHEMA_CHANGE_REQUIRES_USER` (403, `data.affectedApps`) | `schema:replace` / `archive` / `restore` on a table other Apps also link read/write; only the user can do it in the UNS console. |
| `COLLECTION_READ_ONLY` (403, local) | A write through a read declaration; nothing was sent. |
| `SCHEMA_CONFIRMATION_REQUIRED` (409, Preview) | A shared table's widening waits for the user; `tier0_schema_confirm` with `details.requestId`, then retry. |
| `COLLECTION_SCHEMA_INCOMPATIBLE` (409, Preview) | The read-linked table lacks declared fields (`details.missingPaths` / `typeConflicts`). |
| `COLLECTION_UNBOUND` / `EXTERNAL_COLLECTION_UNBOUND` (503) | No table is linked to this read declaration (or legacy undeclared `{ alias }`). Never created automatically; ask the user to link an existing table in App settings → Data. |
| `APP_NOT_READY` (503) | The platform is still preparing a freshly imported App; retry shortly. |
