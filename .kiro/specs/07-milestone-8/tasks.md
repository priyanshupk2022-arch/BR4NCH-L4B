# Tasks · 07 Hero scorecard, branching graph, comparison and portable card (Wave 8 · Milestone 8)

A box is checked only after the named evidence passed on this branch. Commands run from the repository root.
Local evidence: `BRANCHLAB_BROWSERS=chromium BRANCHLAB_PARITY_BROWSERS=chromium npm run gate:m8` (exit 0 in 592 s, build `501fbd3d11e5`) on Node 22.23.4, Linux x86_64 (Xeon 8488C × 8), Chromium 141 headless shell: test:unit 279, test:pages 4, test:determinism 48 plus Chromium worker parity, test:solvability 20, bench:fork engine (hot p95 2.575 ms, worst 3.543 ms), validate:scenarios, test:flagships 11, test:extension 9, demo:shell, test:visual 35, test:contrast 44, test:break-ui 12, test:storage 23 + 12, test:daily 4 + 4, test:offline 4, test:packs 9 + 5, test:ops 15 + 26, test:frames 2, test:talk 15 + 16, test:diagnosis 6 + 5, test:branch 23 Vitest + 12 Playwright, test:exports 2 + 2, check:budget (entry JS 175.7 KiB gzip of 200 KiB, portable 1,686 KiB of 8 MiB, self-contained), bench:fork production (4× CPU throttle, 1280×800, n=54 hot, p50 11.9 ms, p95 14.0 ms, worst 15.2 ms; warm-up round reported separately). Firefox and WebKit host libraries are absent in this sandbox, so those parity browsers run only in CI.
CI evidence: recorded after the PR run.
Circuit breaker log: no repeated error. Two first-attempt fixes during the local gate: `test:break-ui` (the list opened on the selected node's page instead of page 1; restored page 1) and `test:storage` (the lazily loaded seat hid the first "In memory · saving" label; the run header now renders while the seat chunk loads).

## A. Engine and local codecs
- [x] A1 `engine/diff.ts`: common ancestor boundary, first unequal row or consumed wait, first differing seat-visible signal, T, uncovered interval, signed B−A, TTR only when both restored, detached on root/start mismatch. _R3_ Evidence: `tests/branch/diff.test.ts` (6 tests, 06a seed 0 table values), `tests/engine/fork.test.ts` unchanged and passing.
- [x] A2 `local/practice.ts` + `local/journal.ts`: measure records and `practiceSummary` (TTR, MTTR 3:00 over two restored with one unresolved, Responder, Systems Investigator on two distinct reviewed seeds). _R4_ Evidence: `tests/branch/practice.test.ts` (6 tests).
- [x] A3 `local/capsule.ts`: capsule v1 ≤ 1 KiB canonical, bounded decode. _R6.5_ Evidence: `tests/branch/codecs.test.ts`.
- [x] A4 `local/return.ts`: original and return envelopes, identity, compact link codec with the 6,000-byte limit. _R6_ Evidence: `tests/branch/codecs.test.ts`.

## B. Session host and view models
- [x] B1 `browser/session/branch-index.ts`: one record set for DAG and list, owner resolution, kinds incl. mid-wait/paid-busy, lanes, node → cursor. _R2.1, R2.5_ Evidence: `tests/branch/store.test.ts` (record kinds, child depth and parent, list length equals tree length), `tests/branch/fork.spec.ts`.
- [x] B2 `browser/session/debrief.ts` + store `debriefSource()`: grade at boundary, criterion facts, diff, card/report projections. _R1, R3, R5_ Evidence: `tests/branch/store.test.ts`.
- [x] B3 `browser/session/postmortem.ts`: projection → PostmortemView (+ live) and capsule → SharedView. _R1–R4, R6.5_ Evidence: `tests/branch/store.test.ts`, `tests/branch/return.spec.ts`.
- [x] B4 Store: rename, measure records on finish, moment/return export, compact link, return import with ancestry check, duplicate selection and detached fallback. _R2.3, R4.1, R6_ Evidence: `tests/branch/store.test.ts` (handoff by file, rename across reload, measures on finish).

## C. Exports
- [x] C1 `browser/export/card.ts`: 1200×900 artboard + reflowing text view, embedded fonts and credits, spoiler-safe, link or companion file. _R5.1, R5.2, R5.4_ Evidence: `tests/branch/exports.test.ts`, `tests/branch/report.spec.ts` (4:3 ratio, no clipped zone, fonts loaded, zero network on reopen); capture `visual-captures/m8-card-1280.png`.
- [x] C2 `browser/export/report.ts`: ten groups, print page breaks and repeated headers, escaped values. _R5.3–R5.5_ Evidence: same.

## D. UI
- [x] D1 `ui/postmortem/{Axes,BranchTree,BranchList,Diff,Practice,ForkBar}.tsx` composed by `ui/screens/Postmortem.tsx`; M4 fixtures still render. _R1–R4, R8_ Evidence: `test:visual`, `test:break-ui`, `tests/unit/ui-fixtures.test.tsx`, `tests/branch/fork.spec.ts`, `tests/branch/diff.spec.ts`.
- [x] D2 `ui/screens/Shared.tsx` wired to the moment reader (verified / summary / return / detached). _R6_ Evidence: `tests/branch/return.spec.ts`.
- [x] D3 Entry: `?view=debrief`, `#/r/…`, `#/p/…`, `#/s/…` routes, lazy chunks, debrief link in both seats. _R1.1, R7.3_ Evidence: `tests/branch/fork.spec.ts`, `tests/branch/return.spec.ts`, `test:pages`, `check:budget`.

## E. Build, performance and layout
- [x] E1 Two-pass build: hosted ES split chunks, portable IIFE inlined; `check:budget` (entry gzip ≤ 200 KiB, portable ≤ 8 MiB, self-contained). _R7.3_ Evidence: `npm run check:budget`, `test:offline`, `test:pages` offline route test, `tests/unit/edition.test.ts`.
- [x] E2 `bench:fork -- --surface=production` on the served build with 4× CPU throttle. _R7.1, R7.2_ Evidence: bench log above.
- [x] E3 Contrast, focus, 44px targets, reduced motion, 200% zoom, text spacing and no overflow at 1280/360 on wired S5/S6. _R8_ Evidence: `tests/branch/fork.spec.ts` layout and TalkTrack audit tests; captures `visual-captures/m8-debrief-{1280,360}.png`.
- [x] E4 Offline `branchlab.html`: debrief, fork, compare and both exports with zero non-file requests. _R5.4, R7.3_ Evidence: `tests/branch/report.spec.ts` portable test.

## F. Gate and CI
- [x] F1 `test:branch`, `test:exports`, `check:budget`, `playwright.branch.config.ts` and cumulative `gate:m8`. _R9.1_ Evidence: local `gate:m8` exit 0 above.
- [ ] F2 CI runs `gate:m8` on pull requests and pushes to `main`; the Pages workflow builds behind `gate:m8`. _R9.2_ Evidence: CI run on the PR head (pending).

## Deferred (outside M8 scope or needing people, recorded so nothing is silently dropped)
- [ ] The engine session host still runs in the page, not in a dedicated Web Worker. V2 is measured on the production build in S5: the fork switches Playing in place and focuses the new branch's first lawful input; the seat workspace opens on "Continue". Moving the host into a worker changes every M5–M7 path and is left for M9 performance work.
- [ ] Hosted shares (`#/s/…`), benchmarks and sealed comparisons need the M9 adapters; `#/s/` shows its unavailable state with import and both seats.
- [ ] The chronological list pages 40 rows at a time instead of scroll virtualization (keeps the M4 break-ui contract); the tree renders every record of the run.
- [ ] Card export is HTML only; no PNG rasterization of the 1200×900 artboard.
- [ ] Firefox and WebKit runs of the M8 browser suites (Chromium like the M4–M7 UI suites); engine parity stays three-browser in CI.
- [ ] Reticle verification of branch ownership, first action and focus after fork (not installed; equivalent Playwright evidence in `tests/branch/fork.spec.ts`).
- [ ] Reference-device (physical hardware) V2 timing and the human sign-offs of the debrief (not a machine gate).
- [ ] **M9 mandatory gate:** strict production fork worst observed < 16 ms, in addition to p95 < 16 ms, once the engine session host runs in a Web Worker. M8 gates p95 only, under the founder-approved V2 measurement decision in `design.md`. Blueprint V2 still requires worst < 16 ms, so M8 does not meet V2 in full.
