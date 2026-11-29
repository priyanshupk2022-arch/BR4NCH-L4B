# Design · 02 Edition-1 scenarios, zero-edit discovery and the scenario gate (Wave 3 · Milestone 3)

Sources: `blueprint/07-build-plan.md` §3 M3 and §4 V1/V3, `blueprint/05-scenarios-and-seeds.md` §§1, 6, 8, `blueprint/04-algorithms-and-engine.md` §§6, 9, 10. This document records how the code meets them and every engine interpretation M3 had to settle.

## 1. Layout

```text
scenarios/                         checkout-meltdown, customer-stakeholder-crisis (.scenario.json), README.md
fixtures/contributor/              partner-containment.scenario.json (05 §6 trial, never shipped)
packages/branchlab-core/src/
  content/catalogue.ts             pure: classifyPath, compileCatalogue, admitCatalogue, describeProblem
  browser/catalogue.ts             page adapter: loadCatalogue, seatCatalogue, BuildReceipt, CatalogueModule
  ui/ScenarioPicker.tsx            generic picker used by both seats
  engine/validateSolvability.ts    + replayWitness, TRACE_NAMES, receipt startId/checks/verifiedCause
tools/catalogue/
  materialize.ts                   assemble the flagships from the blueprint wire blocks (--write/--check)
  discover.ts                      Node listing of scenarios/ in byte order
  validate.ts                      npm run validate:scenarios
  vite-plugin.ts                   virtual:branchlab-catalogue
  review-registry.ts               release registry of practitioner reviews (empty until signed)
tools/qa/catalogue.mjs             npm run demo:catalogue
tests/content/                     discovery, gate (test:unit), flagships (test:flagships), extension (test:extension)
```

The content gate stays pure. `content/catalogue.ts` imports only `contracts/`, `engine/` and `content/`, so the existing boundary and lint rules cover it. File I/O lives in `tools/catalogue/`. Vite-specific code lives in the plugin and the root entry. Apps receive a `SeatCatalogue` prop and never import the virtual module.

## 2. Flagship materialization

`materialize.ts` extracts each `<!-- wire:NAME -->` JSON block (exactly one occurrence each), parses it with the strict canonical parser, and assembles header (05 §1 member order), `common`, `variation` and `witnesses`. `--write` lays out one record per line. Objects that are not array elements expand one member per line, records stay on one line, and top-level witness sets expand so every input and check is its own line. The files are 118 KB and 189 KB.

`publishedDigests` reads the canonical-input table and the common and pair digests from 05 §8, so no hash is restated in code or tests. The assembled documents match all four published values: ops 109,463 bytes `86e678a8…`, talk 180,397 bytes `9eeef993…`, common `6801d945…`, pair `1ad80a4c…`.

## 3. Catalogue pipeline

1. **Discover**: `readdirSync` sorted by UTF-8 bytes. `README.md` and `.gitkeep` are notes. Subdirectories are problems.
2. **Stage 1**: `compileCatalogue` classifies each path, rejects repeated paths, runs `compileBytes`, requires slug = `scenarioId`, then checks identity conflicts in byte order. The first file keeps a `scenarioId` or an incident seat. A second file for the same incident must have the other seat and identical `commonHash` and `pairHash`.
3. **Admission**: `admitCatalogue` or the plugin runs `admitScenario` on each stage-1 entry. Only `admitted` files become entries. `rejected` keeps its stage and `<start>:<trace>` path, and `inconclusive` becomes stage `budget`.
4. **Virtual module**: the plugin emits `{files:[{path,text,receipt}],problems}`. The raw text preserves the hashed bytes, so no JSON import is used. The receipt is a summary of the gate's pass receipts: per start, the checks, events, fuel, witness outcomes and verified cause, ablations, worsening and controls, plus the review status. Admission results are cached by content hash, while stage 1 and the cross-file checks rerun on every load. `vite build` calls `this.error` with every problem. Dev keeps the problems in the module and reloads fully on add, change or unlink under the launch directory.
5. **Page**: `loadCatalogue` re-encodes the text, reruns `compileCatalogue` and requires `receipt.contentHash === contentHash` and one receipt per start. `seatCatalogue` filters by seat and binds `runWitness` to `replayWitness`.
6. **Seats**: `SeatModule` gains `seat` (`ops`/`talk`) and `SeatProps` gains `catalogue`. `ScenarioPicker` renders the case radio group, start and witness selects, and a "Run checked witness" button. The result table, admission receipt and blocked files are all computed by the engine in the page.

`BRANCHLAB_SCENARIOS_DIR` points the plugin, `build.mjs` and `demo:catalogue` at a disposable launch directory for the V3 trial. The edition manifest now records the discovered identities and content hashes.

