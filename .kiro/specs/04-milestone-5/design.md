# Design · 04 Local-first persistence, landing and connected-incident launcher (Wave 5 · Milestone 5)

Source of truth: `blueprint/07-build-plan.md` §3 M5. Section numbers below refer to the blueprint documents named in `requirements.md`.

## Layering

```text
tools/edition/entry/main.tsx   composition root: router, store, seats, launcher, import
   │
packages/branchlab-core/src/browser/session/
   store.ts      SessionStore: in-memory sessions, durability per branch, snapshot for useSyncExternalStore
   gateway.ts    the one command gateway: request IDs, expected head, in-process engine adapter
   daily.ts      UTC date adapter and Daily selection (04 §7 step 4)
   views.ts      snapshot → LauncherView / RunDeskView (seat-filtered projections only)
   files.ts      download and file reading adapters
packages/branchlab-core/src/browser/offline.ts   page side of "Make available offline"
packages/branchlab-core/src/browser/sw.ts        repository-scoped service worker (built to dist/sw.js)
   │
packages/branchlab-core/src/local/   (pure except indexeddb.ts)
   journal.ts    record types, strict decoders, commit plans, chain verification
   memory.ts     in-memory LocalStore with the same CAS contract
   indexeddb.ts  IndexedDB LocalStore `branchlab:<base>:v1`
   migrate.ts    copy → validate → switch between two LocalStores
   portable.ts   tree envelope v1 encode/decode (fflate raw DEFLATE, base64url, SHA-256)
   practice.ts   practice and exposure ledger
packages/branchlab-core/src/content/pack.ts      scenario pack envelope (pure)
   │
packages/branchlab-core/src/{contracts,engine,content}   unchanged pure engine
```

`local/` imports contracts, engine and content (to replay and admit). Nothing under `engine/`, `contracts/` or `content/` imports `local/`, `browser/` or `ui/`. The existing lint rule and `tests/unit/{boundary,engine-boundary}.test.ts` keep enforcing this; a new test checks the pure `local/` files for DOM, storage and timer reads.

The engine runs in-process through `gateway.ts` (03 §4 "in-process engine adapter"). Admission of an imported scenario yields between starts so the page stays responsive. The worker protocol for the wired war room is M6 scope.

## Records (IndexedDB `branchlab:<base>:v1`)

| Store | Key | Record |
|---|---|---|
| `runs` | `runId` | format 1, start tuple, scenario identity, seat, start ID, mode (`standard`, `replay`, `daily`, `practice`), daily date/edition or null, origin (`local`, `imported`), created/updated time |
| `branches` | `branchId` (index `runId`) | name, parent `{branchId,cursor}` or null, head and prior head `{digest,prefix,index,cursor,tick}`, generation, fork receipt |
| `decisions` | `[runId,prefix]` | index, issue tick, verb, semantic args (with `cutWait` when cut), parent prefix, request ID, branch, receipt |
| `checkpoints` | `[runId,boundary]` | kind `start`/`every-32`/`head`, cursor, tick, state digest, canonical state |
| `content` | `contentHash` | exact scenario text, identity, gate version of the local admission |
| `imports` | idempotency key | kind and the run or content it selected |
| `practice` | ledger key | `seat:<seat>`, `daily:<date>:<seat>`, `exposure:<contentHash>:<seed>` |

The wall clock only orders history rows and labels saves. It never enters a digest or completes an action.

## Commit path

1. The UI calls `gateway.issue(branchId, expectedHead, verb, args, requestId)`. The engine's `submitCommand` accepts or rejects synchronously; a duplicate request ID returns its receipt.
2. On acceptance the store publishes a new snapshot with the branch in `saving` and enqueues a commit plan on one serial queue: the new decision rows since the durable head, checkpoints due at multiples of 32 and the new head, the branch record with `prior = durable head`, `generation + 1`, and practice/exposure updates.
3. `LocalStore.commit(plan)` opens one `readwrite` transaction over the touched stores, reads the branch, compares its head with `plan.expectedHead`, aborts on mismatch (`conflict`), otherwise writes everything. Success is reported only from the transaction `complete` event.
4. On `complete` the branch becomes `saved-on-device` for that exact head, unless a newer head was accepted meanwhile. On `conflict` the branch keeps its in-memory rows and enters `conflict`. On any other failure the installation enters session-only, announces once, and every later accepted head stays in memory until "Retry saving".

"Keep mine as a new branch" writes a new branch record whose parent is the last durable boundary plus the unsaved rows, then restores the run from the store. "Reload saved branch" discards the unsaved rows and restores.

## Restore

`restoreRun(runId)` reads the run, its branches, decisions and checkpoints. For each branch it walks `parentPrefix` links from the head prefix to `P0`, recomputing every `P_i`; replays the rows once with `replayRows(…, {target: head.cursor})`; checks the head boundary digest and every checkpoint on the path; and rebuilds the engine `Session` (indexed boundaries, receipts sidecar from the stored receipts). If the head fails, it repeats with the prior head and reports `last-intact` with the lost indices. If both fail, the run opens a recovery panel with import and fresh entries. Damaged records are never rewritten.

