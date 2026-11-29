# Tasks · 04 Local-first persistence, landing and connected-incident launcher (Wave 5 · Milestone 5)

A box is checked only after the named evidence passed on this branch. Commands run from the repository root.
Founder gate H1 (M4 rendered screens) was signed off by the founder on the passing M4 Playwright visual, contrast and layout gate before this work started.
Local evidence: `BRANCHLAB_BROWSERS=chromium BRANCHLAB_PARITY_BROWSERS=chromium npm run gate:m5` (exit 0, build `11a3533b30f0`) on Node 22.23.4, Linux x86_64, Chromium 141 headless shell: test:unit 261 in 17 files, test:pages 4, test:determinism 48 plus Chromium worker parity, test:solvability 20 plus 5 admitted candidates, bench:fork (hot fork p95 2.007 ms, worst 3.025 ms), validate:scenarios, test:flagships 11, test:extension 9, demo:shell, test:visual 35, test:contrast 44, test:break-ui 12, test:storage 21 Vitest + 12 Playwright, test:daily 4 + 4, test:offline 4, test:packs 9 + 5. The sandbox has no Firefox or WebKit host libraries, so those parity browsers run only in CI.

## A. Local store and journal
- [x] A1 `local/journal.ts`: record types, strict decoders, commit plans, chain verification, checkpoints at start, every 32nd decision and heads. _R2.1, R2.4, R3.1_ Evidence: `tests/local/journal.test.ts` (chain walk, missing/altered/reindexed decision, foreign start, cadence, decoders); `tests/local/store.test.ts` "writes start, every-32 and current/prior head checkpoints only" (33 decisions → `start:0`, `every-32:32`, `head:33`).
- [x] A2 `local/memory.ts` and `local/indexeddb.ts`: one `LocalStore` contract with expected-head CAS in one transaction, typed errors, `Saved` only on `complete`, base-scoped name `branchlab:<base>:v1`. _R1.1–R1.3, R2.1, R2.2_ Evidence: `tests/local/persistence.spec.ts` "Saved on device appears only after the transaction commits" (recorded label order, stored head equals the shown head) and the race, interrupt and quota tests on real IndexedDB.
- [x] A3 `local/migrate.ts`: copy → validate → switch, source kept on failure. _R3.4_ Evidence: `tests/local/migrate.test.ts` (migrated copy restores by replay, broken chain never activates, source digest unchanged, non-empty target refused). Format 1 registers no production migration.
- [x] A4 `local/practice.ts`: seat, Daily and exposure ledger written inside the commit. _R8.3, R8.4_ Evidence: `tests/local/daily.test.ts` "finishing completes the first attempt; a reference play … marks open attempts as seen first".

## B. Session store and gateway
- [x] B1 `browser/session/gateway.ts`: one command gateway, request IDs, expected head, in-process engine. _R2.1, R3.3_ Evidence: `tests/local/store.test.ts` "restores the exact head in a new tab and returns the original receipt for a retried request".
- [x] B2 `browser/session/store.ts`: `useSyncExternalStore` snapshots with seat projections only, serial commit queue, durability states, conflict keep/reload, retry, restore with prior-generation fallback, session-only, space warning, unload guard. _R2.2–R2.5, R3.1–R3.3, R3.5, R4.1–R4.4, R7.5_ Evidence: `tests/local/store.test.ts` (8 tests) and `tests/local/persistence.spec.ts` (denied launch, quota mid-run announced once, interrupted transaction, two tabs, corrupted generation, cleared store, space warning).
- [x] B3 `browser/session/daily.ts`: UTC adapter and Daily selection before seat. _R8.1–R8.5_ Evidence: `tests/local/daily.test.ts` (independent SHA-256 oracle over 120 dates, both seats share the seed, pinned date, resume, practice); `tests/local/daily.spec.ts` (Pacific/Kiritimati and America/Los_Angeles at one instant, midnight with `page.clock`, exposure before a reference play).

