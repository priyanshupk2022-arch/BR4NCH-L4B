# BranchLab UX architecture

**Run 6A · Edition 1 · Build and review contract**

A shopper presses **Place order** and waits. The engineer in OpsArena can investigate the request and change the service. The engineer in TalkTrack can establish what customers have heard, send an update and secure an owner for the next check. One person plays either seat. The simulated colleague does the other job. The decisive question on both desks is **“What can I establish from here, at this moment?”**

Product scope comes from Run 2 §§1, 4–6. Routes, persistence, sharing and provider boundaries come from Run 3 §§4–8. Time, permissions, verification, grades and branching come from Run 4 §§2–8, 11. Launch copy, observations and witness values come from Run 5 §§2–5, 8. Numeric examples below are reproducible reference histories. The screen renders the selected branch’s projection. Timings for human use and browser performance are release tests.

## 1. Research-first UX principles and local skill findings

**Local inspection.** The workspace directory `.agents/skills/` was absent. Neither `plan-design-review/SKILL.md` nor `modern-web-guidance/SKILL.md` was present under `C:/Users/priya/.agents/skills/` or the user’s Codex skills directory. No local skill guidance file was available to inspect. The review in §8 is an independent plan-stage walkthrough using the sources below, the two requested review objectives and the PRD tests. Its findings distinguish design coverage from evidence still due in a running build.

### Evidence translated into decisions

