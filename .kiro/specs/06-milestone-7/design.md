# Design · 06 TalkTrack crisis communications and post-incident verification (Wave 7 · Milestone 7)

Source of truth: `blueprint/07-build-plan.md` §3 M7. Section numbers refer to the blueprint documents named in `requirements.md`.

## Layering

```text
tools/edition/entry/main.tsx          unchanged composition root: one projection channel per open branch view
apps/talktrack/src/
   index.ts                           talktrackSeat.workspace = true (the seat renders its own workspace)
   TalkTrackSeat.tsx                  Studio: talkView(mirror) → TalkTrackScreen; S4 mode → Verification; intents → run.issue(...)
   screens/TalkTrack.tsx              S3 composition, reading anchor and focus keeper, pin, correction start
   talk/Frontier.tsx                  IncomingPanel (two newest, New messages (n), reads) + FrontierPanel (receipt, three groups, requests, owner request)
   talk/Composer.tsx                  six fieldsets, citations, commitments, accountability, review → named Send, error summary
   talk/Promises.tsx                  DueLine, PromiseList (pending/kept/missed/renegotiated), People (table + dated reactions)
   talk/DeliveryHistory.tsx           delivered records with final lines and speaker, open work, waits, Verify and finish
apps/opsarena/src/
   OpsArenaSeat.tsx, screens/OpsArena.tsx   + `verify` slot: the shared incident note before the unchanged finish review
packages/branchlab-core/src/
   engine/projectSeat.ts              + dispatches, assignments, corrections, reactions, diagnoses; richer duties and promises
   contracts/projection.ts            Projected{Dispatch,Clause,Assignment,Correction,Reaction,Diagnosis}
   browser/session/feed.ts            five new list streams keyed by event key
   browser/session/talk.ts            pure feed → TalkView (+ live block), draftToDispatch, sendInput, ownerRequest, draftProblems, draftLines
   browser/session/verify.ts          pure feed → VerificationView (both seats), noteToDiagnose
   browser/session/ops.ts             exports liveClock, seatMessage, readValueText, openDutyViews, humanizeId, dimensionHeading, outcomeWords
   ui/verification/Diagnosis.tsx      DiagnosisNote: note, evidence, Get observation, review → Submit diagnosis · 0s, recorded verdict
   ui/verification/Accountability.tsx OpenWorkList, FinishControl (review → Finish run · …)
   ui/screens/Verification.tsx        S4 composed from the two parts; still renders the M4 fixtures
   ui/view.ts                         additive optional fields (TalkView.live, ClauseDraft.cites, CommitmentDraft.scope/claim,
                                      DraftView.framing/replyTo/correction/delegate, DeliveryView.speaker/lines/pending, VerificationView.live)
```

The engine stays pure: `projectSeat` only copies records the seated actor owns or receives. Send-time judgments (`honest`, `useful`, verdicts, `supported`) are not projected, so nothing on the studio grades a message while it is played. The diagnosis verdict is projected only for the seat's own submitted diagnoses, as 06a S4 requires after Submit.

## One screen for fixtures and the live studio

`TalkTrackScreen` keeps consuming `TalkView`. The M4 QA-shell fixtures conform unchanged; the wired studio adds `view.live` and the seat passes `previewLines` and `problems` built from the engine vocabulary. Fields that only make sense with a catalogue (several citations, commitment scope, framing, linked promises, correction, liaison brief, owner requests, paid requests, people) render only when `view.live` is present. One composer, one frontier and one delivery list serve both, so the M4 shell, contrast and break-ui suites run against the same components.

## View mapping highlights

| View part | Source |
|---|---|
| Brief | service label of the objective flow; handover impact read (`" | "` → `": "`); objective duties owned by another role ("Billing audit belongs to Hana …"); scenario `objective` |
| Pin | the impact handover read; the pinned clause topic is the claim whose fact and value the record itself states |
| Incoming | `report` and `initial` reads in engine key order, dated by delivery tick |
| Frontier | Confirmed = read verified fact/flow records; Unconfirmed leads = read reports; Open unknowns = open non-contact seat duties with owner/check/contact only when acknowledged or self-owned |
| Awaiting / receipt | latest read certificate (flow `currentCertified`): none fresh → "awaiting engineering confirmation" beside the action whose observation is a certificate; fresh and certified → first certified window as verified time, delivery tick as received time |
| Due line | earliest pending contact/outcome promise or open contact-duty cycle at or after now; `due-now` at the inclusive tick |
| Promises | the actor's promises with state and closed tick; reply-to and correction link by origin key |
| People | projected groups plus reactions, each traced to its parent dispatch or promise |
| Owner requests | the role's `assign` actions whose duty owner is another role; liaisons are assignees that can send |
| Send route | delegate → its assign action; correction → the send action that declares an effect; else the send action targeting the first recipient that has one, else the first plain send |

## Arm → confirm and focus

- Review dispatch / Review diagnosis / Review owner request / Review and finish stage a preview; the named second button commits. The arm key is the canonical draft plus head, and every edit clears it explicitly, so restoring old values never re-arms.
- The mirror reuses the request ID for the same (head, verb, args); a double click is one decision.
- Arrivals never take focus. Before each render the screen records its reading anchor (the focused control, else the first visible studio region) and restores its viewport position after commit; browser scroll anchoring is off inside the studio so the two never compete.

## Decisions

- **Brief literal.** 06a's "East buyers are reporting failed checkouts. Sales wants a time…" is not in edition-1 bytes; the brief is assembled from scenario data instead (AGENTS.md zero hardcoded scenario text).
- **Restored-at time.** The engineering certificate covers rows `[8, 9]` and is delivered at tick 9. The studio states "restored at 4:00 · confirmation received 4:30" from the first certified window and the delivery tick, matching 06a S3's 4:30 row from real data.
- **Outcome wording.** "Checkout will be restored by …" becomes "{service label} will be restored by …"; who controls it comes from the `owns` edge and the claim's `estimateObs`.
- **Contact duty duty IDs.** A commitment's `duty` is derived from the catalogue (contact duty for that recipient; the non-billing integrity duty for an outcome), as the authored witnesses do.
- **Verification placement.** S4 opens inside the seat (no new hash route). TalkTrack switches the studio to S4 ("Verify and finish", "Back to the studio"); OpsArena shows the same note as a disclosure before its M6 finish review, so no M6 control moved.
- **Bundle.** Entry JS was 217.06 KiB gzip at M6 and is 237 KiB at M7 (03 §9 budget 200 KiB, a V-matrix performance gate). Code splitting the seats changes the single-file portable packaging and is left to the M8/M9 performance work; recorded below as deferred.