## C. Files
- [x] C1 `local/portable.ts`: tree envelope v1 encode/decode with bounded inflate and strict checks. _R5.1, R5.3_ Evidence: `tests/local/portable.test.ts` (round trip with a fork and a shared 32-row chunk, strict base64url, inflate cap, trailing bytes, unsupported version/kind, extra member, wrong start digest, gaps, unused chunk, broken prefix chain).
- [x] C2 Import pipeline: replay verification, staged atomic attach, duplicate selection, session-only export. _R5.2, R5.4, R5.5_ Evidence: `tests/local/import.spec.ts` (two-branch tree across profiles with equal heads, duplicate selects the existing run, paste path, corrupt/unsupported/truncated/foreign files refused with stores unchanged); `tests/local/persistence.spec.ts` denied-launch export reimported in a writable profile with the same head and clock.
- [x] C3 `content/pack.ts`: scenario and pack export/import through the admission gate, conflict and idempotency. _R6.1–R6.4_ Evidence: `tests/local/pack.test.ts` and `tests/local/import.spec.ts` (exact scenario bytes, ordered MIT pack, contributed case admitted and playable after reload, same-revision conflict keeps the installed copy).

## D. Launcher, routes and seats
- [x] D1 Routes `#/daily/<seat>`, `#/case/<id>/<rev>/<seat>`, `#/run/<branch>/<index>` with entry replacement. _R7.2_ Evidence: `tests/unit/routes.test.ts`; `tests/bootstrap/pages.spec.ts` (seat entry replaced by `#/run/…/0`, reload resumes, file:// edition).
- [x] D2 Wired S1 launcher: history, resume, new variation, replay, other seat, Daily, contributed cases, files and offline. _R7.1, R7.3_ Evidence: `tests/local/persistence.spec.ts` (resume link, other-seat fresh root), `tests/local/import.spec.ts` (contributed case entry), `tests/ui/contrast.spec.ts` release routes.
- [x] D3 Seat run desk with real header, actions, evidence, duties, switcher, branches and reference-play exposure. _R7.4, R8.4_ Evidence: `tests/ui/shell.spec.ts` release-site test at 360 px, `tests/local/persistence.spec.ts` captures at 1280 and 360 with no page overflow (`visual-captures/m5-*.png`).
- [x] D4 Import surface `#/import` with file and paste, preview, staged import and named failures. _R5.3, R6.2, R6.3_ Evidence: `tests/local/import.spec.ts`.

## E. Offline
- [x] E1 `browser/sw.ts` built to `dist/sw.js`, `browser/offline.ts`, atomic ready marker, failure keeps the old edition, portable fallback. _R9.1–R9.4_ Evidence: `tests/local/offline.spec.ts` (every manifest file cached and hash-checked before Ready; offline reload served by the worker for both seats with saves; damaged update keeps the previous build; failed first preparation names the file; portable file makes zero non-file requests and registers no worker).

## F. Isolation, tests, gate and CI
- [x] F1 Engine isolation and pure `local/` checks. _R10.1, R10.2_ Evidence: `tests/unit/boundary.test.ts`, `tests/unit/engine-boundary.test.ts`, `tests/local/journal.test.ts` "purity of the local codecs", ESLint engine rules.
- [x] F2 `test:storage`, `test:daily`, `test:offline`, `test:packs` and cumulative `gate:m5`. _R11.1, R11.2_ Evidence: local `gate:m5` exit 0 above.
- [ ] F3 CI runs `gate:m5` on pull requests and pushes to `main`; the Pages workflow builds with `gate:m5`. _R11.3_ Workflows updated; checked only after the pull-request run passes.

## Deferred (outside M5 scope or needing people, recorded so nothing is silently dropped)
- [ ] The worker-backed engine adapter and the wired war room/studio (M6, M7). M5 runs the same pure engine in-process through the gateway, with cooperative yielding during admission.
- [ ] Firefox and WebKit runs of the M5 browser suites. They run in Chromium like the M4 UI suite; engine parity stays three-browser in CI.
- [ ] Reticle verify-ui-change (not installed; per AGENTS.md no turns were spent installing it). Equivalent Playwright DOM, label-order and stored-head evidence is in `tests/local/persistence.spec.ts`.
- [ ] Compact links, return attachment, tree/diff and standalone card/report exports (M8); cloud share and benchmarks (M9).
