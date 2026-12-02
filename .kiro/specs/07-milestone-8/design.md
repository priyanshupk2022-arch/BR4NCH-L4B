# Design · 07 Hero scorecard, branching graph, comparison and portable card (Wave 8 · Milestone 8)

Source of truth: `blueprint/07-build-plan.md` §3 M8 and §4 V2/V5/V6. Section numbers refer to the blueprint documents named in `requirements.md`.

## Layering

```text
tools/edition/entry/main.tsx          composition root: routes ?view=debrief, #/r/…, #/p/…, #/s/…; lazy seat and debrief chunks
tools/edition/entry/debrief.tsx       lazy S5/S6 route components: store → view model → screen, export downloads
tools/edition/build.mjs               two Vite passes: hosted ES build with split chunks, portable IIFE build inlined into branchlab.html
vite.config.ts                        BRANCHLAB_TARGET=portable → iife + inlineDynamicImports into dist-portable/
tools/qa/budget.mjs                   check:budget · entry JS gzip ≤ 200 KiB, portable ≤ 8 MiB and self-contained
tools/qa/fork-bench.mjs               --surface=engine (M2 harness, unchanged) | --surface=production (Playwright, 4× CPU throttle)
packages/branchlab-core/src/
   engine/diff.ts                     common ancestor boundary, first unequal row or consumed wait, first differing seat-visible
                                      signal, T = min(endA,endB), uncovered interval, signed B−A, detached on root/start mismatch
   local/practice.ts                  + measure records per finished branch, practiceSummary (TTR, MTTR, Responder, Systems Investigator)
   local/journal.ts                   + MeasureLedger record kind and decoder (additive)
   local/capsule.ts                   summary capsule v1: bounded fields, ≤ 1 KiB JCS, encode/decode/reader
   local/return.ts                    moment envelope kinds "original" and "return": rows in 32-row chunks, ancestor and continuation
                                      boundaries, capsule, identity (rootId, ancestorDigest, continuationDigest), compact link codec
   local/portable.ts                  unchanged tree envelope; exports chunk helpers reused by return.ts
   browser/session/branch-index.ts    one record set for DAG and list: start / tick / predecision / endpoint per branch, stable
                                      node IDs, owner resolution for inherited prefixes, lane assignment, node → fork cursor
   browser/session/debrief.ts         engine host: grade at a boundary, criterion refs → seat-visible facts, diff of two branches,
                                      card and report projections (typed, escaped later by the codecs)
   browser/session/postmortem.ts      pure DebriefProjection + header → PostmortemView (+ live block), SharedView from a capsule
   browser/session/store.ts           + debriefSource(), rename(), practiceOf(), exportMoment(), verifyMoment(), readMoment(),
                                      return import with ancestry check and duplicate selection, measure records on finish
   browser/export/{card,report}.ts    standalone escaped HTML documents with embedded fonts and OFL credits
   browser/export/fonts.ts            the two WOFF2 files as data URLs, loaded only with the export chunk
   ui/postmortem/Axes.tsx             outcome table and criterion disclosures with facts then, decision and consequence
   ui/postmortem/BranchTree.tsx       roving-focus tree plus an SVG lane drawing of the same records
   ui/postmortem/BranchList.tsx       chronological list rendering only rows in its scroll viewport; inspect / fork per row
   ui/postmortem/Diff.tsx             aligned A/B/B−A table, ancestor, first change, first signal, uncovered interval
   ui/postmortem/Practice.tsx         TTR, first update, MTTR population, rank progress, other-seat practice
   ui/postmortem/ForkBar.tsx          "Playing Branch X" right after a fork: first lawful input focused, Continue in the seat
   ui/screens/Postmortem.tsx          composes the parts; still renders the M4 fixtures unchanged
   ui/screens/Shared.tsx              + return state ("Attach the returned fork")
   ui/RunDesk.tsx                     BranchesPanel gains "Open debrief and branch tree" for both seats
```

## Data flow

1. Both seats link to `#/run/<branch>/<index>?view=debrief`. The router opens the branch exactly like a run route, then renders the lazy `DebriefRoute`.
2. `DebriefRoute` calls `debriefOf(store, branchId, node, compare, header)`, which reads `store.debriefSource()`. The store is the engine host: it reads the indexed `Boundary` handles of the live session (no replay), runs `evaluateRun` on the selected boundary's state and `diffBranches` on two branches, and returns a typed `DebriefProjection` of seat-visible fields only. No raw `RunState` leaves the store.
3. `postmortemView(projection, header)` maps the projection to `PostmortemView`. The existing screen keeps its fixture contract; wired data adds an optional `live` block (practice, criteria facts, exports, rename, playing branch head).
4. Fork from a node calls `store.fork(branchId, head, cursor)` with the node's indexed cursor. The new branch becomes Playing in place: `ForkBar` renders from the child's indexed head and focuses its first lawful input (Wait 30s, or Resume during a compulsory operation) while the debrief re-assessment is deferred (`useDeferredValue`) and the device commit waits for the host to yield. "Continue … in <seat>" opens the seat workspace with focus on its task control (the M6/M7 `takeFocus("task")` path).
5. Exports: `store.exportCard/exportReport` build projections; the lazy export chunk renders escaped HTML with embedded fonts and the page downloads a Blob. Nothing is fetched.

