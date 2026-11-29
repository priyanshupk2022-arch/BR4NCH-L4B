# Tasks · 03 Rendered visual shell and founder approval (Wave 4 · Milestone 4)

A box is checked only after the named evidence passed on this branch. Commands run from the repository root.
Local evidence: `BRANCHLAB_BROWSERS=chromium BRANCHLAB_PARITY_BROWSERS=chromium npm run gate:m4` (exit 0) on Node 22.23.4, Linux x86_64, Chromium 141 headless shell: test:unit 257 in 17 files, test:pages 4, test:determinism 48 plus Chromium worker parity, test:solvability 20 plus 5 admitted candidates, bench:fork, validate:scenarios, test:flagships 11, test:extension 9, demo:shell (7 screens, 42 fixtures including 3 break-ui stress fixtures), test:visual 35, test:contrast 44, test:break-ui 12. The sandbox has no Firefox or WebKit host libraries, so those parity browsers run only in CI.
CI evidence: GitHub Actions run 46271037048 (`gate:m4`, Node 24.11.1, ubuntu-24.04, commit 3f97f03) passed: test:unit 257, test:pages 4, test:determinism 48 plus worker parity in Chromium, Firefox and WebKit, test:solvability 20 plus 5 admitted candidates, bench:fork (hot prepared fork p95 3.015 ms, worst 4.238 ms), validate:scenarios, test:flagships 11, test:extension 9, demo:shell, test:visual 35, test:contrast 44, test:break-ui 12. Artifacts: `branchlab-edition`, `branchlab-qa-shell`, `visual-captures`.

## A. Tokens, registry and fonts
- [x] A1 Add the 172 projection-to-presentation aliases, forced-colours and print rules to `tokens.css`; typed registry `states.ts` with 16 roles, marks and labels. _R1.1–R1.5_ Evidence: `tests/unit/tokens.test.ts` (exact 06b values, 172 aliases per family, CSS ↔ registry equality, one mark per role, no hex or rgb() literal outside tokens).
- [x] A2 Pin Source Sans 3 VF 3.052R and IBM Plex Mono Regular WOFF2 with verbatim OFL notices and provenance in `packages/branchlab-core/assets/fonts/`. _R2.1, R2.2_ Evidence: `tests/unit/fonts.test.ts` (bytes 170,188 and 49,248, SHA-256 `5f16566f…` and `ba204497…`, 219,436 total, notice text).
- [x] A3 `fonts.css` with optional display, 06b metric overrides and the three local fallbacks; preload both faces in `index.html`. _R2.3, R2.4_ Evidence: `tests/unit/fonts.test.ts`, `tests/unit/edition.test.ts` (hashed relative preload with `crossorigin` matching the pinned bytes).
- [x] A4 Offline files embed both faces as WOFF2 data and drop preloads; notices in `dist/licenses/` and footer credits. _R2.2, R2.5, R10.2_ Evidence: `tests/unit/edition.test.ts` (embedded data hashes to the pinned values, notices in dist and offline HTML, OFL URLs allow-listed as text).
- [x] A5 Rendered faces, zero remote requests and zero font-attributable layout shift. _R2.6, R2.7_ Evidence: `tests/ui/shell.spec.ts` "fonts" (Chromium CDP reports Source Sans 3 and IBM Plex Mono in the QA shell, the site and both `file://` editions; layout-shift sum 0 with fonts loaded and blocked; header, chip and terminal heights equal).

## B. Contrast
- [x] B1 Ledger from emitted CSS: 48 text pairs ≥ 7:1, 12 graphical pairs ≥ 3:1, action label at rest, hover and pressed. _R3.1, R3.2_ Evidence: `tests/unit/tokens.test.ts`, `tests/ui/contrast.spec.ts` "ledger recomputed from emitted CSS" (site and QA shell, each ratio within 0.011 of the published value).
- [x] B2 Rendered audit of every walkthrough fixture and the release routes: text ≥ 7:1, controls, marks and focus rings ≥ 3:1, hover, pressed, armed and disabled; every state label has a mark and a word. _R3.3, R3.4_ Evidence: `tests/ui/contrast.spec.ts` (44 tests).

## C. Motion
- [x] C1 `motion.ts` WAAPI recipes, reduced-motion and print watch, one handle per mark, once per identity, no promises. _R4.1, R4.3, R4.6_ Evidence: `tests/unit/motion.test.ts`.
- [x] C2 In the browser: Zone A silent over 50 operations; receipt tick 120 ms, entry rule 200 ms, fork connector 180 ms, card edge 220 ms plus accent; press plate and arm accent; input never gated; reduced motion at load and mid-animation; missing `Element.animate`. _R4.2–R4.6_ Evidence: `tests/ui/motion.spec.ts` (10 tests, in `test:visual`).

