# Design · 05 OpsArena interactive war room (Wave 6 · Milestone 6)

Source of truth: `blueprint/07-build-plan.md` §3 M6. Section numbers refer to the blueprint documents named in `requirements.md`.

## Layering

```text
tools/edition/entry/main.tsx        composition root: one projection channel per open branch view
   │   useFeed(branchId) → openFeedChannel(store.feedSource(), …) → SeatRun { mirror, issue, desk, handlers }
apps/opsarena/src/
   OpsArenaSeat.tsx                 WarRoom: opsView(mirror) → OpsArenaScreen; intents → run.issue(...)
   screens/OpsArena.tsx             S2 composition, finish review, verdict, focus keeper
   ops/Terminal.tsx                 combobox, history, suggestions, chips toolbar, command catalogue
   ops/Telemetry.tsx                measures, sparkline, detail plot, View data tables
   ops/Topology.tsx                 lane map (SVG) + ordered path list
   ops/Mitigations.tsx              grouped deck, review (arm → confirm), waits, consequence chain
   ops/IncidentFeed.tsx             receipts with whole log lines, room
packages/branchlab-core/src/
   ui/IncidentHUD.tsx               run strip + next acquisition + feed status + durability notice
   ui/primitives.tsx                TrendPlot (d3-scale / d3-shape geometry only)
   ui/RunDesk.tsx                   split into RunNotice, BranchesPanel, CasePanel (TalkTrack unchanged)
   browser/session/feed.ts          04 §11 protocol: FeedHost, FeedMirror, diffState, applyChanges
   browser/session/channel.ts       MessageChannel transport for the feed
   browser/session/ops.ts           pure feed → OpsView mapping (catalogue + seat projection only)
   browser/session/store.ts         BranchSnapshot.feed / inputs, feedSource() for the host
   engine/projectSeat.ts            + certificate rows of read records, + finished-run TTR
```

The engine stays pure. `ops.ts` reads only the compiled scenario's public catalogue (labels, actions, observation definitions, entities, edges, starts) and the feed. It has no scenario-specific branches: entry chips, groups, side effects, topology and the alert are derived from the closed vocabulary.

## Feed protocol (04 §11)

Host → view: `initial {branchId, head, revision, state}`, `delta {head, revision, prior, changes}`, `preparing`, `receipt {requestId, head, index, tick, cost}`, `rejected {requestId, code, message}`, `ended`.
View → host: `subscribe`, `refresh {have}`, `unsubscribe`, `command {expectedHead, verb, args, requestId}`.

`FeedState` streams: `clock` (single item) and the lists `read`, `unread`, `actions`, `groups`, `duties`, `promises`, `registers`, `labels`, `inputs`, each keyed by a stable item ID (event key, action/duty/register ID, promise position, input index). `diffState` emits replacements and tombstones, or `null` when a retained item moved, in which case the host sends a fresh `initial`. The host diffs only when the store's cached `FeedState` object for the branch changed, so unrelated store publishes cost nothing.

The mirror reuses a request ID for the same `(head, verb, args)` key. A double click is therefore an exact retry that the engine answers with the original receipt. While `refreshing` the mirror returns `null` from `issue` and the war room disables every commit with the reason shown.

The controller still runs the pure engine in-process (03 §4 in-process adapter, unchanged from M5) and the feed crosses a real `MessageChannel` with structured-clone copies, the same transport a dedicated worker port uses. Moving the session controller itself into a dedicated worker is not required for M6's gate and stays with the M8/M9 production V2 bench.

## View mapping highlights

| View part | Source |
|---|---|
| Alert harm cell | the handover read whose fact dimension is `impact` (label split at ` | ` into capture and statement) |
| Briefing cell | the handover read whose fact dimension is `status`, plus the start's published test (`holdWindows`, `failLimitBp`, `useLimitBp`) |
| Lead | the remaining first handover read (release receipt, register symbol `rev-c81f2a`) |
| Entry chips | unconditional, proof-free `inspect` actions targeting the objective flow's service, pool and evidence archive, shortest command per target |
| Contextual chips | newly eligible guarded probes, then entry probes, then other unissued probes, capped at four |
| Receipts | each accepted `inspect`/`request` input joined to the read records whose event key carries its input index |
| Measures | numeric flow-channel probe reads grouped by observation; unit from `FLOW_FIELD_UNITS`; closing fields have no window |
| Change chain | latest accepted `change` input, effect offsets → stage times, queue reads after acceptance, `currentCertified` stream reads after the effect with their certificate rows |
| Topology | `depends` edges, lanes by BFS depth, readings from the latest sample of that source or a seat-visible setting labelled as a setting |
| Room | `report` and remaining `initial` reads in engine key order |

## Decisions

- **Briefing literal.** 06a/06b describe the briefing cell as "Health check green". Edition-1 scenario bytes (05 §3) contain no such seat-0 handover text, and the renderer may not hard-code scenario prose (AGENTS.md zero-edit rule). The briefing cell therefore shows the scenario's own `window-contract` handover and the published test. Adding the literal needs a scenario revision under 05, outside this milestone.
- **Raw waiters.** No edition-1 observation grants the Ops seat raw waiters, so the seat never shows them. The 121/146 and 53/98 comparisons are asserted on the engine through the gateway (`tests/ops/war-room.test.ts`), and the seat-visible consequence (the 2:30 payment-wait report on the scale branch only) is asserted in both Vitest and Playwright. The aligned diff view is M8.
- **Finish.** Finishing is an incident input, so it uses review → "Finish run" even though only Apply and Send are mandated. Verification (S4) wiring is M7.
- **Contracts.** `OpsView` gains optional `unread`, `MitigationView.verb`, `MeasureView.threshold` and `TopologyNodeView.basis`; M4 fixtures still conform. `SeatModule.workspace` marks a seat that renders its own workspace and single status region.
- **Existing suites.** M1/M4/M5 browser tests that drove the M5 OpsArena stand-in desk were moved to the war room's controls with the same assertions.

## Testing

| Suite | Contents |
|---|---|
| `test:ops` Vitest `tests/ops/war-room.test.ts` | entry alert/chips/path, contextual chips, terminal resolution, typed/chip parity, six log lines, drain samples and windows, verdict, 121/146 · 12/14 · 53/98, payment report on the scale branch only, mid-rollback fork, feed mirror equality, double-activation dedupe, dropped delta → one refresh, stale/older revisions |
| `test:ops` Playwright `tests/ops/commands.spec.ts` | AC-10 parity, completion, history, unsupported input at zero charge, double click, log lines at 360 px |
| `tests/ops/flow.spec.ts` | AC-09 entry, a real minute of reading with `page.clock`, dated samples and room, reload resume, two forks at equal time, portable file offline |
| `tests/ops/mitigation.spec.ts` | stage/cancel/Escape, pointer/keyboard/touch Apply once, disarm on head change and edit, drain and windows, disabled reasons, finish and verdict |
| `tests/ops/focus.spec.ts` | skip links, toolbar roving, focus across receipts and waits, reduced motion, contrast/focus/targets/overflow at 1280 and 360 with captures |
| `test:frames` `tests/ops/frames.spec.ts` | 60 s reference interactions with long-task, event-timing and rAF observers; motion on/off digest equality |

`playwright.ops.config.ts` serves `dist/` under `/renamed-project-path/` and rebuilds when stale, like the M5 suite.