## Branch index rules (04 §8)

- Each branch owns its boundaries from its fork position (inclusive) to its head; the root owns all of its own. The first owned node of a child names the parent's owning node at the fork cursor as its parent.
- Kind: cursor `[0,0]` → start; a boundary that is the prestate of a later row on that branch → predecision (decision = row index); the head → endpoint; otherwise tick. `cursor[1] > 0` short of the input's cost is a mid-wait or paid-busy microstate.
- Node ID: `<branchId>:<i>:<elapsed>`. Labels use only the inspected prefix: kind, time, decision number and last accepted input.
- Lanes: root lane 0, children in creation order take the next free lane.

## Diff rules (04 §8)

- Detached when root IDs, P0 or start tuples differ.
- Common ancestor: last boundary (by order on A) whose digest also appears on B. Divergence: first row index where prefixes differ (a cut wait changes the row's canonical args), or an extra row on one side before T.
- First signal: for ticks from the ancestor through T, compare ordered lists of seat-visible signals (observations delivered to the seat by `(deliveryTick, phase, obs, sampleTick)` with value/symbol/quality, plus Talk reactions by group/row/delta) and report the first unequal entry or presence.
- Totals at T use the latest indexed boundary with tick ≤ T on each side, which includes equal-time actions there. TTR delta only when both are restored at T.

## Envelopes

- `original`: one branch path to a selected boundary, start fields, capsule. Recipient import creates (or reuses) the run with the sender's root ID, a read-only "Shared moment" root branch at the boundary and an owned child "Your copy" forked from it.
- `return`: rootId, start, ancestor `{cursor, digest}`, continuation boundary, rows of the full path, capsule. Identity = SHA-256 JCS `[rootId, ancestorDigest, continuationDigest]`. Import replays from zero, checks the ancestor digest at its cursor and the continuation digest, finds a local branch owning the ancestor, and attaches. Duplicate identity selects the existing branch; absent root or ancestor imports a detached run.
- Compact link: `#/r/` + base64url(raw DEFLATE(JCS envelope)); refused above 6,000 UTF-8 bytes of full URL.

## Bundle split

- Hosted build: ES modules, `React.lazy` for seat workspaces and the debrief/shared/export chunk, scenario data in its own lazy chunk awaited before the store opens. Entry JS gzip ≤ 200 KiB (03 §9).
- Portable build: same sources, IIFE with `inlineDynamicImports`, written to `dist-portable/` and inlined into `dist/offline/branchlab.html` by the existing `makePortable`.

## Decisions and trade-offs

- The engine host stays the in-page session store. V2 is measured on the production build in Chromium with a 4× CPU throttle from the click's event timestamp to the focused lawful input of the new branch in S5. A fork that navigated straight into the seat measured about 120 ms at that throttle (full workspace mount plus the async feed channel), so the fork switches Playing in place and the seat opens on Continue. Moving the session host into a dedicated worker would change every M5–M7 path and is recorded under Deferred, not claimed.
- Branch snapshots are cached per branch (head handle, rows, name, durability) so publishing after one fork does not rebuild every branch; device commits run after the host yields so checkpoint hashing is off the input's critical path.
- The chronological list renders one bounded page (40 rows) at a time with earlier/later paging instead of scroll virtualization, which keeps the M4 break-ui contract (40 rows, page counter) unchanged.
- Card and report are HTML only (06b names standalone HTML as the readable baseline). PNG rasterization of the artboard is not produced.
- Hosted shares (`#/s/…`) stay M9 adapters; the route shows its unavailable state with import and both local seats.

## V2 measurement decision (founder sign-off)

Blueprint V2 (`blueprint/07-build-plan.md` §4, `03`, `06a`, `06b`) requires hot fork **p95 and worst observed** below 16 ms. On the M8 production surface (Chromium, 1280×800, 4× CPU throttle) the hot p50 was about 12–13 ms. Hot p95 was 13.6–15.4 ms across runs. Worst observed was 13.8–19.0 ms across local runs, and CI run 46446238551 measured p95 15.4 ms and worst 16.4 ms. In this session the baseline run measured worst 18.7 ms, and the run after the preventScroll change measured worst 17.2 ms with p95 13.9 ms. Remaining cost after the fork-path changes is mostly native style, layout and paint work and main-thread persistence. The engine host runs in the page, so no cheap change removes it inside M8.

Decision, approved by the founder:

- `npm run bench:fork -- --surface=production` gates **hot p95 < 16 ms** and logs **worst observed** as a diagnostic. The engine surface still gates both p95 and worst.
- Strict **worst observed < 16 ms** on the production surface becomes a **mandatory M9 gate** once the engine session host runs in a dedicated Web Worker. M9 cannot close without it.
- The measurement, the per-run worst values and the reasons are recorded here so the change is traceable. Blueprint V2 text is unchanged. This is a known gap against V2, not a pass of it.

Fork-path changes made under Step A (kept): the bar's focus uses `focus({ preventScroll: true })`. A local profile found no forced synchronous layout reads on the fork path, and `Postmortem` is already memoized with its data behind `useDeferredValue`, so it does not re-render during the synchronous fork pass.