## D. Primitives and screens
- [x] D1 `primitives.tsx`: marks, state and role labels, ruled gutter, HUD clock and durability, values with Unknown, commit and armed preview, toolbar, tree, sparkline (d3-scale, d3-shape), disclosure, skip links, status region. _R5.1, R5.2_ Evidence: `tests/ui/shell.spec.ts` keyboard and arm/confirm tests.
- [x] D2 Shared screens `Launcher`, `Verification`, `Postmortem`, `Shared`, `Maker`; seat screens `OpsArena`, `TalkTrack`; typed view contract `ui/view.ts`. _R6.1–R6.3_ Evidence: `tests/unit/ui-fixtures.test.tsx` (every fixture renders one h1 through its screen), `tests/ui/shell.spec.ts` landmarks at six viewports.
- [x] D3 Founder walkthrough with real controls: chip, stage/cancel/apply rollback through pending, effective, one and two windows and finish; pin, recipients, review, edit disarms, send once; interrupt keeps caret; 4:00 vs 4:30; two 1:30 siblings; 4:3 card; shared verified, expired and retired at 390 px; Maker stages with no network. _R6.4, R9.1–R9.3_ Evidence: `tests/ui/shell.spec.ts` "founder walkthrough with real controls" (10 tests).

## E. Fixtures and QA shell
- [x] E1 Typed, frozen, labelled fixtures in `fixtures/ui/`, values transcribed from engine replays and re-derived in tests. _R7.1, R7.2_ Evidence: `tests/unit/ui-fixtures.test.tsx` (policyB rows and windows, policyA/policyB grades, talk arrivals, 2:30 and 3:30 Billing receipts, 4:30 engineering receipt, 3:00 contact due).
- [x] E2 TalkTrack fixtures before 4:30 never contain the restoration receipt. _R7.3_ Evidence: `tests/unit/ui-fixtures.test.tsx`, `tests/ui/shell.spec.ts` (DOM text and ARIA snapshot at 4:00).
- [x] E3 QA shell entry, `vite.shell.config.ts`, `npm run demo:shell` building `dist-shell/` under a renamed base and the portable `branchlab-shell.html`. _R7.4_ Evidence: `demo:shell` in `gate:m4`; `tests/ui/shell.spec.ts` serves it at `/renamed-qa-shell/` and opens the portable file from `file://` offline.
- [x] E4 Release graphs exclude fixtures, the fixture switch and the QA hook. _R7.5_ Evidence: `tests/unit/edition.test.ts` "keeps visual fixtures … out of the release editions".

## F. Layout and break-ui
- [x] F1 12/8/1 grids with shrinkable tracks; no overflow at 1440, 1280, 1024, 390, 360 and 1280 at 200 % zoom; text-spacing overrides; targets ≥ 44 px at 390 and ≥ 24 px at 1280. _R8.1–R8.3, R8.5_ Evidence: `tests/ui/shell.spec.ts`.
- [x] F2 break-ui fixtures through the same contract: 96-char ID, 9,999, 0, Unknown, $12,345.67, 50 multiline arrivals, 107-char log, 160-char sibling titles with unique suffixes, 4,096 inputs paged, 64-deep lineage capped, 8/8/8, card at 1200 and 2400 px. _R8.4_ Evidence: `tests/ui/break-ui.spec.ts` (12 tests).

## G. Release edition, gate and CI
- [x] G1 Release routes keep M3 behaviour on the new shell, credits and fonts. _R10.1, R10.2_ Evidence: `test:pages` 4, `tests/ui/shell.spec.ts` "release site …" and offline release edition test.
- [x] G2 Scripts `demo:shell`, `test:visual`, `test:contrast`, `test:break-ui` and cumulative `gate:m4`. _R11.1_ Evidence: local `gate:m4` exit 0 above.
- [x] G3 CI runs `gate:m4` on pull requests and pushes to `main` and uploads the edition, the QA shell portable file and the visual captures. _R11.2_ Evidence: run 46271037048 passed with all three artifacts. The manual Pages deploy workflow also runs `gate:m4`; it has not been dispatched in this milestone.

## Human gate (cannot be produced by CI)
- [ ] H1 Founder approval of the rendered build before M5 wiring, with rejected observations, fixes and recaptures recorded separately from engine proof. _R12.1_ Open: review the `visual-captures` and `branchlab-qa-shell` artifacts of run 46271037048, or of the `main` run after merge.

## Deferred (outside M4 scope or needing people, recorded so nothing is silently dropped)
- [ ] Impeccable critique/detect/audit, Emil remove/review/break-ui skill passes and Reticle verify/debug (V6). None is installed in this sandbox; per AGENTS.md no turns were spent installing them. Equivalent Playwright DOM, accessibility, focus, console, motion and screenshot evidence is in `tests/ui/`.
- [ ] Firefox and WebKit runs of the UI suite. The rendered-font assertion uses the Chromium DevTools protocol, so the UI suite runs in Chromium; parity stays three-browser.
- [ ] NVDA/Chromium and mobile screen-reader listening, grayscale and protan/deutan/tritan inspection, forced-colours screenshots and DPR 2 mark crops (V6 manual rows).
- [ ] Six-person first-use trial (V4), production hot-fork timing (V2), 60 s frame trace with 4× CPU throttle (V6), and the wired exports, storage and worker projections (M5–M8).