## Session-only and space

- `indexedDB` missing, `open` throwing or erroring, a blocked open past 4 s, or a failed first write all switch to session-only with the reason.
- Usage = `navigator.storage.estimate()`; the warning threshold is `min(24 MiB, 0.8 × quota)`.
- `beforeunload` is registered only while some accepted head is not durable.

## Portable tree envelope v1

```json
{ "format": "branchlab-replay", "envelopeVersion": 1, "summaryVersion": 1, "kind": "tree",
  "rootId": "…", "start": { "scenarioId": "…", "…": "14 start fields" }, "p0": "…",
  "branches": [{ "branchId": "…", "name": "Original", "parent": null,
                 "boundary": { "index": 3, "cursor": [3, 1], "tick": 4, "kind": "endpoint", "digest": "…" },
                 "chunks": ["<sha256>"] }],
  "chunks": [{ "digest": "<sha256 of expanded bytes>", "first": 1, "count": 3, "bytes": 211, "data": "<base64url raw DEFLATE>" }],
  "summary": { "incident": "…", "seat": "ops", "seed": "0", "tick": 4, "outcome": "in-progress", "openWork": 1 },
  "scenarioSnapshot": null }
```

Rows are `[i, issueTick, parentPrefix, verb, args]` in JCS. Chunks cover indices 1–32, 33–64, … of each branch path and are deduplicated by digest across branches. The decoder checks the file size, closed members, versions, chunk sizes before allocation, strict base64url, inflates in 1 KiB input steps with an output cap, requires the expanded length and SHA-256 to match, parses strict canonical JSON, and requires contiguous indices. The store layer then resolves the scenario (bundled, imported or snapshot through admission), replays and verifies, and attaches the whole run in one transaction. A run whose root ID and every head digest already exist locally is a duplicate and is selected.

## Scenario packs

`content/pack.ts` encodes `{format:"branchlab-pack", packVersion:1, items:[{scenarioId, scenarioVersion, contentHash, license, text}]}` sorted by ID then version. Decoding checks closed members, ≤ 256 KiB per text, the hash of each text, MIT licence and duplicates. Each new item runs `admitScenario`; identical installed bytes are idempotent; a same-revision hash conflict is rejected with both hashes.

## Daily

`editionDigest = hash(["branchlab-daily-edition-v1", incidentId, [[startId, seed]…], [opsContentHash, talkContentHash], engine, rules, generator, rubric, "standard", "standard"])` over the bundled connected pair. `dailyIndex(editionDigest, date, n)` follows 04 §7 step 4. The seat is chosen after the seed. The run's start tuple carries `dailyDate` and `dailyEdition`, so the run is pinned for life. The ledger `daily:<date>:<seat>` is written in the root's transaction.

## Offline preparation

`dist/sw.js` is built from `browser/sw.ts` as a classic script. On the page's explicit request it fetches `edition-manifest.json`, stages each listed file (except `sw.js`) into `branchlab:<scope>:edition:<buildId>`, checks SHA-256 with `crypto.subtle`, and only then writes the ready marker `branchlab:<scope>:ready → {buildId}` and deletes older edition caches. Fetches inside the scope are answered from the ready edition when one exists. A failure leaves the previous marker untouched. The portable file never registers a worker (`file:` protocol).

## Testing

| Suite | Contents |
|---|---|
| `test:storage` | Vitest `tests/local/{journal,store,migrate}.test.ts` with the memory store and a storage-boundary failure wrapper; Playwright `tests/local/persistence.spec.ts` with real IndexedDB, failures injected by patching `IDBFactory`/`IDBObjectStore` in an init script |
| `test:packs` | Vitest `tests/local/{portable,pack}.test.ts`; Playwright `tests/local/import.spec.ts` (tree round trip across profiles, corrupt, unsupported, truncated, conflict, duplicate) |
| `test:daily` | Vitest `tests/local/daily.test.ts` (independent SHA-256 oracle); Playwright `tests/local/daily.spec.ts` with `page.clock` across midnight and two time zones |
| `test:offline` | Playwright `tests/local/offline.spec.ts`: prepare, cut network, reload and play; corrupted asset keeps the old marker; portable file makes zero requests |

`playwright.local.config.ts` serves `dist/` under `/renamed-project-path/` and rebuilds when stale, like the M4 suite.

## Decisions

- `fflate` 0.8.2 is added to `@branchlab/core` because 03 §2 selects it for bounded DEFLATE transport.
- The M4 visual fixtures and QA shell are unchanged. `LauncherView.offline` gains the states the wired launcher needs; fixtures still conform.
- The seat route shows a generic run desk built from the seat projection (actions with empty arguments, wait, read, finish). Send, assign and acknowledge need the M7 composer and are listed with that reason.
- The migration framework ships with no registered production migration because format 1 is the first format; every record is still decoded and validated on open, and the copy–validate–switch path is proven by unit tests.
