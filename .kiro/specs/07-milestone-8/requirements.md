# Requirements · 07 Hero scorecard, branching graph, comparison and portable card (Wave 8 · Milestone 8)

Source of truth: `blueprint/07-build-plan.md` §3 M8 (goal and files, read/model, implement and gate, founder demo) and §4 V2/V5/V6. Sections read: 02 §§4.3–4.5, §5, §6 AC-21–AC-31 and AC-36 · 03 §6 envelope, §8 routes/delivery, §9 performance budgets · 04 §§6, 8, 11, 12 · 06a S5, S6 · 06b §4 verification/postmortem, tree/list/diff, card/report. Root `AGENTS.md` and `.kiro/steering/{warm-ivory-ui,deterministic-engine}.md` apply throughout.

EARS keywords: **WHEN** (event), **WHILE** (state), **IF … THEN** (unwanted behaviour), **WHERE** (feature present), **THE SYSTEM SHALL** (always).

## R1 · Postmortem from the real engine in both seats (04 §6, 06a S5, AC-21, AC-22)
1. THE SYSTEM SHALL open S5 for any branch of a local run at `#/run/<branch>/<index>?view=debrief`, reachable from both seats, and compute it only through `evaluateRun` on the indexed engine state at the selected boundary.
2. THE SYSTEM SHALL show the personal seat outcome separately from the physical service status and name the assessment horizon.
3. THE SYSTEM SHALL show Service Recovery, Evidence & Diagnostic Discipline, Collateral Damage and Communication & Promise Integrity as four independent rows with result word, score from basis points to two decimals, earned/possible and a reason, and SHALL NOT combine them.
4. WHEN a row is opened, THE SYSTEM SHALL list each applicable criterion with numerator/denominator, scored actor, assessment time, reason, and the seat-visible facts it references with their own times and the decision behind them.
5. WHERE an axis has no applicable criterion, THE SYSTEM SHALL show Not assessed with the missing authority or opportunity; on TalkTrack the physical restoration SHALL be shown as counterpart context.
6. THE SYSTEM SHALL list open work with owner or "Unassigned", next check and date or "Unscheduled", and the submitted diagnosis with its recorded verdict and time.

## R2 · Branch index, tree and chronological list (04 §8, 06b tree, AC-23, AC-44)
1. THE SYSTEM SHALL build one ordered record set per run with a start, every tick crossed (including mid-wait and paid-busy microstates), every before-decision boundary (including equal-time decisions) and each branch endpoint, with stable node IDs of branch + cursor.
2. THE SYSTEM SHALL render that set both as a branching DAG (time downward, parallel lanes, roving-focus tree with one tab stop) and as a chronological list with the same inspect, fork and compare actions, rendering only the rows inside the list viewport.
3. THE SYSTEM SHALL name Playing, Inspecting and Compare with separately; allocate Original, Branch B, Branch C… in creation order; disambiguate equal names with the shortest unique ID suffix; and let the player rename a branch (presentation only, saved).
4. WHEN "Fork & Replay From Here" is activated on a ready node, THE SYSTEM SHALL create the branch through the one gateway from the indexed handle (prefix n−1 for before decision n), open it in its seat and focus its first usable control; the parent SHALL be unchanged.
5. THE SYSTEM SHALL place no fact later than the inspected boundary in node labels, accessible names or previews.

## R3 · Equal-horizon comparison (04 §8 Diff, 06b diff, AC-24)
1. WHEN two branches of one root are compared, THE SYSTEM SHALL show the common ancestor boundary, the first unequal decision or consumed wait suffix, and the earliest differing seat-visible signal (or "No different signal yet"), each with its time.
2. THE SYSTEM SHALL compare cumulative values only through `T = min(endA, endB)` and show A, B and signed B−A for estimated cost, distinct failed orders, outstanding orders, offers without the feature, feature-off time, unique blast radius with unit, kept and missed promises and the four axis scores.
3. THE SYSTEM SHALL show a signed time-to-restore difference only when both branches are restored by T, else each status; and SHALL label each full endpoint and the uncovered interval `(T, later end]`.
4. IF branches are equal through T, THEN THE SYSTEM SHALL say "Same decisions through [time]".
5. IF roots, start tuples or editions differ, THEN THE SYSTEM SHALL show detached independent summaries with no decision-caused delta.

