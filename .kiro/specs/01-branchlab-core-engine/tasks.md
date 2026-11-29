# Tasks · 01 BranchLab core engine (Wave 2 · Milestone 2)

A box is checked only after the named evidence passed on this branch. Commands run from the repository root.
Local evidence: `BRANCHLAB_BROWSERS=chromium npm run gate:m2` (exit 0) on Node 22.23.4, Linux x86_64.
CI evidence: GitHub Actions run 46252003082 (`gate:m2`, Node 24.11.1, ubuntu-24.04) passed: test:unit 93, test:determinism 48 plus worker parity in Chromium, Firefox and WebKit, test:solvability 20 plus the CLI controls, bench:fork hot p95 2.96 ms and worst 8.74 ms (n=198).

## A. Contracts and pure core
- [x] A1 Strict UTF-8 JSON decoder, RFC 8785 JCS and pure SHA-256 (`contracts/canonical.ts`). _R4_ Evidence: `tests/parity/canonical.test.ts`.
- [x] A2 Format-1 vocabulary types and strict decoders shared by the gate and the gateway (`contracts/scenario.ts`, `contracts/decode.ts`). _R11.1_ Evidence: `tests/engine/content.test.ts`.
- [x] A3 Replay identity: start tuple, P0/P_i/S/G, boundary and replay digests (`contracts/replay.ts`). _R4.4_ Evidence: `tests/parity/replay.pbt.test.ts`.
- [x] A4 Exact integer arithmetic: exact double arithmetic up to 2^52 and BigInt transients beyond, with typed null and faults (`engine/arith.ts`, `engine/fault.ts`). _R2_ Evidence: `tests/parity/arith-prng.test.ts`, including a 2,000-case property test of both paths against a BigInt oracle.
- [x] A5 Mulberry32 edition 1, range draws, mutation pre-draw (`engine/prng.ts`, `engine/initRun.ts`). _R3_ Evidence: seed-0 vector and BigInt oracle in `tests/parity/arith-prng.test.ts`.
- [x] A6 Rules artifact and `rulesDigest` (`engine/rules.ts`). Evidence: `tests/parity/golden.test.ts`.

## B. Transition system
- [x] B1 Canonical 28-component state, copy-on-write drafts, frozen snapshots (`engine/state.ts`). _R5.3_
- [x] B2 Ordered queue, phases 0–9, generations, proof epochs, verification windows (`engine/world.ts`, `engine/transition.ts`). _R5.1, R5.2, R5.5, R5.6_
- [x] B3 §3 flow law with FIFO, conservation, blast bitsets, money and SLA ledgers (`engine/flow.ts`). _R5.4_
- [x] B4 Rules (at/rise, maxFires, minGap) and counterparts (edge, reservation, next-boundary issue, busy deferral).
- [x] B5 Six pure entry points plus `projectSeat` and `diffBranches`. _03 §9_

## C. Knowledge, people, grading
- [x] C1 Read frontier, freshness, supersession, send-time clause and commitment judgment (`engine/knowledge.ts`, `engine/comms.ts`). _R9.1_
- [x] C2 Deliveries and §5 reaction rows, promise compare-and-set, duty cycles, silence and ticket equations. _R9.2, R9.3_ Evidence: `tests/engine/people.test.ts`.
- [x] C3 Delegation (assign → ack → delegated send) and correction acknowledgement. Evidence: liaison route in the talk fixture `policyB`.
- [x] C4 Diagnosis judgment, aliases, discriminating next checks, waste (`engine/diagnosis.ts`).
- [x] C5 Four independent axes with marks, labels and reasons; typed measures; open work (`engine/evaluateRun.ts`). _R10_ Evidence: `tests/engine/grading.test.ts`.

## D. Gateway, forks, comparison
- [x] D1 Single command gateway with expected head, stable request IDs, idempotent retry, `requestConflict`, `staleHead` and typed rejections (`engine/applyAction.ts`). _R7_ Evidence: `tests/engine/gateway.test.ts`.
- [x] D2 Indexed boundary handles, hot forks, cursor `[i,elapsed]`, `cutWait`, compulsory-probe resume, cold `forkFromNode`. _R8.1–R8.3_ Evidence: `tests/engine/fork.test.ts`.
- [x] D3 Equal-horizon diff with raw signed deltas and TTR delta only when both are restored. _R8.5_

## E. Content gate
- [x] E1 Parse (`content/parse.ts`), compile with static stage-1 checks (`content/compile.ts`). _R11.1, R11.2_
- [x] E2 Six-stage `validateSolvability` with event and fuel meters (`engine/validateSolvability.ts`), `admitScenario` (`content/admit.ts`). _R11.3–R11.5_
- [x] E3 CLI adapter with a 5 s watchdog and 128 MiB worker heap, plus watchdog and hostile-byte controls (`tools/qa/solvability.mjs`). _R11.6_

