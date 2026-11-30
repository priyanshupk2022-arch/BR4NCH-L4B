# Tasks · 05 OpsArena interactive war room (Wave 6 · Milestone 6)

A box is checked only after the named evidence passed on this branch. Commands run from the repository root.
Local evidence: `BRANCHLAB_BROWSERS=chromium BRANCHLAB_PARITY_BROWSERS=chromium npm run gate:m6` (exit 0 in 454 s, build `043b386d51fe`) on Node 22.23.4, Linux x86_64, Chromium 141 headless shell: test:unit 267, test:pages 4, test:determinism 48 plus Chromium worker parity, test:solvability 20 plus 5 admitted candidates, bench:fork (hot fork p95 2.549 ms, worst 3.614 ms), validate:scenarios, test:flagships 11, test:extension 9, demo:shell, test:visual 35, test:contrast 44, test:break-ui 12, test:storage 21 Vitest + 12 Playwright, test:daily 4 + 4, test:offline 4, test:packs 9 + 5, test:ops 15 Vitest + 26 Playwright, test:frames 2 (116 rounds in 60 s, 3,600 frames, frame p95 16.7 ms, handler p95 1.9 ms, zero long tasks). Firefox and WebKit host libraries are absent in this sandbox, so those parity browsers run only in CI.
CI evidence: GitHub Actions run 46354833986 (`gate:m6`, Node 24.11.1, ubuntu-24.04, commit 739143b, build `043b386d51fe`) passed: test:unit 267, test:pages 4, test:determinism 48 plus worker parity in Chromium, Firefox and WebKit, test:solvability 20, bench:fork (hot fork p95 2.899 ms, worst 4.971 ms), test:flagships 11, test:extension 9, test:visual 35, test:contrast 44, test:break-ui 12, test:storage 21 + 12, test:daily 4 + 4, test:offline 4, test:packs 9 + 5, test:ops 15 + 26, test:frames 2 (frame p95 16.7 ms, handler p95 2.2 ms, zero long tasks). Artifacts: `branchlab-edition`, `branchlab-qa-shell`, `visual-captures`.

## A. Engine host and projection feed
- [x] A1 `browser/session/feed.ts`: 04 §11 `initial | delta | preparing | receipt | rejected | ended`, monotonic revision with prior, replacements by (stream, item ID) and tombstones, full `initial` when a retained item moves. _R1.1, R1.3, R1.5_ Evidence: `tests/ops/war-room.test.ts` "mirrors the host exactly over a MessageChannel…", "refuses to issue while refreshing and ignores an older revision".
- [x] A2 Mirror gap handling: one `refresh` per missing revision, commits held until the next `initial`. _R1.2_ Evidence: "a dropped delta sends exactly one refresh, holds commits until the initial arrives, then converges".
- [x] A3 Commands on the feed to the one gateway with the mirrored head; request-ID reuse for a repeated activation. _R1.4_ Evidence: "a double activation against one head reuses its request ID and adds exactly one decision"; `tests/ops/commands.spec.ts` "a double activation of a chip is one decision, one charge and one receipt".
- [x] A4 `browser/session/channel.ts` MessageChannel transport and `SessionStore.feedSource()`, `BranchSnapshot.feed/inputs`. _R1_ Evidence: same suite; `tests/local/*` unchanged results.
- [x] A5 `projectSeat` adds certificate rows of read records and the finished run's TTR only. _R10.1_ Evidence: `test:determinism` 48, `test:flagships` 11, `tests/unit/{boundary,engine-boundary}.test.ts`, lint engine rules.

## B. View model
- [x] B1 `browser/session/ops.ts`: generic feed → `OpsView` (alert, lead, chips, catalogue, aliases, receipts, measures, topology, mitigations, change chain, room, verdict, waits, unread) from the public catalogue and seat-visible data. _R2, R5, R6.5_ Evidence: `tests/ops/war-room.test.ts` opening, contextual chips, receipts, drain/windows and verdict tests.

