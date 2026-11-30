# Requirements · 05 OpsArena interactive war room (Wave 6 · Milestone 6)

Scope: `blueprint/07-build-plan.md` §3 "M6 — OpsArena interactive war room", the M6 rows of AC-09, AC-10, AC-11 and AC-12 (§1, with AC-08/13/14 kept green at their earlier depth) and the M6 depth of V2 (`test:frames`) and V6 (§4).
Normative design: `blueprint/02-master-prd.md` §§3–4, AC-08–14 · `blueprint/03-system-architecture.md` §§2–4 · `blueprint/04-algorithms-and-engine.md` §§2–4, 8, 11 · `blueprint/05-scenarios-and-seeds.md` §3 (alert payload, terminal and log traffic, reactive room) · `blueprint/06a-ux-architecture.md` §§3–4, S2, 6–7 · `blueprint/06b-ui-design-and-motion.md` §§3–5 (HUD, telemetry, terminal, arm → confirm).
Out of scope: TalkTrack composer and verification (M7); the branching graph, aligned diff view, hero scorecard and portable card (M8); optional Supabase, BYOK Maker and release QA (M9). The TalkTrack seat keeps its M5 run desk.

Glossary: **war room** = the wired S2 OpsArena screen; **feed** = the 04 §11 seat projection channel; **mirror** = the view-side copy of one branch's feed; **host** = the session controller side that publishes it; **probe** = a paid `inspect` action; **change** = a `change` or `request` action that needs arm → confirm.

## R1 Projection feed and one command gateway
1.1 THE host SHALL publish, per subscribed branch, one complete `initial` seat projection and then `delta` messages that carry the new monotonic revision, the prior revision, and ordered replacements by (stream, item ID) with explicit tombstones.
1.2 WHEN a delta's prior revision differs from the revision the mirror holds, THE mirror SHALL send exactly one `refresh` request, ignore later deltas, hold commits, and resume only on the next `initial`.
1.3 THE mirror SHALL ignore any message whose revision is not newer than the one it holds.
1.4 EVERY war-room command SHALL travel on the feed to the session store's one gateway with the head the mirror holds and a request ID; a second activation of the same command against the same head SHALL reuse that request ID and add zero effects.
1.5 THE feed SHALL carry only seat-visible projection data (reads, unread keys, actions, duties, promises, visible registers, labels, accepted seat inputs) and never hidden registers or flow rows.

## R2 Opening alert and entry
2.1 WHEN a fresh OpsArena root opens, THE war room SHALL show one expanded alert whose measured cell states the pager handover sample ("6 of 100 original orders failed in the preceding 30 s.") with source, scope and capture time, beside a scoped briefing cell naming the restoration test and its thresholds.
2.2 THE war room SHALL show one attributed lead from the handover and the objective text, with no further expanded alert.
2.3 THE entry deck SHALL offer exactly the three unconditional entry probes `status checkout`, `inspect pressure` and `logs checkout`, each labelled `+30s`, as a toolbar whose accessible names start "Run [command] · [target] · +30s".
2.4 AFTER the first receipt, THE deck SHALL offer at most four contextual probes, including the now-eligible comparison for the current revision; every legal command SHALL stay reachable through the searchable, paged command catalogue.

## R3 Clock and the reading pause
3.1 THE HUD SHALL read "[m:ss] incident time · holds while you read" and preview the next acquisition interval ("Acquire next sample · [command] · 0:00 → 0:30").
3.2 WHILE the player reads, types, scrolls, opens disclosures or reviews a change, THE incident time, head and stored decisions SHALL not change, including across a real minute of wall time.
3.3 THE clock SHALL not run an interval, countdown or animated colon between inputs.

## R4 Terminal and chips (AC-10)
4.1 THE terminal SHALL be an editable combobox that trims, collapses spaces and ignores ASCII case, and resolves typed text to the same catalogue command, target, cost, expected head and sample as the matching chip.
4.2 THE terminal SHALL show at most three alias, prefix or one-edit suggestions from the current catalogue and SHALL fill a suggestion only on explicit selection.
4.3 WITH the popup closed, Up and Down SHALL browse the seat's command history and return to the unsent buffer.
4.4 IF the text is unsupported or the command is unavailable, THEN THE terminal SHALL keep the buffer, show a supported example or the reason, state "Time used 0s", and cause zero time, head or storage change.
4.5 THE log probe SHALL keep all six dated pre-onset lines whole, including the 107-character 503 line, and `logs checkout errors` SHALL return only the 503.