## R4 · Practice measures and rank (04 §6 typed measures, AC-26)
1. THE SYSTEM SHALL record, for every finished branch, its incident, seed, seat, review status, outcome, TTR (null when not restored) and verified cause, in the local practice ledger.
2. THE SYSTEM SHALL show single-run TTR or "Not restored", first delivered update or "No delivered update", and "Mean time to restore m:ss · n restored · k unresolved" over the named comparable population.
3. THE SYSTEM SHALL award private seat-specific Responder after one qualifying outcome on a reviewed seed and Systems Investigator after verified causes on two distinct reviewed seeds in that seat; a repeated seed SHALL NOT advance the count.
4. THE SYSTEM SHALL offer the other seat on the same seed as fresh practice from 0:00.

## R5 · Portable card and full report (04 §6 Postmortem, 06b card/report, AC-25, AC-36)
1. WHEN Export card is activated, THE SYSTEM SHALL download one standalone HTML document with a 1200×900 (4:3) artboard and an equivalent reflowing, selectable text view, holding scenario, seat, seed/edition, outcome and restoration/update time, unit-bearing blast radius, the first nonzero observed cost (feature loss, failed orders, missed promises, outstanding orders) or an honest zero/unavailable, open work, and the replay identity with a real link or "Open with companion replay file".
2. THE SYSTEM SHALL withhold the cause, decisive inputs and later evidence from the card.
3. WHEN Export full report is activated, THE SYSTEM SHALL download a separate standalone HTML document with ten groups: seat and physical outcomes, assessment horizon, four axes, reason references and units, chronology, submitted diagnosis, customer/feature cost, billing scope, open owners/checks/contacts, and the selected equal-horizon diff.
4. THE SYSTEM SHALL embed fonts and their credits, escape every value, and make zero network requests to export or open either document.
5. THE SYSTEM SHALL keep private notes, unsent draft text and keys out of both documents, the replay, the link and the return.

## R6 · Replay, link, return and capsule (03 §6, 04 §8 transport, AC-28–AC-31)
1. THE SYSTEM SHALL export the selected moment as `*.branchlab-replay.json` (kind original) and, when it fits in 6,000 UTF-8 bytes, a local compact `#/r/…` link; otherwise it SHALL say so and offer the file.
2. WHEN a recipient opens a link or file, THE SYSTEM SHALL verify the edition, start, prefix and boundary by replay before offering Play a copy, and the copy SHALL be a new branch with no write path to the sender's original.
3. WHEN the recipient chooses Return fork, THE SYSTEM SHALL export a return carrying the common ancestor boundary and the continuation.
4. WHEN the sender imports a return, THE SYSTEM SHALL verify the staged rows against the local ancestry and attach one branch from the ancestor; a repeated import SHALL select the existing branch; a return whose root or ancestor is absent SHALL import as a labelled detached history.
5. THE SYSTEM SHALL carry a stable summary capsule (v1, ≤1 KiB canonical) in every envelope and link, and read it with a bounded reader even when the runner or record is unavailable, offering import and both local seats.

## R7 · Fork latency, frames and entry budget (03 §9, 04 §8 frame budget, V2)
1. THE SYSTEM SHALL keep every node of an opened branch indexed before its fork control is enabled.
2. `npm run bench:fork -- --surface=production` SHALL serve the optimized build, apply a 4× CPU throttle in desktop Chromium at 1280×800, time each ready fork from the input event timestamp until the forked branch's focused control accepts the next lawful input, cover both seats and the two 1:30 forks, report host/browser/throttle/sample count, and fail when hot p95 reaches 16 ms. Worst observed is logged as a diagnostic under the founder-approved V2 measurement decision in `design.md`; strict worst < 16 ms is an M9 gate.
3. THE SYSTEM SHALL keep the gzipped entry JavaScript of the hosted build at or below 200 KiB by loading seat and debrief chunks on demand, while `dist/offline/branchlab.html` stays one self-contained file that makes zero external requests.

## R8 · Design system, accessibility and layout
1. THE SYSTEM SHALL use only warm-ivory tokens and self-hosted fonts, ≥7:1 text and ≥3:1 essential-control contrast, 44px targets, native CSS/WAAPI motion with `prefers-reduced-motion` honoured, one `h1`, one `main` and skip links.
2. THE SYSTEM SHALL have no page-level horizontal overflow on S5 and S6 at 1280px and 360px.
3. THE SYSTEM SHALL NOT regress OpsArena (M6), TalkTrack (M7) or the M4 QA shell fixtures.

## R9 · Gates and CI
1. THE SYSTEM SHALL provide `npm run test:branch`, `npm run test:exports`, `npm run check:budget`, the production fork bench and cumulative `npm run gate:m8` (all M7 steps plus these), each exiting nonzero on failure or empty selection.
2. CI SHALL run `npm run gate:m8` on every pull request and push to `main`; the Pages workflow SHALL build behind `gate:m8`.