## C. War room UI
- [x] C1 `ui/IncidentHUD.tsx`: run strip, held clock, next-acquisition preview, feed status, durability notice. _R3.1, R3.3_ Evidence: `tests/ops/flow.spec.ts` entry test.
- [x] C2 `ops/Terminal.tsx`: combobox, normalization, ≤3 suggestions, history with unsent buffer, 0s rejection, chips toolbar, paged catalogue. _R2.3, R2.4, R4.1–R4.4_ Evidence: `tests/ops/commands.spec.ts` (6 tests).
- [x] C3 `ops/Telemetry.tsx` with `TrendPlot` (d3-scale/d3-shape geometry), View data tables, stale and Unknown states. _R5.1, R5.2_ Evidence: `tests/ops/flow.spec.ts` "samples carry unit, window, source and time…".
- [x] C4 `ops/Topology.tsx`: lane map plus ordered path list, settings labelled as settings. _R5.3_ Evidence: same test (Payments Unknown), war-room unit opening test.
- [x] C5 `ops/IncidentFeed.tsx`: receipts with whole log lines, dated room in engine order. _R4.5, R5.4_ Evidence: commands "logs checkout keeps six dated lines whole…", flow dated-room assertions (Support 2:00, release 2:30).
- [x] C6 `ops/Mitigations.tsx`: grouped deck, 0s review, stationary Apply once by pointer/touch/keyboard, disarm on head change and edit, Escape/Cancel focus return, waits, consequence chain. _R6.1–R6.6_ Evidence: `tests/ops/mitigation.spec.ts` (6 tests).
- [x] C7 `screens/OpsArena.tsx` and `OpsArenaSeat.tsx`: composition, finish review → Finish run, verdict, focus keeper, single status region; root wiring in `tools/edition/entry/main.tsx`. _R6.7, R8.1, R8.2_ Evidence: mitigation "…finishing ends time and records the verdict"; `tests/ops/focus.spec.ts`.

## D. Forks, persistence and offline
- [x] D1 Two forks of the pre-scale node at equal time with Original unchanged and focus on the first usable control. _R7.1, R7.3_ Evidence: `tests/ops/flow.spec.ts` "fork the pre-scale node twice…"; war-room "the seat sees the matched payment impact only on the scale branch…".
- [x] D2 Physical comparison through the gateway: 121/146 raw waiters and 12/14 payment timeouts (seed 0), 53/98 completed originals (seed 2). _R7.2_ Evidence: war-room "seed 0: …", "seed 2: …".
- [x] D3 Fork inside the staged rollback keeps queue and stages. _R7.4_ Evidence: war-room "a fork inside the staged rollback…".
- [x] D4 Reload resume and portable file offline play with zero non-file requests. _R9.1, R9.2_ Evidence: flow "reload resumes the exact head…", "the portable branchlab.html plays the war room offline…".

## E. Accessibility, layout, motion and frames
- [x] E1 Contrast, focus rings, 44px targets and no overflow at 1280 and 360, 200% zoom with text spacing, named controls, fonts loaded, play without `Element.animate`, reduced motion. _R8.1–R8.4_ Evidence: `tests/ops/focus.spec.ts` (8 tests); captures `visual-captures/m6-ops-{entry,armed,restored}-{1280,360}.png`.
- [x] E2 Reading pause across a real minute (`page.clock`) with zero writes. _R3.2_ Evidence: flow "a real minute of reading…".
- [x] E3 `test:frames` 60 s budget and motion on/off digest equality. _R8.4, R11.1_ Evidence: `tests/ops/frames.spec.ts` (local numbers above).

## F. Gate and CI
- [x] F1 `test:ops`, `test:frames`, `playwright.ops.config.ts` and cumulative `gate:m6`. _R11.1, R11.2_ Evidence: local `gate:m6` exit 0 above.
- [x] F2 Earlier suites moved from the M5 stand-in desk to the war room's controls with the same assertions (`tests/bootstrap/pages.spec.ts` heading, `tests/ui/{shell,contrast}.spec.ts` Apply label and finish review, `tests/local/browser.ts` `act`). _R11.2_ Evidence: same gate run.
- [x] F3 CI runs `gate:m6` on pull requests and pushes to `main`; the Pages workflow builds with `gate:m6`. _R11.3_ Evidence: run 46354833986 passed (see CI evidence above). The manual Pages deploy workflow also runs `gate:m6`; it was not dispatched in this milestone.

## Deferred (outside M6 scope or needing people, recorded so nothing is silently dropped)
- [ ] Moving the session controller into a dedicated Worker and the production V2 fork bench on a 4× throttled reference device (M8/M9). M6 runs the 04 §11 protocol over a real MessageChannel with the M5 in-process engine adapter.
- [ ] Branching graph, aligned diff view and equal-horizon comparison UI (M8); TalkTrack composer and verification wiring (M7).
- [ ] The "Health check green" briefing literal (06a/06b S2) needs a scenario revision under 05; edition-1 bytes do not carry it (see design "Decisions").
- [ ] Firefox and WebKit runs of the M6 browser suites (Chromium like the M4/M5 UI suites); engine parity stays three-browser in CI.
- [ ] Reticle verify-ui-change (not installed; per AGENTS.md no turns were spent installing it). Equivalent Playwright DOM, focus, console and stored-head evidence is in `tests/ops/*.spec.ts`.