## F. Fixtures and the worked proof
- [x] F1 Author `fixtures/engine/pool-limited-ops.scenario.json` and `pool-limited-talk.scenario.json` (shared common and variation, seven witnesses each, hand-derived checks).
- [x] F2 Reproduce all 128 cells of the 04 §4 table through the real gateway against the literal table and an independent oracle. _R6.1_ Evidence: `tests/engine/worked-proof.test.ts` asserts `checked === 128`.
- [x] F3 Reproduce the 4:00 summary, payment timeouts, pool windows, 300/500 exposures, 5,000/5,800 collateral and the processor-limited reversal. _R6.2–R6.4_
- [x] F4 Reproduce the 04 §5 fork (6120,6100,4900) / (5820,5850,4870) and the single missed-promise expiry. _R6.5_
- [x] F5 Release drift-detection goldens (`fixtures/engine/golden.json`) with rules edition 1.

## G. Property-based tests (seeded harness `tests/support/pbt.ts`, generator independent of the engine PRNG)
- [x] G1 PBT determinism: fresh runtimes with different request and branch IDs give identical heads, prefixes, boundaries and G. Cold replay reproduces every boundary. A changed field localizes to its prefix. JCS key-order invariance and SHA-256 against `node:crypto`. _R12.1_ Evidence: `tests/parity/replay.pbt.test.ts`, `tests/parity/canonical.test.ts`.
- [x] G2 PBT bounds and invariants: conservation, register bounds, bp in [0,10000], queue cap, FIFO counts, safe canonical integers at every boundary. _R12.2_ Evidence: `tests/parity/invariants.pbt.test.ts`.
- [x] G3 PBT gateway: exact retries return original receipts, ID reuse conflicts, stale heads rejected, history unchanged versus a noise-free run. _R12.3_ Evidence: `tests/parity/gateway.pbt.test.ts`.
- [x] G4 PBT fork parity at every generated cursor against cold replay; parent unchanged. _R12.4_ Evidence: `tests/parity/fork.pbt.test.ts`. Budget: `npm run bench:fork -- --surface=engine` gave p95 2.47 ms and worst 3.31 ms (n=198 hot samples) on the run recorded above. The budget is < 16 ms.
- [x] G5 PBT gate soundness: generated structural mutations never admitted; deleting any witness input never admitted; broken, hostile and over-budget fixtures refused. _R12.5_ Evidence: `tests/solvability/gate.test.ts`.

## H. Cross-runtime parity and gates
- [x] H1 Thin worker adapter (`src/browser/workers/engine.ts`) and Chromium dedicated-worker parity with Node, offline (`tests/parity-browser/worker.spec.ts`). _R12.1_
- [x] H2 Firefox and WebKit worker parity. CI installs all three browsers and sets `BRANCHLAB_PARITY_BROWSERS=chromium,firefox,webkit`. Evidence: CI run 46252003082 passed all three (Chromium 2.5 s, Firefox 4.2 s, WebKit 6.5 s). The first CI run had WebKit time out at 120 s. That was fixed by an exact Number fast path for integer division (BigInt only above 2^52) and a routed worker URL. Which of the two changes resolved it is unconfirmed.
- [x] H3 Scripts `test:determinism`, `test:solvability`, `bench:fork`, `demo:engine` and cumulative `gate:m2`. Each exits nonzero on failure or empty selection. _R13.1_
- [x] H4 CI runs `gate:m2` on pull requests (`.github/workflows/ci.yml`). _R13.2_

## Deferred (outside M2 scope, recorded so nothing is silently dropped)
- [ ] Edge-compatible verifier runtime parity (M9, with the optional Supabase verifier).
- [ ] `bench:fork -- --surface=production` on the reference 1280×800, 4× throttled device (M8).
- [ ] Paged persistence and every-32 checkpoint import for cold long branches (M5 local journal). M2 indexes every boundary in memory.
- [ ] Dev-only browser engine desk (`tools/qa/browser/engine-desk.ts`). M2 ships `npm run demo:engine` as a Node CLI over the same entry points.
- [ ] Edition-1 flagships, four seeds, `validate:scenarios` and launch hooks exercised by real noise and jitter fixtures (M3). The hook code paths exist but no M2 fixture uses them.
- [ ] A fixture that exercises the correction-acknowledgement and renegotiation path end to end (M3/M7 talk flagship). The code path exists, but no M2 test covers it.
