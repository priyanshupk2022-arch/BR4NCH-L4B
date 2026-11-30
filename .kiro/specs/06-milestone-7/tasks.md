# Tasks · 06 TalkTrack crisis communications and post-incident verification (Wave 7 · Milestone 7)

A box is checked only after the named evidence passed on this branch. Commands run from the repository root.
Local evidence: `BRANCHLAB_BROWSERS=chromium BRANCHLAB_PARITY_BROWSERS=chromium npm run gate:m7` (exit 0 in 475 s, build `10795eb5b0ad`) on Node 22.23.4, Linux x86_64, Chromium 141 headless shell: test:unit 273, test:pages 4, test:determinism 48 plus Chromium worker parity, test:solvability 20, bench:fork (hot fork p95 2.606 ms, worst 3.463 ms), validate:scenarios, test:flagships 11, test:extension 9, demo:shell, test:visual 35, test:contrast 44, test:break-ui 12, test:storage 21 + 12, test:daily 4 + 4, test:offline 4, test:packs 9 + 5, test:ops 15 + 26, test:frames 2 (frame p95 16.7 ms), test:talk 15 Vitest + 16 Playwright, test:diagnosis 6 Vitest + 5 Playwright. Firefox and WebKit host libraries are absent in this sandbox, so those parity browsers run only in CI.
CI evidence: GitHub Actions run 46380168650 (`gate:m7`, Node 24.11.1, ubuntu-24.04, commit f989242, build `434b2aca6389`) passed: test:unit 273, test:pages 4, test:determinism 48 plus worker parity in Chromium, Firefox and WebKit, test:solvability 20, bench:fork (hot fork p95 2.224 ms, worst 3.863 ms), test:flagships 11, test:extension 9, test:visual 35, test:contrast 44, test:break-ui 12, test:storage 21 + 12, test:daily 4 + 4, test:offline 4, test:packs 9 + 5, test:ops 15 + 26, test:frames 2 (frame p95 16.7 ms, handler p95 2.1 ms, zero long tasks), test:talk 15 + 16, test:diagnosis 6 + 5. Artifacts: `branchlab-edition`, `branchlab-qa-shell`, `visual-captures`.
Circuit breaker log: strike 1 on `test:frames` (CI run 46377443267, commit 01010e7: long tasks 205, 53 and 52 ms). Hypothesis: every war-room update rebuilt the S4 verification view and rendered the closed diagnosis disclosure. Change: build and render the note only while it is open (OpsArena) or shown (TalkTrack). Result: run 46380168650 reports zero long tasks. The CI-hardware cause is unconfirmed; local runs had zero long tasks before and after.
Separate error on the docs-only commit (run 46382052876, a74d2dd): `tests/ops/flow.spec.ts` portable test read the clock right after "Create branch" and saw the prior view (2:30, expected 1:30). Cause: the fork opens its branch through an async hash route, so `ready()` could pass on the old view. Change: wait for "Playing Branch B" and the 1:30 clock with polling assertions (same expected values). Result: run 46383590160 on d7a149a passed the full `gate:m7`.

## A. Engine projection and feed
- [x] A1 `contracts/projection.ts` + `engine/projectSeat.ts`: the seated actor's dispatches (final fields, cited keys, send/delivery ticks, delivered audiences), assignments, corrections, reactions, own diagnoses; duties gain opened/closed/overdue/assignment, promises gain origin/ordinal/scope/owner/claim/duty/closed. No send-time verdict projected. _R1.1–R1.3_ Evidence: `test:determinism`, `test:solvability`, `tests/unit/{boundary,engine-boundary}.test.ts`, lint engine rules.
- [x] A2 `browser/session/feed.ts`: streams `dispatches`, `assignments`, `corrections`, `reactions`, `diagnoses` keyed by event key. _R1.3_ Evidence: `tests/ops/war-room.test.ts` feed/mirror tests unchanged and passing.

## B. View models
- [x] B1 `browser/session/talk.ts`: feed → `TalkView` with `live` block; `draftToDispatch`, `sendInput`, `ownerRequest`, `draftProblems`, `draftLines`. _R2, R3, R4_ Evidence: `tests/talk/studio.test.ts` (15 tests), including "the composed first update is the authored witness's dispatch: identical state after send".
- [x] B2 `browser/session/verify.ts`: feed → `VerificationView` for both seats, `noteToDiagnose`. _R5_ Evidence: `tests/talk/diagnosis.test.ts` (6 tests).

