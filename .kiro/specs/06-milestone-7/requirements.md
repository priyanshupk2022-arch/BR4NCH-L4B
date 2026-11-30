# Requirements · 06 TalkTrack crisis communications and post-incident verification (Wave 7 · Milestone 7)

Source of truth: `blueprint/07-build-plan.md` §3 M7 (goal, files, read list, implement-and-gate, founder demo). Sections read: 02 §3 TalkTrack and §6 AC-15–AC-22 · 03 §§4,9 · 04 §§5,6,11 · 06a S3, S4, §§6–7 · 06b §4 arm → confirm, TalkTrack, verification and §7 G03/G04/G09. Root `AGENTS.md` and `.kiro/steering/{warm-ivory-ui,deterministic-engine}.md` apply throughout.

EARS keywords: **WHEN** (event), **WHILE** (state), **IF … THEN** (unwanted behaviour), **WHERE** (feature present), **THE SYSTEM SHALL** (always).

## R1 · Seat projection of communication records (04 §§5,11)
1. THE SYSTEM SHALL project, for the seated actor only, its sent dispatches with their final structured fields (audiences, scope, clauses with dimension/scope/claim/certainty/cited event keys, commitments, owner, next action, framing, reply-to, assignment, correction), send tick, delivery tick and each actual recipient delivered, plus liaison dispatches sent under the actor's acknowledged assignment.
2. THE SYSTEM SHALL project the actor's assignments (duty, assignee, acknowledgement and its time, sends), promises (origin, ordinal, kind, recipient, scope, owner, due, claim, duty, state, closed time), corrections, people reactions (event, audience, row, signed vector, parents) and the seat's own diagnosis submissions with their recorded verdict.
3. THE SYSTEM SHALL NOT project send-time support verdicts, hidden registers, unread evidence values or other seats' frontiers; the engine stays pure and every new stream crosses the 04 §11 feed as replacements by stable item ID.

## R2 · Studio entry and Information Frontier (06a S3, 06b §4, G03)
1. WHEN a TalkTrack run opens, THE SYSTEM SHALL show a two-line brief derived from the scenario (handover impact, owner of the billing duty, objective), the attributed handover sample and one first control "Pin … to draft · 0s" that sends nothing and costs no time.
2. THE SYSTEM SHALL group read evidence into **Confirmed** (verified), **Unconfirmed leads** (attributed reports) and **Open unknowns** (open duties of the seat with owner or "Unassigned", next check and next contact or "Unscheduled"), each row with source, scope, observed time, received time and freshness.
3. WHILE no current delivered certificate exists, THE SYSTEM SHALL show "awaiting engineering confirmation" next to a lawful paid request, and SHALL NOT place any undelivered value in DOM text, attributes or accessible names.
4. WHEN a certificate is delivered, THE SYSTEM SHALL show one row with its own verified time and received time, and keep regional settlement as a separate open unknown.

## R3 · Structured composer and named Send (06a S3, AC-15, G04)
1. THE SYSTEM SHALL provide six independently editable groups (recipients and origin, impact and scope, claim/certainty/evidence, status or workaround, contact or outcome commitment, accountability) holding 1–8 recipients, up to 8 clauses and up to 8 commitments, with Remove, Move earlier and Move later buttons.
2. THE SYSTEM SHALL let each clause cite any number of previously read references, and each commitment carry kind ("I'll send an update by …" or "Checkout will be restored by …"), recipient, scope and inclusive due time together.
3. WHEN Review dispatch is activated, THE SYSTEM SHALL show the exact structured preview with recipients, clauses, certainty, citations, owner and commitments; WHEN any field changes or the head moves, THE SYSTEM SHALL disarm the preview.
4. WHEN the named "Send to [recipients]" button is activated once, THE SYSTEM SHALL issue exactly one canonical dispatch through the one gateway; repeated activation SHALL reuse the request ID and add no decision. Selecting options or pressing Enter in a selector SHALL issue nothing.
5. IF the draft is structurally invalid (no recipient, conflicting assertions at one dimension/scope), THEN THE SYSTEM SHALL keep the fields, describe the error and disable Send with the reason; a well-formed unsupported claim SHALL be sendable.
6. THE SYSTEM SHALL keep the private note outside every canonical field, input and export.

## R4 · Promises, due work and repair (04 §5, AC-16, AC-18, AC-19)
1. THE SYSTEM SHALL show the next due item as kind → recipient → scope → owner → due time, the required contact cycle before a personal promise exists, and "Due now · you can still send at [time]" at the inclusive deadline.
2. THE SYSTEM SHALL list each promise as pending, kept, missed or renegotiated with shape and word, never by color alone, and a single miss per promise however far time advances.
3. WHEN a promise is missed, THE SYSTEM SHALL offer linking a correction to it; the correction routes through the scenario's correction action and its acknowledgement and renegotiation appear when the engine records them, while the original miss remains listed.
4. THE SYSTEM SHALL let the lead request an owner for an open duty and show the assignment pending until the owner's actual acknowledgement record arrives, and let a draft be briefed to a liaison whose actual delivery is listed separately.
5. THE SYSTEM SHALL show people consequences (trust, confidence, pressure, morale, tickets per audience) with the triggering event, audience and time for each reaction.

## R5 · Verification and finish in both seats (06a S4, AC-21)
1. THE SYSTEM SHALL provide one incident note (path, trigger, mechanism, certainty, cited read evidence, next check) whose Submit diagnosis costs 0s and is a separate input from Finish.
2. WHEN a diagnosis is submitted, THE SYSTEM SHALL show the engine's recorded verdict: "Supported", "Only this link is supported", "Cause still unknown" or "Insufficient evidence", with the missing link or check.
3. THE SYSTEM SHALL offer Unknown with a next check, equivalent mechanism aliases as options, a lawful "Get observation · +30s" when the seat can run one, and Finish with close, handoff or unresolved behind a separate review.
4. THE SYSTEM SHALL list open work with acknowledged owner, next check and next contact, or "Unassigned"/"Unscheduled", in both OpsArena and TalkTrack.

## R6 · Time, focus and arrivals (AGENTS.md, G09)
1. WHILE the lead reads, pins, drafts or reviews, THE SYSTEM SHALL keep incident time unchanged.
2. WHEN records arrive during editing, THE SYSTEM SHALL keep focus, caret and scroll position, add arrivals to a "New messages (n)" count and speak at most one polite summary per accepted input.

## R7 · Persistence, forks and offline
1. THE SYSTEM SHALL resume the exact head after reload, keep the M5 durability labels, and support forking before a decision from the studio's history panel with the original unchanged.
2. THE SYSTEM SHALL play the studio from `dist/offline/branchlab.html` with zero non-file requests.

## R8 · Design system, layout and accessibility
1. THE SYSTEM SHALL use only the warm-ivory tokens, self-hosted fonts, ≥7:1 text and ≥3:1 essential-control contrast, 44px targets, native CSS/WAAPI motion with `prefers-reduced-motion` honoured.
2. THE SYSTEM SHALL have no page-level horizontal overflow at 1280px and 360px, one `h1`, one `main`, skip links and named landmarks.
3. THE SYSTEM SHALL NOT regress OpsArena (M6) suites or the M4 QA shell fixtures.

## R9 · Gates and CI
1. THE SYSTEM SHALL provide `npm run test:talk`, `npm run test:diagnosis` and cumulative `npm run gate:m7` (all M6 steps plus both), each exiting nonzero on failure or empty selection.
2. CI SHALL run `npm run gate:m7` on every pull request and push to `main`; the Pages workflow SHALL build behind `gate:m7`.