## R5 Telemetry, topology and the room (AC-09)
5.1 EACH current sample SHALL show its source, scope, unit or denominator, window (or "closing reading"), latest value, sample time and a "View data" table of every dated sample; a stale sample SHALL say so with its refresh command and cost; a missing sample SHALL read "Unknown", never 0.
5.2 THE detail plot SHALL use d3-scale and d3-shape only for geometry, rendered as React SVG with a zero-based axis, straight segments, gaps for missing samples and the recovery test limit drawn as an annotated rule.
5.3 THE affected path SHALL derive from the scenario's dependency edges and SHALL render as an SVG map when it fits and always as an ordered source → relation → target list with each reading, sample time or seat-visible setting.
5.4 THE room SHALL list attributed reports and receipts at their engine sample times in engine order, show the two newest with an "Earlier messages (n)" disclosure, and never move focus.
5.5 THE capped queue reading SHALL be labelled as the closing FIFO; raw waiters SHALL not be inferred or shown in the seat, because edition 1 grants the Ops seat no raw-waiter observation.

## R6 Mitigations, arm → confirm and the consequence chain (AC-12)
6.1 THE change deck SHALL group changes by target, show at most four per page, and for each name the cost, earliest effect and any missing prerequisite with the probe that supplies it.
6.2 WHEN the player reviews a change, THE war room SHALL show a 0s preview of change, target, affected population, authority, time interval, earliest effect, existing work, declared side effect, branch and head, then a separate, stationary "Apply [command] to [target] · [cost]" button.
6.3 THE Apply button SHALL issue one request per reviewed payload by pointer, touch or keyboard; key repeat, a repeated tap and a stale review SHALL issue nothing more.
6.4 A new accepted head SHALL disarm every open review, and editing the terminal SHALL disarm a review it opened; Cancel and Escape SHALL close the review and restore focus to its trigger.
6.5 AFTER a change is accepted, THE war room SHALL show "Accepted at", "Pending [accepted] → [effect]", "Effective at", outstanding orders from fresh queue samples, and each current-epoch certificate window as qualifying or not, with a count "[n] of [required] qualifying windows"; a receipt alone SHALL not mark recovery.
6.6 WHILE commits are held (feed refreshing, compulsory busy interval or ended run), affected controls SHALL be disabled with an adjacent reason.
6.7 THE finish control SHALL require choosing an intent, a review stating current proof, and a separate "Finish run" confirm; a finished run SHALL show its verdict, time to restore or its absence, and open duties.

## R7 Forks at equal time (AC-11, M6 depth)
7.1 Forking an earlier decision SHALL create a named sibling that keeps the parent's history unchanged, shows "Playing [branch] · from [parent], before decision [n] at [time]" and places focus on its first usable control.
7.2 ON seed 0 forked at the pre-scale node at 1:00 and compared at 2:00, the engine SHALL hold 121 versus 146 raw waiters and 12 versus 14 payment timeouts for wait versus scale; on seed 2 the same comparison SHALL hold 53 versus 98 completed originals.
7.3 ON the seed-0 scale branch the room SHALL show the on-call report of payment waits at 2:30, and an equal-time wait branch SHALL not.
7.4 A fork inside the staged rollback SHALL keep the outstanding queue and the remaining stages, and continuing it SHALL reproduce the parent's certificate windows.

## R8 Accessibility, layout and motion
8.1 THE war room SHALL have one `h1`, skip links to task, terminal, evidence and room, a one-tab-stop probe toolbar with Left/Right/Home/End, and a single polite status region with one coalesced summary per accepted input.
8.2 Focus SHALL survive receipts and arrivals: typing keeps its caret, a keyboard wait keeps focus on its control, and a removed control returns focus to the same control by identity or to the terminal.
8.3 AT 1280×800 and 360×740 THE document SHALL not scroll horizontally, text SHALL meet ≥7:1 and controls and focus rings ≥3:1, and touch targets SHALL be at least 44px high.
8.4 WITH `prefers-reduced-motion: reduce` the war room SHALL show final poses with no running animation, and the same inputs SHALL reach the same head digest with motion on or off.

## R9 Persistence and offline
9.1 EVERY accepted war-room input SHALL go through the M5 atomic store; "Saved on device" SHALL appear only after commit; reload SHALL resume the same head, clock, receipts and change chain at `#/run/<branch>/<index>`.
9.2 THE portable `dist/offline/branchlab.html` SHALL play the war room from `file://` with networking disabled, including probes, an applied change, a fork and Export replay, with zero non-file requests.

## R10 Engine isolation and dependencies
10.1 `packages/branchlab-core/src/{engine,contracts,content}` SHALL stay free of React, DOM, storage, network, timers and locale; the seat projection gains only seat-visible fields (certificate rows of a read record and the finished run's time to restore).
10.2 THE milestone SHALL add no runtime dependency.

## R11 Gate and CI
11.1 `npm run test:ops` SHALL run the Vitest war-room suite and the Playwright `tests/ops/{commands,flow,mitigation,focus}.spec.ts`; `npm run test:frames` SHALL run 60 s of reference interactions asserting no task over 50 ms, p95 handler time ≤10 ms and p95 frame interval ≤17 ms, and motion on/off digest equality.
11.2 `npm run gate:m6` SHALL run `gate:m5` plus `test:ops` and `test:frames` and exit nonzero on any failure.
11.3 CI SHALL run `npm run gate:m6` on every pull request and push to `main`; the Pages workflow SHALL build with `gate:m6`.
