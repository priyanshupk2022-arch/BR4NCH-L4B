# Requirements · 04 Local-first persistence, landing and connected-incident launcher (Wave 5 · Milestone 5)

Scope: `blueprint/07-build-plan.md` §3 "M5 — Local-first persistence, landing and connected-incident launcher", the M5 rows of AC-07, AC-08, AC-27, AC-28, AC-29, AC-32 and AC-46 (§1) and the M5 depth of V5 (§4).
Normative design: `blueprint/03-system-architecture.md` §§3–6, 8 · `blueprint/04-algorithms-and-engine.md` §§1, 7–8 · `blueprint/06a-ux-architecture.md` §§3–4, S1, 6–7 · `blueprint/06b-ui-design-and-motion.md` §4 "Local durability" and "Practice and Daily", §7 G05–G07 and G12.
Founder gate: M4 task H1 (rendered-screen approval) was signed off by the founder on the passing M4 Playwright visual, contrast and layout gate, which unblocks M5 wiring.
Out of scope: the interactive OpsArena war room (M6), the TalkTrack composer and verification (M7), the branch tree, diff, compact link, return attachment and standalone card/report exports (M8), optional Supabase, BYOK Maker and release archive (M9).

Glossary: **installation base** = the directory path of the page (`/BR4NCH-L4B/`, a renamed fork path, or the portable file's folder); **store** = IndexedDB database `branchlab:<installation base>:v1`; **session-only** = play continues in memory after storage is unavailable or a write failed; **generation** = one committed head of a branch; **tree export** = a `.branchlab-replay.json` envelope holding every branch of one run; **pack** = a versioned JSON envelope of complete scenario documents.

## R1 Store scoped to the installation base
1.1 THE local store SHALL be the IndexedDB database `branchlab:<installation base>:v1` with object stores `runs`, `branches`, `decisions`, `checkpoints`, `content`, `imports` and `practice`.
1.2 `localStorage` SHALL hold only the last seat under a key prefixed with the same base, and SHALL NOT hold game state, drafts or keys.
1.3 EVERY storage access, including opening the database, SHALL run inside a failure boundary that returns a typed error (`denied`, `quota`, `conflict`, `aborted`, `unavailable`, `corrupt`) and never an empty catch.

## R2 Atomic expected-head transactions
2.1 WHEN the gateway accepts a command, THE store SHALL write the decision, any due checkpoint, the new head, the prior head and the practice/exposure records in one read/write transaction that first reads the stored head and aborts unless it equals the expected head.
2.2 THE UI SHALL show "In memory · saving" until the transaction's `complete` event, and "Saved on device" with the exact head and incident time only after it.
2.3 A later accepted head SHALL immediately replace an earlier "Saved on device" label for that branch.
2.4 THE store SHALL write a checkpoint at the start, after every 32nd accepted decision and at each retained head, holding the canonical state, its digest and the boundary digest.
2.5 WHEN two tabs commit against the same expected head, THE losing tab SHALL keep its proposed decision in memory and offer "Reload saved branch" and "Keep mine as a new branch"; neither proposal SHALL be lost.

## R3 Restore, recovery and migration
3.1 WHEN a saved branch opens, THE store SHALL verify the decision chain from `P0` to the head prefix, replay it from zero exactly once, and match every stored checkpoint and the head boundary digest before enabling play.
3.2 IF the latest generation fails verification, THEN THE app SHALL offer the prior validated head labelled "Last intact save" with its time, name the decisions that could not be restored, and offer import and a fresh start, without rewriting the damaged records.
3.3 Duplicate request IDs restored from the journal SHALL return their original receipts, so a retried command adds zero effects.
3.4 Schema migration SHALL copy every record to the target, validate the copy, and switch only after validation succeeds, keeping the source readable on any failure.
3.5 WHEN the store is cleared, THE launcher SHALL show the normal empty state and a stale `#/run/…` pointer SHALL open import and both seat entries.

## R4 Session-only fallback and space policy
4.1 IF opening the store or any write fails (denied, private mode, quota, interrupted transaction), THEN THE app SHALL at the first failed write show "Session only · export before closing" beside "Export replay", announce it once, and keep the full tree playable in memory.
4.2 THE app SHALL offer an explicit "Retry saving" that writes every unsaved decision in one transaction against the last durable head.
4.3 WHEN local usage reaches 24 MiB or 80% of the reported quota, whichever comes first, THE app SHALL show "Storage almost full · export before deleting", per-run export and an arm → confirm delete, and SHALL never delete a history automatically.
4.4 WHILE accepted work exists only in memory, THE app SHALL register the native unload warning; otherwise it SHALL NOT.

## R5 Full-tree replay export and import
5.1 "Export replay" SHALL download a `.branchlab-replay.json` envelope (envelope v1, kind `tree`) with the exact start fields, root ID, every branch's parent, boundary and ordered chunk digests, deduplicated chunks of at most 32 canonical rows `[i,issueTick,parentPrefix,verb,args]` stored as length, SHA-256 of the expanded bytes and unpadded base64url raw DEFLATE, and a readable summary.
5.2 Export SHALL work from memory in session-only mode and from the portable file with no network.
5.3 Import SHALL bound sizes before allocation (16 MiB expanded per branch, 2 KiB per row, 4,096 decisions), stream-expand to the declared length, and reject bad digests, gapped or duplicate indices, trailing data, extra members and unsupported versions with a named reason.
5.4 Import SHALL verify `P0`, every prefix, every boundary digest and the scenario identity by replay from zero, stage the result in memory and attach it in one transaction; a valid duplicate SHALL select the existing run and a failure SHALL leave every local history untouched.
5.5 A tree exported in session-only mode and imported in a writable profile SHALL restore the same clock, head digest, evidence and open duties.

## R6 Scenario and pack import/export
6.1 THE case library SHALL export one scenario as its exact file bytes and both flagships as a `branchlab-pack` envelope with ordered identities, licences and content hashes.
6.2 Imported scenarios and packs SHALL pass the same parse → compile → admission gate as discovery before they enter the local catalogue; a failure or inconclusive result SHALL name the path and block play.
6.3 A document with the same ID and revision as an installed one but different bytes SHALL be rejected with both content hashes shown; identical bytes SHALL be idempotent.
6.4 Admitted imports SHALL appear in the seat's case switcher and the launcher's contributed cases after reload.

## R7 Launcher, entries and routes
7.1 `#/` SHALL render S1 with the symptom, the two direct seat links, Continue on this device, Practice and Daily, Contributed cases, and Files and offline, using real local history.
7.2 `#/seat/<seat>`, `#/case/<scenarioId>/<revision>/<seat>` and `#/daily/<seat>` SHALL create a root (recorded atomically when writable) and replace the entry with `#/run/<branchId>/<index>`; reload of that pointer SHALL resume the exact cursor.
7.3 Resume, new variation, replay of a seed, other-seat fresh practice and Daily SHALL have distinct labels and distinct root identities; neutral seed numbers SHALL be used in blind play.
7.4 THE seat route SHALL show the real run header (incident, seat, seed, edition, mode, playing branch, last accepted, clock, durability), seat-authorized actions with their time cost, received evidence, open duties, a case and variation switcher and the branches of the run.
7.5 React SHALL read the session through `useSyncExternalStore` with immutable, seat-filtered snapshots; raw engine state SHALL NOT enter a snapshot.

## R8 Daily selection and exposure
8.1 THE Daily start SHALL be the literal seed at index `u32be(SHA-256(JCS(["branchlab-daily-v1", editionDigest, "YYYY-MM-DD"]))[0..4]) mod N` over the pair's starts in ASCII ID order, chosen before the seat, with the UTC date from an outer clock adapter.
8.2 THE same edition, UTC date and seat SHALL give the same start in every time zone; an open Daily run SHALL stay pinned to its date across midnight; a new entry on a new UTC date SHALL get that date's start.
8.3 THE first Daily entry per date and seat SHALL be recorded in the same transaction as its root; an unfinished first attempt SHALL resume at its head and "Practice replay" SHALL create a distinct attempt.
8.4 Running a reference play SHALL record known exposure for that case and seed before the solution is shown, and a Daily header SHALL show the exposure state.
8.5 Unreviewed content SHALL label the Daily "Local rehearsal Daily".

## R9 Offline preparation
9.1 "Make available offline" SHALL register a repository-scoped service worker that stages every file of the edition manifest into a new cache namespace, checks each SHA-256, and switches one ready marker only after all files pass.
9.2 An interrupted or failed preparation SHALL keep the previous ready edition, show the failure and offer the portable download.
9.3 WHEN the prepared edition is opened with the network cut, THE launcher and both seats SHALL load from the cache and a run SHALL start.
9.4 THE portable `branchlab.html` SHALL register no service worker, make zero non-file requests and keep local play, save fallback and export working.

## R10 Engine isolation
10.1 THE engine, contracts and content subpaths and their transitive imports SHALL stay free of React, DOM, IndexedDB, storage, network, timers and locale, enforced by lint and import-graph tests.
10.2 `local/` codecs other than the IndexedDB adapter SHALL be pure.

## R11 Gate and CI
11.1 `npm run test:storage`, `npm run test:daily`, `npm run test:offline` and `npm run test:packs` SHALL run real Vitest and Playwright assertions and exit nonzero on failure or empty selection; storage failures SHALL be injected only at the browser storage boundary.
11.2 `npm run gate:m5` SHALL run `gate:m4` plus those four suites.
11.3 CI SHALL run `npm run gate:m5` on every pull request and every push to `main`; the Pages workflow SHALL build with `gate:m5`.