| Source | Observation and BranchLab decision |
|---|---|
| Don Norman, *The Design of Everyday Things* | A person needs to see what an action affords and recognize its effect. Put the target, verb and time cost on the probe. Pair the resulting receipt with the affected path. Select a mitigation first, then deliberately issue the named change. This closes the execution and evaluation gaps without repeatedly asking for confirmation. [Norman, chapters 1–5](https://jnd.org/books/the-design-of-everyday-things-revised-and-expanded-edition/) |
| Steve Krug, *Don’t Make Me Think* | A scanning visitor should recognize a job in one verb. “Restore checkout” and “Update customers” enter play directly. The first probe or pin does real work. Test from first visible landing content, including time spent choosing the seat. [Krug](https://sensible.com/dont-make-me-think/) |
| Edward Tufte, *The Visual Display of Quantitative Information* and work on sparklines | Give each compact trend a measure, unit, denominator where applicable, time window and latest value. Align branch small multiples in time and scale for the same measure. A reader can inspect the underlying rows. Use display space for variation in the data, supporting zero values and missing samples, and remove decoration that carries no observation. [Statistical graphics](https://www.edwardtufte.com/book/the-visual-display-of-quantitative-information/) · [Sparklines](https://www.edwardtufte.com/notebook/sparkline-theory-and-practice-edward-tufte/) |
| Mica Endsley, aviation alerting and Google SRE practice | Put perception, comprehension and projection in reading order. Start with customer harm, place a dated operational reading beside it, then disclose the next check and what it costs to wait. Rank interrupts by whether the seated operator needs to act. Group repeat reports, retaining every event. The mission-control discipline is one accountable operator, one timed record and an identifiable source for each call. [Endsley’s model](https://doi.org/10.1518/001872095779049543) · [FAA flightcrew alerting](https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC_25.1322-1.pdf) · [Google SRE monitoring](https://sre.google/sre-book/monitoring-distributed-systems/) |
| *Papers, Please* and *Mini Metro* | The inspector works on documents. The transit planner acts on the network carrying the passengers. Borrow the proximity of tool and evidence. Pin the actual customer observation into the dispatch. Select a dependency and inspect its own traffic sample. The first task uses the same controls as the last. [Lucas Pope’s design account](https://dukope.com/devlogs/papers-please/lcdplease/) · [Dinosaur Polo Club](https://dinopoloclub.com/games/mini-metro/) |
| *Hacknet* and *Factorio* | Borrow the legibility of a working terminal and the timing of a contextual tip. A chip teaches the literal command and returns a genuine sample. After the first result, disclose its relevant filters and the full catalogue. Returning players can immediately type a known command. [Team Fractal Alligator](https://hacknet-os.com/) · [Factorio developer notes](https://factorio.com/blog/post/fff-361) |

### UX principle enforcement matrix

These are product decisions informed by the research. Counts below are BranchLab design budgets. Miller’s experiments motivate chunking. The caps in §3 must earn their place in the first-use tests.

| Principle | Enforced behavior | Observable check |
|---|---|---|
| #3 Staging | S1–3 lead with one East customer anomaly or one scoped Support report. Place one task beside it. | By 3/6/10/15 seconds the symptom, path or recipient, attributed lead and first action are accessible. No timed reveal. |
| #13 Fitts’s Law | Put probe targets beside the terminal, issue beside mitigation preview, recipient/commitment selectors beside their clauses, and fork beside the selected boundary. Keep them stationary while receipts arrive. | Repeated acquisition never requires chasing a moving stream or crossing the graph. [Fitts](https://doi.org/10.1037/h0055392) |
| #14 Bigger hit areas | The entire labeled chip, option or node row is a target. Give cockpit, fork and touch actions a target of at least 44 × 44 CSS px. Other discrete targets have at least 24 × 24 CSS px or an equivalent full-row control. Distinct actions have non-overlapping targets. | At 360 px, finger and keyboard can select a row and separately issue the change without hitting a neighbor. These are interaction minima. [WCAG 2.2, target size](https://www.w3.org/TR/WCAG22/#target-size-minimum) |
| #15 Hick’s Law | Use one primary task. Offer three entry probes, up to four contextual choices thereafter. Page the full set. TalkTrack opens one field group at a time. | Every legal choice remains discoverable at the density limits in §3. A UI cap never shortens a legal dispatch. [Hick](https://doi.org/10.1080/17470215208416600) |
| #16 Miller’s Law | Chunk by the question the operator is answering. Separate latest customer evidence, resources, action, due work and history. Group the Information Frontier by three kinds of knowledge. | At most six top-level groups on any screen. Logs retain their source and place when a group is opened. [Miller](https://psychclassics.yorku.ca/Miller/) |
| #17 Doherty threshold | Budget **<400 ms** from activation to useful local acknowledgment, including the named stage and an available exit for longer work. A ready fork has its own **<16 ms to usable input** budget. | Instrument acknowledgment, result and ready-to-play independently. A disabled control or preview alone cannot pass the fork test. [IBM research on response time](https://www.ibm.com/support/pages/system/files/inline-files/EconomicValueofResponseTime.pdf) |
| #18 Postel’s Law | Normalize harmless command-entry differences, suggest bounded corrections and keep a strict canonical commit. Accept pasted link wrappers and files by content. Verify identity before attach. | The misspelling and ambiguous-file trials in §§6, 8 leave the original intact. [Original robustness principle](https://www.rfc-editor.org/rfc/rfc1122#section-1.2.2) |
| #19 Jakob’s Law | Use terminal history, an attributed chronological war-room transcript, monitoring windows, a status-update preview and Git-like parent/child branches. Add plain language at the unfamiliar boundary, “Before decision 4.” | A user can tell typing from issuing, authoring from delivering, and selecting from forking. [Jakob Nielsen](https://www.nngroup.com/videos/jakobs-law-internet-ux/) |
| #20 Frequency of use | Register each action family and automatic transition in §3. All input methods for the same action inherit its tier. | Run 6B can look up typing, issuing, sending, browsing a node, opening a fork and entering a completed comparison separately. |

## 2. Independent “what we missed” UX gap audit

| Gap ID | Overlooked UX risk / user pain point | Why it breaks trust or flow | Exact UX solution locked in this blueprint |
|---|---|---|---|
| G01 | Reading time, acquisition cost and rollout time look like a single ticking clock. | A careful reader feels penalized. A fast clicker mistakes a receipt for recovery. | Show “Incident time holds while you read,” cost on issue, sample time on result and effective time on change. Wait is explicit. The before/after clock is repeated on the receipt (§5 S2). |
| G02 | Two forks at 1:30 look identical. Back might appear to undo work. | A correct change goes onto the wrong timeline. | Keep playing branch, inspected boundary and comparison baseline separately named. Add decision sequence and before/after kind to the elapsed time. Restore selection on Back (§§4, 5 S5). |
| G03 | A service badge could reveal a future receipt or turn a two-case finding into a regional all-clear. | A user learns to overclaim and is graded for information they could never inspect. | Bind the lead’s board to delivered scope and evidence. At 4:00 offer the next lawful check. After receipt show engineering time and receipt time together plus the regional open duty (§5 S3). |
| G04 | Enter in a selector, a near-match or a double-tap could issue a change or send a draft. | A plausible but unintended action has genuine costs. | Fill, preview, then activate a separately named issue/send control. Collapse repeated requests to one receipt. After an intentional mistake offer a pre-decision fork or an operational repair (§§5–7). |
| G05 | A resume shortcut can eclipse the first action or silently turn a Daily replay into a first attempt. | Newcomers stall. Repeat visitors lose the context of their practice. | Keep both direct verbs, expose a one-click recent entry and identify “Resume first attempt,” “New variation” and “Practice replay” separately (§5 S1). |
| G06 | “Other seat” sounds like switching perspective on an already-solved history. | Future information leaks, or one player seems responsible for the colleague’s choices. | At debrief offer the other job on the same start, explicitly from 0:00 on its own practice branch, with the simulated colleague named. Never compare those two roots as a causal diff (§5 S5). |
| G07 | “Saved” could mean accepted in memory, saved on device or published. | Closing a private tab can lose an entire tree, even with a healthy share service. | Display separate receipt, durability and optional-service states. Offer full-tree export immediately on the first failed write. Offer the last intact head after interruption (§§4, 6). |
| G08 | A provider error can look like the simulator rejected the topic. A successful draft can look playable. | Users re-send secrets or trust a case that has one cosmetic solution. | Preview the only network destination, show provider and local gate as separate steps, and distinguish failed proof from inconclusive proof. Retain editable topic across a failure in the open Maker (§5 S7). |
| G09 | New chat arrivals steal keyboard focus, scroll position or speech. | A player misses the recipient they were editing. | Preserve a stable event anchor, queue an unread count, leave ticking values silent and announce one consequence per accepted action (§7). |
| G10 | The graph or the software keyboard crowds out a phone user’s only action. | A shared replay becomes a dead end. | Put the boundary summary and “Play a copy” ahead of chronology. At narrow widths replace graph-first navigation with the equivalent list, stack preview and action, retain the draft during reflow (§§4–7). |
| G11 | Equal bar lengths can hide unequal elapsed time, retry populations or a capped queue. | The cheaper route or the apparent bottleneck can reverse just by changing the denominator. | Align horizons, label units, keep raw waiters alongside the capped FIFO where observed, separate distinct failed orders from repeats and name uncovered time (§5 S2/S5). |
| G12 | A harmless-looking comparison reveal, or a fresh run substituted for an expired link, can contaminate Daily eligibility. | The player thinks they achieved an independent result on the sender’s timeline. | Preview the exposure consequence first, record it before revealing, keep completed eligible first results, and offer a separately labeled fresh start for retired editions (§5 S5/S6). |

## 3. Mental models, cognitive load budget and interaction-frequency map

### The operator’s three questions

| Seat | Perception · what changed? | Comprehension · what does it establish? | Projection · what can I anticipate? |
|---|---|---|---|
| OpsArena | East recorded 6 failures per 100 offered orders in the preceding 30 seconds. A successful readiness response covers another route. | Pair the customer sample with East edge → checkout → orders pool, the optional recommendation call and downstream payment symptoms. Buy the resource comparison to distinguish scarce connections from scarce compute. | Before committing, see the time acquisition consumes, the affected population, prerequisites and any declared lag. During a wait, see the next known boundary. An actual fork can test the next 60 seconds against waiting with the same prefix. Preserve uncertainty until each branch produces samples. |
| TalkTrack | See the narrowest due promise, recipient and latest attributed delivery. A reported pending line and a verified capture have different sources. | Inspect which customer population a receipt covers, who can approve a remedy and whether the intended audience actually received a message. | Show which contact would come due if the lead spends the next 30/60 seconds waiting or requesting facts. Forecast only known dates and commitment scope. A future investigation result or projected trust score stays outside the preview. |

The clock counts simulation time since customer impact. Captured logs retain UTC source timestamps. The Daily date is a UTC calendar identity. Name each clock where it appears. The engine decides whether a due boundary is still open. Real time can expire a network request, never a promise.

### Cognitive density limits

A group is a named question or task. A metric is an independently monitored measure, including a trend and its equivalent text value as one. A source timestamp, unit or denominator travels with its measure. A choice is a simultaneously offered alternative in the active deck. Navigation, a final named commit and a selector’s “More” control serve different tasks. The caps apply to each active viewport/deck, including keyboard and speech order. Disclosure replaces or pages a set in place and keeps all underlying options accessible.

| Screen / mode | Maximum top-level groups | Maximum visible measures | Expanded interrupt alerts | Alternatives per active deck / primary task |
|---|---:|---:|---:|---|
| S1 landing / Daily / import | 5 | 1 | 0, or 1 local failure | 2 seats. Up to 4 entries per practice/catalogue page. |
| S2 OpsArena | 6 | 1 entry customer measure, 4 active | 1 | 3 entry probes, ≤4 contextual probes or mitigations. One deck active. |
| S3 TalkTrack | 6 | 1 entry customer measure, 3 active | 1 | 1 opening pin. ≤4 alternatives shown in any open picker with search/paging. One of six editor groups expanded. |
| S4 verification | 4 | 2 | 1 | ≤4 propositions/checks per chooser. One submission. |
| S5 postmortem / branch comparison | 6 | 4 axes on overview, or ≤4 metrics per diff page, paired A/B | 1 | ≤3 context actions per selection. Chronological events are navigable records. |
| S6 shared / retired | 4 | 3 | 1 | One primary play/import/fresh action according to readiness, ≤3 recovery alternatives per deck. |
| S7 Maker | 5 | 1 stage count if known | 1 | One active stage, ≤3 next actions. Detailed gate conditions are paged records. |

On cockpit entry show **one expanded alert, one primary evidence view and one primary task at most**. Keep the initial path/audience, attributed lead and first control available immediately. Expand additional work after the first action or deliberate user disclosure. The compact transcript shows at most two newest messages and an overflow count. A repeated condition updates a count and time, while the ordered record retains each source event. Highest attention goes to currently actionable customer harm or the nearest actionable contact, then accepted action consequences, then routine reports. Storage loss takes its own persistent action beside save status. Never reorder a control beneath a pointer or an active reader.

### Master interaction-frequency table · Principle #20 contract

T1 **High-frequency cockpit (10–50×/run)**, T2 **Moderate (2–5×/run)**, T3 **Low-frequency milestone/hero (1×/run)**. Counts describe design exposure per action family in a representative relevant run. Optional routes can have zero uses. Counts confer no limit, timing rule or grade. Keyboard, touch, pointer, text/list equivalents and retries of the same intent use the listed tier. Entry to a milestone and repeated manipulation inside it have separate entries.

| Tier | Control or transition family | Includes |
|---|---|---|
| T1 | Read and navigate in place, all screens | Tab, skip to a zone, arrow/scroll, focus, search/filter/page, expand or close details, read chart values/path, open a receipt, follow a dated citation, review history, return to prior selection, local feedback and focus restoration. |
| T1 | Operate the investigation desk, S2 | Focus/type/edit terminal, history/completion, alias/typo suggestions, choose/run probe or chip, revisit a sample, change context, inspect logs/targets, toggle labelled values, read eligibility or cost. |
| T1 | Track a running incident, S2/S3 | Hold/read, explicitly advance or interrupt a wait, view clock/pending work/due item, inspect briefings, review messages, jump to new arrivals. Tick, stream, delta, receipt, status, stale evidence, unread and save-state updates. |
| T1 | Work on evidence and a draft, S3/S4 | Read/pin/unpin/cite, choose Frontier group or audience, edit/remove/reorder clauses and commitments, choose certainty, due, owner and next action, edit private text and check current preview. |
| T1 | Inspect a timeline, S4/S5/S6 | Move among nodes or chronological rows, inspect prefix/siblings, choose aligned signals, read or page reason details. Focus/selection never forks, commits or reveals. |
| T2 | Issue operational work, S2 | Select scope/target and preview, edit/cancel, issue any admitted mitigation, inspect its lag/effective stages, share a just-inspected pool sample, request or arrange a watch. |
| T2 | Deliver and repair, S3 | Review final fields, send, request a paid report/renewed service receipt, assign/approve a liaison brief or owner, link a correction, send a follow-up and inspect acknowledgements. Due/kept/miss/repair transitions. |
| T2 | Investigate and compare alternatives, S4/S5 | Request an eligible check from verification, choose A/B, switch graph/list, keep/rename/revisit branch, **Fork & Replay From Here**, return to debrief, inspect aligned diff and switch metric groups. Every ready fork uses the <16 ms contract. |
| T2 | Maintain or recover local work, S1/S5/S6/S7 | Choose/import a file or pasted link, preview/conflict resolution, select intact generation/detached return, export replay or whole tree, retry save or optional request when eligible, export-before-delete, stay/leave guard, edit Maker topic/provider/model/key or clear key, cancel/retry generation or local checking. Stage/loading/failure/empty transitions inherit their operation’s tier. |
| T3 | Enter a run or milestone, S1–S5 | First landing, direct seat entry, resume from launcher, new/repeat seed, contributed start, Daily entry/resume, cross-seat fresh practice, opening verification, submit diagnosis and finish, first postmortem, first branch comparison and private rank milestone. |
| T3 | Share, publish or take away a result, S1/S5/S6 | Open share/return preview, include optional pack/sealed comparison, copy compact link, explicitly publish/copy hosted link, return fork, open shared/retired landing, play a copy, reveal future, start latest fresh, preview/export card/full report, elect/decline benchmark, submit/view verified comparison, export scenario or pack, prepare/download portable edition. |
| T3 | Make an admitted case, S7 | Open/leave Maker, review outgoing destination and submit generation, pass/fail/inconclusive admission outcome, play admitted seed, confirm authorship/notice and export MIT JSON or launch a built-in instead. |

## 4. Information architecture, navigation and URL state map

All addresses are fragments after the project directory’s trailing slash on GitHub Pages, also valid under a renamed project base or portable host. Only explicit handoff actions create a usable peer link. The shell owns presentation state. The versioned engine worker owns the incident. React/TS consumes its filtered projections, D3 and the chronological list share node records. Vite ships the static edition. IndexedDB and the two optional network capabilities have independent status.

| Address from Run 3 | Destination / entry semantics | Reload, fallback and Back |
|---|---|---|
| `#/` | S1 incident launcher, resume, practice record, new variation, contributed catalogue and offline edition. | Render bundled seats immediately. Restore local list selection if available. |
| `#/seat/opsarena`, `#/seat/talktrack` | Direct S2/S3 standard entry at 0:00. One activation from S1. | On creation record the root atomically when writable, replace the entry with its local run pointer. An explicit new seat entry starts a new root. |
| `#/daily/<seat>` | S1 Daily context plus S2/S3 direct entry using the date/edition/seat. Show pinned date, mode and eligibility in the run header. | Same-day unfinished original resumes at its head. “Practice replay” creates a distinct attempt. A new UTC date affects only new entry. |
| `#/case/<scenarioId>/<revision>/<seat>` | Open the exact admitted case/start. Selector labels include seat, revision, author and local/reviewed status. | Missing case → matching file import or clearly fresh seat. Incompatible content cannot claim this identity. |
| `#/run/<localBranchId>/<decisionIndex>` | S2/S3 active, S4 verification, S5 postmortem/tree/diff are modes on a local branch. A decision selects its prestate. A live head or endpoint includes the last accepted action. | Store mode, selected kind/cursor, compare pair and previous focus with history entry/local selection. Rehydrate exact cursor on reload when available. A bare ambiguous index opens its labelled decision inspection. A foreign local pointer opens local import/seat entry. |
| `#/p/<payload>`, `#/s/<capability>/<capsule>`, `#/r/<capability>/<capsule>` | S6 inline copy, hosted handoff or hosted return. Retired/summary-only is a resolution state here and on file import. | Render import and both seat exits before network. Read bounded capsule, replay exact edition, verify before enabling play/attach. Back returns to the previous local context. |
| `#/import` | S1/S6 import surface for replay, return, tree, scenario or pack. Preview kind and identity before staging. | Success → verified copy, attached return, admitted case or read-only summary. Failure retains all local histories. |
| `#/maker` | S7 browser or self-hosted Maker. | Entry takes no network action. Leave returns to the prior intact run or launcher. Page exit clears the volatile key. |

**Which records drive the controls.** The following bindings apply to the bundled seats and all admitted contributions. A presentation label or a convenient alias resolves to an existing target, verb and canonical arguments before issue.

| User intent | Authoritative input or read | What the UI can change |
|---|---|---|
| Start, continue or choose Daily | Exact admitted start tuple to `initRun`, or the persisted verified head | Seat/root selection and visible identity. New/replayed/practice starts retain their actual profile. |
| Inspect, change, wait, deliver, assign, diagnose or finish | Seat-authorized catalogue action or engine input to `applyAction`. Only a paid action or an explicit advance invokes the relevant `stepTick` intervals. | Act on the named branch/expected head with one request ID. Build the receipt, chart, path and alert from the returned projection. |
| Draft, reread, pin, navigate or preview | Visible evidence IDs, read flags, cost/authority preview and local UI state | Editing changes the draft/selection. Commit captures final structured fields and citations at the accepted boundary. |
| Inspect a grade, choose a boundary, fork or compare | `evaluateRun` reason refs, indexed cursor, `forkFromNode`, aligned diff query | Inspection reads the selected boundary. Fork allocates a new head. Only attributable, comparable values receive a signed difference. |
| Import, generate, save, share or benchmark | One `validateSolvability` gate for content, exact replay verifier for history, atomic store and separate optional adapters | Admission, durability, transport and cohort each have their own receipt. A local summary or uploaded replay cannot assign a verified grade. |

**Persistent context.** Global navigation contains BranchLab home, skip-to-task and the relevant local save status. An active header reads, for example, “East checkout · OpsArena · Seed 0 · Edition 1 / Playing Branch B · from Original, before decision 4 at 1:30.” The action area repeats the target branch when inspecting an ancestor. A separately named **Inspecting** row identifies the boundary kind, sequence, clock and last accepted input. Include a short stable local branch identifier when labels collide. Details expose seat, lineage and pinned revisions. In comparison, label both columns with branch names and designate the baseline. A browser tab title includes seat, branch and mode.

**Navigation guard.** At a saved boundary, travel or Back is free and restores the prior list position. Read, draft and inspect never run the clock. If a private draft would be lost, a write is pending or the tree lives only in memory, show the specific loss inline at in-app exit with Stay, Save/Export as available, and Leave. A replay export protects the accepted tree only. Explain when unsent draft text will be discarded. Register the browser’s native unload warning only during actual risk and after interaction where supported. Mobile tab termination can bypass it. Keep “Export replay” accessible while the tab is open. A new release becomes active on chosen reload. Returning to a run retains its pinned edition.

**Reflow contract, in CSS viewport pixels.** At ≥1280 (reference 1280 × 800), allow task and evidence alongside a secondary context area. At 1024–1279 keep task and evidence together, fold transcript/topology/details into one named secondary section. At 768–1023 permit one work area and one switchable evidence detail. Below 768 use one column in semantic reading order, one expanded task, list-first graph equivalent, inline status and action directly after its preview. At 360 and at 200% zoom on a 1280 viewport, maintain complete play, fork, export and file import without horizontal **page** scroll. Wrap long trace IDs and filenames, pair A/B values vertically under each measure, and keep labels/actions reachable when the software keyboard is open. The underlying task survives a resize, orientation change or zoom.

## 5. Screen-by-screen UX and structural wireframes

The bracketed zones below are landmarks or groups. Numbers give the reading and keyboard order, including when adjacent zones stack. State behavior applies equally to direct and in-app entry. Examples that reveal the solution belong in the design contract, the completed history or the QA fixture. Live screens display only what the seat may know.

### S1 · Zero-friction landing and connected-incident launcher

**Goal.** Choose a responsibility and do useful work immediately. **Attention anchor.** “Shoppers can’t finish checkout.” Place “One incident. You take one seat. A simulated colleague takes the other.” beneath the symptom.

~~~text
[1 East checkout incident / what has happened]
[2 Restore checkout · OpsArena]     [Update customers · TalkTrack]
[3 Continue on this device / last seat, seed, branch, time]
[4 Practice / new variation / Daily / contributed cases]
[5 Import or export files / offline edition / Scenario Maker]
~~~

**Entry and repeat use.** The two named seats are the entire flagship selector. Give each one sentence describing its job. Make the whole seat choice a direct link. A repeat visitor also sees “Resume Branch B · 1:30,” “New variation · OpsArena” and “Today’s outage · OpsArena” using their last seat when available. Each takes one activation. Keep a seat choice beside Daily for someone changing roles. A contributed case row is a one-click entry to its admitted revision. Surface the last-used case when present. “Replay Seed 0” and “New variation” have distinct outcomes. Use neutral seed numbers in blind play. Reveal fault family and early/late billing only in an authorized history or after explicit solution exposure.

**Daily and library.** Daily names UTC date, edition, seat, standard/guided or practice status and local first-attempt state. The same edition/day picks one of four connected starts across both seats. The bundle contains pool/processor × early/late billing, eight playable seat/start combinations. Automatic build discovery and local import populate the same library from admitted declarative JSON. Private imports stay private. Open a case’s objective, authorship, MIT notice or separately licensed material, tested seed/revisions and validation status. Deliberately opening solution-bearing witnesses marks known exposure before reading. Offer single-scenario and pack export with versions, notices and witnesses intact. Expose the contributor vocabulary, annotated example and failed-condition path through the library’s contribution details. A repository submission stays the contributor’s action.

**Local history.** Each row identifies seat, seed, edition, branch, last accepted clock and whether it can resume or open a debrief. “Make available offline” shows Ready only after all base assets pass checks. Offer the downloadable portable edition for a clean offline browser. A failed optional connection cannot delay local launch.

| State | What the visitor sees and can do |
|---|---|
| First visit | Symptom and two job verbs in reading order. New seat opens the actual incident. |
| Active/returning | Resume at exact saved cursor, launch another seed, open a contributed case or enter the dated Daily directly. |
| Loading | Render bundled entries independently of history/import indexing. “Reading saved runs” occupies only the history group. |
| Empty | “No runs saved on this device.” Start either seat or import. An empty contributed collection offers Import scenario. |
| Degraded/offline | Known offline or optional services unconfigured has local entry, Daily and portable import. Denied storage shows session-only status. |
| Error | Identify a missing revision, bad import or broken local generation. Offer the last intact head, matching file or clearly fresh launch. |

### S2 · OpsArena interactive war room

**Goal.** Restore East checkout under offered demand, establish what caused the failures and account for work left open. **Attention anchor.** “East checkout paged: 6 of the last 100 orders failed. Support sees Place order spinning. Find the limiting resource and show two clean windows.” Show one measured alert with the pager’s East sample, preceding 30 s, 14:00 UTC. A short briefing cue poses the paradox, “Health check green. Are East buyers getting through?” Keep the briefing cue beside the 6/100 observation in the same alert. “Green” here means the health endpoint responded. The exact archived `GET /ready 200`, trace IDs and captured time are acquired through the log probe. Briefing narrative supplies context only and creates no observation ID or citation.

~~~text
[1 Playing branch / incident time / save]
[2 Customer harm + source / affected path / single attributed lead]
[3 Investigate / target, cost, entry chips or editable terminal -> receipt]
[4 Current samples + topology / same timestamp / data and path list]
[5 Mitigate or wait / authority, scope, lag, effect / active change]
[6 Room / two recent messages / more history / verification and handoff]
~~~

**Opening interaction.** At entry, the pager owns the metric and Support owns the report of spinning buttons. A deployment receipt is an available lead. Three literal chips are `status checkout`, `inspect pressure` and `logs checkout`, each labeled **+30s**. All belong to the one investigation task. “Run status checkout · East · +30s” is the first primary action. A paid probe chip is already a visible, exact preview and needs one activation. Its typed equivalent uses the same target, preview, commit ID semantics and result. After receipt expand the sample and offer at most four contextual commands including the current revision filter. All legal actions remain available through the searchable catalogue.

**Clock and mini-terminal.** Show “0:00 incident time · holds while you read.” Before a paid probe, “Acquire next sample · 0:00 → 0:30.” On receipt, show issue, acquisition, sample time, scope, unit and remaining work. Old captures preserve their original timestamps. Reopen for 0s. Refresh charges the shown cost. Offer explicit wait by permitted tick count or next known boundary, label elapsed simulated cost and any known due contact it crosses. An interruptible wait can stop at a completed tick. A compulsory probe resumes until complete, including on a fork. Typing, inspecting already delivered records and changing panels are free. End/handoff opens verification with current service proof and open duties.

Normalize ASCII command case, surrounding whitespace and repeated token spaces. Offer a small client-side alias list (e.g., “checkout status” resolves to `status checkout`, “add servers” fills the preview for `scale checkout up`). Match only current catalogue IDs/targets. Prefix and bounded one-edit typo matches such as `statuz checkout` suggest the literal supported spelling. Show at most three, with target and cost. Require explicit selection to fill a corrected command. Ambiguous revision/target requires a choice. Never infer a revision, fabricate a reading or execute a suggested change. Keep up/down history local to the seat and mark a recalled out-of-date revision. Show a supported example and “Time used 0s” on rejection. Search `logs checkout errors` for the single 503 or use the six-line unfiltered archive. Preserve all six dated lines, full 107-character maximum and trace IDs with wrap/expansion.

**What the readings mean.** Select a flow/edge to inspect its aligned customer and resource rows or select a sample to identify the affected path in the map/list. Name offered originals, completed/failed originals, queue in orders, retry attempts per 30 s, raw waiters and dependent payment timeouts separately. Offer those measures in bounded views. A capped FIFO can read 130 on both branches despite worsening contention. On the seed-0 pre-scale fork at 1:00, waiting vs adding a worker gives **121 vs 146 raw waiters and 12 vs 14 payment timeouts at 2:00**. On seed 2 the same comparison gives **53 vs 98 completed originals**. The paid pressure sample distinguishes the bottlenecks before intervention. Include “Unknown” for missing values, the last sample time for stale values and dated text values for every trend. Keep up to 240 points per displayed series with the complete chronological data available.

**Mitigation deck.** Disclose one task at a time, grouped by resource/capacity, build, recommendations/retries or intake. Render admitted actions for this seat and revision, including scale up/down, compatible rollback or worker restore, bypass/resume recommendations, limit retries, shape/open checkout and restart pool. Name affected flow, target, issue cost, earliest effect, existing queued work, known feature/admission side effect and required evidence/authority. A missing prerequisite links to its check. Selecting or typing a change fills a preview. A distinct “Apply [change] to [target] · +30s” issues exactly once. An action may be unwise and still available. A previous row, key repeat or fuzzy suggestion cannot issue it. Explain busy/compulsory time or an authored next legal opportunity at its actual tick. Show cooldown only when the contract supplies one.

**Consequence chain.** Show “Accepted at [time]” → “Pending until [time]” → “Effective · [target/revision]” → fresh observed windows → verdict. Show pending even when a one-tick cost and first effect complete in the same worker batch, as a dated interval in history. In the scripted clean rollback, the first stage takes traffic at 2:00, further stages follow, and rows ending 3:30 and 4:00 meet proof. Customer queues and retries persist into drain. Two fresh consecutive, non-overlapping 30-second windows in the current epoch require positive offers/completions, failures strictly below 2%, the selected resource strictly below 80% and the authored service/integrity conditions. Exactly 80% fails. Display the actual predicate/units from the pinned edition. A new effective change invalidates current proof. A suppressed notice, idle resource, rejected demand or stale pre-change sample cannot certify service. If applicable, show “Checkout restored · recommendations off” with feature owner, next check and next contact. End impaired with the actual owned handoff or unresolved verdict.

**Room.** A teammate line has a speaker, audience where applicable, event time and reported/observed status. A measured alert has a source and affected flow. Join evidence by reference, including Support’s next-tick queue report, a worker-ready report or old-cohort rollout. Keep two compact messages with older count. Reactions follow the branch and preserve the reader’s anchor.

| State | What the operator sees and can do |
|---|---|
| First visit | One East sample, one investigation task, three paid chips. Reading the handover holds time. |
| Active | Probe, review a free cached result, inspect a path, issue a scoped change or wait and see the next dated receipt. |
| Loading | Distinguish “Loading war room,” “Acquiring [observation] · [cost]” and “Reading saved history.” Retain the last valid scope/time. |
| Empty | “Unknown · no sample for this window.” Show a retrieval action and cost where available. “No pending changes” requires a loaded projection. |
| Degraded/offline | Operate locally. A failure to save attaches the export action to the branch header. A cloud failure stays in its own feature. |
| Error | Parser, authority, stale-head and target failures give the reason, canonical alternative and last accepted time. A revision gap requests a full seat projection before enabling commits. |

### S3 · TalkTrack crisis-comms studio

**Goal.** Get a defensible update to its intended audience, keep a promise and secure an acknowledged handoff for what remains open. **Attention anchor.** “East buyers are reporting failed checkouts. Sales wants a time it can give customers. You own the next update. Payment records belong to Billing.” Lead with the Support handover for the customer audience and the pager’s dated 6/100 East sample. “Pin East report to draft” pins the eligible sample from the handover. The first action takes 0s and sends nothing.

~~~text
[1 Playing branch / time / next due contact, recipient and owner]
[2 Incoming / who said what / to whom / when / Pin to draft]
[3 Information Frontier / Confirmed / Unconfirmed leads / Open unknowns]
[4 Compose / one of six editable groups / supporting receipt]
[5 Outgoing preview / actual recipients / obligations / named Send]
[6 Delivered, acknowledged and open work / prior messages / verify or hand off]
~~~

**Incoming and due work.** Show promise kind, recipient, scope, due minute and remaining incident time. Before a personal promise exists, label the required contact cycle. At the inclusive deadline say “Due now · you can still send at 3:00.” It matures once when the boundary closes. An explicit finish also closes items due then. On the authored entry, the VP asks about widening scope at 0:30, Sales asks for a restoration time at 1:00, Engineering offers a comparison at 1:30, Support receives two complaints at 2:00, and the enterprise desk threatens to hold its batch at 2:30. Disclose each at receipt. The offer supports asking Engineering, a +30s inspection. A raw pool reading needs an actual responder relay.

**Information Frontier.** Group claims by scope and dimension. For each, show speaker/authority, observed time, received time, freshness and available/read/cited state. Use the engine’s read flag at delivery or at completion of the required acquisition. Pinning reuses a previously read reference in a local draft, with zero extra inspection rights. A confirmed claim needs a complete verified proof at its scope. Reported claims need a cited report and suspected claims need a supporting observation. Unknown is calibrated while the read frontier lacks complete proof. If the lead has already received proof, the same unknown becomes incomplete. A reported second pending line goes in **Unconfirmed leads** as a payment interpretation. The intake count itself can be **Confirmed**. Put regional reconciliation under **Open unknowns**, including named owner or “Unassigned” and next check/contact. Unknown is a legitimate outgoing certainty. Do not populate a missing claim with a hidden world value.

| Decision point on the default clean resolver path | Lead-facing behavior |
|---|---|
| By 3:00 deadline | Seeds 0/2 have Billing’s two-order match at 2:30. Seeds 1/3 have only the two reports until 3:30. Attach the eligible receipt or attribute the reports. Keep the region-wide question open on all starts. |
| 4:00, technical recovery | In the underlying run, the second qualifying window closes. The live lead sees “East checkout · awaiting engineering confirmation” from the absence of a current delivered certificate. It gives neither a promised arrival time nor an inferred all-clear. A legitimately requested and delivered certificate can change the frontier on a different history. |
| 4:30, engineering receipt | Now show “East checkout restored at 4:00 · confirmation received 4:30.” Display the certificate’s own sample/receipt fields and its covered physical window. The lead can cite it. “Two reviewed orders · one capture each at the cutoff” has its own Billing source. “Regional settlement · still under review” remains a separate open item. |
| 5:00 onward | The default tick-9 certificate remains current through tick 10 in the same epoch. At 5:30 label it historical and offer a fresh paid check. Acknowledged Billing owner, settlement sweep and next contact can support a responsible handoff with the regional result still open. |

**Structured composer.** Six independently editable groups bind to the canonical dispatch. (1) Recipients and origin, 1–8 selected audiences. (2) Impact and scope for the dispatch and each clause. (3) Cause/claim, certainty and read evidence per clause. (4) Status/workaround, including optional omissions. (5) Next contact or outcome promise with recipient, scope and due time adjacent. (6) Accountability with owner, next action, framing, assignment, reply-to and correction. Permit up to 8 clauses and 8 commitments. Remove/reorder by controls with keyboard equivalents. Keep optional private drafting text outside the structured fields. A liaison brief records its origin, approval, acknowledgement and actual delivery. Per-audience receipts determine coverage.

The open commitment editor labels the alternatives **“I’ll send an update by …”** and **“Checkout will be restored by …”**. Identify who controls each and whether an authorized estimate is present. Show the actual structured preview with recipients, claims/scopes, certainty, citations, owner and commitments. Changing a field invalidates the old preview for sending. The named “Send to [recipients]” action on the current preview issues the final fields. Deduplicate recipients and show an inline error for contradictory assertions at the same scope/dimension. A well-formed unsupported promise can be sent and judged with its issue-time evidence. A contact promise is kept by a useful, explicitly linked delivery to that recipient by the inclusive due boundary. Missing required fields or an invalid reference stays editable. Launch sends cost 0 ticks and deliver at declared delay zero. Separate send and delivery records even when times match. An assignment alone never fulfills public contact.

**Consequences and repair.** Let the user open a change in Sales pressure/trust, Support tickets/morale or executive confidence to see the event, audience and time. A fixed-by assurance can give immediate pressure relief, then miss while checkout is impaired. The Support briefing affects repeat inquiries without changing immediate database occupancy. For a miss, link the original promise → correct scope → request authorized owner → see acknowledgement → deliver replacement by due time. The old miss and rework remain in view. Either direct public delivery or an approved, acknowledged and actually delivered liaison update can meet cadence. A later engineering discovery cannot change the original send-time support.

| State | What the lead sees and can do |
|---|---|
| First visit | One scoped report, its audience and one pin. The next editable field appears immediately after pinning. |
| Active | Keep the promise/due summary in context while editing, reading or reviewing a scoped update. Resume at the same field after an interrupt. |
| Loading | Initial authorized frontier or pending paid request has an explicit stage. The last received claim retains its timestamp. |
| Empty | “No promise made yet” beside the actual cycle due. “No engineering confirmation received” beside available sources. Empty draft invites the first pin. |
| Degraded/offline | All people, receipts, deadlines and verdicts continue locally. Label unsaved private draft and replay export scope if persistence fails. |
| Error | A missing recipient, malformed citation or stale head keeps entered fields. Describe the missing field, focus its correction on request, and enable a new final preview. |

### S4 · Post-incident root-cause and accountability verification

**Goal.** Leave the next engineer or lead a defensible explanation, including what is still unknown. **Attention anchor.** The last service or audience outcome, followed by “What evidence would let the next person check your explanation?”

~~~text
[1 Branch, clock, service outcome / authority and open work]
[2 Incident note / path, trigger, mechanism, certainty]
[3 Evidence from this seat / what the cited observation distinguishes / next check]
[4 Review submitted explanation / submit / finish to postmortem]
~~~

**Micro-flow.** “Review and finish” freezes no extra time. Assemble one incident note from the affected path, competing trigger/mechanism, confidence and dated observations. Inspect the original event in context. Supply a discriminating next check, including for suspected/unknown cause. Ops can ask which two customer/resource rows support restoration. The lead can ask what Sales could repeat at the deadline and point to the public delivery, Billing acknowledgement and next contact. These are prompts into the same structured evidence/diagnosis and existing accountability records. They add no quiz points or extra required engine fields.

Select an eligible observation, identify what it supports and submit the canonical diagnosis at 0s. Show “Supported,” “Only this link is supported” where declared, or “Cause still unknown” with the missing link/check. Equivalent mechanism aliases resolve identically. The dated matched build and mechanism plus scoped impact can confirm a cause. A release timestamp by itself cannot. An honest unknown with an eligible next check can earn full inference credit while confirmed cause stays false. When time and authority permit, “Get observation · +30s” returns to the seat action and back with the new acquisition time. At the horizon keep the free submission/finish available. Never retrodate later verification into an earlier decision.

Show open work with acknowledged owner, next check and future contact, or “Unassigned” / “Unscheduled.” Present the observed physical condition and the actual seat outcome. A player may finish unresolved. Finish closes due items and takes the player to the debrief. Diagnosis and finish are separate journal inputs, even at the same minute.

| State | What the player sees and can do |
|---|---|
| First visit | Actual outcome, a plain-language prompt and evidence already available to this seat. |
| Active | Inspect a reference, compose or revise the note, or request a permitted new observation. |
| Loading | “Opening decision evidence” while replaying the selected boundary. Keep the incident identity and current draft visible. |
| Empty | Offer Unknown with a next check. Identify any missing scoped observation. Never prefill the answer from another branch. |
| Degraded/offline | Submit and finish locally. Session-only export remains reachable. |
| Error | Distinguish an invalid field/reference from an admissible but unsupported explanation. Correct the former in place. Record the latter with its actual verdict. |

### S5 · Four-axis postmortem and time-travel branch tree

**Goal.** Explain who benefited, who absorbed the cost and which decision changed the outcome. **Attention anchor.** “East checkout restored in 3:00 · recommendations still off” on the qualifying bypass history, or the actual unresolved condition, next check and contact on an impaired history.

~~~text
[1 Branch / seat outcome + physical outcome / assessment time and open work]
[2 Four independent axes -> decision, evidence then, reason and consequence]
[3 Tree or chronological list -> selected boundary / Fork & Replay From Here]
[4 Compare A and B -> common ancestor / changed decision / first changed signal]
[5 Practice and Daily comparison / try other seat at minute zero]
[6 Share selected moment or return fork / export card, report or replay]
~~~

**Scorecard.** Show **Service Recovery**, **Evidence & Diagnostic Discipline**, **Collateral Damage** and **Communication & Promise Integrity** as four independent rows. Each has the engine’s score (basis points as percent to two decimal places where assessed), result, numerator/denominator, applicable criteria and a reason link. Outcomes are Met, Partly met only when declared, Unmet, or Not assessed with the absent opportunity or authority named. Each criterion opens the actor, issue-time decision, eligible/read/cited facts then, timestamp, reason and dated consequence. Preserve unsupported claims even if a later discovery happens to agree. Display physical service restoration in the comms seat as context, with the personal Service Recovery axis marked Not assessed. A later support cost follows its attributable event. No combined grade or winner.

**Aligned comparison, seed 0.** In the following real counterfactual, A means bypass plus retry cap and B means compatible rollback. Start from their common prefix. Show the first changed decision at 1:00, then the first differing **role-visible signal returned by the engine** with its time. Avoid selecting a dramatic later failure as the first change.

| Metric through the shared 4:00 boundary | A · bypass + cap | B · compatible rollback | B minus A |
|---|---:|---:|---:|
| Time to restore checkout | 3:00 | 4:00 | 1:00 later |
| Distinct failed orders after onset | 0 | 21 | 21 more orders |
| Offers without recommendations | 500 | 0 | 500 fewer offers |
| Estimated lost contribution | $250 | $210 | $40 less |
| Service Recovery / Collateral Damage | 100.00% / 50.00% | 100.00% / 58.00% | 0 / +8 percentage points |

The table is the full reference fixture. Page the customer/feature measures and axis detail within the S5 viewport budget. These are two cost mechanisms. At $10 per failed original and $0.50 per offer without recommendations, preserving all orders costs $250 through 4:00. The faster branch already had $150 of exposure at 3:00. Use the common 4:00 horizon for the comparison. Feature owner and reopening check remain visible. On seed 1 the same unit price yields $252.50 vs $600. Expose the assumptions as scenario content, without a price-changing control. Show original offers, refusals, outstanding, repeat attempts, unique blast radius with unit, feature duration and kept/missed promises where relevant, paged by question.

**Fork from a moment.** Both DAG and chronological list consume the same ordered boundary records. The list supports every graph action, including all ticks, equal-time inputs, start, endpoint and returning to siblings. Focus a node to inspect its kind, clock, sequence, prior decisions, commitments, paid acquisitions and pending work. Choosing **before decision n** keeps the first n−1 inputs. A tick selection identifies the specific cursor after mandatory arrivals. Endpoint includes its last accepted input. If the endpoint is terminal, show its actual terminal affordances and the preceding replaceable decision. For an alternative choose “Fork & Replay From Here.” A pending paid probe keeps its remaining time. A new legal input during an interruptible wait replaces only the unused suffix.

A concrete label after a second fork is “Playing Branch C · Seed 0 · Edition 1 / from Original, before decision 4 · 1:30.” Below it show “Last accepted [decision]” and “Compare with [named branch].” Preserve Original and Branch B, let the player keep, rename and revisit either. Browsing is free. Fork creates a separate head. If reviewing an earlier moment, present Fork explicitly before any replacement. Reveal only boundary-authorized facts in node names, accessible names, summaries and previews.

**Response and diff.** Keep all selectable ticks and decision handles indexed before Ready. For a ready selection, activating fork must yield the correct new branch and **usable legal input in <16 ms**, including worker handoff, even if the branch is waiting on a compulsory operation (the legal inspection/resume affordance is immediately usable). Persist, draw the whole graph and verify cold data asynchronously. A cold import says “Preparing history” until its exact prefix verifies and the index is available. On a standard first Daily, warn about solution exposure before viewing an alternate future, including through keyboard navigation. Reading one’s own recorded past remains available. Label the common ancestor, first unequal decision or consumed wait, earliest affected seat-visible signal or “No different signal yet,” and the associated beneficiaries/costs. For equal prefixes say “Same decisions through [time].” Align cumulative totals to the shorter endpoint, show each full end and the uncovered interval separately. If either branch lacks verified restoration at that boundary, show individual outcomes without a numeric TTR difference. Detached or incompatible records get independent summaries.

**Practice and Daily.** Show single-run TTR or “Not restored,” and first delivered scoped update or “No delivered update.” Time to first update measures delivery even when message integrity is poor. The local comparable practice population with two restored runs at 2:00 and 4:00 and one unresolved reads “Mean time to restore 3:00 · 2 restored · 1 unresolved.” Expose the population. Private seat-specific **Responder** needs one qualifying outcome on a reviewed start. **Systems Investigator** also needs verified causes on two distinct reviewed seeds in that seat. Show what earned it and what remains. Repeating a seed cannot advance the distinct count. Offer “Take the TalkTrack seat on Seed 0 · fresh practice from 0:00,” and its Ops equivalent. Keep one-click new variation and local branch comparison available.

For Daily, local results appear first. Preview the exact structured replay/cohort and offer explicit anonymous submission for the unexposed standard first attempt. Opening a fork or future starts practice per the exposure ledger. A completed eligible result survives later exploration. Current and previous UTC-day submissions use the pinned tuple. The trusted service replays and deduplicates before inclusion. Public reads return aggregates. Cohort includes UTC day/edition, incident, scenario revision/content, seed, seat, entry profile, difficulty, engine/rules, generator and rubric. Display time unit, metric, UTC window, seat, count and unresolved count. At 29 **non-null verified values of that metric**, show “Community comparison needs 30 verified attempts · 29 available,” with personal diff or first-fork action. At 30 show cohort median and eligible player’s percentile, “as fast as or faster than X% of verified attempts,” ties included, against their reproduced time. Pair Ops TTR with median failed orders and feature-loss duration, TalkTrack first update with median kept and missed commitments, in the same population. Unresolved null TTR has its own count. Guests without a verified personal value can inspect the aggregates. Disconnect removes stale percentiles and offers local comparison immediately.

**Share and export.** From any integrity-checked decision, start, tick or endpoint, including an unresolved run, select the public prefix and inspect exactly what a recipient will get, including seed, versions, time/kind, public decisions, pending work and optional admitted custom pack. Allow a deliberately sealed later comparison. State “Anyone with this link or file can forward it.” Compact inline link up to 6,000 UTF-8 bytes or a replay file is local. Hosted publish is separate and explicit, with displayed expiry date (30 days). An oversized log offers its file intact. A return carries its common ancestor. Display “Return fork” on a recipient copy. Keep private notes, unsent fields, free prose, key, secrets, hidden state and raw topic outside card, link, public log and return. Preview actual custom scenario disclosures.

**Incident Postmortem Card.** Lead with scenario, seat and seed/edition. Follow with outcome and restoration/update time, unique blast and unit, one observed cost, and open work. Finish with replay identity and the created link or companion replay-file action. Choose first nonzero observable cost in order of feature loss, failed orders, missed promises, outstanding orders. Mark zero or unavailable honestly. Withhold cause, decisive inputs and later evidence by default. *Full report* includes ten content groups. Read outcomes for seat and service first, followed by assessment horizon, four independent axes, reason references and units, chronology, submitted diagnosis, customer/feature costs, billing scope, open owners/checks/contacts, and the selected equal-horizon diff. Card and report export as separate readable standalone artifacts offline with zero network requests. Replay JSON is the companion for interactive play.

| State | What the player sees and can do |
|---|---|
| First visit | Actual outcome, four axes and “Try a different decision.” The selected evidence link opens its pre-decision context. |
| Active | Browse, fork, compare, export, share or take the other seat on a new practice root. |
| Loading | Separate “Preparing history,” “Checking share” and “Checking community comparison.” Indexed local branches remain usable. |
| Empty | One branch → “Make a comparison branch.” No personal metric → named unavailable reason. No eligible cohort sample → known count or unavailable. |
| Degraded/offline | Compare locally, export both documents and replay. Keep quota/cloud state separate from scoring. |
| Error | Unrelated root or mismatched edition → detached history with no attributed delta. Unsupported hosted publish → file with intact prefix. |

### S6 · Shared fork landing and retired-edition reader

**Goal.** Understand exactly what a colleague handed over and change a decision in an owned copy. **Attention anchor.** “Original · before [decision n] at [time] · [seat]” or “Read-only postmortem · [reason].”

~~~text
[1 Sender’s boundary summary / seat, seed, edition / status]
[2 Known here / pending work / due contact / available evidence]
[3 Play a copy OR import matching edition/file OR clearly fresh start]
[4 Returned comparison / optional sealed future / local seat exits]
~~~

Open any transport through the same bounded reader. Label capsule data “Sender’s summary.” For playable data, resolve the exact release-manifest runner or byte-identical alias, admit included content, verify start, replay prefix and match the boundary. Only then offer **Play a copy**. A shared earlier decision contains no later clue, private note or write permission to the original. The guest receives a new branch ID and can return a continuation by link or file. The sender sees the existing original, verified ancestor, first changed input and first affected signal. Duplicate return → select the existing copy. Missing ancestry → offer detached history. “Reveal comparison” explains the exposure and records it before reading later events. On phones the summary, pending duty and primary action precede the event list.

A hosted private replay expires after **30 days**. Superseded majors must remain playable for **at least 180 days after public replacement**, with exact revisions supported inside the supported major. State separately whether the *record* and the *runner* are available. A valid capsule survives an expired log as a labeled summary. Show a completed public postmortem only when actually supplied. When the edition is retired, missing locally or incompatible, show the verified/available facts and open work from the inert reader with “Import matching file/edition” and **“Play on latest version (fresh start)”**. Name the target seat and start at 0:00, using the matching scenario/variation only if available. The new practice root starts with its own facts, obligations and grades.

| State | What the recipient sees and can do |
|---|---|
| First visit | Selected moment, role, seed/edition, author/source attribution as supplied and what can change on the copy. Zero login. |
| Active | Play verified copy, attach verified return or deliberately reveal an included comparison. |
| Loading | “Reading summary,” then “Verifying shared decisions” or “Preparing history.” Local exits and import remain present. |
| Empty | Missing summary/record → “Link missing or expired” where ambiguous, Import replay and fresh local seats. |
| Degraded/offline | Open inline/file with locally available exact edition. Hosted record unavailable → capsule, import, both local seats and manual retry. |
| Error/read-only | Name known corrupt record, denied access, unsupported revision or retired edition. Use only independently readable safe summary. Missing/corrupt capsule → local exits without invented results. |

### S7 · BYOK AI Scenario Maker and solvability gate

**Goal.** Turn a fictional topic into a locally checked playable case and portable original scenario. **Attention anchor.** Before entering a key, the user can identify the single destination and what will leave the browser.

~~~text
[1 Destination / model / session key lifetime / existing run]
[2 Fictional topic / selected provider and key / outgoing request review]
[3 Generate once -> response -> local checking stage and condition]
[4 Result / failed, inconclusive or admitted for this seed and revision]
[5 Edit and retry / Play a built-in seed / Play locally / MIT JSON export]
~~~

**Trust and action.** Use the same flow on the public and self-hosted app. Direct launch adapter is Google Gemini. Show `https://generativelanguage.googleapis.com`, selected supported model, fictional topic and format request. Copy reads “Your browser sends this topic and your key directly to [origin]. The provider uses your allowance. BranchLab keeps the key in memory until you clear it or leave the Maker.” Include the schema/model request and destination in the preview. Capture from a masked input and clear the input. Keep credentials out of URLs, persistence, caches, logs, export, telemetry, BranchLab and Supabase. Reject redirects and secret-bearing output. Opening the screen, selecting a model or entering a key sends nothing. No previous incident, free-form draft or notes accompany generation.

**One request, then local admission.** A distinct “Generate with [model]” submits once. Disable repeated submit while pending, allow cancel, ignore late replies. On response report the checks actually completed by the local worker. (1) read bounded strict scenario, allowed vocabulary, refs and authority, (2) reproduce no-action incident, (3) reproduce two materially distinct passing routes with timely evidence and ablation, (4) verify wrong turn and repair, (5) reproduce the pinned replay outcomes and issue receipt for tested seed/revisions. Display stage and current condition, with completed/pending marks from observed work only. On a slow check show the current stage without estimating percentage or fabricating progress. Conceal witness solutions in ordinary play. Multiple variants require individually tested or prevalidated membership. Build/import/generated/capped-provider candidates use the identical gate.

**Admission result.** “Playable locally · Seed [n] · [revision]” enables one-click **Play locally** for the exact private unranked instance. Offer **Export scenario** with creator-confirmed authorship, original MIT notice, revision, seed and reference plays, including any separate material notices. Import on a clean installation validates without calling a provider. Review is a separate step before any public Daily admission. A separately configured future capped adapter uses the same destination review, single submit, error recovery and gate. Public v1 has no shared-key service.

| State | What the maker sees and can do |
|---|---|
| First visit | Key privacy, destination, fictional topic and “Play a built-in seed.” Prior run remains accessible. |
| Active | Edit topic/model or clear key. Review, generate, inspect the actual local stage and play/export after admission. |
| Loading | Distinct “Generating with [provider]” and “Checking playability on this device,” with Cancel and immediate access to local play. |
| Empty | Missing topic/key names the required input. Built-in play and existing admitted cases are available. |
| Degraded/offline | Known offline provider → local seeds and validated file import. A received draft can be checked locally. Failed persistence → export admitted JSON. |
| Error | Report denied key, allowance, user cancellation, 20-second timeout or ambiguous “Provider unreachable or browser access blocked.” Gate errors identify item/path, unmet condition and next edit. A five-second interactive watchdog yields “Playability could not be verified.” Keep the topic editable, allow deliberate retry or built-in play. |

## 6. End-to-end edge-case and error-recovery matrix

| Condition and detection | Exact recovery flow | What remains true |
|---|---|---|
| Unknown, ambiguous or messy terminal input | Normalize harmless entry differences. For `statuz checkout` show “Did you mean status checkout · +30s?” Choose to fill, then issue. Offer command catalogue and a valid example. For an ambiguous target require a scoped selection. | Unsupported execution uses 0s, has no service effect and leaves editable text. |
| Misclick, double activation, stale target or concurrent tab | Select previews only. Separate Apply/Send. Reuse the request identity for a duplicate, show original receipt. On stale head show current branch, time and proposed action, then reload or fork from its original boundary. | One decision, charge and obligation at most. A corrected retry uses its own valid current head. An intended wrong turn remains available for repair. |
| Paid probe crosses a due date or an action would exceed horizon | Before issue list cost, inclusive deadline and next legal opportunity. Past-horizon attempt explains remaining time. At H offer permitted zero-time review/diagnosis/finalization and records of deliveries already in flight. | At the action limit reserve diagnosis and finish. At most 4,096 accepted decisions. A mid-probe fork retains spent and compulsory time. |
| Missed contact/unsupported restoration ETA | Name kind, recipient, due instant and recorded miss. Link correction to original event, correct scope, request owner, show acknowledgment, deliver revised commitment at due time. | One miss on closure. Earlier support and issue-time verdict stand. |
| Missing, stale or superseded sample | “Unknown · no sample,” “Sample from [time]” or “New change requires fresh windows.” Offer the legal refresh at its declared cost, or use dated evidence for a historical claim. | Missing values do not become zero. Recovery requires its current proof. |
| Supabase absent, known offline/paused, quota, denied or silent | Identify the specific share or benchmark capability. Local alternatives appear at entry. Enforce 4 s end-to-end per request, fallback visibly within 5 s. Name a pause only if reported. Honor Retry-After, at least 60 s for quota. After transport failure open the circuit for 60 s, doubling to 10 min max. Allow manual retry when eligible. | No auto-publish, submit or AI call after reconnect. Use idempotent identity for an indeterminate publish. Export replay, personal diff or first fork works throughout. |
| Hosted link expired, missing, unauthorized or too large | Show safe capsule when available and name what is known. For oversized publish, offer the full file. For retrieval failure offer matching file and fresh local seats. | Inline/file payloads have no hosted TTL. Preserve entire history and current local run. |
| IndexedDB denied, quota or interrupted transaction | At first failed write show **“Session only · export before closing”** and **Export replay**. Full tree stays in memory. Under pressure offer export-before-delete and retry. After restart show last intact generation with its time, import or fresh entry. Cleared storage opens the normal empty launcher. | “Saved on device” requires atomic transaction completion. No half-action, silent deletion of sole history or promise of saving an unsent draft in a replay. |
| Corrupt/unknown replay or messy paste | Accept file picker, equivalent text paste or drop. Trim surrounding whitespace/wrappers from a whole BranchLab link, recognize supported fragments and preview host/base when relevant. Ignore filename case/extension for kind detection. Reject unknown schemes, ambiguous fragments, bad escapes or extra data. Bound decoding and verify exact canonical bytes, digest chain, ancestry and edition before atomic attach. Different-content same-revision scenario → identify conflict, retain installed one, request correctly revised file. | Never “repair” a hash, rewrite canonical content, fetch an arbitrary origin or replace a valid run. A valid duplicate selects the existing item. |
| Offline first use or partial cache update | Portable edition already delivered → open directly or on disconnected local host. Prepared cache → open last complete edition. Interrupted preparation → keep prior edition, offer retry or portable download when reachable. | An empty device needs a delivered edition. Local play, Daily, verification, forks and both exports have no service dependency. |
| BYOK denied key / 429 / CORS or network / timeout | 401/403 → re-enter authorized key. 429 → show allowance/limit and eligible manual retry. Known offline → say so. Indistinguishable transport/CORS → “Provider unreachable or browser access blocked.” At 20 s end request. Cancel discards late replies. | Retain editable topic in open session and “Play a built-in seed.” No automatic retry, fallback provider or duplicated charge from a repeated click. |
| Invalid scenario or failed/inconclusive proof | Show item/path, seed, seat and stage. Identify the concrete failure, such as late evidence, an unauthorized required act, routes that differ only in wording, all orders refused, or a repair that cannot reach its outcome. A budget stop gets “Playability could not be verified.” Edit topic and explicitly regenerate, or correct a local file and reimport. | Play/export-as-admitted is available only after a pass. An existing run is untouched. |
| Small laptop, phone, zoom, assistive reading | Apply §4 breakpoints without losing draft, selected node or reading position. Use list/path/value alternatives, wrap IDs and put the decision next to its preview. New arrivals increment an accessible count. | No hover, pan, pinch, dragging or page-wide sideways scroll required to finish either seat or accept a fork. |

## 7. Accessibility semantics, keyboard ergonomics and operational microcopy

### Landmarks, focus and speech

Use a named header, navigation, one main heading and main region, with named sections for incident evidence, current task, incident history and outcomes. Offer skip links to current task, terminal/composer, evidence and timeline as relevant. Use real links for navigation, buttons for actions, labels and fieldsets for grouped choices, disclosure controls with their expanded state, and semantic tables with captions and header cells for measures. Each form error names the field and its correction and is programmatically associated with that input. A graph can be skipped in one step. If a secondary dialog is used for explicit publication or actual data loss, label it, contain focus while open and restore the invoker on close. Use inline review for ordinary changes. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

On user-initiated route changes, update the document title and focus the new main heading, or the immediately usable task control after an explicit fork. On history Back, restore the invoker/selected row. If a removed clause held focus, move to the next clause or Add clause. If a receipt changes eligibility, keep focus on the originating control or its persistent group heading. Programmatically disabled controls have a nearby readable reason, missing prerequisite and path to that check. Keep focus visible, unobscured by headers or the software keyboard. Interrupts, new samples and the arrival of an async result never seize it.

| Context | Keys / equivalent controls | Result |
|---|---|---|
| Everywhere | Tab / Shift+Tab traverse, Enter follows links or activates buttons, Space activates a focused button/checkbox. Escape closes the current popup/preview and restores its trigger. First Tab exposes named skip links. | Native text editing, browser shortcuts and assistive-tech commands retain precedence. No global single-letter or Enter-to-end shortcut. |
| Terminal focus and history | Activate “Go to terminal” skip link to focus the named input. Up/Down with popup closed traverse local command history, preserving the unsent buffer on return. With suggestions open they navigate suggestions. Escape closes suggestions. | Editable combobox announces selection and count. Enter on a suggestion fills the input. Enter on an exact probe submits its displayed cost. Enter on a change opens/reviews the preview. Only the separate Apply button issues a change. Tab always exits the input. [WAI-ARIA combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) |
| Chips and action decks | Group cockpit chips in a named toolbar with one tab stop. Left/Right move across items, Home/End reach the extremes, and Enter/Space activates the focused labeled chip. Elsewhere a small deck of separate action buttons follows native Tab order. | Selecting a probe chip runs its exact visible preview. Correction chips only fill. Choosing a mitigation or scope stages it. Source detail and final Apply remain separate tab stops. |
| Composer and verification | Tab between groups/fields. Native selector arrows, Space/Enter to select. “Pin,” “Remove,” “Move earlier/later” and “Attach receipt” are buttons. Enter inside text edits or accepts the focused suggestion. Tab to Review/Send, then Enter/Space on the named final button. Same rule for Submit diagnosis and Finish. | Preview keeps current fields and cites. Unintended form submit is suppressed. Invalid submit offers focus to the first erroneous field and an error summary. |
| Tree and chronological list | Tree is one tab stop with roving focus. Up/Down previous/next visible node. Right expands or enters first child. Left collapses or goes to parent. Home/End first/last visible. Enter selects/inspects the boundary. Tab to separate Fork, Compare or Share. In the list Tab to an entry or use native list controls, then the same actions. | Expose branch, level, position, expanded state, selection, kind, time and sequence. Focus can read the node’s accessible label. Selecting the node updates its evidence pane. Neither action moves the playing head. Shared prefixes shown more than once have an explicit parent path. No fork on arrow or drag. [WAI-ARIA tree view](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/) |
| Transcript, charts, export | “New messages (n)” jumps to the first unread on explicit activation. “View data” and “Read affected path” enter a timestamped table/ordered dependency list. Tab to Export, preview, activate format or direct Download. | Replaying, toggling a view, saving a file or returning from details preserves stable row selection and reading position. |

**Live announcements.** Clocks, chart points, countdown ticks and repeated logs use `aria-live="off"` or ordinary readable text. Offer a labeled “Incident time” and on-demand transcript. Use a single polite, atomic status region per active workspace for one actionable summary after a commit, a stage change, a newly due item or an unread batch. Coalesce multiple same-boundary updates in logical order. For example, “Sample received at 1:30. One contact due now.” Mark a new item only once per boundary/record. Retain details in the transcript. An assertive alert is reserved for an immediate risk of losing unsaved work or a blocking failure of the current explicit action requiring immediate attention. Announce the first failed write once, then leave the persistent warning in place. A missed simulated promise normally gets a polite summary because time holds. A focused form error uses associated descriptions or one alert, avoiding duplicate speech.

**Non-color contract.** Always give each state a short text label and accessible name. A redundant symbol must have a label or be hidden as decorative if its adjacent text conveys the meaning. Measured alert vs teammate report includes source, unknown vs stale includes sample timestamp, pending vs effective vs verified includes the observed transition. Selection, active branch, focused control and comparison baseline have distinct textual/programmatic identities. Every chart exposes measure, unit, denominator if applicable, window, latest sample time, textual value and navigable history. Each topology edge is available as source → relation → target with state and time. A reduced-motion preference suppresses animated transitions while preserving the same order, statuses, action availability and final state.

### Operational microcopy

Use a person, verb and scoped object. State what is known now and name the smallest useful next action. Identify a quoted promise’s owner and recipient. Keep the original source wording in evidence and use neutral labels around it. Time cost is always in simulated units. Use plain language before a technical identifier. Distinguish an estimate from a measured loss and a request from an acknowledgement.

| Moment | Wording template or example |
|---|---|
| First action | “Run status checkout · East · +30s.” “Pin East report to draft · 0s.” |
| Missing/freshness | “Unknown · no checkout sample for this window.” “Sampled at 1:00. Inspect pressure for a current reading · +30s.” |
| Change and proof | “Rollback accepted at 1:30. First stage effective at 2:00.” “Old orders are still waiting. 1 of 2 qualifying windows.” Use each clause only when its receipt exists. |
| Promise | “Next update to Sales due at 3:00 · 0:30 left.” “Restoration promised by 3:00 · no authorized estimate received.” |
| Lag and scope | “Awaiting engineering confirmation.” After receipt, “East checkout restored at 4:00 · received 4:30.” “Billing verified two orders. Regional settlement remains open.” |
| Ownership and repair | “Billing review requested · awaiting Hana’s acknowledgement.” “Sales promise missed at 3:00. Link a correction.” “Next contact · Unscheduled.” |
| Branch | “Inspecting Original · before decision 4 at 1:30.” “Playing Branch C · same seed and history through 1:30.” |
| Degraded operation | “Session only · export before closing.” “Community comparison unavailable. Compare my branches.” “Link missing or expired. Import replay.” |
| Maker | “Checking whether both routes work on Seed [n].” “The required billing receipt arrives after the last reachable update. Edit topic or play a built-in seed.” |

## 8. Design-review self-critique and tagged handoff contracts

### Plan-design-review audit

The named local review file was absent. This plan review followed a first-use walkthrough, a wrong-action walkthrough, a keyboard-only walkthrough, a degraded-state walkthrough and an acceptance-criterion trace. Norman’s questions at each boundary were “Can I tell what I may do?”, “Can I see what happened?” and “Can I explain why?” The resulting corrections are part of the screen contracts.

| Screen | Friction found in review | Correction in §§4–7 and observable outcome |
|---|---|---|
| S1 | A seat picker after a scenario picker would consume two of the first fifteen seconds’ decisions. | Put both job verbs on the incident itself. Daily and reviewed/contributed entries have their own direct paths. |
| S2 | An opening readiness log would disclose purchased evidence. A full FIFO could also conceal the effect of adding a worker. | Keep the paradox in the briefing and timestamped archive behind a paid probe. Pair raw waiters or completed originals with the capped backlog at the same tick. |
| S3 | A generic “resolved” state could speak for Engineering or Billing. Selecting “ETA” obscures who owes what. | Show receipt-specific scopes, due kind and owner. Live lead sees the service fact only upon receipt. Regional settlement retains its own open record. |
| S4 | “Choose the root cause” invites lucky guesses and penalizes a responsible handoff. | Accept a scoped unknown plus discriminating next check. Show the verified-cause flag separately from evidence quality and recovery. |
| S5 | A fast preview might pass a weak fork test. Comparing branch endpoints directly would penalize longer observation. | Require an immediately usable indexed fork, explicit before-decision semantics and shorter-horizon comparison with both full endpoints labelled. |
| S6 | “Play again” after a broken link could impersonate a recovered branch. A shared summary could sound independently verified. | Keep source/verification status explicit, name the actual missing component and spell out “Play on latest version (fresh start).” |
| S7 | “Generate” can conflate sending a paid request, approving the output and publishing it. | One named destination, one explicit request, one local admission receipt and independent authorship/export. Browser-denied transport has an honest ambiguous error. |

### Binary acceptance trace · all 46 Run 2 criteria

Each row identifies a build observation. The applicable PRD criterion must pass in full. Engine, infrastructure and practitioner trials require implementation evidence even when the UX is fully specified.

| AC | Where | Observation required for acceptance |
|---|---|---|
| AC-01 | S1–5 | Exactly two flagship entries. Complete each direct seat alone through objective, verification and debrief, with zero login, key or prior completion. |
| AC-02 | S2/S3 | Same injected actor history gives same East, clock, impact and pending changes. Raw pool is Ops-only until relay. Delivered Support brief changes rework while immediate pool occupancy matches the unbriefed branch. |
| AC-03 | §§3–5 | Replay identical pinned seat/start/revisions/ordered inputs in fresh browsers, with different real think times. At every decision match time, visible facts, queue, pending work, people, duties and four grades. |
| AC-04 | S1–3 | Offline play all four seeds in both seats. Probe distinguishes compute/pool before scale. Compare scale to wait on each seed. Test timely/late two-case proof at the inclusive billing deadline and repeat the same seed. |
| AC-05 | S1/S2/S4/S5 | Outside contributor adds only the fictional partner-key case to a test copy. Automatic discovery, both containment routes, verification, fork, diff and report work through existing controls. Reproduce original flagships. |
| AC-06 | S1/S7 | Build, import, snapshot and generation use one gate. Reject broken reference, executable field and cosmetic duplicate route with item/condition. A pass records exact tested seed/revisions, baseline and two distinct passing witnesses. |
| AC-07 | S1/S7 | Check MIT/attribution on original code, both cases and exports. Round-trip one file and two-case pack on a clean install. Match identity, seeds, versions, outcomes and notice. Reject conflicting same-revision bytes. |
| AC-08 | S2/S3, §6 | Read/hold/draft for free. A displayed paid action charges once. Repeat an accepted request and issue a stale request. Show receipt or current head, with one original effect/commitment. Resume last accepted decision. |
| AC-09 | S2 | At matched timestamp inspect customer chart, queue/retry, affected path, payment impact, measured alarm and attributed Support notice. Show units/sample time or Unknown. |
| AC-10 | S2, §7 | Typed status/pressure probes and matching chips yield identical targets, costs, timestamps and results. History/completion work. Invalid input yields supported example with zero time/service effect. |
| AC-11 | S2/S5 | Reopen twice free, charge +30s for a new pool sample during live work. No early raw sample. Fork twice before scale. At declared comparison tick waiters and payment timeouts exceed wait on pool start. |
| AC-12 | S2/S5 | Loaded queue, compatible rollback, pending interval, effective staged revision with old work, two later drain readings. Mid-lag fork retains the pending change and queue. |
| AC-13 | S2/S4/S5 | Preserve-feature and degradation policies both pass on exactly two fresh qualifying windows. Faster recovery incurs feature loss. Later diagnosis leaves early containment process credit intact. |
| AC-14 | S2/S4 | Reject false closure from stale readings, suppression or all-refused traffic. A different supported qualifying action order can pass. Owned impaired handoff shows open work and null TTR. |
| AC-15 | S3 | Edit all structured fields independently. Reorder/remove clauses, preview, revise and send. Match only final fields to actual recipients/obligations. Complete without picking a canned response sentence. |
| AC-16 | S3 | Billing and VP interrupts carry source/time/audience. Keep unverified billing unsupported and pending assignment open. Replay promise miss and Support briefing, tracing Sales trust/pressure, demand and morale changes to their triggering events. |
| AC-17 | S3/S4 | Unknown-cause public update and targeted outreach with acknowledged liaison delivery both earn applicable communication marks with duties covered. Technical counterpart trajectory carries no personal deduction. |
| AC-18 | S3/S5 | At identical evidence and due time commit contact vs restoration. Timely update can be kept under impairment. Only unsupported outcome assurance brings initial relief, one miss, trust loss and extra Support demand at expiry. |
| AC-19 | S3/S5 | Link correction to original, correct scope, arrange owner/acknowledgement and deliver the replacement when due. The miss and original cost remain independently inspectable. |
| AC-20 | S3/S5 | Same visible facts/structured claim with different hidden causes gives the same issue-time grade/explanation. Change wording, order or tone of presentation while holding structured facts/framing fixed. All four axes agree. |
| AC-21 | S4 | Supported trigger/mechanism plus eligible observation confirms cause. Timestamp-only guess and calibrated unknown finish with remaining evidence needs. Equivalent canonical explanation maps equally. Recovery stands. |
| AC-22 | S4/S5 | Every assessed criterion links to timed input, decision-time frontier, reason and consequence. Every N/A gives absent opportunity/authority. Vary hidden cause for identical early containment, then only the sent claim on fixed physical trajectory. Verify independence. |
| AC-23 | S5 | Both seats, every decision, root, endpoint and equal-time sequence. Replace selected input with exact prefix, prior knowledge, obligations, pending effects and future RNG schedule. All original histories/results survive. |
| AC-24 | S5 | For both Ops and promise pairs in graph and list, identify the ancestor, changed input, first affected signal and applicable aligned time/people/feature/promise costs. Label uncovered tail and withhold causal deltas for incompatible or unrelated starts. |
| AC-25 | S5 | Disable all optional services, export and open standalone card and report offline. Check all named fields, cause/decisive-action spoiler boundaries, companion replay, full explanations/open work/chosen diff and zero export requests. |
| AC-26 | S5 | Restored 2:00/4:00 + unresolved → 3:00 across two restored, one unresolved. Blast radius has unit. Check first qualifying milestone, repeat verified seed, then second distinct verified reviewed seed in same seat before higher rank. |
| AC-27 | S1–5, §6 | Empty store on reachable static site with Supabase paused, refused at quota or unreachable. Repeat both complete seats, another seed, verify/fork/compare/export using disconnected supplied portable and prepared offline editions. |
| AC-28 | §§4, 6 | Restore exact clock/node of saved fork and pending work. Denial at launch and quota mid-run each show first-write warning/export. Finish, fork and export in memory, import exact history and obligations in writable browser. |
| AC-29 | §§4, 6 | Interrupt a save, clear storage, corrupt and mismatch a replay. Offer last intact head when present, compatible import and fresh seat. Verify atomic recovery, intact neighboring branches and restoration after a clear using file. |
| AC-30 | S5/S6 | Share boundary with pending effect and obligation. Fresh guest changes only their copy, returns fork, sender sees exact ancestor and divergence. Reimport once more with no duplicate. Repeat the entire round trip offline by file. |
| AC-31 | S5/S6, §6 | Exercise missing/expired, corrupt, unsupported, quota and silent requests. Reason, import/local seats or publish-export are present. Silent share/benchmark falls back within five seconds. Existing run survives. |
| AC-32 | S1/S5 | Two time zones, same UTC date/edition/seat → same seed and rules. Cross midnight in play. New entry takes the new date. Vary each cohort identity field and exclude mismatches. |
| AC-33 | S5 | Zero uploads before opt-in. Submit eligible first result twice, then fork, guided, exposed retry, unsupported and inflated result. Include exactly one independently reproduced eligible result. Public view contains aggregate data only. |
| AC-34 | S5 | 29 eligible metric values → count + local diff. 30 → metric, eligible personal percentile, median, count, UTC window, seat, unresolved and companion measure. Null TTR excluded. Disconnect at both counts → local fallback. |
| AC-35 | §4, S1/S6 | Renamed free GitHub Pages project with no optional service. Paste/reload both seat and fork entries. Reach local import/seat exits from fork. Download portable edition and complete the disconnected drill. |
| AC-36 | S5/S6/S7 | Place distinctive text in notes, private draft, topic and key. Inspect share, return, link and card for absence. Deny access to unshared guest run and original writes. Sealed future requires deliberate reveal. |
| AC-37 | S7 | Browser and self-hosted Maker show destination and outgoing topic, send once on explicit submit and check locally. Two flagships and four variations remain available without key or shared allowance. |
| AC-38 | S7, §6 | Inspect disposable-key lifetime, request origin, persistence, logs, exports, BranchLab/Supabase traffic and fresh session. Exercise denied key, 429, provider offline/blocked and timeout. Manual retry and local seeds preserve run. |
| AC-39 | S7 | Block unreachable clue, forbidden act, cosmetic routes, false success by shedding demand and inconclusive budget. Valid exact instance proves no-action loss, timely distinct routes, repair and matching replay. |
| AC-40 | S7 | Play and complete validated generated instance locally, confirm original authorship and export MIT JSON. On clean install without AI, reproduce same seed/revision, two passing witnesses and grades. Private, unranked practice. |
| AC-41 | S7 | Substitute capped stand-in in a test copy. Valid response passes same gate, invalid blocked, exhausted allowance offers local seeds. Unchanged seat/core/format/grading. Default public build makes zero proxy calls. |
| AC-42 | S1–3 | Observe three first-time solo engineers per seat. At least two per seat enter with one activation and commit the first probe or pin within 15 s of first visible landing content, unassisted. Record real time and first action. |
| AC-43 | S1–3 | With seat chosen by second 3, log symptom by 3, path or report/audience by 6, attributed lead by 10, action by 15. One initial task/evidence view/expanded alert maximum. Second probe/field accessible after first action. |
| AC-44 | §§4–7 | Keyboard-only full journey in both seats including pin, send/probe, verify, fork, diff and export. Visible focus and retained transcript position during interrupts. List mirrors every graph action. |
| AC-45 | §§4, 7 | At 360 px and at 200% zoom on a 1280 px viewport, reach the task/primary action without horizontal page scroll. Monochrome states are named, screen reader reads chart/path, reduced motion preserves information. |
| AC-46 | S2–5, §7 | Loading, Unknown, stale, quota failure and verified recovery each name their state. Charts include measure/unit/window/sample time. Distinguish reports from measured alarms. Unresolved work names check, owner and next contact or explicit missing values. |

**Frozen-decision check.** DEC-01/03 use direct, independent solo seats on the shared incident. DEC-02/07 bind exactly two shipped seat cases, generic one-file admission, attribution and portable MIT content. DEC-04 binds shared decision boundaries and returned copies. DEC-05 binds verified optional comparison. DEC-06 binds direct BYOK and local admission. Risk 1 is exercised by opposite scale outcomes and lag, Risk 2 by role-filtered issue-time evidence and independent grades, Risk 3 by the disconnected and denied-storage round trips.

### [CONTRACT -> RUN 6B: UI VISUAL DESIGN & MOTION]

**Semantic vocabulary for presentation.** These names describe projections, controls or transport states. They create no new engine states. Render labels and accessible names for each meaningful distinction. Multiple dimensions can apply at once, such as restored checkout, open billing and an unsaved local branch.

| Dimension | States requiring distinguishable encoding |
|---|---|
| Shell and interaction | first-visit, returning, active, loading, empty, degraded/offline, error, focused, selected, expanded/collapsed, available, disabled-with-reason, editing, preview, committing, accepted, rejected, duplicate-receipt, stale-head, cancelled. |
| Time and service | holding-for-input, explicit-wait, acquiring, compulsory-busy, measured-alert, reported-alert, possible-side-effect, active-lag/pending, effective, draining, cooldown-until (only when supplied), qualifying-window, verified-recovery, lost-current-proof, feature-off, contained/handoff, unresolved, ended. |
| Evidence and attribution | no-sample/unknown, observed-zero, fresh, stale/historical, confirmed-evidence, unverified-lead, open-unknown, offered, delivered/available, read, pinned-in-draft, cited-at-decision, unsupported-at-issue, actor-authorized, missing-authority, scope-limited, peer-report, measured-source, counterpart-context. |
| People and commitments | private-draft, sent, delivered-to-recipient, delegated, pending-acknowledgement, acknowledged-owner, due-later, due-now-inclusive, overdue, kept-promise, broken-promise, correction-linked, renegotiated, repaired, unassigned, unscheduled, verified-close, responsible-handoff. |
| Verification and grade | cause-confirmed, cause-suspected, cause-unknown, partial-link, missing-proof, Met, Partly met, Unmet, Not assessed, restored-with-TTR, not-restored/no-TTR, no-delivered-update, open-work. |
| Branch and comparison | original, active-branch, inspected-boundary, predecision, tick-cursor, endpoint, forked-branch, returned-copy, detached-history, common-prefix, divergence, no-changed-signal, uncovered-interval, preparing-history, ready-to-play, sealed, revealed, read-only-summary, retired-edition, fresh-start. |
| Save, edition, transport | accepted-in-memory, saving, saved-on-device, session-only, space-warning/quota, interrupted, last-intact, offline-preparing, offline-ready, incompatible, corrupt, matching-file-needed, missing-or-expired, access-denied, service-unconfigured/offline/unavailable/known-paused, pending, limit-reached, retry-eligible, published-with-expiry, inline/file-ready. |
| Practice and community | daily-first-attempt, resumed-original, practice-only, solution-exposed, unreviewed/reviewed, submission-preview, opted-in, verifying, verified, already-submitted, ineligible, insufficient-metric-sample, comparable, community-unavailable, rank-earned, rank-condition-open. |
| Maker and admission | no-key, destination-reviewed, generating, checking-local-stage, invalid-credential, allowance-exhausted, provider-blocked-or-unreachable, timed-out, failed-condition, budget-inconclusive, admitted-exact-instance, private-unranked, authorship-confirmed, export-ready. |

**Frequency, space and emphasis.** The complete tier lookup is the master table in §3. T1 covers reading, selection, editing, probing and routine receipts (10–50×). T2 covers deliberate changes, dispatch, repair, fork, comparison controls and recovery (2–5×). T3 covers entry, diagnosis submission/completion, first debrief/diff, explicit sharing, publication and case admission (1×). Arrival at the first diff is a milestone. Selecting each subsequent node is T1 and making a playable fork is T2. Never let treatment of a milestone delay the next usable input. Respect the screen caps in §3 and 1280 / 1024 / 768 breakpoints and 360 px floor in §4, plus zoom, target and reading-order constraints. Craft emphasis belongs at the moment a player can trace one changed decision to its cost, when the verified receipt finally supports a customer statement, and when a peer’s returned fork explains a different outcome. Routine sampling, clock updates, composing and transcripts must stay calm, legible and interruptible. Run 6B owns the presentation choices.

### [CONTRACT -> RUN 7: BUILD PLAN]

| Gate | Method and pass evidence |
|---|---|
| First-use comprehension | Run AC-42/43 with the locally available edition and six first-time engineers, three per seat. Record time from landing, seat activation, first action and what each person thinks it costs. Ask after the task who owns the next update. Preserve failures and timings for review. |
| Simulation parity and release content | Replay all 56 Run 5 traces twice, compare digests and dated projections against the authored checks. Include branch-at-tick-2 scale vs wait at tick 4 on all four starts, early/late billing at tick 6, strict thresholds, the direct/liaison paths, wrong turn and repair, and Run 5 ablations. Pair this with independent responder/comms practitioner playthroughs and the outside-contributor one-file trial. |
| Clock, evidence and lag | Hold for a real minute, expand evidence, draft and navigate. Assert unchanged incident clock/state. Commit +30s once, including a double-submit trial. At 4:00 on the default resolver verify no certificate in the lead’s DOM, accessibility tree, preview or node label. At 4:30 show receipt, physical time and regional unknown. Test alternate receipt history, expiry and new epoch. |
| Forgiving inputs | Table-drive case, whitespace, alias, near miss, ambiguous target, stale history, unknown command and exact typed/chip parity. Check target/cost/result/time. Test wrapped links and misnamed files, tampered or over-limit envelopes and conflicting revisions. Staging failure leaves all saved heads intact. |
| Four-axis fairness and diff | Repeat hidden-cause/wording swaps, elapsed-horizon mismatch, unrelated roots, identical prefixes, no TTR and current proof after relapse. Assert the 0 orders/$250 vs 21/$210 comparison at 4:00, separate owner/feature cost, and both score labels and reasons. |
| Fork and frame latency | On 1280 × 800, 60 Hz desktop Chromium with 4× CPU throttle, measure input start through worker handoff, correct branch/clock/projection and usable input for every indexed tick/node including same-time and busy boundaries. Record p95 **and worst observed <16 ms**. Measure cold fetch/verify/index separately. Over 60 s of reference interaction target 60 fps, p95 main-thread work ≤10 ms, p95 frame interval ≤17 ms, no interaction task >50 ms. Instrument useful local feedback <400 ms for each control family. |
| Keyboard and assistive reading | Complete both seats by keyboard, including file input, deck and composer, diagnosis, tree and identical list actions, return/diff and export. With a screen reader, listen through a paid tick and incoming interrupt while editing. Assert one relevant summary, retained focus and scroll anchor, readable times, chart table and dependency path. Repeat at 360 px, 1024 px, 1280 px with 200% zoom, monochrome and reduced motion. |
| Local failure and peer round trip | Run static, prepared-cache and clean portable editions offline. Deny writes, exhaust mid-run, interrupt save, race two tabs and clear store. Restore pending work from intact head/file. Test inline/hosted/file returns, duplicate imports, TTL expiry, supported old edition, retired reader and missing capsule. Verify distinct known/degraded messages and a local action within 5 s of every silent optional request. |
| Consent, privacy and benchmarking | Use private marker strings and instrument all destinations/storage/exports. Reproduce one explicit BYOK request, 20 s timeout, local watchdog/inconclusive and denied/429/CORS paths. Confirm no upload before share or benchmark consent. Verify report/card offline, unshared isolation, exposure marking, UTC midnight, deduplicated cohorts and the 29/30 non-null boundary. |

**Run 6A disposition.** This review establishes the UX contract and traceability. First-use success, assistive-technology behavior, practitioner judgments, exact replay parity and the fork latency budget await measurements on the implemented product.
