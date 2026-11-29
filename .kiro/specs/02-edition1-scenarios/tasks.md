# Tasks · 02 Edition-1 scenarios, zero-edit discovery and the scenario gate (Wave 3 · Milestone 3)

A box is checked only after the named evidence passed on this branch. Commands run from the repository root.
Local evidence: `BRANCHLAB_BROWSERS=chromium BRANCHLAB_PARITY_BROWSERS=chromium npm run gate:m3` (exit 0) on Node 22.23.4, Linux x86_64: test:unit 114, test:determinism 48 plus Chromium worker parity, test:solvability 20 plus 5 admitted CLI candidates and controls, validate:scenarios 2 files / 8 starts / 380 dated checks, test:flagships 11, test:extension 9. The local sandbox lacks Firefox and WebKit host libraries, so those two parity browsers run only in CI.
CI evidence: GitHub Actions run 46259889708 (`gate:m3`, Node 24.11.1, ubuntu-24.04) passed: test:unit 114, test:pages 4, test:determinism 48 plus worker parity in Chromium, Firefox and WebKit, test:solvability 20 plus 5 admitted candidates, bench:fork below 16 ms, validate:scenarios 380 dated checks, test:flagships 11, test:extension 9.

## A. Flagship content
- [x] A1 Materialize both flagships from the four `wire:` blocks, one record per line (`tools/catalogue/materialize.ts --write`). _R1.1, R1.2, R1.4_ Evidence: `node tools/catalogue/materialize.ts --check` exit 0.
- [x] A2 Published content, common and pair digests read from 05 §8 and matched (`tests/content/flagships.test.ts`, `validate:scenarios`). _R1.3, R1.5_

## B. Engine conformance against the real content (design §4)
- [x] B1 Signed slot registers, fixed bools, multi-link diagnoses by link ID (`content/compile.ts`, `engine/diagnosis.ts`). _R2.5_
- [x] B2 Wrong-prefix definition and actuator-field change classes (`engine/validateSolvability.ts`). _R2.4, R2.5_
- [x] B3 In-scope send authority, owner delegation, contact-only cadence, non-contact handoff dates, delivery-named replacement acks, same-tick concurrent readings (`engine/comms.ts`, `engine/evaluateRun.ts`, `engine/knowledge.ts`). _R2.5_
- [x] B4 Edition match by version components (`sameEdition`). _R2.5_ Evidence: `tests/engine/content.test.ts` still refuses `2.0.0`, discovery test refuses `"2"`.
- [x] B5 M2 golden digests unchanged. Evidence: `tests/parity/golden.test.ts` in `test:determinism`.

## C. Admission of Edition 1
- [x] C1 All four starts in both seats pass six stages; 56 traces replayed twice; 380 dated checks asserted (`test:flagships`, `validate:scenarios`). _R2.1, R2.2_
- [x] C2 Verified-cause flags Ops A/B, Talk B true and Talk A false on every start; ablations lost; controls refused; trap worse; repair qualifying. _R2.3, R2.4_
- [x] C3 Receipt carries `startId`, per-trace `verifiedCause` and the dated check count; `replayWitness` reproduces the gate's repeat digest for every trace. _R2.2_

## D. Zero-edit discovery
- [x] D1 Pure catalogue: names, byte order, conflicts, pairs, admission (`content/catalogue.ts`). _R3.1–R3.3_ Evidence: `tests/content/discovery.test.ts`, `tests/content/gate.test.ts`.
- [x] D2 Node discovery and `validate:scenarios` CLI (`tools/catalogue/discover.ts`, `validate.ts`). _R3.2, R6.1_
- [x] D3 Virtual module plugin with build failure on problems and dev watch reload (`tools/catalogue/vite-plugin.ts`, `vite.config.ts`). _R3.5, R3.6_ Evidence: build failure on a malformed file in `test:extension`; dev reload is wired but not exercised in a browser (see Deferred).
- [x] D4 Page re-check and seat filtering (`browser/catalogue.ts`); generic `ScenarioPicker` in both seats; landing counts; manifest identities. _R3.7, R3.8_ Evidence: `tests/unit/seats.test.tsx`, discovery tamper test, Playwright run of the offline file with all non-file requests refused at 1280 px and 360 px (both seats ran a witness, no console errors, no horizontal overflow), `test:pages` 4 passed.

## E. Review status
- [x] E1 Release registry with no recorded reviews; every case shows "Unreviewed · local rehearsal only" (`tools/catalogue/review-registry.ts`). _R4.1, R4.2_

## F. Contributor trial
- [x] F1 Author `fixtures/contributor/partner-containment.scenario.json` with replacement and partner-only routes; blanket cutoff and decorative replacement refused. _R5.1, R5.2_ Evidence: `tests/content/gate.test.ts`, `test:solvability`.
- [x] F2 Disposable one-file trial: exact change list, validation, picker, real build, removal, refused trials. _R5.3–R5.5_ Evidence: `test:extension`.

## G. Gates and CI
- [x] G1 Scripts `validate:scenarios`, `test:flagships`, `test:extension`, `demo:catalogue`, cumulative `gate:m3`. _R6.1_
- [x] G2 `test:solvability` covers `scenarios/` and `fixtures/contributor/`. _R6.3_
- [x] G3 CI runs `gate:m3` on pull requests and pushes to `main` and passed (run 46259889708). The manual Pages deploy workflow also runs `gate:m3`; it has not been dispatched in this milestone. _R6.2_

## Deferred (outside M3 scope or needing people, recorded so nothing is silently dropped)
- [ ] Independent responder and communications-lead review of the $0.50 contribution, 30 s acquisition, alternative routes, cause evidence and audience duties before any digest is marked reviewed for official Daily.
- [ ] Dev-server add/change/remove trial in a real browser without restart (plugin watch path is implemented; M8 repeats V3 in the normal UI).
- [ ] 05 §8 step 3 per-intervention ablations (scale, cap and worker repair separately; first public delivery vs the whole liaison chain). The gate ablates each route's distinguishing inputs together.
- [ ] Independent reproduction of the 05 §5 equal-horizon tables beyond the in-file dated checks.
- [ ] Outside-contributor trial from a fresh fork following `CONTRIBUTING.md` (M9).