## C. Studio UI
- [x] C1 `talk/Frontier.tsx`: incoming (two newest, New messages (n), reads), frontier groups, awaiting + lawful request, receipt with both times, owner request review → confirm. _R2, R4.4, R6.2_ Evidence: `tests/talk/frontier.spec.ts`, `tests/talk/promises.spec.ts` owner request.
- [x] C2 `talk/Composer.tsx`: six fieldsets, citations, commitments with scope and inclusive due, accountability (framing, reply-to, correction, liaison), review → named Send, error summary. _R3_ Evidence: `tests/talk/dispatch.spec.ts`.
- [x] C3 `talk/Promises.tsx`: due line, promise states with shape + word, people table and dated reactions. _R4.1–R4.3, R4.5_ Evidence: `tests/talk/promises.spec.ts`.
- [x] C4 `talk/DeliveryHistory.tsx` and `screens/TalkTrack.tsx`, `TalkTrackSeat.tsx`: delivered records, open work, waits, branch history, reading anchor and focus keeper, one status region. _R6, R7.1_ Evidence: `tests/talk/frontier.spec.ts` arrival test, `tests/talk/dispatch.spec.ts` reload/fork.

## D. Verification in both seats
- [x] D1 `ui/verification/{Diagnosis,Accountability}.tsx` and `ui/screens/Verification.tsx` composed from them; M4 fixture rendering kept. _R5_ Evidence: `tests/talk/verification.spec.ts`, `test:visual`, `test:contrast`.
- [x] D2 TalkTrack S4 mode (Verify and finish ↔ Back to the studio) and OpsArena inline note before the unchanged finish review. _R5.3, R5.4, R8.3_ Evidence: `tests/talk/verification.spec.ts`, `test:ops`.

## E. Accessibility, layout and offline
- [x] E1 Contrast, focus rings, 44px targets, fonts, reduced motion, no overflow at 1280/360 for S3 and S4. _R8_ Evidence: `tests/talk/frontier.spec.ts` layout tests, `tests/talk/verification.spec.ts` S4 layout tests; captures `visual-captures/m7-{talk-entry,talk-receipt,verify}-{1280,360}.png`.
- [x] E2 Portable `branchlab.html` plays the studio offline with zero non-file requests. _R7.2_ Evidence: `tests/talk/dispatch.spec.ts` portable test.

## F. Gate and CI
- [x] F1 `test:talk`, `test:diagnosis`, `playwright.talk.config.ts`, cumulative `gate:m7`. _R9.1_ Evidence: local `gate:m7` exit 0 above.
- [x] F2 Earlier suites moved from the M5 stand-in desk to the studio with the same assertions (`tests/bootstrap/pages.spec.ts` and `tests/local/persistence.spec.ts` heading, `tests/local/browser.ts` `act` wait). _R8.3_ Evidence: same gate run.
- [x] F3 CI runs `gate:m7` on pull requests and pushes to `main`; the Pages workflow builds behind `gate:m7`. _R9.2_ Evidence: run 46380168650 passed. The manual Pages deploy workflow also runs `gate:m7`; it was not dispatched in this milestone.

## Deferred (outside M7 scope or needing people, recorded so nothing is silently dropped)
- [ ] Entry JS is 237 KiB gzip against the 03 §9 200 KiB budget (M6 was already 217 KiB). Splitting the seats out of the entry changes the portable single-file packaging; left to the M8/M9 performance work.
- [ ] Postmortem, four-axis debrief, branch graph and aligned comparison UI (M8). Finish here ends time and shows the seat outcome.
- [ ] Firefox and WebKit runs of the M7 browser suites (Chromium like the M4–M6 UI suites); engine parity stays three-browser in CI.
- [ ] Reticle verify-ui-change (not installed; per AGENTS.md no turns were spent installing it). Equivalent Playwright evidence: "no send on selecting and exactly one on confirmation" in `tests/talk/dispatch.spec.ts`.
- [ ] Independent communications-lead review of the studio and the M4 critique repeated by a person on the wired S3/S4 (human sign-off, not a machine gate).