## 4. Engine conformance fixes found by the real content

The M2 fixtures never exercised several 05 constructs. Each fix is at the owning boundary, follows 04/05, and leaves every M2 golden digest unchanged (`tests/parity/golden.test.ts` passes untouched).

| # | First violated invariant | Fix |
|---|---|---|
| 1 | `jitter` register (tick, −1…1) refused as a negative count | Signed bounds are allowed for a register targeted by a slot with signed `lo` (04 §7 `f-jitter`), besides `offerDelta`. |
| 2 | `notice` bool fixed at [1,1] refused | A bool register needs bounds inside 0…1 (05 §1 "Bool is 0/1"). |
| 3 | Predictions keyed by link ID (`pool-hold`/`worker-run`) refused; one link per path assumed | Mechanism IDs are link ID, mechanism fact and alternatives. Competing links on one path name each other by link ID. A submission selects the link its mechanism names, else the first on the path. A lone link keeps the M2 fact-ID token. |
| 4 | Repair required to copy every trap input including the trap's waits | The wrong prefix is the trap's decisions before `comparisonTick`. The repair's non-wait inputs must start with it. |
| 5 | CPU scale and the compatible build were one change class | The class key includes the consumed bound actuator field (`workers` vs `slotsPerWorker`) inside its family. |
| 6 | Sends without `informs` edges refused | A role also reaches every group whose population lies inside the scope of a send action it holds (04 §9 "authorized, in-scope recipients"). |
| 7 | Assigning the billing audit to a non-sending owner refused | A delegate may be the duty's declared owner. A brief's audience may be a group the delegate reaches or answers for (`owns`). |
| 8 | Integrity and billing duties accrued missed contact cycles and blocked handoff | Only contact duties carry cadence cycles. `reached` covers contact duties. An open non-contact item needs an acknowledged owner and a future due boundary. |
| 9 | Lee's acknowledgement cited the correction's delivery event | A replacement is named by the correction dispatch or by a delivery event caused by it. |
| 10 | Support's report was superseded by the intake receipt sampled at the same tick | Supersession needs a strictly later sample, or the same observation re-read at the same tick. |
| 11 | Header triplet `"1"` vs the pinned rules artifact `"1.0.0"` | `sameEdition` compares the 1–3 decimal components with zero padding (04 §9 `ver`). Changing `ENGINE_VERSION` would change `RULES_DIGEST` and the read-only M2 goldens. Editing the flagship bytes would break the published hashes. Any different component, such as `"2"`, is still refused. |

## 5. Contributor fixture (05 §6)

`partner-containment` has its own identity and incident and is a single ops seat. The ordinary flow `member-orders` (1,000 `member-buyers`) suffers long-held pool sessions from leaked partner key `pk-7f3a`. The separate `partner-orders` flow (12 `partner-accounts`) has its own pool, queue and admission gate. Integrity is `credential-state = replaced` or `partner-gate = 0`. The two routes are:

- **A**: inspect, then assign the `replacement` duty to the partner owner. The counterpart acknowledges two ticks later, then `rotate-credential` activates the replacement. Its distinct class is `containment|credential-state|up`.
- **B**: `cap-partner` refuses only partner orders. Its distinct class is `partner-orders|admission|gate|down`.

Ablating either route loses qualification. Gate tests prove that a blanket member cutoff, and a replacement route that never rotates the key, are refused. The witness checks are qualitative, such as outcome, certificate state, refused partner orders and served member orders. The first-certificate ticks follow the 04 §4 ramp (effective +1, two windows), shifted by each route's decision tick.

## 6. Gates

- `validate:scenarios` runs discovery, stage 1, full admission and the flagship digests against the blueprint. It prints one PASS line per start and the total of 380 dated checks.
- `test:flagships` reads the expected bytes, digests, the 56 traces and the 380 checks from the blueprint. It asserts the four starts in both seats, equal repeat digests, ablations, controls and the 05 §8 verified-cause flags, and that the picker replay digest equals the gate's.
- `test:extension` stages the fixture in a git-initialised temporary copy. It asserts the porcelain and staged change lists, validation, the virtual module and picker, a real `vite build` containing the case, removal, and the refused trials.
- `gate:m3` runs the M2 gate plus those three scripts. CI and the Pages deploy run `gate:m3`, and CI also prints `demo:catalogue`.

## 7. Deferred

Independent practitioner review for official Daily, the M8 UI repeat of V3, a dev-server add/change/remove browser trial, and per-intervention ablations finer than the gate's per-route ablation (05 §8 step 3, e.g. scale, cap and worker repair separately) are recorded in `tasks.md`.
