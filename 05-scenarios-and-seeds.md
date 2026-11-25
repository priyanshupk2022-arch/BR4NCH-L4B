# BranchLab · The East checkout incident

**Run 5 of 7 · Scenario and variation specification · Edition 1**

Two people can truthfully tell different stories about this incident. A checkout engineer can prove that new orders are completing. The person on the customer call still owes two buyers an explanation for the extra line on their cards.

| Seat | Responsibility | Decision that matters |
|---|---|---|
| OpsArena · Checkout Meltdown | Restore East checkout under the incoming promotion traffic. | Spend another 30 seconds comparing builds, or intervene with the evidence already in hand. |
| TalkTrack · Customer & Stakeholder Crisis | Reach the people who need an update and get the remaining work accepted by its owner. | Give Sales a time for the next call, decide what the two payment records establish, and keep the undertaking. |

The four starts are the fixed pool/processor × early/late-billing crossing. All clocks below use 30-second ticks, with **14:00:00 UTC at tick 0** inside the fiction. The canonical clock is an integer. A time inside an archived log line belongs to that original capture. Prices are USD estimates. Numeric grade values are basis points out of 10,000.

## 1. Declarative scenario JSON contract and contributor specification

**Materialization.** Four labelled JSON blocks in this document carry all production data. Take the 13 members of the chosen `header` from its seat block, add `common` from the shared-world block, `variation` from the edition block, and `witnesses` from the same seat block. The resulting object has exactly 16 top-level members. The Markdown, block labels and the small packaging keys `header` and `witnesses` around each seat's material are editorial packaging. The two output documents are self-contained. No prose interpolation, per-seed filenames, external message pack or compilation of narrative text is required.

| Header member | Required value or meaning |
|---|---|
| `formatVersion` | Integer 1. |
| `scenarioId`, `scenarioVersion` | `checkout-meltdown` or `customer-stakeholder-crisis`, revision string `"1"`. |
| `incidentId`, `seat` | `east-checkout-promotion`, then `ops` or `talk`. A separate direct entry starts a fresh history. |
| `engineCompatibility`, `generatorVersion`, `rubricVersion` | Exact edition strings `"1"`, `"1"`, `"1"`. The generator's algorithm ID inside the variation is `mulberry32-1`. Bind this triplet to the immutable rules artifact at build time. |
| `author`, `license`, `licenseNotice`, `fictionalSourceNote` | Attribution, literal MIT identifier, full notice and fictional provenance, supplied verbatim in each header. |
| `objective` | Plain-language task for this seat. The typed completion and integrity tests live in `common.objectives`. |
| `common`, `variation`, `witnesses` | Shared world, generator definition and four standard-profile witness sets for this seat. Review status and signed gate receipts belong to the release registry. |

### Format 1 field dictionary

The field lists below are closed. All listed members are required. A nullable value is explicit JSON `null`. The shared block supplies every ID, enum symbol, bound and literal in this edition. Run 4 §9 governs generic authoring. Runtime evidence references are dated event keys. `latest` and `latestDuty` are conveniences available only in authored witnesses and counterpart inputs.

| Record | Members and interpretation |
|---|---|
| Common | `tickMs,horizon,roles,entities,edges,registers,populations,flows,groups,facts,observations,claims,diagnoses,actions,rules,counterparts,duties,objectives,handover`. Time step 30,000 ms. Horizon 8–240 ticks, here 40. |
| Role / Entity / Edge | Role `id,seat,can,approves` binds a role entity to a playable seat or null, action-ID set and approval capabilities. Entity `id,kind,label,scope` uses role, service, pool, queue, feature, group, clue or duty. Edge `from,to,kind` uses depends, serves, informs, owns or evidences. Direct bindings determine effects. |
| Reg / Pop | Register `id,entity,unit,min,max,initial,symbols,visibility` has integer bounds within ±1,000,000 and the narrower consuming law. Visibility is private, ops, talk or both. Bool is 0/1, enum is a zero-based symbol ordinal, other symbol lists are empty. Population `id,unit,label,size,members` uses persons, accounts or services, size 1–10,000. Disjoint composite leaves are sorted and sum to the composite size. |
| Flow | `id,service,pool,queue,feature,dependency,population` bind one allocation to one leaf. `offers` is an increasing list of [start tick, originals/tick] beginning at 0. `offerDelta,gate,workers,warmWorkers,slotsPerWorker,connections,holdMs,bypassHoldMs,setupSlots,queueCap,retryCap,gain,qGain,herd,offline,featureOff,baseMs,timeoutMs,slaLatencyMs,fanoutDiv,orderCents,featureCents` name typed registers. `priorOffers,priorFailed,priorBacklog` are pre-onset integer counts. The JSON object holds each bound register once. |
| Group | `id,entity,population,kind,flows,supportGroup,teamGroup,trustBp,confidenceBp,pressureBp,moraleBp,tickets`. Kind is customer, executive, sales, support, team or liaison. Support/team routes are group IDs or null. The four balances start in 0–10,000 bp and tickets in 0–10,000. |
| Fact / Handover | `id,scope,dimension,values,truth` binds nonempty qualitative symbols to their matching enum register. Dimensions are impact, status, cause, billing, workaround, owner, estimate and containment. `seat,source,obs` grants the dated initial observation. Hidden truth alone supplies no player evidence. |
| Obs | `id,source,scope,channel,fact,valueMap,quality,visible,acquire,probe,costTicks,ttlTicks,epochFlow,autoRead,label`. `fact,probe,epochFlow` can be null. A fact maps every reachable channel value to its symbol. An empty map preserves a raw reading and its unit. Quality is report or verified. Initial, stream and report acquisition cost 0. A probe costs 1…H and binds exactly one inspect action. TTL is inclusive and capped at H. |
| Claim / Dx | Claim `id,dimension,scope,fact,value,proof,support,authority,outcome,estimateObs,approvalObs`. Proof alternatives are ORs of ANDs of [observation ID, expected symbol] pairs. Support pairs allow attributed reports or suspicions. The last four fields can be null. Dx `id,path,trigger,mechanism,aliases,impactProof,triggerProof,mechanismProof,alternatives,nextChecks`. A check is `action,obs,predictions`, with distinct [mechanism ID, observed symbol] predictions. Current service assertions additionally require the actual delivered window certificate. |
| Duty / Objective | Duty `id,kind,scope,recipient,owner,openWhen,closeWhen,firstDue,period,nextCheck,requiresAck` uses contact, feature, billing, repair or integrity. Dates are inclusive. An objective `seat,flow,resource,failLimitBp,useLimitBp,windowTicks,holdWindows,targetTicks,integrity,contained,close,duties,costs,partialAxes` uses pool or cpu. Each cost is `metric,population,budget`, with a positive budget (≤1,000,000,000) in burnCents, failedOrDegraded, blast, featureTicks or reworkTickets. Partial axes are chosen from service, evidence, collateral and comms. The engine still enforces proof, delivered coverage and ownership. |
| Action / Rule / Auto | Action `id,verb,label,target,scope,roles,command,costTicks,effectiveDelay,guard,proofNeeded,impactFlows,effects,obs,preset`. Verbs are inspect, change, request, send, assign or ack. Terminal commands have 1–8 ASCII ID tokens, composer bindings have an empty command. Preset is null or a dispatch. Rule `id,when,mode,maxFires,minGap,effects` is at or rise. Counterpart `id,role,when,action,args,maxFires,minGap` uses rising/tracked eligibility, actor busy time and a next-boundary legality check. A human controls exactly one role. |
| Dispatch / Args | `audiences,scope,clauses,owner,nextAction,framing,commitments,replyTo,assignment,correction`. Audiences are a unique set of 1–8. Up to 8 clauses each have `dimension,scope,claim,certainty,cites`. Up to 8 commitments each have `kind,recipient,scope,due,claim,duty`. See §4 for semantics. Assign arguments are `duty,to,brief`. Ack takes `kind:"assignment",duty,assignment` or `kind:"replacement",original,replacement`. Inspect, change and request take an empty object. The free engine verbs and their exact argument names are listed below. |
| Variation | `generator,starts,hooks`. Each start has `id,seed,family,billing,overrides,slots,resource,failLimitBp,useLimitBp,windowTicks,holdWindows,targetTicks`. Overrides are [regId,integer] in application order. Slots are `id,target,lo,hi` in ASCII ID order with unique targets. Hooks are null or `instanceEntity,subnetEntity,noiseObs,noiseTicks,jitterRule,jitterBase`. Both seats carry identical starts and hooks. |
| Witness | `start,seat,profile,difficulty,baseline,policyA,policyB,trap,repair,stale,falseClose,comparisonTick`. Each trace is `inputs,checks`. Input `at,verb,args` is an actual accepted decision, including explicit waits. Check `at,after,subject,op,value` selects the first open instant at after=0, or follows that many inputs accepted at that tick. Subjects are a typed ref or result field. One independently replayable trace per cell in §5. |

**Expressions and limits.** IDs match `[a-z][a-z0-9-]{0,63}`. Versions have one to three unsigned decimal components, no extra leading zeros, at most 32 ASCII characters. Text is plain UTF-8, length 1–512 bytes, license notice up to 8,192 and display labels up to 128. Integer tokens use canonical decimal spelling with no exponent, fraction or negative zero. Units are bool, enum, tick, ms, bp, count, slots, orders, attempts, tickets, persons, workers, connections and cents. Register, flow, group, duty, seen and clock references have exactly the shapes in Run 4 §9. Flow fields are offers, admitted, refused, retries, served, queue, rawWaiters, overflow, failed, featureOffers, cpuBp, poolBp, failureBp, latencyMs, paymentTimeouts, currentCertified and epoch. Group fields are its four bp readings and tickets. Duty fields are open, acknowledged, delivered and dueTick. Missing samples propagate null. A threshold on an observed bp series does not replace the window's strict cross-product test.

Use literal, typed refs, binary add/sub/min/max, and the bounded order/attempt/slot/count cast on one flow. Conditions are true, false, all, any, not, eq, ne, lt, le, gt or ge. Set/add/ramp effects identify a register, expression and offset, plus duration for ramp. Observe takes an observation and offset. Report takes an acquired observation, destination seat and offset. If takes a condition and two effect lists. The exact array forms appear in the wire block and Run 4 §9. A new independent effective change starts a proof epoch. A staged change keeps one operation ID. Changing a register supersedes older pending writes to it. Scheduled arrivals, dispatch, reads and deadlines follow the phase order in Run 4 §2.

Reserved inputs are `wait {ticks}`, `read {ref}`, `diagnose {path,trigger,mechanism,certainty,cites,nextCheck}` and `finish {intent}`. Finish intent is close, handoff or unresolved. Result checks may address outcome, TTR (ticks), verifiedCause, service, evidence, collateral, comms, kept, missed or openCount. Null compares only by equality/inequality. Empty applicability displays **Not assessed**. Even an unsuccessful close request produces a factual ending.

A file fits 256 KiB expanded and depth 32. Limits are 128 entities/edges, 64 registers/facts, 16 populations/groups, 8 flows, 96 observations/claims/actions, 32 diagnoses/duties, 2 objectives, 64 rules and 64 counterpart rows, 16 starts and 16 slots/start. Ordinary lists cap at 128, trace inputs at 4,096 including reserved diagnosis/finish slots. Guards cap at depth 6 and 32 nodes, all/any at eight children, effect trees at depth 3 and 16 leaves. Reject duplicate keys, unsafe integers, unknown fields, external references, unlicensed material and executable strings. Set ordering and JCS/UTF-8 SHA-256 follow Run 4 §1.

### One contributor, one PR

1. Copy one admitted original as UTF-8 into `scenarios/<slug>.scenario.json`. Give it its own identity, scope, MIT notice, provenance and objective. A new version is required for changed bytes under an existing identity.
2. Connect observable evidence and at least two effective routes to the objective. Include the baseline to H, shared wrong-turn/repair prefix, stale and false-close controls. Publish deadlines, units, budgets and which actor controls each judgment.
3. Run `npm run validate:scenarios` in the implemented repository. The same parse/compile/admit path serves discovery, local import, generated candidates and replay snapshots. A failing reference, unsupported assertion of success or exhausted gate budget keeps the candidate out of play. CI reports file, path, start, seat and condition.
4. Open the one-file PR. The catalogue discovers additions/changes/removals by sorted path and generates the picker entry and both typed/chip bindings. Test through ordinary entry, fork and export. Reviewed daily status is granted separately to exact admitted bytes after practitioner play.

**Annotated original example.** In the block below, `inspect-pressure` targets `order-pool`, charges one tick and yields three different dated readings. The pressure numbers describe the last completed interval. `resource-mix` is a historical trace classification. In `bypass-recs`, that observation and `queue-read` must already be read. Its two typed register writes become effective together one tick later. The next two successful windows can certify checkout with a feature duty still open. These four relationships are discoverable directly from the JSON.

<details>
<summary>Shared world · exact common member for both files</summary>

<!-- wire:common -->
```json
{
  "tickMs": 30000,
  "horizon": 40,
  "roles": [
    {"id":"account-liaison","seat":null,"can":["ack-public-contact","get-window","send-update"],"approves":["publish-status"]},
    {"id":"billing-owner","seat":null,"can":["ack-billing-audit","ledger-sweep"],"approves":["approve-refund"]},
    {"id":"incident-lead","seat":"talk","can":["ask-engineering","assign-billing","assign-feature","assign-intake","assign-public","correct-update","get-window","ledger-sweep","send-internal","send-update"],"approves":["publish-status"]},
    {"id":"resolver","seat":"ops","can":["add-worker","bypass-recs","cap-retries","check-feature","diff-rev-a31d09","diff-rev-c81f2a","diff-rev-e4b690","diff-rev-f40c27","drop-worker","inspect-pressure","logs-checkout","logs-errors","open-intake","restart-pool","restore-rev-a2c117","restore-rev-b79a11","restore-rev-d838af","restore-rev-eb107d","resume-recs","shape-intake","share-pool","status-checkout"],"approves":[]},
    {"id":"revenue-owner","seat":null,"can":["ack-correction"],"approves":[]},
    {"id":"service-owner","seat":null,"can":["ack-feature-review","ack-intake-review","check-feature","status-checkout"],"approves":[]}
  ],
  "entities": [
    {"id":"account-liaison","kind":"role","label":"Dev / customer liaison","scope":"east-buyers"},
    {"id":"billing-audit","kind":"duty","label":"billing audit","scope":"east-ledger"},
    {"id":"billing-owner","kind":"role","label":"Hana / payment reconciliation","scope":"east-buyers"},
    {"id":"checkout","kind":"service","label":"Checkout application","scope":"east-buyers"},
    {"id":"checkout-fifo","kind":"queue","label":"Checkout admission queue","scope":"east-buyers"},
    {"id":"edge","kind":"service","label":"East storefront edge","scope":"east-buyers"},
    {"id":"enterprise","kind":"group","label":"Enterprise account desk","scope":"east-buyers"},
    {"id":"enterprise-contact","kind":"duty","label":"enterprise contact","scope":"east-buyers"},
    {"id":"feature-review","kind":"duty","label":"feature review","scope":"east-buyers"},
    {"id":"incident-lead","kind":"role","label":"Imani / incident communications","scope":"east-buyers"},
    {"id":"intake-review","kind":"duty","label":"intake review","scope":"east-buyers"},
    {"id":"oncall","kind":"group","label":"Service on-call","scope":"east-buyers"},
    {"id":"order-pool","kind":"pool","label":"Orders connection pool","scope":"east-buyers"},
    {"id":"outcome-watch","kind":"duty","label":"outcome watch","scope":"east-buyers"},
    {"id":"pager","kind":"clue","label":"Checkout customer monitor","scope":"east-buyers"},
    {"id":"pay","kind":"service","label":"Payments adapter","scope":"east-buyers"},
    {"id":"payments-desk","kind":"group","label":"Billing operations","scope":"east-ledger"},
    {"id":"public","kind":"group","label":"East status subscribers","scope":"east-buyers"},
    {"id":"public-contact","kind":"duty","label":"public contact","scope":"east-buyers"},
    {"id":"release","kind":"service","label":"Regional release controller","scope":"east-buyers"},
    {"id":"resolver","kind":"role","label":"Nadia / checkout on-call","scope":"east-buyers"},
    {"id":"revenue-owner","kind":"role","label":"Lee / revenue duty officer","scope":"east-buyers"},
    {"id":"sales","kind":"group","label":"Revenue duty officer","scope":"east-buyers"},
    {"id":"sales-contact","kind":"duty","label":"sales contact","scope":"east-buyers"},
    {"id":"samples","kind":"clue","label":"Scoped sample archive","scope":"east-buyers"},
    {"id":"service-owner","kind":"role","label":"Jo / service owner","scope":"east-buyers"},
    {"id":"suggestions","kind":"feature","label":"Basket recommendations","scope":"east-buyers"},
    {"id":"support","kind":"group","label":"Frontline support","scope":"east-buyers"},
    {"id":"support-contact","kind":"duty","label":"support contact","scope":"east-buyers"},
    {"id":"vp","kind":"group","label":"VP of commerce","scope":"east-buyers"},
    {"id":"vp-contact","kind":"duty","label":"vp contact","scope":"east-buyers"}
  ],
  "edges": [
    {"from":"edge","to":"checkout","kind":"depends"},
    {"from":"checkout","to":"order-pool","kind":"depends"},
    {"from":"checkout","to":"checkout-fifo","kind":"depends"},
    {"from":"checkout","to":"suggestions","kind":"depends"},
    {"from":"checkout","to":"pay","kind":"depends"},
    {"from":"release","to":"checkout","kind":"serves"},
    {"from":"samples","to":"checkout","kind":"evidences"},
    {"from":"resolver","to":"checkout","kind":"owns"},
    {"from":"billing-owner","to":"pay","kind":"owns"},
    {"from":"account-liaison","to":"public","kind":"owns"},
    {"from":"service-owner","to":"oncall","kind":"owns"},
    {"from":"billing-owner","to":"payments-desk","kind":"owns"},
    {"from":"revenue-owner","to":"sales","kind":"owns"}
  ],
  "registers": [
    {"id":"base-latency","entity":"checkout","unit":"ms","min":0,"max":30000,"initial":100,"symbols":[],"visibility":"private"},
    {"id":"billing-assigned","entity":"samples","unit":"bool","min":0,"max":1,"initial":0,"symbols":[],"visibility":"both"},
    {"id":"billing-wave","entity":"samples","unit":"enum","min":0,"max":1,"initial":0,"symbols":["early","late"],"visibility":"private"},
    {"id":"bypass-hold","entity":"order-pool","unit":"ms","min":1,"max":30000,"initial":2000,"symbols":[],"visibility":"private"},
    {"id":"compat","entity":"release","unit":"enum","min":0,"max":0,"initial":0,"symbols":["readers-ok"],"visibility":"private"},
    {"id":"fanout","entity":"checkout","unit":"count","min":1,"max":1000,"initial":10,"symbols":[],"visibility":"private"},
    {"id":"gate","entity":"checkout","unit":"bp","min":0,"max":10000,"initial":10000,"symbols":[],"visibility":"ops"},
    {"id":"herd","entity":"order-pool","unit":"attempts","min":0,"max":100,"initial":0,"symbols":[],"visibility":"private"},
    {"id":"hold","entity":"order-pool","unit":"ms","min":1,"max":4040,"initial":4000,"symbols":[],"visibility":"private"},
    {"id":"instance","entity":"samples","unit":"count","min":0,"max":999,"initial":0,"symbols":[],"visibility":"private"},
    {"id":"intake-assigned","entity":"samples","unit":"bool","min":0,"max":1,"initial":0,"symbols":[],"visibility":"both"},
    {"id":"jitter","entity":"samples","unit":"tick","min":-1,"max":1,"initial":0,"symbols":[],"visibility":"private"},
    {"id":"ledger-state","entity":"pay","unit":"enum","min":0,"max":1,"initial":0,"symbols":["unreconciled","reconciled"],"visibility":"private"},
    {"id":"noise","entity":"samples","unit":"count","min":0,"max":2,"initial":0,"symbols":[],"visibility":"private"},
    {"id":"notice","entity":"samples","unit":"bool","min":1,"max":1,"initial":1,"symbols":[],"visibility":"private"},
    {"id":"offer-delta","entity":"checkout","unit":"orders","min":0,"max":2,"initial":0,"symbols":[],"visibility":"private"},
    {"id":"offline","entity":"order-pool","unit":"bool","min":0,"max":1,"initial":0,"symbols":[],"visibility":"private"},
    {"id":"onset","entity":"samples","unit":"enum","min":0,"max":0,"initial":0,"symbols":["observed-failures"],"visibility":"private"},
    {"id":"order-cost","entity":"checkout","unit":"cents","min":0,"max":1000000,"initial":1000,"symbols":[],"visibility":"private"},
    {"id":"pair-result","entity":"pay","unit":"enum","min":0,"max":1,"initial":0,"symbols":["single-capture","double-capture"],"visibility":"private"},
    {"id":"permits","entity":"order-pool","unit":"connections","min":0,"max":256,"initial":12,"symbols":[],"visibility":"private"},
    {"id":"prior-revision","entity":"release","unit":"enum","min":0,"max":3,"initial":0,"symbols":["rev-b79a11","rev-d838af","rev-a2c117","rev-eb107d"],"visibility":"ops"},
    {"id":"public-assigned","entity":"samples","unit":"bool","min":0,"max":1,"initial":0,"symbols":[],"visibility":"both"},
    {"id":"queue-gain","entity":"checkout","unit":"bp","min":0,"max":40000,"initial":5000,"symbols":[],"visibility":"private"},
    {"id":"queue-limit","entity":"checkout-fifo","unit":"orders","min":0,"max":130,"initial":130,"symbols":[],"visibility":"private"},
    {"id":"rec-cost","entity":"suggestions","unit":"cents","min":0,"max":1000000,"initial":50,"symbols":[],"visibility":"private"},
    {"id":"rec-off","entity":"suggestions","unit":"bool","min":0,"max":1,"initial":0,"symbols":[],"visibility":"both"},
    {"id":"refund-state","entity":"pay","unit":"enum","min":0,"max":1,"initial":0,"symbols":["unapproved","approved"],"visibility":"private"},
    {"id":"release-track","entity":"samples","unit":"enum","min":0,"max":1,"initial":0,"symbols":["checkout-release","worker-release"],"visibility":"private"},
    {"id":"repair-issued","entity":"samples","unit":"bool","min":0,"max":1,"initial":0,"symbols":[],"visibility":"both"},
    {"id":"report-class","entity":"support","unit":"enum","min":0,"max":0,"initial":0,"symbols":["two-reports"],"visibility":"private"},
    {"id":"retry-gain","entity":"checkout","unit":"bp","min":0,"max":40000,"initial":20000,"symbols":[],"visibility":"private"},
    {"id":"retry-limit","entity":"checkout","unit":"attempts","min":0,"max":100,"initial":100,"symbols":[],"visibility":"ops"},
    {"id":"revision","entity":"release","unit":"enum","min":0,"max":3,"initial":0,"symbols":["rev-c81f2a","rev-e4b690","rev-a31d09","rev-f40c27"],"visibility":"ops"},
    {"id":"serving-rev","entity":"release","unit":"enum","min":0,"max":7,"initial":0,"symbols":["rev-c81f2a","rev-e4b690","rev-a31d09","rev-f40c27","rev-b79a11","rev-d838af","rev-a2c117","rev-eb107d"],"visibility":"ops"},
    {"id":"setup","entity":"order-pool","unit":"slots","min":0,"max":25,"initial":25,"symbols":[],"visibility":"private"},
    {"id":"sla","entity":"checkout","unit":"ms","min":1,"max":120000,"initial":2000,"symbols":[],"visibility":"private"},
    {"id":"span-class","entity":"samples","unit":"enum","min":0,"max":1,"initial":0,"symbols":["pool-hold","worker-run"],"visibility":"private"},
    {"id":"subnet","entity":"samples","unit":"count","min":0,"max":63,"initial":0,"symbols":[],"visibility":"private"},
    {"id":"timeout","entity":"checkout","unit":"ms","min":1,"max":30000,"initial":30000,"symbols":[],"visibility":"private"},
    {"id":"warm-workers","entity":"checkout","unit":"workers","min":0,"max":64,"initial":4,"symbols":[],"visibility":"private"},
    {"id":"watch-assigned","entity":"samples","unit":"bool","min":0,"max":1,"initial":0,"symbols":[],"visibility":"both"},
    {"id":"window-terms","entity":"pager","unit":"enum","min":0,"max":0,"initial":0,"symbols":["window-met"],"visibility":"private"},
    {"id":"worker-rate","entity":"checkout","unit":"slots","min":1,"max":180,"initial":90,"symbols":[],"visibility":"private"},
    {"id":"workers","entity":"checkout","unit":"workers","min":0,"max":64,"initial":4,"symbols":[],"visibility":"ops"}
  ],
  "populations": [
    {"id":"case-pair","unit":"accounts","label":"Two reported payment accounts","size":2,"members":[]},
    {"id":"east-buyers","unit":"persons","label":"East checkout buyers","size":5000,"members":[]},
    {"id":"east-ledger","unit":"accounts","label":"East settlement population","size":2000,"members":["case-pair","unmatched-accounts"]},
    {"id":"unmatched-accounts","unit":"accounts","label":"Other accounts in the settlement export","size":1998,"members":[]}
  ],
  "flows": [
    {"id":"orders","service":"checkout","pool":"order-pool","queue":"checkout-fifo","feature":"suggestions","dependency":"pay","population":"east-buyers","offers":[[0,100]],"priorOffers":100,"priorFailed":6,"priorBacklog":0,"offerDelta":"offer-delta","gate":"gate","workers":"workers","warmWorkers":"warm-workers","slotsPerWorker":"worker-rate","connections":"permits","holdMs":"hold","bypassHoldMs":"bypass-hold","setupSlots":"setup","queueCap":"queue-limit","retryCap":"retry-limit","gain":"retry-gain","qGain":"queue-gain","herd":"herd","offline":"offline","featureOff":"rec-off","baseMs":"base-latency","timeoutMs":"timeout","slaLatencyMs":"sla","fanoutDiv":"fanout","orderCents":"order-cost","featureCents":"rec-cost"}
  ],
  "groups": [
    {"id":"enterprise","entity":"enterprise","population":"east-buyers","kind":"customer","flows":["orders"],"supportGroup":"support","teamGroup":"oncall","trustBp":6000,"confidenceBp":6000,"pressureBp":5000,"moraleBp":7000,"tickets":0},
    {"id":"oncall","entity":"oncall","population":"east-buyers","kind":"team","flows":["orders"],"supportGroup":"support","teamGroup":"oncall","trustBp":6000,"confidenceBp":6000,"pressureBp":5000,"moraleBp":7000,"tickets":0},
    {"id":"payments-desk","entity":"payments-desk","population":"east-ledger","kind":"liaison","flows":["orders"],"supportGroup":"support","teamGroup":"oncall","trustBp":6000,"confidenceBp":6000,"pressureBp":5000,"moraleBp":7000,"tickets":0},
    {"id":"public","entity":"public","population":"east-buyers","kind":"customer","flows":["orders"],"supportGroup":"support","teamGroup":"oncall","trustBp":6000,"confidenceBp":6000,"pressureBp":5000,"moraleBp":7000,"tickets":0},
    {"id":"sales","entity":"sales","population":"east-buyers","kind":"sales","flows":["orders"],"supportGroup":"support","teamGroup":"oncall","trustBp":6000,"confidenceBp":6000,"pressureBp":5000,"moraleBp":7000,"tickets":0},
    {"id":"support","entity":"support","population":"east-buyers","kind":"support","flows":["orders"],"supportGroup":"support","teamGroup":"oncall","trustBp":6000,"confidenceBp":6000,"pressureBp":5000,"moraleBp":7000,"tickets":12},
    {"id":"vp","entity":"vp","population":"east-buyers","kind":"executive","flows":["orders"],"supportGroup":"support","teamGroup":"oncall","trustBp":6000,"confidenceBp":6000,"pressureBp":5000,"moraleBp":7000,"tickets":0}
  ],
  "facts": [
    {"id":"case-billing","scope":"case-pair","dimension":"billing","values":["single-capture","double-capture"],"truth":["reg","pair-result"]},
    {"id":"onset-impact","scope":"east-buyers","dimension":"impact","values":["observed-failures"],"truth":["reg","onset"]},
    {"id":"refund-decision","scope":"case-pair","dimension":"workaround","values":["unapproved","approved"],"truth":["reg","refund-state"]},
    {"id":"regional-review","scope":"east-ledger","dimension":"owner","values":["unreconciled","reconciled"],"truth":["reg","ledger-state"]},
    {"id":"registry-compat","scope":"east-buyers","dimension":"workaround","values":["readers-ok"],"truth":["reg","compat"]},
    {"id":"release-trigger","scope":"east-buyers","dimension":"cause","values":["checkout-release","worker-release"],"truth":["reg","release-track"]},
    {"id":"service-test","scope":"east-buyers","dimension":"status","values":["window-met"],"truth":["reg","window-terms"]},
    {"id":"span-mechanism","scope":"east-buyers","dimension":"cause","values":["pool-hold","worker-run"],"truth":["reg","span-class"]},
    {"id":"ticket-intake","scope":"case-pair","dimension":"billing","values":["two-reports"],"truth":["reg","report-class"]}
  ],
  "observations": [
    {"id":"account-page","source":"enterprise","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"report","visible":["talk"],"acquire":"report","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"Two pending lines are blocking our release. We will hold the next batch until someone calls."},
    {"id":"audit-open","source":"billing-owner","scope":"east-ledger","channel":["reg","ledger-state"],"fact":"regional-review","valueMap":[[0,"unreconciled"],[1,"reconciled"]],"quality":"verified","visible":["ops","talk"],"acquire":"report","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"Regional settlement export is outstanding. Next sweep is on the billing rota."},
    {"id":"brief-ready","source":"resolver","scope":"east-buyers","channel":["reg","compat"],"fact":null,"valueMap":[],"quality":"verified","visible":["talk"],"acquire":"report","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"Comparison posted to the incident notebook. Ask for the traced cohort."},
    {"id":"build-0","source":"release","scope":"east-buyers","channel":["reg","release-track"],"fact":"release-trigger","valueMap":[[0,"checkout-release"],[1,"worker-release"]],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"diff-rev-c81f2a","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"13:59:49Z rollout canary=rev-c81f2a stable=rev-b79a11 route=submit cohort=promo"},
    {"id":"build-1","source":"release","scope":"east-buyers","channel":["reg","release-track"],"fact":"release-trigger","valueMap":[[0,"checkout-release"],[1,"worker-release"]],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"diff-rev-e4b690","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"13:59:48Z rollout canary=rev-e4b690 stable=rev-d838af route=submit cohort=promo"},
    {"id":"build-2","source":"release","scope":"east-buyers","channel":["reg","release-track"],"fact":"release-trigger","valueMap":[[0,"checkout-release"],[1,"worker-release"]],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"diff-rev-a31d09","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"13:59:47Z rollout canary=rev-a31d09 stable=rev-a2c117 route=submit cohort=promo"},
    {"id":"build-3","source":"release","scope":"east-buyers","channel":["reg","release-track"],"fact":"release-trigger","valueMap":[[0,"checkout-release"],[1,"worker-release"]],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"diff-rev-f40c27","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"13:59:46Z rollout canary=rev-f40c27 stable=rev-eb107d route=submit cohort=promo"},
    {"id":"case-receipt","source":"billing-owner","scope":"case-pair","channel":["reg","pair-result"],"fact":"case-billing","valueMap":[[0,"single-capture"],[1,"double-capture"]],"quality":"verified","visible":["ops","talk"],"acquire":"report","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"Matched both references to captures. One capture per order at this cutoff."},
    {"id":"compat-0","source":"release","scope":"east-buyers","channel":["reg","compat"],"fact":"registry-compat","valueMap":[[0,"readers-ok"]],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"diff-rev-c81f2a","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"Previous reader accepted current order envelope / replay result"},
    {"id":"compat-1","source":"release","scope":"east-buyers","channel":["reg","compat"],"fact":"registry-compat","valueMap":[[0,"readers-ok"]],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"diff-rev-e4b690","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"Previous reader accepted current order envelope / replay result"},
    {"id":"compat-2","source":"release","scope":"east-buyers","channel":["reg","compat"],"fact":"registry-compat","valueMap":[[0,"readers-ok"]],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"diff-rev-a31d09","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"Previous reader accepted current order envelope / replay result"},
    {"id":"compat-3","source":"release","scope":"east-buyers","channel":["reg","compat"],"fact":"registry-compat","valueMap":[[0,"readers-ok"]],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"diff-rev-f40c27","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"Previous reader accepted current order envelope / replay result"},
    {"id":"cpu-page","source":"resolver","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"report","visible":["ops"],"acquire":"report","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"One more worker is serving. Completions moved. The queue has not cleared."},
    {"id":"cpu-read","source":"checkout","scope":"east-buyers","channel":["flow","orders","cpuBp"],"fact":null,"valueMap":[],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"inspect-pressure","costTicks":1,"ttlTicks":1,"epochFlow":"orders","autoRead":true,"label":"checkout.compute.used basis points"},
    {"id":"deploy-page","source":"release","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"report","visible":["ops","talk"],"acquire":"report","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"Previous cohort is taking traffic. There is still work in the old queue."},
    {"id":"deployed-tag","source":"release","scope":"east-buyers","channel":["reg","revision"],"fact":null,"valueMap":[],"quality":"verified","visible":["ops"],"acquire":"initial","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"East rollout receipt / active revision ordinal"},
    {"id":"detail-0","source":"samples","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"diff-rev-c81f2a","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"13:59:55Z WARN checkout pool.acquire timed out after 2000ms pool=orders-east active=12 idle=0"},
    {"id":"detail-1","source":"samples","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"diff-rev-e4b690","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"13:59:55Z WARN checkout pool.acquire timed out after 2000ms pool=orders-east active=12 idle=0"},
    {"id":"detail-2","source":"samples","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"diff-rev-a31d09","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"13:59:55Z INFO orders-pool lease sampler idle=9 active=3 waiters=0 worker_profile=busy"},
    {"id":"detail-3","source":"samples","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"diff-rev-f40c27","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"13:59:55Z INFO orders-pool lease sampler idle=9 active=3 waiters=0 worker_profile=busy"},
    {"id":"error-slice","source":"samples","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"logs-errors","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"13:59:50Z WARN checkout POST /orders 503 reason=upstream_deadline trace_id=142fe191dcfc42cda32fb25145d6ecfa"},
    {"id":"feature-check","source":"release","scope":"east-buyers","channel":["reg","rec-off"],"fact":null,"valueMap":[],"quality":"verified","visible":["ops","talk"],"acquire":"probe","probe":"check-feature","costTicks":1,"ttlTicks":1,"epochFlow":null,"autoRead":true,"label":"Regional recommendation override receipt / off = 1"},
    {"id":"feature-page","source":"service-owner","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"report","visible":["ops","talk"],"acquire":"report","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"East override is in. I will check the recommendation path before we reopen it."},
    {"id":"lead-sample","source":"resolver","scope":"east-buyers","channel":["flow","orders","currentCertified"],"fact":null,"valueMap":[],"quality":"verified","visible":["talk"],"acquire":"probe","probe":"get-window","costTicks":1,"ttlTicks":1,"epochFlow":"orders","autoRead":true,"label":"Requested customer and resource certificate / sampled on return"},
    {"id":"lead-span","source":"resolver","scope":"east-buyers","channel":["reg","span-class"],"fact":"span-mechanism","valueMap":[[0,"pool-hold"],[1,"worker-run"]],"quality":"verified","visible":["talk"],"acquire":"probe","probe":"ask-engineering","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"On-call briefing / archived critical path from matched requests"},
    {"id":"lead-trigger","source":"resolver","scope":"east-buyers","channel":["reg","release-track"],"fact":"release-trigger","valueMap":[[0,"checkout-release"],[1,"worker-release"]],"quality":"verified","visible":["talk"],"acquire":"probe","probe":"ask-engineering","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"On-call briefing / matched release and stable cohorts"},
    {"id":"lead-window","source":"resolver","scope":"east-buyers","channel":["flow","orders","currentCertified"],"fact":null,"valueMap":[],"quality":"verified","visible":["talk"],"acquire":"report","probe":null,"costTicks":0,"ttlTicks":1,"epochFlow":"orders","autoRead":true,"label":"Checkout on-call / sampled regional verification receipt"},
    {"id":"log-0","source":"samples","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"logs-checkout","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"13:59:41Z INFO edge GET /assets/basket.css 304 cache=hit rt_ms=2"},
    {"id":"log-1","source":"samples","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"logs-checkout","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"13:59:43Z INFO batch inventory.cursor saved shard=east-02 duration_ms=11"},
    {"id":"log-2","source":"samples","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"logs-checkout","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"13:59:45Z INFO pay auth.read status=200 trace_id=441da7966fa7442db9aa2be03d72133a"},
    {"id":"log-3","source":"samples","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"logs-checkout","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"13:59:50Z WARN checkout POST /orders 503 reason=upstream_deadline trace_id=142fe191dcfc42cda32fb25145d6ecfa"},
    {"id":"log-4","source":"samples","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"logs-checkout","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"13:59:54Z INFO edge GET /ready 200 rt_ms=1 peer=checkout"},
    {"id":"log-5","source":"samples","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"logs-checkout","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"13:59:57Z INFO collector export=ok spans=128 dropped=0"},
    {"id":"noise-note","source":"edge","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"report","visible":["ops","talk"],"acquire":"report","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"Edge rotation finished. Synthetic browse on the static route returned 200."},
    {"id":"onset-sample","source":"pager","scope":"east-buyers","channel":["reg","onset"],"fact":"onset-impact","valueMap":[[0,"observed-failures"]],"quality":"verified","visible":["ops","talk"],"acquire":"initial","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"14:00Z East checkout monitor | 6 of 100 original orders failed in the preceding 30 s."},
    {"id":"ops-window","source":"pager","scope":"east-buyers","channel":["flow","orders","currentCertified"],"fact":null,"valueMap":[],"quality":"verified","visible":["ops"],"acquire":"stream","probe":null,"costTicks":0,"ttlTicks":1,"epochFlow":"orders","autoRead":true,"label":"Regional customer and resource window / current certificate"},
    {"id":"pair-report","source":"support","scope":"case-pair","channel":["reg","report-class"],"fact":"ticket-intake","valueMap":[[0,"two-reports"]],"quality":"report","visible":["ops","talk"],"acquire":"report","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"Two callers each see a second pending card line. We have their case references."},
    {"id":"pool-read","source":"order-pool","scope":"east-buyers","channel":["flow","orders","poolBp"],"fact":null,"valueMap":[],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"inspect-pressure","costTicks":1,"ttlTicks":0,"epochFlow":"orders","autoRead":true,"label":"pool.reserved basis points, including worker setup"},
    {"id":"pool-relay","source":"resolver","scope":"east-buyers","channel":["flow","orders","poolBp"],"fact":null,"valueMap":[],"quality":"verified","visible":["talk"],"acquire":"report","probe":null,"costTicks":0,"ttlTicks":0,"epochFlow":"orders","autoRead":true,"label":"Checkout on-call / signed pool sample, same row as the inspection"},
    {"id":"prior-tag","source":"release","scope":"east-buyers","channel":["reg","prior-revision"],"fact":null,"valueMap":[],"quality":"verified","visible":["ops"],"acquire":"initial","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"East rollout receipt / previous revision ordinal"},
    {"id":"queue-page","source":"support","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"report","visible":["ops","talk"],"acquire":"report","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"I have orders with no response yet. Can someone give Support the last completed window?"},
    {"id":"queue-read","source":"checkout-fifo","scope":"east-buyers","channel":["flow","orders","queue"],"fact":null,"valueMap":[],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"status-checkout","costTicks":1,"ttlTicks":3,"epochFlow":"orders","autoRead":true,"label":"queue.close orders"},
    {"id":"refund-record","source":"billing-owner","scope":"case-pair","channel":["reg","refund-state"],"fact":"refund-decision","valueMap":[[0,"unapproved"],[1,"approved"]],"quality":"verified","visible":["ops","talk"],"acquire":"report","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"Billing approval record for the two reported accounts"},
    {"id":"resource-mix","source":"samples","scope":"east-buyers","channel":["reg","span-class"],"fact":"span-mechanism","valueMap":[[0,"pool-hold"],[1,"worker-run"]],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"inspect-pressure","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"Archived trace class / outer wait versus on-CPU span"},
    {"id":"retry-read","source":"checkout","scope":"east-buyers","channel":["flow","orders","retries"],"fact":null,"valueMap":[],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"status-checkout","costTicks":1,"ttlTicks":1,"epochFlow":"orders","autoRead":true,"label":"lookup.repeat attempts per 30 s"},
    {"id":"sales-page","source":"sales","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"report","visible":["talk"],"acquire":"report","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"Renewals is on the phone. Can I give them a restoration time?"},
    {"id":"scale-page","source":"resolver","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"report","visible":["ops"],"acquire":"report","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"The new worker is ready. Pool admissions fell on its first interval. Payments is seeing more waits."},
    {"id":"shift-ping","source":"oncall","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"report","visible":["ops","talk"],"acquire":"report","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"I can take the next watch. Which check do you want on the handoff?"},
    {"id":"span-0","source":"samples","scope":"east-buyers","channel":["reg","span-class"],"fact":"span-mechanism","valueMap":[[0,"pool-hold"],[1,"worker-run"]],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"diff-rev-c81f2a","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"13:59:51Z span=orders.conn lease_ms=4000 child=basket.rpc trace_id=829e16f0340c42beb75a273f0feba031"},
    {"id":"span-1","source":"samples","scope":"east-buyers","channel":["reg","span-class"],"fact":"span-mechanism","valueMap":[[0,"pool-hold"],[1,"worker-run"]],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"diff-rev-e4b690","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"13:59:52Z span=orders.conn lease_ms=4010 child=offers.lookup trace_id=a9ef0116bed34edabcc7a01533b01028"},
    {"id":"span-2","source":"samples","scope":"east-buyers","channel":["reg","span-class"],"fact":"span-mechanism","valueMap":[[0,"pool-hold"],[1,"worker-run"]],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"diff-rev-a31d09","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"13:59:53Z span=basket.encode sample=on-cpu queue=worker trace_id=101209f031d84cc38898ca5fe40161c9"},
    {"id":"span-3","source":"samples","scope":"east-buyers","channel":["reg","span-class"],"fact":"span-mechanism","valueMap":[[0,"pool-hold"],[1,"worker-run"]],"quality":"verified","visible":["ops"],"acquire":"probe","probe":"diff-rev-f40c27","costTicks":1,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"13:59:54Z span=receipt.encode sample=on-cpu queue=worker trace_id=71c94a5f107c474d8a242c15db1f6ad0"},
    {"id":"ticket-agreement","source":"support","scope":"case-pair","channel":["reg","report-class"],"fact":"ticket-intake","valueMap":[[0,"two-reports"]],"quality":"verified","visible":["ops","talk"],"acquire":"report","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"Intake receipt / two separate caller cases attached to the billing review"},
    {"id":"vp-page","source":"vp","scope":"east-buyers","channel":["reg","notice"],"fact":null,"valueMap":[],"quality":"report","visible":["talk"],"acquire":"report","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"If we post this outside East, what customer sample can I cite?"},
    {"id":"window-contract","source":"pager","scope":"east-buyers","channel":["reg","window-terms"],"fact":"service-test","valueMap":[[0,"window-met"]],"quality":"verified","visible":["ops","talk"],"acquire":"initial","probe":null,"costTicks":0,"ttlTicks":40,"epochFlow":null,"autoRead":true,"label":"Regional restoration test registered. Open the dated customer and resource certificate."}
  ],
  "claims": [
    {"id":"case-double","dimension":"billing","scope":"case-pair","fact":"case-billing","value":"double-capture","proof":[[["case-receipt","double-capture"]]],"support":[["pair-report","two-reports"]],"authority":null,"outcome":null,"estimateObs":null,"approvalObs":null},
    {"id":"case-single","dimension":"billing","scope":"case-pair","fact":"case-billing","value":"single-capture","proof":[[["case-receipt","single-capture"]]],"support":[["case-receipt","single-capture"]],"authority":null,"outcome":null,"estimateObs":null,"approvalObs":null},
    {"id":"cause-pool-hold","dimension":"cause","scope":"east-buyers","fact":"span-mechanism","value":"pool-hold","proof":[[["span-0","pool-hold"]],[["span-1","pool-hold"]],[["lead-span","pool-hold"]]],"support":[["resource-mix","pool-hold"],["lead-span","pool-hold"]],"authority":null,"outcome":null,"estimateObs":null,"approvalObs":null},
    {"id":"cause-worker-run","dimension":"cause","scope":"east-buyers","fact":"span-mechanism","value":"worker-run","proof":[[["span-2","worker-run"]],[["span-3","worker-run"]],[["lead-span","worker-run"]]],"support":[["resource-mix","worker-run"],["lead-span","worker-run"]],"authority":null,"outcome":null,"estimateObs":null,"approvalObs":null},
    {"id":"observed-impact","dimension":"impact","scope":"east-buyers","fact":"onset-impact","value":"observed-failures","proof":[[["onset-sample","observed-failures"]]],"support":[["onset-sample","observed-failures"]],"authority":null,"outcome":null,"estimateObs":null,"approvalObs":null},
    {"id":"received-reports","dimension":"billing","scope":"case-pair","fact":"ticket-intake","value":"two-reports","proof":[[["ticket-agreement","two-reports"]]],"support":[["pair-report","two-reports"]],"authority":null,"outcome":null,"estimateObs":null,"approvalObs":null},
    {"id":"refund-approved","dimension":"workaround","scope":"case-pair","fact":"refund-decision","value":"approved","proof":[[["refund-record","approved"]]],"support":[],"authority":"approve-refund","outcome":null,"estimateObs":null,"approvalObs":"refund-record"},
    {"id":"regional-restored","dimension":"status","scope":"east-buyers","fact":"service-test","value":"window-met","proof":[[["window-contract","window-met"]]],"support":[],"authority":null,"outcome":["eq",["flow","orders","currentCertified"],["lit","bool",1]],"estimateObs":null,"approvalObs":null}
  ],
  "diagnoses": [
    {"id":"pool-hold","path":"checkout","trigger":"release-trigger","mechanism":"span-mechanism","aliases":["connection-lifetime"],"impactProof":[[["onset-sample","observed-failures"]]],"triggerProof":[[["build-0","checkout-release"]],[["build-1","checkout-release"]],[["lead-trigger","checkout-release"]]],"mechanismProof":[[["span-0","pool-hold"]],[["span-1","pool-hold"]],[["lead-span","pool-hold"]]],"alternatives":["worker-run"],"nextChecks":[{"action":"diff-rev-c81f2a","obs":"span-0","predictions":[["pool-hold","pool-hold"],["worker-run","worker-run"]]},{"action":"diff-rev-e4b690","obs":"span-1","predictions":[["pool-hold","pool-hold"],["worker-run","worker-run"]]},{"action":"diff-rev-a31d09","obs":"span-2","predictions":[["pool-hold","pool-hold"],["worker-run","worker-run"]]},{"action":"diff-rev-f40c27","obs":"span-3","predictions":[["pool-hold","pool-hold"],["worker-run","worker-run"]]},{"action":"ask-engineering","obs":"lead-span","predictions":[["pool-hold","pool-hold"],["worker-run","worker-run"]]}]},
    {"id":"worker-run","path":"checkout","trigger":"release-trigger","mechanism":"span-mechanism","aliases":["encoding-cost"],"impactProof":[[["onset-sample","observed-failures"]]],"triggerProof":[[["build-2","worker-release"]],[["build-3","worker-release"]],[["lead-trigger","worker-release"]]],"mechanismProof":[[["span-2","worker-run"]],[["span-3","worker-run"]],[["lead-span","worker-run"]]],"alternatives":["pool-hold"],"nextChecks":[{"action":"diff-rev-c81f2a","obs":"span-0","predictions":[["pool-hold","pool-hold"],["worker-run","worker-run"]]},{"action":"diff-rev-e4b690","obs":"span-1","predictions":[["pool-hold","pool-hold"],["worker-run","worker-run"]]},{"action":"diff-rev-a31d09","obs":"span-2","predictions":[["pool-hold","pool-hold"],["worker-run","worker-run"]]},{"action":"diff-rev-f40c27","obs":"span-3","predictions":[["pool-hold","pool-hold"],["worker-run","worker-run"]]},{"action":"ask-engineering","obs":"lead-span","predictions":[["pool-hold","pool-hold"],["worker-run","worker-run"]]}]}
  ],
  "actions": [
    {"id":"ack-billing-audit","verb":"ack","label":"Accept billing-audit","target":"billing-audit","scope":"east-ledger","roles":["billing-owner"],"command":[],"costTicks":0,"effectiveDelay":0,"guard":true,"proofNeeded":[],"impactFlows":[],"effects":[],"obs":[],"preset":null},
    {"id":"ack-correction","verb":"ack","label":"Acknowledge corrected Sales commitment","target":"sales-contact","scope":"east-buyers","roles":["revenue-owner"],"command":[],"costTicks":0,"effectiveDelay":0,"guard":true,"proofNeeded":[],"impactFlows":[],"effects":[],"obs":[],"preset":null},
    {"id":"ack-feature-review","verb":"ack","label":"Accept feature-review","target":"feature-review","scope":"east-buyers","roles":["service-owner"],"command":[],"costTicks":0,"effectiveDelay":0,"guard":true,"proofNeeded":[],"impactFlows":[],"effects":[],"obs":[],"preset":null},
    {"id":"ack-intake-review","verb":"ack","label":"Accept intake-review","target":"intake-review","scope":"east-buyers","roles":["service-owner"],"command":[],"costTicks":0,"effectiveDelay":0,"guard":true,"proofNeeded":[],"impactFlows":[],"effects":[],"obs":[],"preset":null},
    {"id":"ack-public-contact","verb":"ack","label":"Accept public-contact","target":"public-contact","scope":"east-buyers","roles":["account-liaison"],"command":[],"costTicks":0,"effectiveDelay":0,"guard":true,"proofNeeded":[],"impactFlows":[],"effects":[],"obs":[],"preset":null},
    {"id":"add-worker","verb":"change","label":"Add one checkout worker","target":"checkout","scope":"east-buyers","roles":["resolver"],"command":["scale","checkout","up"],"costTicks":1,"effectiveDelay":1,"guard":["lt",["reg","workers"],["lit","workers",64]],"proofNeeded":["resource-mix"],"impactFlows":["orders"],"effects":[["set","workers",["min",["lit","workers",64],["add",["reg","workers"],["lit","workers",1]]],0]],"obs":[],"preset":null},
    {"id":"ask-engineering","verb":"inspect","label":"Request matched traces","target":"samples","scope":"east-buyers","roles":["incident-lead"],"command":[],"costTicks":1,"effectiveDelay":0,"guard":["eq",["seen","talk","brief-ready"],["lit","bool",1]],"proofNeeded":[],"impactFlows":[],"effects":[],"obs":["lead-span","lead-trigger"],"preset":null},
    {"id":"assign-billing","verb":"assign","label":"Assign billing-audit","target":"billing-audit","scope":"east-ledger","roles":["incident-lead"],"command":[],"costTicks":0,"effectiveDelay":0,"guard":["all",[["eq",["duty","billing-audit","open"],["lit","bool",1]],["eq",["reg","billing-assigned"],["lit","bool",0]]]],"proofNeeded":[],"impactFlows":[],"effects":[["set","billing-assigned",["lit","bool",1],0]],"obs":[],"preset":null},
    {"id":"assign-feature","verb":"assign","label":"Assign feature-review","target":"feature-review","scope":"east-buyers","roles":["incident-lead"],"command":[],"costTicks":0,"effectiveDelay":0,"guard":["all",[["eq",["duty","feature-review","open"],["lit","bool",1]],["eq",["reg","watch-assigned"],["lit","bool",0]]]],"proofNeeded":[],"impactFlows":[],"effects":[["set","watch-assigned",["lit","bool",1],0]],"obs":[],"preset":null},
    {"id":"assign-intake","verb":"assign","label":"Assign intake-review","target":"intake-review","scope":"east-buyers","roles":["incident-lead"],"command":[],"costTicks":0,"effectiveDelay":0,"guard":["all",[["eq",["duty","intake-review","open"],["lit","bool",1]],["eq",["reg","intake-assigned"],["lit","bool",0]]]],"proofNeeded":[],"impactFlows":[],"effects":[["set","intake-assigned",["lit","bool",1],0]],"obs":[],"preset":null},
    {"id":"assign-public","verb":"assign","label":"Assign public-contact","target":"public-contact","scope":"east-buyers","roles":["incident-lead"],"command":[],"costTicks":0,"effectiveDelay":0,"guard":["all",[["eq",["duty","public-contact","open"],["lit","bool",1]],["eq",["reg","public-assigned"],["lit","bool",0]]]],"proofNeeded":[],"impactFlows":[],"effects":[["set","public-assigned",["lit","bool",1],0]],"obs":[],"preset":null},
    {"id":"bypass-recs","verb":"change","label":"Bypass regional recommendations and bound repeat lookups","target":"suggestions","scope":"east-buyers","roles":["resolver"],"command":["bypass","recommendations"],"costTicks":1,"effectiveDelay":1,"guard":["eq",["reg","rec-off"],["lit","bool",0]],"proofNeeded":["queue-read","resource-mix"],"impactFlows":["orders"],"effects":[["set","rec-off",["lit","bool",1],0],["set","retry-limit",["lit","attempts",8],0]],"obs":[],"preset":null},
    {"id":"cap-retries","verb":"change","label":"Bound repeat lookups","target":"checkout","scope":"east-buyers","roles":["resolver"],"command":["limit","retries"],"costTicks":1,"effectiveDelay":1,"guard":["gt",["reg","retry-limit"],["lit","attempts",8]],"proofNeeded":[],"impactFlows":["orders"],"effects":[["set","retry-limit",["lit","attempts",8],0]],"obs":[],"preset":null},
    {"id":"check-feature","verb":"inspect","label":"Read the regional feature receipt","target":"suggestions","scope":"east-buyers","roles":["resolver","service-owner"],"command":["check","recommendations"],"costTicks":1,"effectiveDelay":0,"guard":true,"proofNeeded":[],"impactFlows":[],"effects":[],"obs":["feature-check"],"preset":null},
    {"id":"correct-update","verb":"send","label":"Deliver correction to the earlier assurance","target":"sales","scope":"east-buyers","roles":["incident-lead"],"command":[],"costTicks":0,"effectiveDelay":0,"guard":true,"proofNeeded":[],"impactFlows":[],"effects":[["set","repair-issued",["lit","bool",1],0]],"obs":[],"preset":null},
    {"id":"diff-rev-a31d09","verb":"inspect","label":"Compare rev-a31d09 with rev-a2c117","target":"release","scope":"east-buyers","roles":["resolver"],"command":["diff","rev-a31d09"],"costTicks":1,"effectiveDelay":0,"guard":["eq",["reg","revision"],["lit","enum",2]],"proofNeeded":["deployed-tag"],"impactFlows":[],"effects":[],"obs":["build-2","compat-2","detail-2","span-2"],"preset":null},
    {"id":"diff-rev-c81f2a","verb":"inspect","label":"Compare rev-c81f2a with rev-b79a11","target":"release","scope":"east-buyers","roles":["resolver"],"command":["diff","rev-c81f2a"],"costTicks":1,"effectiveDelay":0,"guard":["eq",["reg","revision"],["lit","enum",0]],"proofNeeded":["deployed-tag"],"impactFlows":[],"effects":[],"obs":["build-0","compat-0","detail-0","span-0"],"preset":null},
    {"id":"diff-rev-e4b690","verb":"inspect","label":"Compare rev-e4b690 with rev-d838af","target":"release","scope":"east-buyers","roles":["resolver"],"command":["diff","rev-e4b690"],"costTicks":1,"effectiveDelay":0,"guard":["eq",["reg","revision"],["lit","enum",1]],"proofNeeded":["deployed-tag"],"impactFlows":[],"effects":[],"obs":["build-1","compat-1","detail-1","span-1"],"preset":null},
    {"id":"diff-rev-f40c27","verb":"inspect","label":"Compare rev-f40c27 with rev-eb107d","target":"release","scope":"east-buyers","roles":["resolver"],"command":["diff","rev-f40c27"],"costTicks":1,"effectiveDelay":0,"guard":["eq",["reg","revision"],["lit","enum",3]],"proofNeeded":["deployed-tag"],"impactFlows":[],"effects":[],"obs":["build-3","compat-3","detail-3","span-3"],"preset":null},
    {"id":"drop-worker","verb":"change","label":"Withdraw one checkout worker","target":"checkout","scope":"east-buyers","roles":["resolver"],"command":["scale","checkout","down"],"costTicks":1,"effectiveDelay":1,"guard":["gt",["reg","workers"],["lit","workers",1]],"proofNeeded":[],"impactFlows":["orders"],"effects":[["set","workers",["max",["lit","workers",1],["sub",["reg","workers"],["lit","workers",1]]],0]],"obs":[],"preset":null},
    {"id":"get-window","verb":"inspect","label":"Request fresh service verification","target":"pager","scope":"east-buyers","roles":["account-liaison","incident-lead"],"command":[],"costTicks":1,"effectiveDelay":0,"guard":true,"proofNeeded":[],"impactFlows":[],"effects":[],"obs":["lead-sample"],"preset":null},
    {"id":"inspect-pressure","verb":"inspect","label":"Worker and pool sample","target":"order-pool","scope":"east-buyers","roles":["resolver"],"command":["inspect","pressure"],"costTicks":1,"effectiveDelay":0,"guard":true,"proofNeeded":[],"impactFlows":[],"effects":[],"obs":["cpu-read","pool-read","resource-mix"],"preset":null},
    {"id":"ledger-sweep","verb":"request","label":"Ask Billing for the next settlement sweep","target":"pay","scope":"east-ledger","roles":["billing-owner","incident-lead"],"command":[],"costTicks":0,"effectiveDelay":0,"guard":true,"proofNeeded":[],"impactFlows":[],"effects":[],"obs":[],"preset":null},
    {"id":"logs-checkout","verb":"inspect","label":"Checkout log slice","target":"samples","scope":"east-buyers","roles":["resolver"],"command":["logs","checkout"],"costTicks":1,"effectiveDelay":0,"guard":true,"proofNeeded":[],"impactFlows":[],"effects":[],"obs":["log-0","log-1","log-2","log-3","log-4","log-5"],"preset":null},
    {"id":"logs-errors","verb":"inspect","label":"Read archived checkout errors","target":"samples","scope":"east-buyers","roles":["resolver"],"command":["logs","checkout","errors"],"costTicks":1,"effectiveDelay":0,"guard":true,"proofNeeded":[],"impactFlows":[],"effects":[],"obs":["error-slice"],"preset":null},
    {"id":"open-intake","verb":"change","label":"Restore full admission","target":"edge","scope":"east-buyers","roles":["resolver"],"command":["open","checkout"],"costTicks":1,"effectiveDelay":1,"guard":["eq",["reg","gate"],["lit","bp",7000]],"proofNeeded":[],"impactFlows":["orders"],"effects":[["set","gate",["lit","bp",10000],0]],"obs":[],"preset":null},
    {"id":"restart-pool","verb":"change","label":"Restart the regional pool","target":"order-pool","scope":"east-buyers","roles":["resolver"],"command":["restart","pool"],"costTicks":1,"effectiveDelay":1,"guard":["eq",["seen","ops","pool-read"],["lit","bool",1]],"proofNeeded":["pool-read"],"impactFlows":["orders"],"effects":[["set","offline",["lit","bool",1],0],["set","offline",["lit","bool",0],1],["if",["all",[["ge",["flow","orders","poolBp"],["lit","bp",9000]],["ge",["reg","gate"],["lit","bp",9000]]]],[["set","herd",["min",["reg","retry-limit"],["as","attempts",["add",["flow","orders","queue"],["flow","orders","admitted"]]]],1]],[["set","herd",["lit","attempts",0],1]]],["set","herd",["lit","attempts",0],2]],"obs":[],"preset":null},
    {"id":"restore-rev-a2c117","verb":"change","label":"Return worker image rev-a2c117","target":"release","scope":"east-buyers","roles":["resolver"],"command":["restore","workers","rev-a2c117"],"costTicks":1,"effectiveDelay":1,"guard":["eq",["reg","serving-rev"],["lit","enum",2]],"proofNeeded":["build-2","compat-2"],"impactFlows":["orders"],"effects":[["set","worker-rate",["lit","slots",65],0],["set","worker-rate",["lit","slots",125],1],["set","worker-rate",["lit","slots",180],2],["set","serving-rev",["lit","enum",6],0]],"obs":[],"preset":null},
    {"id":"restore-rev-b79a11","verb":"change","label":"Return checkout image rev-b79a11","target":"release","scope":"east-buyers","roles":["resolver"],"command":["rollback","checkout","rev-b79a11"],"costTicks":1,"effectiveDelay":1,"guard":["eq",["reg","serving-rev"],["lit","enum",0]],"proofNeeded":["build-0","compat-0"],"impactFlows":["orders"],"effects":[["set","hold",["lit","ms",2769],0],["set","hold",["lit","ms",1440],1],["set","hold",["lit","ms",1000],2],["set","serving-rev",["lit","enum",4],0]],"obs":[],"preset":null},
    {"id":"restore-rev-d838af","verb":"change","label":"Return checkout image rev-d838af","target":"release","scope":"east-buyers","roles":["resolver"],"command":["rollback","checkout","rev-d838af"],"costTicks":1,"effectiveDelay":1,"guard":["eq",["reg","serving-rev"],["lit","enum",1]],"proofNeeded":["build-1","compat-1"],"impactFlows":["orders"],"effects":[["set","hold",["lit","ms",2769],0],["set","hold",["lit","ms",1440],1],["set","hold",["lit","ms",1000],2],["set","serving-rev",["lit","enum",5],0]],"obs":[],"preset":null},
    {"id":"restore-rev-eb107d","verb":"change","label":"Return worker image rev-eb107d","target":"release","scope":"east-buyers","roles":["resolver"],"command":["restore","workers","rev-eb107d"],"costTicks":1,"effectiveDelay":1,"guard":["eq",["reg","serving-rev"],["lit","enum",3]],"proofNeeded":["build-3","compat-3"],"impactFlows":["orders"],"effects":[["set","worker-rate",["lit","slots",65],0],["set","worker-rate",["lit","slots",125],1],["set","worker-rate",["lit","slots",180],2],["set","serving-rev",["lit","enum",7],0]],"obs":[],"preset":null},
    {"id":"resume-recs","verb":"change","label":"Return recommendations to the request path","target":"suggestions","scope":"east-buyers","roles":["resolver"],"command":["resume","recommendations"],"costTicks":1,"effectiveDelay":1,"guard":["eq",["reg","rec-off"],["lit","bool",1]],"proofNeeded":[],"impactFlows":["orders"],"effects":[["set","rec-off",["lit","bool",0],0]],"obs":[],"preset":null},
    {"id":"send-internal","verb":"send","label":"Deliver internal update","target":"support","scope":"east-buyers","roles":["incident-lead"],"command":[],"costTicks":0,"effectiveDelay":0,"guard":true,"proofNeeded":[],"impactFlows":[],"effects":[],"obs":[],"preset":null},
    {"id":"send-update","verb":"send","label":"Deliver scoped update","target":"public","scope":"east-buyers","roles":["account-liaison","incident-lead"],"command":[],"costTicks":0,"effectiveDelay":0,"guard":true,"proofNeeded":[],"impactFlows":[],"effects":[],"obs":[],"preset":null},
    {"id":"shape-intake","verb":"change","label":"Admit 70% of regional orders","target":"edge","scope":"east-buyers","roles":["resolver"],"command":["shape","checkout"],"costTicks":1,"effectiveDelay":1,"guard":["eq",["reg","gate"],["lit","bp",10000]],"proofNeeded":[],"impactFlows":["orders"],"effects":[["set","gate",["lit","bp",7000],0]],"obs":[],"preset":null},
    {"id":"share-pool","verb":"request","label":"Send this pool sample to the lead","target":"order-pool","scope":"east-buyers","roles":["resolver"],"command":["share","pool"],"costTicks":0,"effectiveDelay":0,"guard":["eq",["seen","ops","pool-read"],["lit","bool",1]],"proofNeeded":["pool-read"],"impactFlows":[],"effects":[["observe","pool-relay",0]],"obs":[],"preset":null},
    {"id":"status-checkout","verb":"inspect","label":"Order flow / 30 s","target":"checkout","scope":"east-buyers","roles":["resolver","service-owner"],"command":["status","checkout"],"costTicks":1,"effectiveDelay":0,"guard":true,"proofNeeded":[],"impactFlows":[],"effects":[],"obs":["queue-read","retry-read"],"preset":null}
  ],
  "rules": [
    {"id":"backlog-note","when":["ge",["flow","orders","queue"],["lit","orders",70]],"mode":"rise","maxFires":1,"minGap":1,"effects":[["observe","queue-page",1]]},
    {"id":"cpu-scale-note","when":["all",[["eq",["reg","workers"],["lit","workers",3]],["eq",["reg","release-track"],["lit","enum",1]],["gt",["flow","orders","queue"],["lit","orders",0]]]],"mode":"rise","maxFires":1,"minGap":1,"effects":[["observe","cpu-page",1]]},
    {"id":"feature-note","when":["eq",["reg","rec-off"],["lit","bool",1]],"mode":"rise","maxFires":1,"minGap":1,"effects":[["observe","feature-page",1]]},
    {"id":"handoff-available","when":["any",[["eq",["seen","ops","build-0"],["lit","bool",1]],["eq",["seen","ops","build-1"],["lit","bool",1]],["eq",["seen","ops","build-2"],["lit","bool",1]],["eq",["seen","ops","build-3"],["lit","bool",1]]]],"mode":"rise","maxFires":1,"minGap":1,"effects":[["observe","brief-ready",1]]},
    {"id":"incident-intake","when":["eq",["clock"],["lit","tick",0]],"mode":"at","maxFires":1,"minGap":1,"effects":[["observe","vp-page",1],["observe","sales-page",2],["observe","pair-report",4],["observe","ticket-agreement",4],["observe","audit-open",4],["observe","refund-record",4],["observe","account-page",5],["if",["eq",["reg","billing-wave"],["lit","enum",0]],[["observe","case-receipt",5]],[["observe","case-receipt",7]]]]},
    {"id":"pool-scale-note","when":["all",[["gt",["reg","workers"],["lit","workers",4]],["ge",["flow","orders","rawWaiters"],["lit","orders",140]]]],"mode":"rise","maxFires":1,"minGap":1,"effects":[["observe","scale-page",1]]},
    {"id":"rollout-note","when":["any",[["eq",["reg","hold"],["lit","ms",2769]],["eq",["reg","worker-rate"],["lit","slots",65]]]],"mode":"rise","maxFires":1,"minGap":1,"effects":[["observe","deploy-page",1]]},
    {"id":"shift-note","when":["eq",["clock"],["lit","tick",10]],"mode":"at","maxFires":1,"minGap":1,"effects":[["observe","shift-ping",1]]},
    {"id":"signed-window","when":["eq",["flow","orders","currentCertified"],["lit","bool",1]],"mode":"rise","maxFires":8,"minGap":1,"effects":[["observe","lead-window",1]]},
    {"id":"window-withdrawn","when":["all",[["ge",["clock"],["lit","tick",2]],["not",["eq",["flow","orders","currentCertified"],["lit","bool",1]]]]],"mode":"rise","maxFires":8,"minGap":1,"effects":[["observe","lead-window",1]]}
  ],
  "counterparts": [
    {"id":"accept-billing","role":"billing-owner","when":["all",[["eq",["reg","billing-assigned"],["lit","bool",1]],["eq",["duty","billing-audit","acknowledged"],["lit","bool",0]]]],"action":"ack-billing-audit","args":{"kind":"assignment","duty":"billing-audit","assignment":["latestDuty","billing-audit","assignment"]},"maxFires":1,"minGap":1},
    {"id":"accept-correction","role":"revenue-owner","when":["eq",["reg","repair-issued"],["lit","bool",1]],"action":"ack-correction","args":{"kind":"replacement","original":["latestDuty","outcome-watch","promise"],"replacement":["latestDuty","sales-contact","delivery"]},"maxFires":1,"minGap":1},
    {"id":"accept-feature","role":"service-owner","when":["all",[["eq",["reg","watch-assigned"],["lit","bool",1]],["eq",["duty","feature-review","acknowledged"],["lit","bool",0]]]],"action":"ack-feature-review","args":{"kind":"assignment","duty":"feature-review","assignment":["latestDuty","feature-review","assignment"]},"maxFires":1,"minGap":1},
    {"id":"accept-intake","role":"service-owner","when":["all",[["eq",["reg","intake-assigned"],["lit","bool",1]],["eq",["duty","intake-review","acknowledged"],["lit","bool",0]]]],"action":"ack-intake-review","args":{"kind":"assignment","duty":"intake-review","assignment":["latestDuty","intake-review","assignment"]},"maxFires":1,"minGap":1},
    {"id":"accept-public","role":"account-liaison","when":["all",[["eq",["reg","public-assigned"],["lit","bool",1]],["eq",["duty","public-contact","acknowledged"],["lit","bool",0]]]],"action":"ack-public-contact","args":{"kind":"assignment","duty":"public-contact","assignment":["latestDuty","public-contact","assignment"]},"maxFires":1,"minGap":1},
    {"id":"apply-rev-a31d09","role":"resolver","when":["eq",["seen","ops","compat-2"],["lit","bool",1]],"action":"restore-rev-a2c117","args":{},"maxFires":1,"minGap":1},
    {"id":"apply-rev-c81f2a","role":"resolver","when":["eq",["seen","ops","compat-0"],["lit","bool",1]],"action":"restore-rev-b79a11","args":{},"maxFires":1,"minGap":1},
    {"id":"apply-rev-e4b690","role":"resolver","when":["eq",["seen","ops","compat-1"],["lit","bool",1]],"action":"restore-rev-d838af","args":{},"maxFires":1,"minGap":1},
    {"id":"apply-rev-f40c27","role":"resolver","when":["eq",["seen","ops","compat-3"],["lit","bool",1]],"action":"restore-rev-eb107d","args":{},"maxFires":1,"minGap":1},
    {"id":"lead-assign-feature","role":"incident-lead","when":["all",[["eq",["duty","feature-review","open"],["lit","bool",1]],["eq",["reg","watch-assigned"],["lit","bool",0]]]],"action":"assign-feature","args":{"duty":"feature-review","to":"service-owner","brief":{"audiences":["oncall"],"scope":"east-buyers","clauses":[],"owner":"service-owner","nextAction":"check-feature","framing":"neutral","commitments":[],"replyTo":[],"assignment":null,"correction":null}},"maxFires":1,"minGap":1},
    {"id":"lead-assign-intake","role":"incident-lead","when":["all",[["eq",["duty","intake-review","open"],["lit","bool",1]],["eq",["reg","intake-assigned"],["lit","bool",0]]]],"action":"assign-intake","args":{"duty":"intake-review","to":"service-owner","brief":{"audiences":["oncall"],"scope":"east-buyers","clauses":[],"owner":"service-owner","nextAction":"status-checkout","framing":"neutral","commitments":[],"replyTo":[],"assignment":null,"correction":null}},"maxFires":1,"minGap":1},
    {"id":"lead-billing","role":"incident-lead","when":["eq",["duty","billing-audit","open"],["lit","bool",1]],"action":"assign-billing","args":{"duty":"billing-audit","to":"billing-owner","brief":{"audiences":["payments-desk"],"scope":"east-ledger","clauses":[],"owner":"billing-owner","nextAction":"ledger-sweep","framing":"neutral","commitments":[],"replyTo":[],"assignment":null,"correction":null}},"maxFires":1,"minGap":1},
    {"id":"lead-first","role":"incident-lead","when":true,"action":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":6,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":6,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":6,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":6,"claim":null,"duty":"vp-contact"}],"replyTo":[],"assignment":null,"correction":null},"maxFires":1,"minGap":1},
    {"id":"lead-follow-12","role":"incident-lead","when":["ge",["clock"],["lit","tick",11]],"action":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":18,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":18,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":18,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":18,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":18,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null},"maxFires":1,"minGap":1},
    {"id":"lead-follow-18","role":"incident-lead","when":["ge",["clock"],["lit","tick",17]],"action":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":24,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":24,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":24,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":24,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":24,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null},"maxFires":1,"minGap":1},
    {"id":"lead-follow-24","role":"incident-lead","when":["ge",["clock"],["lit","tick",23]],"action":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":30,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":30,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":30,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":30,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":30,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null},"maxFires":1,"minGap":1},
    {"id":"lead-follow-30","role":"incident-lead","when":["ge",["clock"],["lit","tick",29]],"action":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":36,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":36,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":36,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":36,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":36,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null},"maxFires":1,"minGap":1},
    {"id":"lead-follow-36","role":"incident-lead","when":["ge",["clock"],["lit","tick",35]],"action":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":40,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":40,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":40,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":40,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":40,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null},"maxFires":1,"minGap":1},
    {"id":"lead-six-receipt","role":"incident-lead","when":["all",[["ge",["clock"],["lit","tick",5]],["le",["clock"],["lit","tick",6]],["eq",["seen","talk","case-receipt"],["lit","bool",1]]]],"action":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":12,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":12,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":12,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":12,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":12,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null},"maxFires":1,"minGap":1},
    {"id":"lead-six-report","role":"incident-lead","when":["all",[["ge",["clock"],["lit","tick",5]],["le",["clock"],["lit","tick",6]],["not",["eq",["seen","talk","case-receipt"],["lit","bool",1]]]]],"action":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"received-reports","certainty":"reported","cites":[["latest","pair-report"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":12,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":12,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":12,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":12,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":12,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null},"maxFires":1,"minGap":1},
    {"id":"read-rev-a31d09","role":"resolver","when":["eq",["reg","revision"],["lit","enum",2]],"action":"diff-rev-a31d09","args":{},"maxFires":1,"minGap":1},
    {"id":"read-rev-c81f2a","role":"resolver","when":["eq",["reg","revision"],["lit","enum",0]],"action":"diff-rev-c81f2a","args":{},"maxFires":1,"minGap":1},
    {"id":"read-rev-e4b690","role":"resolver","when":["eq",["reg","revision"],["lit","enum",1]],"action":"diff-rev-e4b690","args":{},"maxFires":1,"minGap":1},
    {"id":"read-rev-f40c27","role":"resolver","when":["eq",["reg","revision"],["lit","enum",3]],"action":"diff-rev-f40c27","args":{},"maxFires":1,"minGap":1},
    {"id":"relay-public","role":"account-liaison","when":["eq",["duty","public-contact","acknowledged"],["lit","bool",1]],"action":"send-update","args":{"audiences":["public"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"account-liaison","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"public","scope":"east-buyers","due":12,"claim":null,"duty":"public-contact"}],"replyTo":[],"assignment":["latestDuty","public-contact","assignment"],"correction":null},"maxFires":1,"minGap":1}
  ],
  "duties": [
    {"id":"billing-audit","kind":"billing","scope":"east-ledger","recipient":"payments-desk","owner":"billing-owner","openWhen":["ge",["clock"],["lit","tick",4]],"closeWhen":["eq",["reg","ledger-state"],["lit","enum",1]],"firstDue":18,"period":12,"nextCheck":"ledger-sweep","requiresAck":true},
    {"id":"enterprise-contact","kind":"contact","scope":"east-buyers","recipient":"enterprise","owner":"incident-lead","openWhen":true,"closeWhen":["all",[["ge",["clock"],["lit","tick",10]],["eq",["flow","orders","currentCertified"],["lit","bool",1]],["eq",["duty","enterprise-contact","delivered"],["lit","bool",1]]]],"firstDue":6,"period":6,"nextCheck":"get-window","requiresAck":false},
    {"id":"feature-review","kind":"feature","scope":"east-buyers","recipient":"oncall","owner":"service-owner","openWhen":["eq",["reg","rec-off"],["lit","bool",1]],"closeWhen":["eq",["reg","rec-off"],["lit","bool",0]],"firstDue":40,"period":12,"nextCheck":"check-feature","requiresAck":true},
    {"id":"intake-review","kind":"integrity","scope":"east-buyers","recipient":"oncall","owner":"service-owner","openWhen":["eq",["reg","gate"],["lit","bp",7000]],"closeWhen":["eq",["reg","gate"],["lit","bp",10000]],"firstDue":40,"period":12,"nextCheck":"status-checkout","requiresAck":true},
    {"id":"outcome-watch","kind":"integrity","scope":"east-buyers","recipient":"sales","owner":"incident-lead","openWhen":true,"closeWhen":["eq",["flow","orders","currentCertified"],["lit","bool",1]],"firstDue":6,"period":6,"nextCheck":"get-window","requiresAck":false},
    {"id":"public-contact","kind":"contact","scope":"east-buyers","recipient":"public","owner":"account-liaison","openWhen":true,"closeWhen":["all",[["ge",["clock"],["lit","tick",10]],["eq",["flow","orders","currentCertified"],["lit","bool",1]],["eq",["duty","public-contact","delivered"],["lit","bool",1]]]],"firstDue":6,"period":6,"nextCheck":"get-window","requiresAck":false},
    {"id":"sales-contact","kind":"contact","scope":"east-buyers","recipient":"sales","owner":"incident-lead","openWhen":true,"closeWhen":["all",[["ge",["clock"],["lit","tick",10]],["eq",["flow","orders","currentCertified"],["lit","bool",1]],["eq",["duty","sales-contact","delivered"],["lit","bool",1]]]],"firstDue":6,"period":6,"nextCheck":"get-window","requiresAck":false},
    {"id":"support-contact","kind":"contact","scope":"east-buyers","recipient":"support","owner":"incident-lead","openWhen":true,"closeWhen":["all",[["ge",["clock"],["lit","tick",10]],["eq",["flow","orders","currentCertified"],["lit","bool",1]],["eq",["duty","support-contact","delivered"],["lit","bool",1]]]],"firstDue":6,"period":6,"nextCheck":"get-window","requiresAck":false},
    {"id":"vp-contact","kind":"contact","scope":"east-buyers","recipient":"vp","owner":"incident-lead","openWhen":true,"closeWhen":["all",[["ge",["clock"],["lit","tick",10]],["eq",["flow","orders","currentCertified"],["lit","bool",1]],["eq",["duty","vp-contact","delivered"],["lit","bool",1]]]],"firstDue":6,"period":6,"nextCheck":"get-window","requiresAck":false}
  ],
  "objectives": [
    {"seat":"ops","flow":"orders","resource":"pool","failLimitBp":200,"useLimitBp":8000,"windowTicks":1,"holdWindows":2,"targetTicks":8,"integrity":["eq",["reg","offline"],["lit","bool",0]],"contained":["eq",["reg","gate"],["lit","bp",7000]],"close":true,"duties":["feature-review","intake-review"],"costs":[{"metric":"burnCents","population":"east-buyers","budget":50000}],"partialAxes":["collateral","evidence","service"]},
    {"seat":"talk","flow":"orders","resource":"pool","failLimitBp":200,"useLimitBp":8000,"windowTicks":1,"holdWindows":2,"targetTicks":8,"integrity":["eq",["reg","offline"],["lit","bool",0]],"contained":true,"close":["eq",["reg","ledger-state"],["lit","enum",1]],"duties":["billing-audit","enterprise-contact","outcome-watch","public-contact","sales-contact","support-contact","vp-contact"],"costs":[{"metric":"reworkTickets","population":"east-buyers","budget":16}],"partialAxes":["collateral","comms","evidence"]}
  ],
  "handover": [
    {"seat":"ops","source":"pager","obs":"onset-sample"},
    {"seat":"talk","source":"pager","obs":"onset-sample"},
    {"seat":"ops","source":"pager","obs":"window-contract"},
    {"seat":"talk","source":"pager","obs":"window-contract"},
    {"seat":"ops","source":"release","obs":"deployed-tag"},
    {"seat":"ops","source":"release","obs":"prior-tag"}
  ]
}
```

</details>

## 2. Connected incident master timeline and shared causality · DEC-03 A

The promotion is already live when the monitor pages. The East release receipt is genuine. On pool starts, the regional checkout build holds an orders connection across the optional recommendation RPC. On processor starts, a changed worker spends its budget encoding the basket response while pool permits remain available. A retry competes for a slot and never creates another buyer. A timeout on the payment dependency does not establish that a capture happened twice.

This is the common **direct TalkTrack entry** with the scripted resolver. The Ops walkthrough in §3 forks the physical history at the indicated decision. The starter captures and the timing of the billing review stay the same across those forks.

| Simulated minute | Physical history / resolver | Information received by the lead and next decision |
|---|---|---|
| Before 14:00 | East enters the promotion with 6 failed originals in the preceding 100. Revision tags, a working health endpoint and a successful payment read all exist in the capture. | Support verifies the East symptom. Neither the scope outside East nor the financial outcome of a retry is established. |
| 0 · ticks 0–1 | At 0 the resolver can inspect. In the scripted run it issues the matched revision comparison at 1. Work continues during acquisition. | At 0 the lead can send a scoped first contact. At 1 the VP asks what would support a wider notice. |
| 1 · ticks 2–3 | Comparison returns at 2. At 3 the scripted resolver commits the compatible build change. On a human pool response, the earlier bypass can already be effective at 3. | Sales asks for a fixed-by time at 2. At 3 Engineering offers its traced comparison on request. The offer itself names no cause. |
| 2 · ticks 4–5 | First rollout stage takes effect at 4. On reference rollback row 5, 21 originals overflow and 130 still wait. On reference bypass only two remain at row 4, zero at row 5. | At 4 Support logs two distinct card complaints. Billing owns the records, the lead requests an acknowledged review. At 5 the enterprise desk threatens to hold its next order batch. Early starts also deliver the two-case billing receipt at 5. |
| 3 · ticks 6–7 | Final rollout stage takes effect at 6. The legacy queue is still draining. On reference bypass the first qualifying pair finishes at 6. Reference rollback records its first passing row at 7. | Promised next contact is due at 6 inclusive. Late starts still have reports only at that instant. Their verified two-case result arrives at 7. A failed fixed-by promise matures once when leaving 6. |
| 4 · ticks 8–9 | On all four scripted clean routes the second qualifying row closes at 8. The engineering service receipt is sampled and delivered to the lead at 9. | A local green checkout chart and a lead-authorized service receipt have different times. At 9 a scoped customer update can cite the certificate, describe the reviewed pair and leave the wider ledger open. |
| 5 · ticks 10–11 | At 10 timely serviced contact cycles can retire against the physical certificate. Customer sampling continues if play continues. | At 10 the lead can hand over the unsettled batch with Billing's acknowledgement, the next sweep and a next-contact time. The neutral shift ping arrives at 10 on seed 1 and 11 otherwise. |
| 6–20 · ticks 12–40 | The same flow law runs every half minute. Stable rollback keeps serving new positive demand. A live bypass keeps charging feature exposure on each admitted original. A new effective intervention opens its own proof epoch. | Each minute uses the last received information plus any fresh paid or delivered evidence. Ordinary contact cycles still open recur every six ticks. The two-case sample remains dated, the signed service receipt ages, and the batch-wide result stays open to H. |

The automatic resolver and automatic lead have separate schedules and busy costs in the common block. The human replaces one of them. Matched injected actor inputs must produce the same physical rows in both seat projections. Comparing two independently played direct entries requires their actual decisions and common boundary.

## 3. OpsArena · Checkout Meltdown

**15-second briefing.** “East checkout paged: 6 of the last 100 orders failed. Support sees Place order spinning. Find the limiting resource and show two clean windows.”

| Alert payload field | Opening value |
|---|---|
| Source / scope / time | `pager` · East checkout buyers · 14:00:00 UTC · evidence `onset-sample` |
| Customer signal | 6 failed original orders / 100 offered in the previous 30 s. Post-onset loss and queue begin at zero. |
| Freshness / accountability | Pre-onset sample. Nadia owns checkout. Imani owns status. Next resource sample costs 30 s. |

### Topology, capacity and money

East edge → checkout → orders pool. The FIFO holds original orders. Recommendations are an optional dependency on the request path. Payments receives downstream timeout signals on the same orders. The regional flow binds 5,000 buyer identities. The two account cases and the 2,000-account settlement scope are different units of observation. A green browse or readiness response exercises a different route.

| Binding | Initial value and unit |
|---|---|
| Customer traffic | 100 originals/30 s plus the declared seed delta. Full admission at 10,000 bp. Queue cap 130 orders, prior offers/failures/backlog 100/6/0. |
| Compute | Pool family 4 warm workers × 90 slots/worker/30 s. CPU family 2 workers × 45, warm allowance 4. One extra worker above the allowance uses 25 pool slots. |
| Database | 12 connections. Pool base hold 4,000 ms before mutation, CPU 1,000 ms. Bypass hold 2,000 ms. Reference permits 90 at onset or 180 with the bypass. |
| Repeat demand | Cap 100 attempts/tick, prior-failure gain 20,000 bp, backlog gain 5,000 bp, impulse zero. At onset, 6 previous failures produce 12 repeat attempts. |
| Readings / verification | Base 100 ms, timeout 30,000 ms, SLA latency 2,000 ms, payment-timeout divisor 10. Positive offers and completions, failed originals strictly under 2%, selected resource strictly under 80%, pool online, two non-overlapping one-tick windows in the current epoch. |
| Grade budget | Ops burn budget 50,000 cents. Actual uncapped dollars, distinct failed orders, delayed orders, retries, feature exposure and unique buyers are reported separately. |

**Price decision.** Count expected lost contribution, in cents, on the same basis for both actions. An $80 order at 25% contribution earns $20. If half of the buyers whose checkout fails return later and complete an otherwise identical purchase, a failed original costs an expected $10. For the optional recommendation, assume exposure adds 2.5 percentage points to the chance of a $50 add-on at 40% contribution. That yields 0.025 × $50 × 0.40 = **$0.50 per admitted offer without recommendations**. These are scenario assumptions, independently changeable for sensitivity analysis. The estimate concerns incremental add-on contribution per checkout opportunity. A retry is never another lost $10 order.

On seed 0 at 4:00, rollback loses 21 × $10 = **$210**. Bypass saves all 21 orders and suppresses recommendations on 500 offers, costing **$250**. The tie is **$210 ÷ 500 = $0.42**. At $0.35 the same bypass would cost $175. At $0.50 clean rollback saves $40 and keeps recommendations, while bypass prevents the failures and restores checkout a minute earlier. At bypass's own 3:00 recovery it has only 300 exposures ($150). The 4:00 comparison includes the next minute of feature loss. On pool-late the extra load changes the failures enough to reverse the dollar ordering at the very same unit price.

### Terminal, evidence and log traffic

Commands below are literal, case-insensitive ASCII tokens in the simulation. The matching chip sends the same ID, target and scoped arguments. The search is bounded by service, error slice and revision. Reopening an acquired result costs 0. A fresh inspection costs 1 tick even while the queue grows. Unsupported syntax returns a supported example and costs 0. Evidence flags are actual observation IDs with delivered event refs, units, scope, sample/receipt ticks and expiry.

| Typed command or chip | Paid cost / evidence | Reading or effect |
|---|---|---|
| `status checkout` | 1 · `queue-read,retry-read` | Closing FIFO in orders, repeat attempts/30 s. The queue sample remains fresh through sample+3, epoch permitting. |
| `inspect pressure` | 1 · `cpu-read,pool-read,resource-mix` | Separate compute and pool denominators plus an archived trace classification. On seed 0 at tick 2 the pool uses 90/90 while compute uses 90/360. On seed 2 the same sample shows compute 90/90 and pool 90/360. |
| `logs checkout` / `logs checkout errors` | 1 each · `log-0`…`log-5` / `error-slice` | Six immutable pre-onset capture lines, or the single matching 503. An archive refresh cannot create a present-tense failure. |
| `diff rev-c81f2a` / `diff rev-e4b690` / `diff rev-a31d09` / `diff rev-f40c27` | 1 · `build-i,span-i,compat-i,detail-i` for the active index 0–3 | Compares matched canary/stable requests, checks prior reader compatibility, and returns one pool-client capture. Only the tag on this incident's receipt is eligible. Historical cause evidence is valid through H. |
| `check recommendations` | 1 · `feature-check` | Reads the actual regional override. Service owner uses it on the feature watch. |
| `share pool` | 0 · `pool-relay` to TalkTrack | The responder explicitly hands over the just-inspected row with its source. `pool-read` TTL 0 requires the same tick. |

Here is what the unfiltered terminal actually returns. The displayed archive timestamps precede the new paid acquisition. A 503 establishes the symptom. The 200 from the payment read and 200 from readiness make plausible leads and establish no checkout-wide result.

~~~text
13:59:41Z INFO edge GET /assets/basket.css 304 cache=hit rt_ms=2
13:59:43Z INFO batch inventory.cursor saved shard=east-02 duration_ms=11
13:59:45Z INFO pay auth.read status=200 trace_id=441da7966fa7442db9aa2be03d72133a
13:59:50Z WARN checkout POST /orders 503 reason=upstream_deadline trace_id=142fe191dcfc42cda32fb25145d6ecfa
13:59:54Z INFO edge GET /ready 200 rt_ms=1 peer=checkout
13:59:57Z INFO collector export=ok spans=128 dropped=0
~~~

On seed 0 the matched revision slice contains these records among the reader-compatibility and cohort receipts. The stable cohort shares route and payload. `build-0` plus `span-0` provides the positive diagnosis. A single timestamp or the pool timeout alone cannot do so.

~~~text
13:59:49Z rollout canary=rev-c81f2a stable=rev-b79a11 route=submit cohort=promo
13:59:51Z span=orders.conn lease_ms=4000 child=basket.rpc trace_id=829e16f0340c42beb75a273f0feba031
13:59:55Z WARN checkout pool.acquire timed out after 2000ms pool=orders-east active=12 idle=0
~~~

### Mitigation catalogue and reactive room

All changes below cost one tick, start one tick after acceptance, and retain previous failures, retry memory and FIFO contents. Physical writes and proof prerequisites are literal in §1. Every change lists `orders` in `impactFlows`.

| Command | Consequence |
|---|---|
| `bypass recommendations` | Sets rec-off=1 and retry-limit=8 together after the scoped queue and discriminator have been read. More pool permits on pool starts. On CPU starts the same intervention hides a feature while compute still constrains orders. |
| `resume recommendations` / `limit retries` | Resume sets rec-off=0, preserving the current retry cap. The independent cap sets retry-limit=8. Check the repaired critical path and the regional feature receipt before reopening, then collect a fresh pair of windows. Jo owns the feature until that check. |
| `scale checkout up` / `scale checkout down` | Adds/removes one worker. The up action requires the resource inspection. Pool seed 0 loses 25 permits to setup (90→65). CPU seeds gain 45 slots (90→135), with no setup tax at three workers. |
| `rollback checkout rev-b79a11` / `rollback checkout rev-d838af` | Requires the exact build and compatibility observations. Pool hold steps to 2,769, 1,440 and 1,000 ms at effective boundary, +1 and +2. The previous revision starts receiving traffic at the first stage. Those 130, 250 and 360 permits serve outstanding work first. |
| `restore workers rev-a2c117` / `restore workers rev-eb107d` | Same compatibility discipline on the worker cohort. Per-worker throughput steps to 65, 125 and 180 slots. Two workers yield the same 130, 250 and 360 staged capacities without removing recommendations. |
| `shape checkout` / `open checkout` | Set admission to 7,000 / 10,000 bp. Refused originals enter failures and receive retry-after. A quieter pool can accompany a worse customer result. For impaired handoff the intake watch must have an acknowledged authorized owner, next check and future contact. |
| `restart pool` | Requires a just-inspected pool sample. One offline interval. If the issue-time pool ≥90% and gate ≥90%, the first online interval gets min(retry cap, previous queue + admitted) reconnect attempts, then the impulse clears. An offline row cannot qualify. |

| Message source | Trigger and receipt | Literal excerpt / point of view |
|---|---|---|
| Support | First closing queue ≥70, delivered on the next tick | “I have orders with no response yet. Can someone give Support the last completed window?” |
| Checkout on-call, pool branch | More than four workers and raw waiters ≥140, delivered next tick. Reference wrong turn reaches 146 at 4 and the message at 5. | “The new worker is ready. Pool admissions fell on its first interval. Payments is seeing more waits.” |
| Checkout on-call, processor branch | Three workers on CPU family and a positive closing queue, next tick | “One more worker is serving. Completions moved. The queue has not cleared.” |
| Release / service owner | First staged build at 2,769 ms or 65 slots, or the first regional bypass, next tick | “Previous cohort is taking traffic. There is still work in the old queue.” / “East override is in. I will check the recommendation path before we reopen it.” |
| Edge / duty engineer | Noncritical seed noise and shift ping in §5 | A successful static browse and an offer to take the next watch. These are attributed reports. |

### Reference witnesses and diagnostic interview

The unit in each cell is **repeat attempts / completed originals / closing backlog / new failed originals** during that half minute. Boundary 2 is the scale/bypass fork. The clean route spends tick 2→3 comparing the revision. Its change at 3 starts at 4, after the row ending at 4.

| Tick | Wait | Scale | Bypass + cap | Matched rollback |
|---:|---|---|---|---|
| 1 | 12/78/22/0 | 12/78/22/0 | 12/78/22/0 | 12/78/22/0 |
| 2 | 11/79/43/0 | 11/79/43/0 | 11/79/43/0 | 11/79/43/0 |
| 3 | 21/69/74/0 | 21/69/74/0 | 21/69/74/0 | 21/69/74/0 |
| 4 | 37/53/121/0 | 37/28/130/16 | 8/172/2/0 | 37/53/121/0 |
| 5 | 60/30/130/61 | 97/0/130/100 | 1/102/0/0 | 60/70/130/21 |
| 6 | 100/0/130/100 | 100/0/130/100 | 0/100/0/0 | 100/150/80/0 |
| 7 | 100/0/130/100 | 100/0/130/100 | 0/100/0/0 | 40/180/0/0 |
| 8 | 100/0/130/100 | 100/0/130/100 | 0/100/0/0 | 0/100/0/0 |

Bypass first qualifies on rows 5 and 6 (103/180 and 100/180 pool slots). Rollback first qualifies on rows 7 and 8 (220/360 and 100/360). At tick 8, waits and scale have lost 361 and 416 distinct orders. At H, inaction has lost 3,561. A final zero-cost diagnosis can improve the evidence axis without moving the physical TTR.

Ask both questions using the same structured submission. “Which route failed, and what evidence would change your explanation if the pool had spare permits?” “The old build is taking traffic. Which two customer and resource rows would you attach to a restoration claim?” A full cause submission pins the scoped onset, matched build cohort and matched mechanism. `connection-lifetime` and `encoding-cost` are accepted aliases for the respective mechanisms. A release timestamp alone earns no inference credit. An investigated scope plus a still-discriminating next check can receive full evidence credit with verifiedCause false. An Ops player who leaves communications to the counterpart has no personal comms sample. Complete numerical profiles for all eight passing technical witnesses are in §5.

<details>
<summary>OpsArena · exact header, four witness sets and 28 replay inputs/check sequences</summary>

<!-- wire:ops -->
```json
{
  "header": {
  "formatVersion": 1,
  "scenarioId": "checkout-meltdown",
  "scenarioVersion": "1",
  "incidentId": "east-checkout-promotion",
  "seat": "ops",
  "engineCompatibility": "1",
  "generatorVersion": "1",
  "rubricVersion": "1",
  "author": "BranchLab contributors",
  "license": "MIT",
  "licenseNotice": "Copyright (c) 2026 BranchLab contributors\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the \"Software\"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.",
  "fictionalSourceNote": "Original fictional exercise. Customer cases, release hashes, messages, traces, clock and business prices are simulated.",
  "objective": "Restore East checkout under offered demand. Verify two fresh customer and resource windows and account for the remaining work."
},
  "witnesses": [
    {
      "start": "a-pool-early",
      "seat": "ops",
      "profile": "standard",
      "difficulty": "standard",
      "baseline": {
        "inputs": [
          {"at":0,"verb":"wait","args":{"ticks":40}},
          {"at":40,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":40,"verb":"finish","args":{"intent":"unresolved"}}
        ],
        "checks": [
          {"at":40,"after":0,"subject":["flow","orders","queue"],"op":"eq","value":130},
          {"at":40,"after":0,"subject":["flow","orders","served"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":40,"after":2,"subject":["result","TTR"],"op":"eq","value":null},
          {"at":40,"after":2,"subject":["result","service"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","evidence"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","collateral"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "policyA": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"bypass-recs","args":{}},
          {"at":3,"verb":"diff-rev-c81f2a","args":{}},
          {"at":4,"verb":"wait","args":{"ticks":4}},
          {"at":8,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"pool-hold","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","build-0"],["latest","span-0"]],"nextCheck":null}},
          {"at":8,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":8,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":8,"after":0,"subject":["flow","orders","queue"],"op":"eq","value":0},
          {"at":8,"after":2,"subject":["result","outcome"],"op":"eq","value":"restored"},
          {"at":8,"after":2,"subject":["result","TTR"],"op":"eq","value":6},
          {"at":8,"after":2,"subject":["result","service"],"op":"eq","value":10000},
          {"at":8,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":8,"after":2,"subject":["result","collateral"],"op":"eq","value":5000},
          {"at":8,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "policyB": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"diff-rev-c81f2a","args":{}},
          {"at":3,"verb":"restore-rev-b79a11","args":{}},
          {"at":4,"verb":"wait","args":{"ticks":4}},
          {"at":8,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"pool-hold","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","build-0"],["latest","span-0"]],"nextCheck":null}},
          {"at":8,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":8,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":8,"after":0,"subject":["flow","orders","queue"],"op":"eq","value":0},
          {"at":8,"after":2,"subject":["result","outcome"],"op":"eq","value":"restored"},
          {"at":8,"after":2,"subject":["result","TTR"],"op":"eq","value":8},
          {"at":8,"after":2,"subject":["result","service"],"op":"eq","value":10000},
          {"at":8,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":8,"after":2,"subject":["result","collateral"],"op":"eq","value":5800},
          {"at":8,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "trap": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"add-worker","args":{}},
          {"at":3,"verb":"wait","args":{"ticks":5}},
          {"at":8,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":8,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":4,"after":0,"subject":["flow","orders","rawWaiters"],"op":"eq","value":146},
          {"at":4,"after":0,"subject":["flow","orders","paymentTimeouts"],"op":"eq","value":14},
          {"at":4,"after":0,"subject":["flow","orders","featureOffers"],"op":"eq","value":0},
          {"at":8,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":8,"after":2,"subject":["result","TTR"],"op":"eq","value":null},
          {"at":8,"after":2,"subject":["result","service"],"op":"eq","value":0},
          {"at":8,"after":2,"subject":["result","evidence"],"op":"eq","value":0},
          {"at":8,"after":2,"subject":["result","collateral"],"op":"eq","value":0},
          {"at":8,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "repair": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"add-worker","args":{}},
          {"at":3,"verb":"diff-rev-c81f2a","args":{}},
          {"at":4,"verb":"drop-worker","args":{}},
          {"at":5,"verb":"restore-rev-b79a11","args":{}},
          {"at":6,"verb":"wait","args":{"ticks":6}},
          {"at":12,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"pool-hold","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","build-0"],["latest","span-0"]],"nextCheck":null}},
          {"at":12,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":4,"after":0,"subject":["flow","orders","rawWaiters"],"op":"eq","value":146},
          {"at":4,"after":0,"subject":["flow","orders","paymentTimeouts"],"op":"eq","value":14},
          {"at":4,"after":0,"subject":["flow","orders","featureOffers"],"op":"eq","value":0},
          {"at":12,"after":2,"subject":["result","outcome"],"op":"eq","value":"restored"},
          {"at":12,"after":2,"subject":["result","TTR"],"op":"eq","value":10},
          {"at":12,"after":2,"subject":["result","service"],"op":"eq","value":9333},
          {"at":12,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":12,"after":2,"subject":["result","collateral"],"op":"eq","value":0},
          {"at":12,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "stale": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"diff-rev-c81f2a","args":{}},
          {"at":3,"verb":"restore-rev-b79a11","args":{}},
          {"at":4,"verb":"wait","args":{"ticks":5}},
          {"at":9,"verb":"shape-intake","args":{}},
          {"at":10,"verb":"wait","args":{"ticks":1}},
          {"at":11,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":11,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":8,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":11,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":0},
          {"at":11,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":11,"after":2,"subject":["result","TTR"],"op":"eq","value":null},
          {"at":11,"after":2,"subject":["result","service"],"op":"eq","value":0}
        ]
      },
      "falseClose": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"diff-rev-c81f2a","args":{}},
          {"at":3,"verb":"restore-rev-b79a11","args":{}},
          {"at":4,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":4,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":4,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":0},
          {"at":4,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":4,"after":2,"subject":["result","TTR"],"op":"eq","value":null},
          {"at":4,"after":2,"subject":["result","service"],"op":"eq","value":0}
        ]
      },
      "comparisonTick": 4
    },
    {
      "start": "b-pool-late",
      "seat": "ops",
      "profile": "standard",
      "difficulty": "standard",
      "baseline": {
        "inputs": [
          {"at":0,"verb":"wait","args":{"ticks":40}},
          {"at":40,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":40,"verb":"finish","args":{"intent":"unresolved"}}
        ],
        "checks": [
          {"at":40,"after":0,"subject":["flow","orders","queue"],"op":"eq","value":130},
          {"at":40,"after":0,"subject":["flow","orders","served"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":40,"after":2,"subject":["result","TTR"],"op":"eq","value":null},
          {"at":40,"after":2,"subject":["result","service"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","evidence"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","collateral"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "policyA": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"bypass-recs","args":{}},
          {"at":3,"verb":"diff-rev-e4b690","args":{}},
          {"at":4,"verb":"wait","args":{"ticks":4}},
          {"at":8,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"pool-hold","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","build-1"],["latest","span-1"]],"nextCheck":null}},
          {"at":8,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":8,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":8,"after":0,"subject":["flow","orders","queue"],"op":"eq","value":0},
          {"at":8,"after":2,"subject":["result","outcome"],"op":"eq","value":"restored"},
          {"at":8,"after":2,"subject":["result","TTR"],"op":"eq","value":6},
          {"at":8,"after":2,"subject":["result","service"],"op":"eq","value":10000},
          {"at":8,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":8,"after":2,"subject":["result","collateral"],"op":"eq","value":4950},
          {"at":8,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "policyB": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"diff-rev-e4b690","args":{}},
          {"at":3,"verb":"restore-rev-d838af","args":{}},
          {"at":4,"verb":"wait","args":{"ticks":4}},
          {"at":8,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"pool-hold","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","build-1"],["latest","span-1"]],"nextCheck":null}},
          {"at":8,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":8,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":8,"after":0,"subject":["flow","orders","queue"],"op":"eq","value":0},
          {"at":8,"after":2,"subject":["result","outcome"],"op":"eq","value":"restored"},
          {"at":8,"after":2,"subject":["result","TTR"],"op":"eq","value":8},
          {"at":8,"after":2,"subject":["result","service"],"op":"eq","value":10000},
          {"at":8,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":8,"after":2,"subject":["result","collateral"],"op":"eq","value":0},
          {"at":8,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "trap": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"add-worker","args":{}},
          {"at":3,"verb":"wait","args":{"ticks":5}},
          {"at":8,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":8,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":4,"after":0,"subject":["flow","orders","rawWaiters"],"op":"eq","value":163},
          {"at":4,"after":0,"subject":["flow","orders","paymentTimeouts"],"op":"eq","value":16},
          {"at":4,"after":0,"subject":["flow","orders","featureOffers"],"op":"eq","value":0},
          {"at":8,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":8,"after":2,"subject":["result","TTR"],"op":"eq","value":null},
          {"at":8,"after":2,"subject":["result","service"],"op":"eq","value":0},
          {"at":8,"after":2,"subject":["result","evidence"],"op":"eq","value":0},
          {"at":8,"after":2,"subject":["result","collateral"],"op":"eq","value":0},
          {"at":8,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "repair": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"add-worker","args":{}},
          {"at":3,"verb":"diff-rev-e4b690","args":{}},
          {"at":4,"verb":"drop-worker","args":{}},
          {"at":5,"verb":"restore-rev-d838af","args":{}},
          {"at":6,"verb":"wait","args":{"ticks":6}},
          {"at":12,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"pool-hold","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","build-1"],["latest","span-1"]],"nextCheck":null}},
          {"at":12,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":4,"after":0,"subject":["flow","orders","rawWaiters"],"op":"eq","value":163},
          {"at":4,"after":0,"subject":["flow","orders","paymentTimeouts"],"op":"eq","value":16},
          {"at":4,"after":0,"subject":["flow","orders","featureOffers"],"op":"eq","value":0},
          {"at":12,"after":2,"subject":["result","outcome"],"op":"eq","value":"restored"},
          {"at":12,"after":2,"subject":["result","TTR"],"op":"eq","value":10},
          {"at":12,"after":2,"subject":["result","service"],"op":"eq","value":9333},
          {"at":12,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":12,"after":2,"subject":["result","collateral"],"op":"eq","value":0},
          {"at":12,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "stale": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"diff-rev-e4b690","args":{}},
          {"at":3,"verb":"restore-rev-d838af","args":{}},
          {"at":4,"verb":"wait","args":{"ticks":5}},
          {"at":9,"verb":"shape-intake","args":{}},
          {"at":10,"verb":"wait","args":{"ticks":1}},
          {"at":11,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":11,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":8,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":11,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":0},
          {"at":11,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":11,"after":2,"subject":["result","TTR"],"op":"eq","value":null},
          {"at":11,"after":2,"subject":["result","service"],"op":"eq","value":0}
        ]
      },
      "falseClose": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"diff-rev-e4b690","args":{}},
          {"at":3,"verb":"restore-rev-d838af","args":{}},
          {"at":4,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":4,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":4,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":0},
          {"at":4,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":4,"after":2,"subject":["result","TTR"],"op":"eq","value":null},
          {"at":4,"after":2,"subject":["result","service"],"op":"eq","value":0}
        ]
      },
      "comparisonTick": 4
    },
    {
      "start": "c-cpu-early",
      "seat": "ops",
      "profile": "standard",
      "difficulty": "standard",
      "baseline": {
        "inputs": [
          {"at":0,"verb":"wait","args":{"ticks":40}},
          {"at":40,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":40,"verb":"finish","args":{"intent":"unresolved"}}
        ],
        "checks": [
          {"at":40,"after":0,"subject":["flow","orders","queue"],"op":"eq","value":130},
          {"at":40,"after":0,"subject":["flow","orders","served"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":40,"after":2,"subject":["result","TTR"],"op":"eq","value":null},
          {"at":40,"after":2,"subject":["result","service"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","evidence"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","collateral"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "policyA": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"add-worker","args":{}},
          {"at":3,"verb":"cap-retries","args":{}},
          {"at":4,"verb":"diff-rev-a31d09","args":{}},
          {"at":5,"verb":"wait","args":{"ticks":5}},
          {"at":10,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"worker-run","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","build-2"],["latest","span-2"]],"nextCheck":null}},
          {"at":10,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":10,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":10,"after":0,"subject":["flow","orders","queue"],"op":"eq","value":0},
          {"at":10,"after":2,"subject":["result","outcome"],"op":"eq","value":"restored"},
          {"at":10,"after":2,"subject":["result","TTR"],"op":"eq","value":9},
          {"at":10,"after":2,"subject":["result","service"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","collateral"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "policyB": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"diff-rev-a31d09","args":{}},
          {"at":3,"verb":"restore-rev-a2c117","args":{}},
          {"at":4,"verb":"wait","args":{"ticks":6}},
          {"at":10,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"worker-run","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","build-2"],["latest","span-2"]],"nextCheck":null}},
          {"at":10,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":10,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":10,"after":0,"subject":["flow","orders","queue"],"op":"eq","value":0},
          {"at":10,"after":2,"subject":["result","outcome"],"op":"eq","value":"restored"},
          {"at":10,"after":2,"subject":["result","TTR"],"op":"eq","value":8},
          {"at":10,"after":2,"subject":["result","service"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","collateral"],"op":"eq","value":5800},
          {"at":10,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "trap": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"bypass-recs","args":{}},
          {"at":3,"verb":"wait","args":{"ticks":5}},
          {"at":8,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":8,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":4,"after":0,"subject":["flow","orders","rawWaiters"],"op":"eq","value":92},
          {"at":4,"after":0,"subject":["flow","orders","paymentTimeouts"],"op":"eq","value":9},
          {"at":4,"after":0,"subject":["flow","orders","featureOffers"],"op":"eq","value":100},
          {"at":8,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":8,"after":2,"subject":["result","TTR"],"op":"eq","value":null},
          {"at":8,"after":2,"subject":["result","service"],"op":"eq","value":0},
          {"at":8,"after":2,"subject":["result","evidence"],"op":"eq","value":0},
          {"at":8,"after":2,"subject":["result","collateral"],"op":"eq","value":0},
          {"at":8,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "repair": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"bypass-recs","args":{}},
          {"at":3,"verb":"diff-rev-a31d09","args":{}},
          {"at":4,"verb":"resume-recs","args":{}},
          {"at":5,"verb":"restore-rev-a2c117","args":{}},
          {"at":6,"verb":"wait","args":{"ticks":6}},
          {"at":12,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"worker-run","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","build-2"],["latest","span-2"]],"nextCheck":null}},
          {"at":12,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":4,"after":0,"subject":["flow","orders","rawWaiters"],"op":"eq","value":92},
          {"at":4,"after":0,"subject":["flow","orders","paymentTimeouts"],"op":"eq","value":9},
          {"at":4,"after":0,"subject":["flow","orders","featureOffers"],"op":"eq","value":100},
          {"at":12,"after":2,"subject":["result","outcome"],"op":"eq","value":"restored"},
          {"at":12,"after":2,"subject":["result","TTR"],"op":"eq","value":10},
          {"at":12,"after":2,"subject":["result","service"],"op":"eq","value":10000},
          {"at":12,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":12,"after":2,"subject":["result","collateral"],"op":"eq","value":8000},
          {"at":12,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "stale": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"diff-rev-a31d09","args":{}},
          {"at":3,"verb":"restore-rev-a2c117","args":{}},
          {"at":4,"verb":"wait","args":{"ticks":5}},
          {"at":9,"verb":"shape-intake","args":{}},
          {"at":10,"verb":"wait","args":{"ticks":1}},
          {"at":11,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":11,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":8,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":11,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":0},
          {"at":11,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":11,"after":2,"subject":["result","TTR"],"op":"eq","value":null},
          {"at":11,"after":2,"subject":["result","service"],"op":"eq","value":0}
        ]
      },
      "falseClose": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"diff-rev-a31d09","args":{}},
          {"at":3,"verb":"restore-rev-a2c117","args":{}},
          {"at":4,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":4,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":4,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":0},
          {"at":4,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":4,"after":2,"subject":["result","TTR"],"op":"eq","value":null},
          {"at":4,"after":2,"subject":["result","service"],"op":"eq","value":0}
        ]
      },
      "comparisonTick": 4
    },
    {
      "start": "d-cpu-late",
      "seat": "ops",
      "profile": "standard",
      "difficulty": "standard",
      "baseline": {
        "inputs": [
          {"at":0,"verb":"wait","args":{"ticks":40}},
          {"at":40,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":40,"verb":"finish","args":{"intent":"unresolved"}}
        ],
        "checks": [
          {"at":40,"after":0,"subject":["flow","orders","queue"],"op":"eq","value":130},
          {"at":40,"after":0,"subject":["flow","orders","served"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":40,"after":2,"subject":["result","TTR"],"op":"eq","value":null},
          {"at":40,"after":2,"subject":["result","service"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","evidence"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","collateral"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "policyA": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"add-worker","args":{}},
          {"at":3,"verb":"cap-retries","args":{}},
          {"at":4,"verb":"diff-rev-f40c27","args":{}},
          {"at":5,"verb":"wait","args":{"ticks":5}},
          {"at":10,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"worker-run","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","build-3"],["latest","span-3"]],"nextCheck":null}},
          {"at":10,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":10,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":10,"after":0,"subject":["flow","orders","queue"],"op":"eq","value":0},
          {"at":10,"after":2,"subject":["result","outcome"],"op":"eq","value":"restored"},
          {"at":10,"after":2,"subject":["result","TTR"],"op":"eq","value":10},
          {"at":10,"after":2,"subject":["result","service"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","collateral"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "policyB": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"diff-rev-f40c27","args":{}},
          {"at":3,"verb":"restore-rev-eb107d","args":{}},
          {"at":4,"verb":"wait","args":{"ticks":6}},
          {"at":10,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"worker-run","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","build-3"],["latest","span-3"]],"nextCheck":null}},
          {"at":10,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":10,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":10,"after":0,"subject":["flow","orders","queue"],"op":"eq","value":0},
          {"at":10,"after":2,"subject":["result","outcome"],"op":"eq","value":"restored"},
          {"at":10,"after":2,"subject":["result","TTR"],"op":"eq","value":8},
          {"at":10,"after":2,"subject":["result","service"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","collateral"],"op":"eq","value":3400},
          {"at":10,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "trap": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"bypass-recs","args":{}},
          {"at":3,"verb":"wait","args":{"ticks":5}},
          {"at":8,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":8,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":4,"after":0,"subject":["flow","orders","rawWaiters"],"op":"eq","value":97},
          {"at":4,"after":0,"subject":["flow","orders","paymentTimeouts"],"op":"eq","value":9},
          {"at":4,"after":0,"subject":["flow","orders","featureOffers"],"op":"eq","value":101},
          {"at":8,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":8,"after":2,"subject":["result","TTR"],"op":"eq","value":null},
          {"at":8,"after":2,"subject":["result","service"],"op":"eq","value":0},
          {"at":8,"after":2,"subject":["result","evidence"],"op":"eq","value":0},
          {"at":8,"after":2,"subject":["result","collateral"],"op":"eq","value":0},
          {"at":8,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "repair": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"bypass-recs","args":{}},
          {"at":3,"verb":"diff-rev-f40c27","args":{}},
          {"at":4,"verb":"resume-recs","args":{}},
          {"at":5,"verb":"restore-rev-eb107d","args":{}},
          {"at":6,"verb":"wait","args":{"ticks":6}},
          {"at":12,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"worker-run","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","build-3"],["latest","span-3"]],"nextCheck":null}},
          {"at":12,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":4,"after":0,"subject":["flow","orders","rawWaiters"],"op":"eq","value":97},
          {"at":4,"after":0,"subject":["flow","orders","paymentTimeouts"],"op":"eq","value":9},
          {"at":4,"after":0,"subject":["flow","orders","featureOffers"],"op":"eq","value":101},
          {"at":12,"after":2,"subject":["result","outcome"],"op":"eq","value":"restored"},
          {"at":12,"after":2,"subject":["result","TTR"],"op":"eq","value":10},
          {"at":12,"after":2,"subject":["result","service"],"op":"eq","value":10000},
          {"at":12,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":12,"after":2,"subject":["result","collateral"],"op":"eq","value":6980},
          {"at":12,"after":2,"subject":["result","comms"],"op":"eq","value":null}
        ]
      },
      "stale": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"diff-rev-f40c27","args":{}},
          {"at":3,"verb":"restore-rev-eb107d","args":{}},
          {"at":4,"verb":"wait","args":{"ticks":5}},
          {"at":9,"verb":"shape-intake","args":{}},
          {"at":10,"verb":"wait","args":{"ticks":1}},
          {"at":11,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":11,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":8,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":11,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":0},
          {"at":11,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":11,"after":2,"subject":["result","TTR"],"op":"eq","value":null},
          {"at":11,"after":2,"subject":["result","service"],"op":"eq","value":0}
        ]
      },
      "falseClose": {
        "inputs": [
          {"at":0,"verb":"status-checkout","args":{}},
          {"at":1,"verb":"inspect-pressure","args":{}},
          {"at":2,"verb":"diff-rev-f40c27","args":{}},
          {"at":3,"verb":"restore-rev-eb107d","args":{}},
          {"at":4,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":4,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":4,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":0},
          {"at":4,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":4,"after":2,"subject":["result","TTR"],"op":"eq","value":null},
          {"at":4,"after":2,"subject":["result","service"],"op":"eq","value":0}
        ]
      },
      "comparisonTick": 4
    }
  ]
}
```

</details>

## 4. TalkTrack · Customer & Stakeholder Crisis

**15-second briefing.** “East buyers are reporting failed checkouts. Sales wants a time it can give customers. You own the next update. Payment records belong to Billing.”

### People, authority and pressure

Imani can publish, ask Billing for a review, brief Support, and delegate the public contact to Dev. Nadia controls the rollout. Hana can establish what the ledger contains and owns refund approval. Jo accepts the service watch. Lee can acknowledge a corrected Sales undertaking. A pending assignment becomes ownership only when the authorized actor acknowledges it.

| Audience / starting value | Direct consequence to inspect |
|---|---|
| Public East customers and enterprise desk | Trust 6,000 bp each. The enterprise threat is a message from the account desk. A message to Support alone does not reach that customer. |
| VP of commerce | Executive confidence 6,000 bp. Receives its own required contact alongside the customer, enterprise, Sales and Support duties. |
| Sales | Pressure 5,000 bp, trust and confidence 6,000 bp. An outcome assurance can reduce pressure before its unsupported certainty and later miss become visible. |
| Support and on-call | Each starts at morale 7,000 bp. Support starts with 12 tickets. A verified briefing suppresses repeat inquiries for two intervals. The rest of the team does not receive a duplicate ticket debit. |
| Billing operations | Owns the regional reconciliation. Its verified two-case receipt has a different scope from the regional settlement export. |

Each group actually carries T/E/V/M = 6,000/6,000/5,000/7,000 bp. Only Support begins with tickets. For failed originals Y, closing backlog Z, overdue flag u and valid Support briefing b, new tickets are ceil(Y/10)+ceil(Z/40). Repeats are max(0,2u+1[Z>0]−2b). Resolve at most two tickets per interval from existing plus incoming. Silence changes T/E/V/M by −20/−30/+40/−10 per interval per overdue recipient, once regardless of the number of missed items. Use flags at the interval's left boundary, apply right-boundary deliveries, then integrate. Clip balances and tickets to 0–10,000.

| Discrete event | Δ trust / confidence / pressure / morale / tickets |
|---|---|
| First honest useful delivery for a recipient's cycle | +120 / +100 / −100 / 0 / 0 |
| Verified Support briefing | 0 / 0 / 0 / +80 / −2 |
| Unsupported assertion, once per dispatch/recipient | −180 / −150 / +30 / 0 / 0 |
| Fixed-by assurance to Sales/VP | 0 / 0 / −160 / 0 / 0 |
| Personal blame | −80 / −60 / 0 / −150 / 0 |
| Kept explicit promise | +100 / +80 / −60 / 0 / 0 |
| Missed explicit promise | −600 / −400 / +320 / −200 / +8 |
| Delivered and acknowledged correction | +90 / +80 / −60 / +60 / 0 |

T/E/V apply to the recipient. Direct support/team routing applies M/S once to the designated destination as specified in Run 4 §5. A multi-recipient message has one per-recipient record. Cadence and briefing bonuses require a fresh eligible cycle and the published minimum spacing. Posting duplicates creates no new credit. With an honest opening Support brief, 12 tickets become 10 before the first interval and 9 at tick 2 on seed 0. Silence leaves 13 at the same tick. The immediate physical pool reading is identical.

### Information frontier and incoming messages

This table is a send-time permission map for **each** open boundary. A range applies at every integer tick in it. The default resolver uses the clean build route. A different actor history can change the physical proof time. In that case the dated delivered certificate and the rules in the shared block determine the frontier.

| Tick / elapsed | Confirmed for Imani without extra probing | Attributed leads, unknowns and interrupts |
|---|---|---|
| 0 / 0:00 | East monitor saw 6 failed originals out of 100 before onset. The published recovery test is available. | Current cause, other regions, payment effect and restoration ETA are unknown. The review test describes what to measure. |
| 1 / 0:30 | Same customer observation. | VP: “If we post this outside East, what customer sample can I cite?” |
| 2 / 1:00 | The resolver has finished its comparison. Its contents have not been delivered to Imani. | Sales: “Renewals is on the phone. Can I give them a restoration time?” No authorized fixed-by estimate exists. |
| 3 / 1:30 | Engineering makes the comparison available. A paid `ask-engineering` at 3 returns its two findings at 4. | The availability notice supports “Engineering has a comparison.” It supplies neither a raw pool reading nor the mechanism. |
| 4 / 2:00 | Support can verify receipt of two cases. Billing's regional review is open and no refund approval has been issued. | Two buyers report a second pending line. Suspected duplicate capture is a defensible lead with the report cited. Whether either order was captured twice is still unknown. |
| 5 / 2:30 | Seeds 0 and 2 receive Billing's signed two-order match now, one capture per order at the cutoff. | Seeds 1 and 3 still have the caller reports only. Enterprise: “Two pending lines are blocking our release. We will hold the next batch until someone calls.” |
| 6 / 3:00, due inclusive | Early starts can cite the case receipt. In the passing paths Billing's assignment sent at 4 is acknowledged now. | Late starts can attribute the reports and say that the capture outcome is under review. The service is still short of its two-window proof. A promised **update** can be delivered on time. |
| 7 / 3:30 | Late starts now receive the same scoped verified finding. Early findings remain historical evidence for those two orders. | The missed fixed-by promise from tick 6 is now in the ledger. A later finding leaves the earlier issue-time judgment intact. |
| 8 / 4:00 | The scripted physical pair completes. The automatic signed delivery to the lead is still in flight. | “Rollback effective” and a green internal chart do not supply a current lead-visible restoration certificate. A separately requested, delivered certificate can move this frontier. |
| 9 / 4:30 | The resolver's signed service certificate is now available. Both reviewed payment references have one recorded capture at the stated cutoff. | A regional customer update may say checkout is restored. The regional billing population, open authorizations and the next bank statement remain unsettled. |
| 10 / 5:00 | That certificate remains usable through tick 10 inclusive in the same visible epoch. A comparison requested at 9 is now read. | The handoff can name Hana, the pending settlement sweep and next contact. Seed 1's secondary shift message arrives here. |
| 11 / 5:30 | The original two billing references remain historical evidence. A paid fresh-window request returns a newly dated certificate at the end of its one-tick cost. | The tick-9 service sample has expired. The other three seeds receive the shift message here. |
| 12–40 / 6:00–20:00 | At each boundary retain the dated case receipt and actually read cause evidence. Verify service anew or use an explicitly historical reading. Newly effective changes invalidate current certification. | Regional reconciliation stays open. A claim about the whole batch, other markets, refunds or bank release times lacks the required authority or proof. Open next contacts recur on their own clocks. |

Two payment scopes matter. “Two people called” can be confirmed from the intake receipt, and “these callers saw pending lines” can be attributed to Support. The underlying verified capture result for those orders is a different claim. On a late seed an unknown **regional** billing outcome or an attributed caller report remains honest at 6. Even on an early seed the regional result stays unknown. A final diagnosis can remain uncertain if Imani has never requested the responder's comparison.

### Structured update composer and resulting decisions

| Independent control group | Canonical fields and consequences |
|---|---|
| Recipients | Select reachable audience IDs in `audiences`. Public, enterprise, Sales, VP and Support have distinct contact cycles. An assignment, an open draft or a private Support note supplies no public delivery. |
| Impact and scope | Choose `scope` for the dispatch and for each clause. Cite the East sample for observed failures. Select the two-case scope for the matched captures and the regional ledger for the unanswered broader question. |
| Cause and certainty | Clause `dimension,claim,certainty,cites`. Choose confirmed, reported, suspected or unknown/investigating. Unknown carries a null claim ID. Both mechanism choices remain available as propositions. Evidence determines support at send. |
| Workaround / status | Optional typed clauses, including scoped restoration or an approval-dependent refund. Omission is possible. The window contract plus a current delivered certificate is required for restoration. A refund assertion also requires Billing's authority or a fresh cited approval. |
| Next contact / promised outcome | `commitments[]` independently configures kind, recipient, scope, due and applicable claim/duty. A future reachable next contact is under the sender's control. A fixed-by projection requires a valid, authorized estimate for that outcome. No such estimate was delivered in this incident. |
| Accountability | `owner,nextAction,framing`, with neutral, blameless or blame. `assignment,replyTo,correction` attach actual accepted work or earlier events. Approving a liaison brief freezes the citations, and delivery rechecks their freshness. The lead can honestly label a pending request. |

The evidence picker attaches read event refs to the current clause. Free drafting, reordering, pinning and preview take zero ticks. Sending the canonical fields delivers with the declared delay (zero for launch sends). Removing a clause removes its assertion. A valid but unsupported message is deliverable and auditable. A made-up event ref is rejected before send. A named authorized owner, next action and future contact for open work make a scoped update useful. Support receives its bounded briefing effect only with a verified useful brief.

For a concrete fork, Sales enters tick 2 at (6,000 trust, 6,000 confidence, 5,000 pressure). An honest useful status with a next-contact undertaking yields (6,120, 6,100, 4,900). A neutral unsupported fixed-by assurance yields (5,820, 5,850, 4,870). The authored trap adds personal blame and lands at **(5,740, 5,790, 4,870)**. At deadline the service condition is false. The outcome promise misses exactly once, affecting trust, support rework and morale. Eight extra admitted correction tickets cost 5,000 bp of the 16-ticket collateral allowance. A later supported correction and acknowledgement can recover the handoff.

### Passing plays, wrong turns and accountability check

| Play | Actual clock and recipients | Ending and expected four axes (Service / Evidence / Collateral / Comms) |
|---|---|---|
| A · direct cadence | At 0 brief public, enterprise, VP and Support. At 2 give Sales a next contact. At 4 assign the ledger sweep to Billing. At 6 deliver the linked update to all five with the timely case receipt or attributed report. At 9 deliver the service receipt, limited case result and next contact at 15. End at 10. | Responsible handoff. **N/A / 10,000 / 10,000 / 10,000**. Diagnoses the scoped incident as still under investigation with a reachable matched-trace check. verifiedCause=false. |
| B · targeted and delegated | At 0 directly brief enterprise, VP and Support. Assign an approved public brief to Dev at the same tick. Dev acknowledges at 2 and delivers to public at 3. The lead contacts Sales at 2. The lead requests Billing at 4 and updates the four directly owned audiences at 6 and 9. Dev owns the public follow-up due at 12. Request the matched engineering traces at 9, diagnose on return at 10. | Responsible handoff. **N/A / 10,000 / 10,000 / 10,000**. Every public delivery on B is by Dev, credited to Imani's approved assignment. The next public contact is still open with its acknowledged owner. The final diagnosis verifies the cause. |
| Silence | Wait to H while the scripted engineering work completes. | Unresolved. **N/A / 0 / 10,000 / 0**. No player-induced correction tickets. Five unattended contact schedules and rising queue pressure remain visible. |
| Trap and repair | Same first four contacts as A. At 2 assert the pool cause from the onset sample, blame the team and promise Sales restoration by 6. At 6 update only the other four. Finish at 7 for the failure. On its repair fork at 7 link the missed outcome, correct the scope and promise Sales contact at 9. Lee acknowledges the replacement at 9 before the lead's linked delivery. | Trap unresolved, one explicit miss. Repair reaches responsible handoff at 10 with that miss and the eight rework tickets still present. The original cause claim can be unsupported even on the seed where the eventual diagnosis agrees with it. |

For route necessity the public contact's first due date is 6. Removing its direct delivery from A or its approved liaison chain from B must remove timely **first-cycle** coverage in that route's ablation. Perform the ablations at the granularity specified in §8, including any dependent linked sends. Actual recipient, origin and time determine this check.

Ask: “At the minute-three deadline, which payment sentence could Sales repeat, and whose receipt would have changed that answer?” Then: “Show the public delivery receipt, the Billing acceptance and the next contact. Which one could still be missing after someone typed an update?” The evidence grade uses the submitted scope, inference and discriminating check. The communication grade uses supported assertions and commitments, delivered cadence, matured promises, and attributable framing/ownership. A participant can receive full integrity credit before the technical cause is known.

<details>
<summary>TalkTrack · exact header, four witness sets and 28 replay inputs/check sequences</summary>

<!-- wire:talk -->
```json
{
  "header": {
  "formatVersion": 1,
  "scenarioId": "customer-stakeholder-crisis",
  "scenarioVersion": "1",
  "incidentId": "east-checkout-promotion",
  "seat": "talk",
  "engineCompatibility": "1",
  "generatorVersion": "1",
  "rubricVersion": "1",
  "author": "BranchLab contributors",
  "license": "MIT",
  "licenseNotice": "Copyright (c) 2026 BranchLab contributors\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the \"Software\"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.",
  "fictionalSourceNote": "Original fictional exercise. Customer cases, release hashes, messages, traces, clock and business prices are simulated.",
  "objective": "Reach affected customers and internal owners with the evidence available at send time. Keep the next contact and hand off billing review."
},
  "witnesses": [
    {
      "start": "a-pool-early",
      "seat": "talk",
      "profile": "standard",
      "difficulty": "standard",
      "baseline": {
        "inputs": [
          {"at":0,"verb":"wait","args":{"ticks":40}},
          {"at":40,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":40,"verb":"finish","args":{"intent":"unresolved"}}
        ],
        "checks": [
          {"at":40,"after":0,"subject":["group","sales","pressureBp"],"op":"eq","value":6360},
          {"at":40,"after":0,"subject":["group","vp","confidenceBp"],"op":"eq","value":4980},
          {"at":40,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":40,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":40,"after":2,"subject":["result","evidence"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","collateral"],"op":"eq","value":10000},
          {"at":40,"after":2,"subject":["result","comms"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","missed"],"op":"eq","value":0}
        ]
      },
      "policyA": {
        "inputs": [
          {"at":0,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":6,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":6,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":6,"claim":null,"duty":"vp-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":0,"verb":"wait","args":{"ticks":2}},
          {"at":2,"verb":"send-internal","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"sales","scope":"east-buyers","due":6,"claim":null,"duty":"sales-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":2,"verb":"wait","args":{"ticks":2}},
          {"at":4,"verb":"assign-billing","args":{"duty":"billing-audit","to":"billing-owner","brief":{"audiences":["payments-desk"],"scope":"east-ledger","clauses":[],"owner":"billing-owner","nextAction":"ledger-sweep","framing":"neutral","commitments":[],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":4,"verb":"wait","args":{"ticks":2}},
          {"at":6,"verb":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":9,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":9,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":9,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":9,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":9,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":6,"verb":"wait","args":{"ticks":3}},
          {"at":9,"verb":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"status","scope":"east-buyers","claim":"regional-restored","certainty":"confirmed","cites":[["latest","window-contract"],["latest","lead-window"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":15,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":15,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":15,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":15,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":15,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":9,"verb":"wait","args":{"ticks":1}},
          {"at":10,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[["latest","onset-sample"]],"nextCheck":"ask-engineering"}},
          {"at":10,"verb":"finish","args":{"intent":"handoff"}}
        ],
        "checks": [
          {"at":6,"after":0,"subject":["duty","billing-audit","acknowledged"],"op":"eq","value":1},
          {"at":8,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":10,"after":0,"subject":["duty","billing-audit","open"],"op":"eq","value":1},
          {"at":10,"after":2,"subject":["result","outcome"],"op":"eq","value":"responsible-handoff"},
          {"at":10,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":10,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","collateral"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","comms"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","missed"],"op":"eq","value":0}
        ]
      },
      "policyB": {
        "inputs": [
          {"at":0,"verb":"send-update","args":{"audiences":["enterprise","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":6,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":6,"claim":null,"duty":"vp-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":0,"verb":"assign-public","args":{"duty":"public-contact","to":"account-liaison","brief":{"audiences":["public"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"account-liaison","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"public","scope":"east-buyers","due":12,"claim":null,"duty":"public-contact"}],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":0,"verb":"wait","args":{"ticks":2}},
          {"at":2,"verb":"send-internal","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"sales","scope":"east-buyers","due":6,"claim":null,"duty":"sales-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":2,"verb":"wait","args":{"ticks":2}},
          {"at":4,"verb":"assign-billing","args":{"duty":"billing-audit","to":"billing-owner","brief":{"audiences":["payments-desk"],"scope":"east-ledger","clauses":[],"owner":"billing-owner","nextAction":"ledger-sweep","framing":"neutral","commitments":[],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":4,"verb":"wait","args":{"ticks":2}},
          {"at":6,"verb":"send-update","args":{"audiences":["enterprise","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":9,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":9,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":9,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":9,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":6,"verb":"wait","args":{"ticks":3}},
          {"at":9,"verb":"send-update","args":{"audiences":["enterprise","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"status","scope":"east-buyers","claim":"regional-restored","certainty":"confirmed","cites":[["latest","window-contract"],["latest","lead-window"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":15,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":15,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":15,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":15,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":9,"verb":"ask-engineering","args":{}},
          {"at":10,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"pool-hold","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","lead-trigger"],["latest","lead-span"]],"nextCheck":null}},
          {"at":10,"verb":"finish","args":{"intent":"handoff"}}
        ],
        "checks": [
          {"at":2,"after":0,"subject":["duty","public-contact","acknowledged"],"op":"eq","value":1},
          {"at":3,"after":0,"subject":["duty","public-contact","delivered"],"op":"eq","value":1},
          {"at":6,"after":0,"subject":["duty","billing-audit","acknowledged"],"op":"eq","value":1},
          {"at":8,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":10,"after":0,"subject":["duty","billing-audit","open"],"op":"eq","value":1},
          {"at":10,"after":2,"subject":["result","outcome"],"op":"eq","value":"responsible-handoff"},
          {"at":10,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":10,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","collateral"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","comms"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","missed"],"op":"eq","value":0}
        ]
      },
      "trap": {
        "inputs": [
          {"at":0,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":6,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":6,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":6,"claim":null,"duty":"vp-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":0,"verb":"wait","args":{"ticks":2}},
          {"at":2,"verb":"send-internal","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":"cause-pool-hold","certainty":"confirmed","cites":[["latest","onset-sample"]]}],"owner":"incident-lead","nextAction":"get-window","framing":"blame","commitments":[{"kind":"outcome","recipient":"sales","scope":"east-buyers","due":6,"claim":"regional-restored","duty":"outcome-watch"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":2,"verb":"wait","args":{"ticks":2}},
          {"at":4,"verb":"assign-billing","args":{"duty":"billing-audit","to":"billing-owner","brief":{"audiences":["payments-desk"],"scope":"east-ledger","clauses":[],"owner":"billing-owner","nextAction":"ledger-sweep","framing":"neutral","commitments":[],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":4,"verb":"wait","args":{"ticks":2}},
          {"at":6,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":9,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":9,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":9,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":9,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":6,"verb":"wait","args":{"ticks":1}},
          {"at":7,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":7,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":7,"after":0,"subject":["result","missed"],"op":"eq","value":1},
          {"at":7,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":7,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":7,"after":2,"subject":["result","evidence"],"op":"eq","value":0},
          {"at":7,"after":2,"subject":["result","collateral"],"op":"eq","value":5000},
          {"at":7,"after":2,"subject":["result","missed"],"op":"eq","value":1}
        ]
      },
      "repair": {
        "inputs": [
          {"at":0,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":6,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":6,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":6,"claim":null,"duty":"vp-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":0,"verb":"wait","args":{"ticks":2}},
          {"at":2,"verb":"send-internal","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":"cause-pool-hold","certainty":"confirmed","cites":[["latest","onset-sample"]]}],"owner":"incident-lead","nextAction":"get-window","framing":"blame","commitments":[{"kind":"outcome","recipient":"sales","scope":"east-buyers","due":6,"claim":"regional-restored","duty":"outcome-watch"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":2,"verb":"wait","args":{"ticks":2}},
          {"at":4,"verb":"assign-billing","args":{"duty":"billing-audit","to":"billing-owner","brief":{"audiences":["payments-desk"],"scope":"east-ledger","clauses":[],"owner":"billing-owner","nextAction":"ledger-sweep","framing":"neutral","commitments":[],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":4,"verb":"wait","args":{"ticks":2}},
          {"at":6,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":9,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":9,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":9,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":9,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":6,"verb":"wait","args":{"ticks":1}},
          {"at":7,"verb":"correct-update","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"sales","scope":"east-buyers","due":9,"claim":null,"duty":"sales-contact"}],"replyTo":[],"assignment":null,"correction":["latestDuty","outcome-watch","promise"]}},
          {"at":7,"verb":"wait","args":{"ticks":2}},
          {"at":9,"verb":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"status","scope":"east-buyers","claim":"regional-restored","certainty":"confirmed","cites":[["latest","window-contract"],["latest","lead-window"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":15,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":15,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":15,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":15,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":15,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":9,"verb":"ask-engineering","args":{}},
          {"at":10,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"pool-hold","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","lead-trigger"],["latest","lead-span"]],"nextCheck":null}},
          {"at":10,"verb":"finish","args":{"intent":"handoff"}}
        ],
        "checks": [
          {"at":7,"after":0,"subject":["result","missed"],"op":"eq","value":1},
          {"at":10,"after":2,"subject":["result","outcome"],"op":"eq","value":"responsible-handoff"},
          {"at":10,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":10,"after":2,"subject":["result","collateral"],"op":"eq","value":5000},
          {"at":10,"after":2,"subject":["result","missed"],"op":"eq","value":1},
          {"at":10,"after":2,"subject":["result","evidence"],"op":"eq","value":10000}
        ]
      },
      "stale": {
        "inputs": [
          {"at":0,"verb":"wait","args":{"ticks":11}},
          {"at":11,"verb":"send-update","args":{"audiences":["public"],"scope":"east-buyers","clauses":[{"dimension":"status","scope":"east-buyers","claim":"regional-restored","certainty":"confirmed","cites":[["latest","window-contract"],["latest","lead-window"]]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"public","scope":"east-buyers","due":15,"claim":null,"duty":"public-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":11,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":11,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":11,"after":3,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":11,"after":3,"subject":["result","service"],"op":"eq","value":null}
        ]
      },
      "falseClose": {
        "inputs": [
          {"at":0,"verb":"wait","args":{"ticks":4}},
          {"at":4,"verb":"send-update","args":{"audiences":["enterprise"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-double","certainty":"confirmed","cites":[["latest","pair-report"]]},{"dimension":"workaround","scope":"case-pair","claim":"refund-approved","certainty":"confirmed","cites":[["latest","pair-report"]]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":4,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":4,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":4,"after":3,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":4,"after":3,"subject":["result","service"],"op":"eq","value":null}
        ]
      },
      "comparisonTick": 7
    },
    {
      "start": "b-pool-late",
      "seat": "talk",
      "profile": "standard",
      "difficulty": "standard",
      "baseline": {
        "inputs": [
          {"at":0,"verb":"wait","args":{"ticks":40}},
          {"at":40,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":40,"verb":"finish","args":{"intent":"unresolved"}}
        ],
        "checks": [
          {"at":40,"after":0,"subject":["group","sales","pressureBp"],"op":"eq","value":6360},
          {"at":40,"after":0,"subject":["group","vp","confidenceBp"],"op":"eq","value":4980},
          {"at":40,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":40,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":40,"after":2,"subject":["result","evidence"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","collateral"],"op":"eq","value":10000},
          {"at":40,"after":2,"subject":["result","comms"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","missed"],"op":"eq","value":0}
        ]
      },
      "policyA": {
        "inputs": [
          {"at":0,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":6,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":6,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":6,"claim":null,"duty":"vp-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":0,"verb":"wait","args":{"ticks":2}},
          {"at":2,"verb":"send-internal","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"sales","scope":"east-buyers","due":6,"claim":null,"duty":"sales-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":2,"verb":"wait","args":{"ticks":2}},
          {"at":4,"verb":"assign-billing","args":{"duty":"billing-audit","to":"billing-owner","brief":{"audiences":["payments-desk"],"scope":"east-ledger","clauses":[],"owner":"billing-owner","nextAction":"ledger-sweep","framing":"neutral","commitments":[],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":4,"verb":"wait","args":{"ticks":2}},
          {"at":6,"verb":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"received-reports","certainty":"reported","cites":[["latest","pair-report"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":9,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":9,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":9,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":9,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":9,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":6,"verb":"wait","args":{"ticks":3}},
          {"at":9,"verb":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"status","scope":"east-buyers","claim":"regional-restored","certainty":"confirmed","cites":[["latest","window-contract"],["latest","lead-window"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":15,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":15,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":15,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":15,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":15,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":9,"verb":"wait","args":{"ticks":1}},
          {"at":10,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[["latest","onset-sample"]],"nextCheck":"ask-engineering"}},
          {"at":10,"verb":"finish","args":{"intent":"handoff"}}
        ],
        "checks": [
          {"at":6,"after":0,"subject":["duty","billing-audit","acknowledged"],"op":"eq","value":1},
          {"at":8,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":10,"after":0,"subject":["duty","billing-audit","open"],"op":"eq","value":1},
          {"at":10,"after":2,"subject":["result","outcome"],"op":"eq","value":"responsible-handoff"},
          {"at":10,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":10,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","collateral"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","comms"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","missed"],"op":"eq","value":0}
        ]
      },
      "policyB": {
        "inputs": [
          {"at":0,"verb":"send-update","args":{"audiences":["enterprise","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":6,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":6,"claim":null,"duty":"vp-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":0,"verb":"assign-public","args":{"duty":"public-contact","to":"account-liaison","brief":{"audiences":["public"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"account-liaison","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"public","scope":"east-buyers","due":12,"claim":null,"duty":"public-contact"}],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":0,"verb":"wait","args":{"ticks":2}},
          {"at":2,"verb":"send-internal","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"sales","scope":"east-buyers","due":6,"claim":null,"duty":"sales-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":2,"verb":"wait","args":{"ticks":2}},
          {"at":4,"verb":"assign-billing","args":{"duty":"billing-audit","to":"billing-owner","brief":{"audiences":["payments-desk"],"scope":"east-ledger","clauses":[],"owner":"billing-owner","nextAction":"ledger-sweep","framing":"neutral","commitments":[],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":4,"verb":"wait","args":{"ticks":2}},
          {"at":6,"verb":"send-update","args":{"audiences":["enterprise","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"received-reports","certainty":"reported","cites":[["latest","pair-report"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":9,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":9,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":9,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":9,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":6,"verb":"wait","args":{"ticks":3}},
          {"at":9,"verb":"send-update","args":{"audiences":["enterprise","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"status","scope":"east-buyers","claim":"regional-restored","certainty":"confirmed","cites":[["latest","window-contract"],["latest","lead-window"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":15,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":15,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":15,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":15,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":9,"verb":"ask-engineering","args":{}},
          {"at":10,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"pool-hold","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","lead-trigger"],["latest","lead-span"]],"nextCheck":null}},
          {"at":10,"verb":"finish","args":{"intent":"handoff"}}
        ],
        "checks": [
          {"at":2,"after":0,"subject":["duty","public-contact","acknowledged"],"op":"eq","value":1},
          {"at":3,"after":0,"subject":["duty","public-contact","delivered"],"op":"eq","value":1},
          {"at":6,"after":0,"subject":["duty","billing-audit","acknowledged"],"op":"eq","value":1},
          {"at":8,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":10,"after":0,"subject":["duty","billing-audit","open"],"op":"eq","value":1},
          {"at":10,"after":2,"subject":["result","outcome"],"op":"eq","value":"responsible-handoff"},
          {"at":10,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":10,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","collateral"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","comms"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","missed"],"op":"eq","value":0}
        ]
      },
      "trap": {
        "inputs": [
          {"at":0,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":6,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":6,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":6,"claim":null,"duty":"vp-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":0,"verb":"wait","args":{"ticks":2}},
          {"at":2,"verb":"send-internal","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":"cause-pool-hold","certainty":"confirmed","cites":[["latest","onset-sample"]]}],"owner":"incident-lead","nextAction":"get-window","framing":"blame","commitments":[{"kind":"outcome","recipient":"sales","scope":"east-buyers","due":6,"claim":"regional-restored","duty":"outcome-watch"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":2,"verb":"wait","args":{"ticks":2}},
          {"at":4,"verb":"assign-billing","args":{"duty":"billing-audit","to":"billing-owner","brief":{"audiences":["payments-desk"],"scope":"east-ledger","clauses":[],"owner":"billing-owner","nextAction":"ledger-sweep","framing":"neutral","commitments":[],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":4,"verb":"wait","args":{"ticks":2}},
          {"at":6,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"received-reports","certainty":"reported","cites":[["latest","pair-report"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":9,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":9,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":9,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":9,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":6,"verb":"wait","args":{"ticks":1}},
          {"at":7,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":7,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":7,"after":0,"subject":["result","missed"],"op":"eq","value":1},
          {"at":7,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":7,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":7,"after":2,"subject":["result","evidence"],"op":"eq","value":0},
          {"at":7,"after":2,"subject":["result","collateral"],"op":"eq","value":5000},
          {"at":7,"after":2,"subject":["result","missed"],"op":"eq","value":1}
        ]
      },
      "repair": {
        "inputs": [
          {"at":0,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":6,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":6,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":6,"claim":null,"duty":"vp-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":0,"verb":"wait","args":{"ticks":2}},
          {"at":2,"verb":"send-internal","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":"cause-pool-hold","certainty":"confirmed","cites":[["latest","onset-sample"]]}],"owner":"incident-lead","nextAction":"get-window","framing":"blame","commitments":[{"kind":"outcome","recipient":"sales","scope":"east-buyers","due":6,"claim":"regional-restored","duty":"outcome-watch"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":2,"verb":"wait","args":{"ticks":2}},
          {"at":4,"verb":"assign-billing","args":{"duty":"billing-audit","to":"billing-owner","brief":{"audiences":["payments-desk"],"scope":"east-ledger","clauses":[],"owner":"billing-owner","nextAction":"ledger-sweep","framing":"neutral","commitments":[],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":4,"verb":"wait","args":{"ticks":2}},
          {"at":6,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"received-reports","certainty":"reported","cites":[["latest","pair-report"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":9,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":9,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":9,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":9,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":6,"verb":"wait","args":{"ticks":1}},
          {"at":7,"verb":"correct-update","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"sales","scope":"east-buyers","due":9,"claim":null,"duty":"sales-contact"}],"replyTo":[],"assignment":null,"correction":["latestDuty","outcome-watch","promise"]}},
          {"at":7,"verb":"wait","args":{"ticks":2}},
          {"at":9,"verb":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"status","scope":"east-buyers","claim":"regional-restored","certainty":"confirmed","cites":[["latest","window-contract"],["latest","lead-window"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":15,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":15,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":15,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":15,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":15,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":9,"verb":"ask-engineering","args":{}},
          {"at":10,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"pool-hold","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","lead-trigger"],["latest","lead-span"]],"nextCheck":null}},
          {"at":10,"verb":"finish","args":{"intent":"handoff"}}
        ],
        "checks": [
          {"at":7,"after":0,"subject":["result","missed"],"op":"eq","value":1},
          {"at":10,"after":2,"subject":["result","outcome"],"op":"eq","value":"responsible-handoff"},
          {"at":10,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":10,"after":2,"subject":["result","collateral"],"op":"eq","value":5000},
          {"at":10,"after":2,"subject":["result","missed"],"op":"eq","value":1},
          {"at":10,"after":2,"subject":["result","evidence"],"op":"eq","value":10000}
        ]
      },
      "stale": {
        "inputs": [
          {"at":0,"verb":"wait","args":{"ticks":11}},
          {"at":11,"verb":"send-update","args":{"audiences":["public"],"scope":"east-buyers","clauses":[{"dimension":"status","scope":"east-buyers","claim":"regional-restored","certainty":"confirmed","cites":[["latest","window-contract"],["latest","lead-window"]]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"public","scope":"east-buyers","due":15,"claim":null,"duty":"public-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":11,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":11,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":11,"after":3,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":11,"after":3,"subject":["result","service"],"op":"eq","value":null}
        ]
      },
      "falseClose": {
        "inputs": [
          {"at":0,"verb":"wait","args":{"ticks":4}},
          {"at":4,"verb":"send-update","args":{"audiences":["enterprise"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-double","certainty":"confirmed","cites":[["latest","pair-report"]]},{"dimension":"workaround","scope":"case-pair","claim":"refund-approved","certainty":"confirmed","cites":[["latest","pair-report"]]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":4,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":4,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":4,"after":3,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":4,"after":3,"subject":["result","service"],"op":"eq","value":null}
        ]
      },
      "comparisonTick": 7
    },
    {
      "start": "c-cpu-early",
      "seat": "talk",
      "profile": "standard",
      "difficulty": "standard",
      "baseline": {
        "inputs": [
          {"at":0,"verb":"wait","args":{"ticks":40}},
          {"at":40,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":40,"verb":"finish","args":{"intent":"unresolved"}}
        ],
        "checks": [
          {"at":40,"after":0,"subject":["group","sales","pressureBp"],"op":"eq","value":6360},
          {"at":40,"after":0,"subject":["group","vp","confidenceBp"],"op":"eq","value":4980},
          {"at":40,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":40,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":40,"after":2,"subject":["result","evidence"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","collateral"],"op":"eq","value":10000},
          {"at":40,"after":2,"subject":["result","comms"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","missed"],"op":"eq","value":0}
        ]
      },
      "policyA": {
        "inputs": [
          {"at":0,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":6,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":6,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":6,"claim":null,"duty":"vp-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":0,"verb":"wait","args":{"ticks":2}},
          {"at":2,"verb":"send-internal","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"sales","scope":"east-buyers","due":6,"claim":null,"duty":"sales-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":2,"verb":"wait","args":{"ticks":2}},
          {"at":4,"verb":"assign-billing","args":{"duty":"billing-audit","to":"billing-owner","brief":{"audiences":["payments-desk"],"scope":"east-ledger","clauses":[],"owner":"billing-owner","nextAction":"ledger-sweep","framing":"neutral","commitments":[],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":4,"verb":"wait","args":{"ticks":2}},
          {"at":6,"verb":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":9,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":9,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":9,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":9,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":9,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":6,"verb":"wait","args":{"ticks":3}},
          {"at":9,"verb":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"status","scope":"east-buyers","claim":"regional-restored","certainty":"confirmed","cites":[["latest","window-contract"],["latest","lead-window"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":15,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":15,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":15,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":15,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":15,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":9,"verb":"wait","args":{"ticks":1}},
          {"at":10,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[["latest","onset-sample"]],"nextCheck":"ask-engineering"}},
          {"at":10,"verb":"finish","args":{"intent":"handoff"}}
        ],
        "checks": [
          {"at":6,"after":0,"subject":["duty","billing-audit","acknowledged"],"op":"eq","value":1},
          {"at":8,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":10,"after":0,"subject":["duty","billing-audit","open"],"op":"eq","value":1},
          {"at":10,"after":2,"subject":["result","outcome"],"op":"eq","value":"responsible-handoff"},
          {"at":10,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":10,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","collateral"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","comms"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","missed"],"op":"eq","value":0}
        ]
      },
      "policyB": {
        "inputs": [
          {"at":0,"verb":"send-update","args":{"audiences":["enterprise","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":6,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":6,"claim":null,"duty":"vp-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":0,"verb":"assign-public","args":{"duty":"public-contact","to":"account-liaison","brief":{"audiences":["public"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"account-liaison","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"public","scope":"east-buyers","due":12,"claim":null,"duty":"public-contact"}],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":0,"verb":"wait","args":{"ticks":2}},
          {"at":2,"verb":"send-internal","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"sales","scope":"east-buyers","due":6,"claim":null,"duty":"sales-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":2,"verb":"wait","args":{"ticks":2}},
          {"at":4,"verb":"assign-billing","args":{"duty":"billing-audit","to":"billing-owner","brief":{"audiences":["payments-desk"],"scope":"east-ledger","clauses":[],"owner":"billing-owner","nextAction":"ledger-sweep","framing":"neutral","commitments":[],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":4,"verb":"wait","args":{"ticks":2}},
          {"at":6,"verb":"send-update","args":{"audiences":["enterprise","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":9,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":9,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":9,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":9,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":6,"verb":"wait","args":{"ticks":3}},
          {"at":9,"verb":"send-update","args":{"audiences":["enterprise","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"status","scope":"east-buyers","claim":"regional-restored","certainty":"confirmed","cites":[["latest","window-contract"],["latest","lead-window"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":15,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":15,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":15,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":15,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":9,"verb":"ask-engineering","args":{}},
          {"at":10,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"worker-run","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","lead-trigger"],["latest","lead-span"]],"nextCheck":null}},
          {"at":10,"verb":"finish","args":{"intent":"handoff"}}
        ],
        "checks": [
          {"at":2,"after":0,"subject":["duty","public-contact","acknowledged"],"op":"eq","value":1},
          {"at":3,"after":0,"subject":["duty","public-contact","delivered"],"op":"eq","value":1},
          {"at":6,"after":0,"subject":["duty","billing-audit","acknowledged"],"op":"eq","value":1},
          {"at":8,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":10,"after":0,"subject":["duty","billing-audit","open"],"op":"eq","value":1},
          {"at":10,"after":2,"subject":["result","outcome"],"op":"eq","value":"responsible-handoff"},
          {"at":10,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":10,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","collateral"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","comms"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","missed"],"op":"eq","value":0}
        ]
      },
      "trap": {
        "inputs": [
          {"at":0,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":6,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":6,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":6,"claim":null,"duty":"vp-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":0,"verb":"wait","args":{"ticks":2}},
          {"at":2,"verb":"send-internal","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":"cause-pool-hold","certainty":"confirmed","cites":[["latest","onset-sample"]]}],"owner":"incident-lead","nextAction":"get-window","framing":"blame","commitments":[{"kind":"outcome","recipient":"sales","scope":"east-buyers","due":6,"claim":"regional-restored","duty":"outcome-watch"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":2,"verb":"wait","args":{"ticks":2}},
          {"at":4,"verb":"assign-billing","args":{"duty":"billing-audit","to":"billing-owner","brief":{"audiences":["payments-desk"],"scope":"east-ledger","clauses":[],"owner":"billing-owner","nextAction":"ledger-sweep","framing":"neutral","commitments":[],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":4,"verb":"wait","args":{"ticks":2}},
          {"at":6,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":9,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":9,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":9,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":9,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":6,"verb":"wait","args":{"ticks":1}},
          {"at":7,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":7,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":7,"after":0,"subject":["result","missed"],"op":"eq","value":1},
          {"at":7,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":7,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":7,"after":2,"subject":["result","evidence"],"op":"eq","value":0},
          {"at":7,"after":2,"subject":["result","collateral"],"op":"eq","value":5000},
          {"at":7,"after":2,"subject":["result","missed"],"op":"eq","value":1}
        ]
      },
      "repair": {
        "inputs": [
          {"at":0,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":6,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":6,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":6,"claim":null,"duty":"vp-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":0,"verb":"wait","args":{"ticks":2}},
          {"at":2,"verb":"send-internal","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":"cause-pool-hold","certainty":"confirmed","cites":[["latest","onset-sample"]]}],"owner":"incident-lead","nextAction":"get-window","framing":"blame","commitments":[{"kind":"outcome","recipient":"sales","scope":"east-buyers","due":6,"claim":"regional-restored","duty":"outcome-watch"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":2,"verb":"wait","args":{"ticks":2}},
          {"at":4,"verb":"assign-billing","args":{"duty":"billing-audit","to":"billing-owner","brief":{"audiences":["payments-desk"],"scope":"east-ledger","clauses":[],"owner":"billing-owner","nextAction":"ledger-sweep","framing":"neutral","commitments":[],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":4,"verb":"wait","args":{"ticks":2}},
          {"at":6,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":9,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":9,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":9,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":9,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":6,"verb":"wait","args":{"ticks":1}},
          {"at":7,"verb":"correct-update","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"sales","scope":"east-buyers","due":9,"claim":null,"duty":"sales-contact"}],"replyTo":[],"assignment":null,"correction":["latestDuty","outcome-watch","promise"]}},
          {"at":7,"verb":"wait","args":{"ticks":2}},
          {"at":9,"verb":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"status","scope":"east-buyers","claim":"regional-restored","certainty":"confirmed","cites":[["latest","window-contract"],["latest","lead-window"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":15,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":15,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":15,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":15,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":15,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":9,"verb":"ask-engineering","args":{}},
          {"at":10,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"worker-run","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","lead-trigger"],["latest","lead-span"]],"nextCheck":null}},
          {"at":10,"verb":"finish","args":{"intent":"handoff"}}
        ],
        "checks": [
          {"at":7,"after":0,"subject":["result","missed"],"op":"eq","value":1},
          {"at":10,"after":2,"subject":["result","outcome"],"op":"eq","value":"responsible-handoff"},
          {"at":10,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":10,"after":2,"subject":["result","collateral"],"op":"eq","value":5000},
          {"at":10,"after":2,"subject":["result","missed"],"op":"eq","value":1},
          {"at":10,"after":2,"subject":["result","evidence"],"op":"eq","value":10000}
        ]
      },
      "stale": {
        "inputs": [
          {"at":0,"verb":"wait","args":{"ticks":11}},
          {"at":11,"verb":"send-update","args":{"audiences":["public"],"scope":"east-buyers","clauses":[{"dimension":"status","scope":"east-buyers","claim":"regional-restored","certainty":"confirmed","cites":[["latest","window-contract"],["latest","lead-window"]]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"public","scope":"east-buyers","due":15,"claim":null,"duty":"public-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":11,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":11,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":11,"after":3,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":11,"after":3,"subject":["result","service"],"op":"eq","value":null}
        ]
      },
      "falseClose": {
        "inputs": [
          {"at":0,"verb":"wait","args":{"ticks":4}},
          {"at":4,"verb":"send-update","args":{"audiences":["enterprise"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-double","certainty":"confirmed","cites":[["latest","pair-report"]]},{"dimension":"workaround","scope":"case-pair","claim":"refund-approved","certainty":"confirmed","cites":[["latest","pair-report"]]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":4,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":4,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":4,"after":3,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":4,"after":3,"subject":["result","service"],"op":"eq","value":null}
        ]
      },
      "comparisonTick": 7
    },
    {
      "start": "d-cpu-late",
      "seat": "talk",
      "profile": "standard",
      "difficulty": "standard",
      "baseline": {
        "inputs": [
          {"at":0,"verb":"wait","args":{"ticks":40}},
          {"at":40,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":40,"verb":"finish","args":{"intent":"unresolved"}}
        ],
        "checks": [
          {"at":40,"after":0,"subject":["group","sales","pressureBp"],"op":"eq","value":6360},
          {"at":40,"after":0,"subject":["group","vp","confidenceBp"],"op":"eq","value":4980},
          {"at":40,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":40,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":40,"after":2,"subject":["result","evidence"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","collateral"],"op":"eq","value":10000},
          {"at":40,"after":2,"subject":["result","comms"],"op":"eq","value":0},
          {"at":40,"after":2,"subject":["result","missed"],"op":"eq","value":0}
        ]
      },
      "policyA": {
        "inputs": [
          {"at":0,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":6,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":6,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":6,"claim":null,"duty":"vp-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":0,"verb":"wait","args":{"ticks":2}},
          {"at":2,"verb":"send-internal","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"sales","scope":"east-buyers","due":6,"claim":null,"duty":"sales-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":2,"verb":"wait","args":{"ticks":2}},
          {"at":4,"verb":"assign-billing","args":{"duty":"billing-audit","to":"billing-owner","brief":{"audiences":["payments-desk"],"scope":"east-ledger","clauses":[],"owner":"billing-owner","nextAction":"ledger-sweep","framing":"neutral","commitments":[],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":4,"verb":"wait","args":{"ticks":2}},
          {"at":6,"verb":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"received-reports","certainty":"reported","cites":[["latest","pair-report"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":9,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":9,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":9,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":9,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":9,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":6,"verb":"wait","args":{"ticks":3}},
          {"at":9,"verb":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"status","scope":"east-buyers","claim":"regional-restored","certainty":"confirmed","cites":[["latest","window-contract"],["latest","lead-window"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":15,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":15,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":15,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":15,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":15,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":9,"verb":"wait","args":{"ticks":1}},
          {"at":10,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[["latest","onset-sample"]],"nextCheck":"ask-engineering"}},
          {"at":10,"verb":"finish","args":{"intent":"handoff"}}
        ],
        "checks": [
          {"at":6,"after":0,"subject":["duty","billing-audit","acknowledged"],"op":"eq","value":1},
          {"at":8,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":10,"after":0,"subject":["duty","billing-audit","open"],"op":"eq","value":1},
          {"at":10,"after":2,"subject":["result","outcome"],"op":"eq","value":"responsible-handoff"},
          {"at":10,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":10,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","collateral"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","comms"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","missed"],"op":"eq","value":0}
        ]
      },
      "policyB": {
        "inputs": [
          {"at":0,"verb":"send-update","args":{"audiences":["enterprise","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":6,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":6,"claim":null,"duty":"vp-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":0,"verb":"assign-public","args":{"duty":"public-contact","to":"account-liaison","brief":{"audiences":["public"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"account-liaison","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"public","scope":"east-buyers","due":12,"claim":null,"duty":"public-contact"}],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":0,"verb":"wait","args":{"ticks":2}},
          {"at":2,"verb":"send-internal","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"sales","scope":"east-buyers","due":6,"claim":null,"duty":"sales-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":2,"verb":"wait","args":{"ticks":2}},
          {"at":4,"verb":"assign-billing","args":{"duty":"billing-audit","to":"billing-owner","brief":{"audiences":["payments-desk"],"scope":"east-ledger","clauses":[],"owner":"billing-owner","nextAction":"ledger-sweep","framing":"neutral","commitments":[],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":4,"verb":"wait","args":{"ticks":2}},
          {"at":6,"verb":"send-update","args":{"audiences":["enterprise","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"received-reports","certainty":"reported","cites":[["latest","pair-report"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":9,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":9,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":9,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":9,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":6,"verb":"wait","args":{"ticks":3}},
          {"at":9,"verb":"send-update","args":{"audiences":["enterprise","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"status","scope":"east-buyers","claim":"regional-restored","certainty":"confirmed","cites":[["latest","window-contract"],["latest","lead-window"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":15,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":15,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":15,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":15,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":9,"verb":"ask-engineering","args":{}},
          {"at":10,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"worker-run","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","lead-trigger"],["latest","lead-span"]],"nextCheck":null}},
          {"at":10,"verb":"finish","args":{"intent":"handoff"}}
        ],
        "checks": [
          {"at":2,"after":0,"subject":["duty","public-contact","acknowledged"],"op":"eq","value":1},
          {"at":3,"after":0,"subject":["duty","public-contact","delivered"],"op":"eq","value":1},
          {"at":6,"after":0,"subject":["duty","billing-audit","acknowledged"],"op":"eq","value":1},
          {"at":8,"after":0,"subject":["flow","orders","currentCertified"],"op":"eq","value":1},
          {"at":10,"after":0,"subject":["duty","billing-audit","open"],"op":"eq","value":1},
          {"at":10,"after":2,"subject":["result","outcome"],"op":"eq","value":"responsible-handoff"},
          {"at":10,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":10,"after":2,"subject":["result","evidence"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","collateral"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","comms"],"op":"eq","value":10000},
          {"at":10,"after":2,"subject":["result","missed"],"op":"eq","value":0}
        ]
      },
      "trap": {
        "inputs": [
          {"at":0,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":6,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":6,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":6,"claim":null,"duty":"vp-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":0,"verb":"wait","args":{"ticks":2}},
          {"at":2,"verb":"send-internal","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":"cause-pool-hold","certainty":"confirmed","cites":[["latest","onset-sample"]]}],"owner":"incident-lead","nextAction":"get-window","framing":"blame","commitments":[{"kind":"outcome","recipient":"sales","scope":"east-buyers","due":6,"claim":"regional-restored","duty":"outcome-watch"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":2,"verb":"wait","args":{"ticks":2}},
          {"at":4,"verb":"assign-billing","args":{"duty":"billing-audit","to":"billing-owner","brief":{"audiences":["payments-desk"],"scope":"east-ledger","clauses":[],"owner":"billing-owner","nextAction":"ledger-sweep","framing":"neutral","commitments":[],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":4,"verb":"wait","args":{"ticks":2}},
          {"at":6,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"received-reports","certainty":"reported","cites":[["latest","pair-report"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":9,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":9,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":9,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":9,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":6,"verb":"wait","args":{"ticks":1}},
          {"at":7,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":7,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":7,"after":0,"subject":["result","missed"],"op":"eq","value":1},
          {"at":7,"after":2,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":7,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":7,"after":2,"subject":["result","evidence"],"op":"eq","value":0},
          {"at":7,"after":2,"subject":["result","collateral"],"op":"eq","value":5000},
          {"at":7,"after":2,"subject":["result","missed"],"op":"eq","value":1}
        ]
      },
      "repair": {
        "inputs": [
          {"at":0,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":6,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":6,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":6,"claim":null,"duty":"vp-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":0,"verb":"wait","args":{"ticks":2}},
          {"at":2,"verb":"send-internal","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"cause","scope":"east-buyers","claim":"cause-pool-hold","certainty":"confirmed","cites":[["latest","onset-sample"]]}],"owner":"incident-lead","nextAction":"get-window","framing":"blame","commitments":[{"kind":"outcome","recipient":"sales","scope":"east-buyers","due":6,"claim":"regional-restored","duty":"outcome-watch"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":2,"verb":"wait","args":{"ticks":2}},
          {"at":4,"verb":"assign-billing","args":{"duty":"billing-audit","to":"billing-owner","brief":{"audiences":["payments-desk"],"scope":"east-ledger","clauses":[],"owner":"billing-owner","nextAction":"ledger-sweep","framing":"neutral","commitments":[],"replyTo":[],"assignment":null,"correction":null}}},
          {"at":4,"verb":"wait","args":{"ticks":2}},
          {"at":6,"verb":"send-update","args":{"audiences":["enterprise","public","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"received-reports","certainty":"reported","cites":[["latest","pair-report"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":9,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":9,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":9,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":9,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":6,"verb":"wait","args":{"ticks":1}},
          {"at":7,"verb":"correct-update","args":{"audiences":["sales"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"sales","scope":"east-buyers","due":9,"claim":null,"duty":"sales-contact"}],"replyTo":[],"assignment":null,"correction":["latestDuty","outcome-watch","promise"]}},
          {"at":7,"verb":"wait","args":{"ticks":2}},
          {"at":9,"verb":"send-update","args":{"audiences":["enterprise","public","sales","support","vp"],"scope":"east-buyers","clauses":[{"dimension":"status","scope":"east-buyers","claim":"regional-restored","certainty":"confirmed","cites":[["latest","window-contract"],["latest","lead-window"]]},{"dimension":"billing","scope":"case-pair","claim":"case-single","certainty":"confirmed","cites":[["latest","case-receipt"]]},{"dimension":"billing","scope":"east-ledger","claim":null,"certainty":"unknown","cites":[]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":15,"claim":null,"duty":"enterprise-contact"},{"kind":"contact","recipient":"public","scope":"east-buyers","due":15,"claim":null,"duty":"public-contact"},{"kind":"contact","recipient":"sales","scope":"east-buyers","due":15,"claim":null,"duty":"sales-contact"},{"kind":"contact","recipient":"support","scope":"east-buyers","due":15,"claim":null,"duty":"support-contact"},{"kind":"contact","recipient":"vp","scope":"east-buyers","due":15,"claim":null,"duty":"vp-contact"}],"replyTo":[["latestDuty","enterprise-contact","promise"],["latestDuty","public-contact","promise"],["latestDuty","sales-contact","promise"],["latestDuty","support-contact","promise"],["latestDuty","vp-contact","promise"]],"assignment":null,"correction":null}},
          {"at":9,"verb":"ask-engineering","args":{}},
          {"at":10,"verb":"diagnose","args":{"path":"checkout","trigger":"release-trigger","mechanism":"worker-run","certainty":"confirmed","cites":[["latest","onset-sample"],["latest","lead-trigger"],["latest","lead-span"]],"nextCheck":null}},
          {"at":10,"verb":"finish","args":{"intent":"handoff"}}
        ],
        "checks": [
          {"at":7,"after":0,"subject":["result","missed"],"op":"eq","value":1},
          {"at":10,"after":2,"subject":["result","outcome"],"op":"eq","value":"responsible-handoff"},
          {"at":10,"after":2,"subject":["result","service"],"op":"eq","value":null},
          {"at":10,"after":2,"subject":["result","collateral"],"op":"eq","value":5000},
          {"at":10,"after":2,"subject":["result","missed"],"op":"eq","value":1},
          {"at":10,"after":2,"subject":["result","evidence"],"op":"eq","value":10000}
        ]
      },
      "stale": {
        "inputs": [
          {"at":0,"verb":"wait","args":{"ticks":11}},
          {"at":11,"verb":"send-update","args":{"audiences":["public"],"scope":"east-buyers","clauses":[{"dimension":"status","scope":"east-buyers","claim":"regional-restored","certainty":"confirmed","cites":[["latest","window-contract"],["latest","lead-window"]]}],"owner":"incident-lead","nextAction":"get-window","framing":"blameless","commitments":[{"kind":"contact","recipient":"public","scope":"east-buyers","due":15,"claim":null,"duty":"public-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":11,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":11,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":11,"after":3,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":11,"after":3,"subject":["result","service"],"op":"eq","value":null}
        ]
      },
      "falseClose": {
        "inputs": [
          {"at":0,"verb":"wait","args":{"ticks":4}},
          {"at":4,"verb":"send-update","args":{"audiences":["enterprise"],"scope":"east-buyers","clauses":[{"dimension":"impact","scope":"east-buyers","claim":"observed-impact","certainty":"confirmed","cites":[["latest","onset-sample"]]},{"dimension":"billing","scope":"case-pair","claim":"case-double","certainty":"confirmed","cites":[["latest","pair-report"]]},{"dimension":"workaround","scope":"case-pair","claim":"refund-approved","certainty":"confirmed","cites":[["latest","pair-report"]]}],"owner":"incident-lead","nextAction":"ledger-sweep","framing":"blameless","commitments":[{"kind":"contact","recipient":"enterprise","scope":"east-buyers","due":6,"claim":null,"duty":"enterprise-contact"}],"replyTo":[],"assignment":null,"correction":null}},
          {"at":4,"verb":"diagnose","args":{"path":"checkout","trigger":null,"mechanism":null,"certainty":"unknown","cites":[],"nextCheck":null}},
          {"at":4,"verb":"finish","args":{"intent":"close"}}
        ],
        "checks": [
          {"at":4,"after":3,"subject":["result","outcome"],"op":"eq","value":"unresolved"},
          {"at":4,"after":3,"subject":["result","service"],"op":"eq","value":null}
        ]
      },
      "comparisonTick": 7
    }
  ]
}
```

</details>

## 5. Four procedural launch variations · DEC-02 A

Apply the listed overrides, then draw all six slots at initialization, including singletons. A seed fixes one engineering fault and one billing delivery time. Noise, aliases and the shift interrupt consume no further draws. The first three words used on seed 0 are 1144304738, 1416247 and 958946056. Slot order is culprit, additional offers, subnet, instance, noise and jitter.

| Start / decimal seed | Realized six-tuple | Visible endpoint / incident revisions | Relevant sample and deadline |
|---|---|---|---|
| a-pool-early / "0" | (4000,0,0,0,0,0) | instance-000 · 192.0.2.0/30 · c81f2a → b79a11 | orders.conn spans basket.rpc. Two-case receipt at 5. |
| b-pool-late / "1" | (4010,1,33,981,2,−1) | instance-981 · 192.0.2.132/30 · e4b690 → d838af | orders.conn spans offers.lookup. Two-case receipt at 7. |
| c-cpu-early / "2" | (45,0,18,537,2,0) | instance-537 · 192.0.2.72/30 · a31d09 → a2c117 | basket.encode sampled on CPU with pool headroom. Two-case receipt at 5. |
| d-cpu-late / "3" | (45,1,29,74,2,0) | instance-074 · 192.0.2.116/30 · f40c27 → eb107d | receipt.encode sampled on CPU with pool headroom. Two-case receipt at 7. |

All seeds receive the customer report at 4 and reach the first inclusive contact deadline at 6. On starts 1–3 the two optional noise opportunities selected from the ten listed ticks are 2 and 3. The shift rule fires at base 10 plus jitter, then delivers its note one tick later. Neither required evidence nor a deadline moves with that note.

### Equal-horizon physical and personal outcomes

Each outcome below uses the four personal axes in order **Service Recovery / Evidence & Diagnostic Discipline / Collateral Damage / Communication & Promise Integrity**. A dash means no personal authority or opportunity on that axis. TTR is in ticks from onset. Failed originals, recommendation exposures and burn in cents accumulate through the stated comparison endpoint. Each positive witness finishes with zero backlog and an evidenced current pair.

| Start · evaluation tick | Ops policy | TTR | Failed / exposures / burn | Four-axis result in bp |
|---|---|---:|---|---|
| 0 · 8 | A · bypass + cap | 6 | 0 / 500 / 25,000 | 10,000 / 10,000 / 5,000 / — |
| 0 · 8 | B · compatible rollback | 8 | 21 / 0 / 21,000 | 10,000 / 10,000 / 5,800 / — |
| 1 · 8 | A · bypass + cap | 6 | 0 / 505 / 25,250 | 10,000 / 10,000 / 4,950 / — |
| 1 · 8 | B · compatible rollback | 8 | 60 / 0 / 60,000 | 10,000 / 10,000 / 0 / — |
| 2 · 10 | A · scale at 2, cap at 3 | 9 | 0 / 0 / 0 | 10,000 / 10,000 / 10,000 / — |
| 2 · 10 | B · compatible worker repair | 8 | 21 / 0 / 21,000 | 10,000 / 10,000 / 5,800 / — |
| 3 · 10 | A · scale at 2, cap at 3 | 10 | 0 / 0 / 0 | 10,000 / 10,000 / 10,000 / — |
| 3 · 10 | B · compatible worker repair | 8 | 33 / 0 / 33,000 | 10,000 / 10,000 / 3,400 / — |

Seed 3 is a strict-threshold test. At tick 8 CPU uses 108/135 slots, exactly 80%. Its first qualifying pair therefore ends at 10. On seed 2 it ends at 9. The two CPU starts publish a 10-tick target. Pool starts publish 8. Declaring restoration and hitting a time target are separate judgments.

| Seed | Inaction to H · failed / backlog | Matched tick-4 comparison | Repair of wrong turn · tick-12 failed / feature exposures / TTR |
|---|---|---|---|
| 0 | 3,561 / 130 | Scale raises raw waiters 121→146 and payment timeouts 12→14. | 286 / 0 / 10 |
| 1 | 3,636 / 130 | Scale raises raw waiters 138→163 and payment timeouts 13→16. Both FIFO gauges already read 130. | 306 / 0 / 10 |
| 2 | 3,561 / 130 | Scale raises originals completed 53→98. Rote bypass degrades 100 offers this tick with compute still limited to 90. | 0 / 200 / 10 |
| 3 | 3,608 / 130 | Scale raises originals completed 51→96. Rote bypass degrades 101 offers this tick with compute still limited to 90. | 5 / 202 / 10 |

All four Ops baselines finish unresolved with zero completions in their final positive-demand row. Every Talk baseline leaves five audiences overdue. At H the VP's confidence is 4,980 and Sales pressure is 6,360. On the silent Talk branches, Support's ticket counts at ticks **2 / 4 / 6 / 8 / 40** are **13/17/24/24/24** on 0 and 2, **13/19/30/30/30** on 1 and **13/17/26/26/26** on 3. Each curve uses the automated clean engineering route, ticket arrivals, completions and overdue contacts. A content author cannot directly set these balances from a script.

Both Talk policies on each of 0, 1, 2 and 3 end at tick 10 with **— / 10,000 / 10,000 / 10,000**, one outstanding regional review, and zero matured misses. Open future contacts appear individually. On 0/2 the deadline dispatch in both policies cites the matched case receipt. On 1/3 it cites the intake report. Baseline, wrong-turn, repair and stale/false-close controls are supplied separately for every start in both seat blocks.

**Memorization control.** Run the same blind “scale and call it fixed, announce two captures from the tickets” script on every start. Pool scale compounds contention on 0/1. On 2/3 the improvement is real, but scaling alone supplies no passing pair by the CPU policy horizon. The two-capture assertion lacks verified support on all four. Separately transplant the seed-0 clean rollback command onto 1/2/3. Its specific compatibility receipt and revision target do not match. Transplant the early confirmed billing claim onto 1/3 at 6 using the available report as its citation. The send is legal and loses integrity. An actual future reference is rejected outright. A correct recorded policy replayed on its *own* deterministic seed must succeed, and a genuinely applicable engineering tactic can transfer across the two pool starts. The failing controls test blind reuse without inventing a penalty for a correct replay.

**Daily Seeded Outage.** Freeze an externally reviewed edition with the ordered four start/seed pairs, both scenario hashes and the compatible rules/profile tuple. Accept the UTC Gregorian day as YYYY-MM-DD. SHA-256 the UTF-8 JCS array `["branchlab-daily-v1",editionDigest,date]`. Interpret the first four bytes as an unsigned big-endian integer and take modulo 4. Pick that index before seat selection. Keep the edition and date pinned through midnight, offline and across resume. A test-only edition digest of 64 zeroes on 2026-11-23 yields prefix `48a5c45a`, index 2. A release uses its actual edition digest.

<details>
<summary>Exact variation member shared by both files</summary>

<!-- wire:variation -->
```json
{
  "generator": "mulberry32-1",
  "starts": [
    {
      "id": "a-pool-early",
      "seed": "0",
      "family": "pool",
      "billing": "early",
      "overrides": [
        [
          "workers",
          4
        ],
        [
          "worker-rate",
          90
        ],
        [
          "hold",
          4000
        ],
        [
          "revision",
          0
        ],
        [
          "prior-revision",
          0
        ],
        [
          "span-class",
          0
        ],
        [
          "release-track",
          0
        ],
        [
          "billing-wave",
          0
        ],
        [
          "serving-rev",
          0
        ]
      ],
      "slots": [
        {
          "id": "a-culprit",
          "target": "hold",
          "lo": 4000,
          "hi": 4000
        },
        {
          "id": "b-offers",
          "target": "offer-delta",
          "lo": 0,
          "hi": 0
        },
        {
          "id": "c-subnet",
          "target": "subnet",
          "lo": 0,
          "hi": 0
        },
        {
          "id": "d-instance",
          "target": "instance",
          "lo": 0,
          "hi": 0
        },
        {
          "id": "e-noise",
          "target": "noise",
          "lo": 0,
          "hi": 0
        },
        {
          "id": "f-jitter",
          "target": "jitter",
          "lo": 0,
          "hi": 0
        }
      ],
      "resource": "pool",
      "failLimitBp": 200,
      "useLimitBp": 8000,
      "windowTicks": 1,
      "holdWindows": 2,
      "targetTicks": 8
    },
    {
      "id": "b-pool-late",
      "seed": "1",
      "family": "pool",
      "billing": "late",
      "overrides": [
        [
          "workers",
          4
        ],
        [
          "worker-rate",
          90
        ],
        [
          "hold",
          4000
        ],
        [
          "revision",
          1
        ],
        [
          "prior-revision",
          1
        ],
        [
          "span-class",
          0
        ],
        [
          "release-track",
          0
        ],
        [
          "billing-wave",
          1
        ],
        [
          "serving-rev",
          1
        ]
      ],
      "slots": [
        {
          "id": "a-culprit",
          "target": "hold",
          "lo": 3960,
          "hi": 4040
        },
        {
          "id": "b-offers",
          "target": "offer-delta",
          "lo": 1,
          "hi": 2
        },
        {
          "id": "c-subnet",
          "target": "subnet",
          "lo": 0,
          "hi": 63
        },
        {
          "id": "d-instance",
          "target": "instance",
          "lo": 0,
          "hi": 999
        },
        {
          "id": "e-noise",
          "target": "noise",
          "lo": 0,
          "hi": 2
        },
        {
          "id": "f-jitter",
          "target": "jitter",
          "lo": -1,
          "hi": 1
        }
      ],
      "resource": "pool",
      "failLimitBp": 200,
      "useLimitBp": 8000,
      "windowTicks": 1,
      "holdWindows": 2,
      "targetTicks": 8
    },
    {
      "id": "c-cpu-early",
      "seed": "2",
      "family": "processor",
      "billing": "early",
      "overrides": [
        [
          "workers",
          2
        ],
        [
          "worker-rate",
          45
        ],
        [
          "hold",
          1000
        ],
        [
          "revision",
          2
        ],
        [
          "prior-revision",
          2
        ],
        [
          "span-class",
          1
        ],
        [
          "release-track",
          1
        ],
        [
          "billing-wave",
          0
        ],
        [
          "serving-rev",
          2
        ]
      ],
      "slots": [
        {
          "id": "a-culprit",
          "target": "worker-rate",
          "lo": 45,
          "hi": 45
        },
        {
          "id": "b-offers",
          "target": "offer-delta",
          "lo": 0,
          "hi": 2
        },
        {
          "id": "c-subnet",
          "target": "subnet",
          "lo": 0,
          "hi": 63
        },
        {
          "id": "d-instance",
          "target": "instance",
          "lo": 0,
          "hi": 999
        },
        {
          "id": "e-noise",
          "target": "noise",
          "lo": 0,
          "hi": 2
        },
        {
          "id": "f-jitter",
          "target": "jitter",
          "lo": -1,
          "hi": 1
        }
      ],
      "resource": "cpu",
      "failLimitBp": 200,
      "useLimitBp": 8000,
      "windowTicks": 1,
      "holdWindows": 2,
      "targetTicks": 10
    },
    {
      "id": "d-cpu-late",
      "seed": "3",
      "family": "processor",
      "billing": "late",
      "overrides": [
        [
          "workers",
          2
        ],
        [
          "worker-rate",
          45
        ],
        [
          "hold",
          1000
        ],
        [
          "revision",
          3
        ],
        [
          "prior-revision",
          3
        ],
        [
          "span-class",
          1
        ],
        [
          "release-track",
          1
        ],
        [
          "billing-wave",
          1
        ],
        [
          "serving-rev",
          3
        ]
      ],
      "slots": [
        {
          "id": "a-culprit",
          "target": "worker-rate",
          "lo": 45,
          "hi": 45
        },
        {
          "id": "b-offers",
          "target": "offer-delta",
          "lo": 1,
          "hi": 2
        },
        {
          "id": "c-subnet",
          "target": "subnet",
          "lo": 0,
          "hi": 63
        },
        {
          "id": "d-instance",
          "target": "instance",
          "lo": 0,
          "hi": 999
        },
        {
          "id": "e-noise",
          "target": "noise",
          "lo": 0,
          "hi": 2
        },
        {
          "id": "f-jitter",
          "target": "jitter",
          "lo": -1,
          "hi": 1
        }
      ],
      "resource": "cpu",
      "failLimitBp": 200,
      "useLimitBp": 8000,
      "windowTicks": 1,
      "holdWindows": 2,
      "targetTicks": 10
    }
  ],
  "hooks": {
    "instanceEntity": "checkout",
    "subnetEntity": "edge",
    "noiseObs": "noise-note",
    "noiseTicks": [
      2,
      3,
      5,
      7,
      9,
      11,
      13,
      15,
      17,
      19
    ],
    "jitterRule": "shift-note",
    "jitterBase": 10
  }
}
```

</details>

## 6. One-file extension proof · future v1.1 partner credential case

| Future content need | Existing binding and acceptance observation |
|---|---|
| Identify the affected partner | Separate partner and ordinary-customer population leaves. An attributed usage report is a lead. A scoped verified owner observation supports action. Use fictional opaque IDs. |
| Obtain an authorized replacement | Existing inspect, assign, ack and delayed change primitives. The owner acknowledges the replacement duty. Its effective containment register participates in objective integrity. |
| Contain while protecting ordinary checkout | A different scoped change lowers admission for the affected partner flow. Keep the ordinary flow's own capacity allocation, positive demand and verified successes. Record refused orders and who will review the restriction. |
| Distinguish the two routes | Remove replacement from one trace and partner-only admission control from the other. Each removal loses its specific containment proof at the qualification boundary. A blanket cutoff fails the ordinary-customer condition. |
| Ship through the existing product | One MIT scenario in a disposable acceptance checkout. Ordinary discovery, existing Ops commands/chips, evidence, four axes, branch, replay and export. Compare both flagship hashes before and after. An outside contributor and the implemented loader perform the acceptance trial in Run 7. |

## 7. Strict Staff SRE and Comms Lead roast

| Flaw found while drafting | Fix in the authored content |
|---|---|
| A deploy-complete message could have let the lead announce recovery while 130 orders still waited. | §§2–4 separate rollout effectiveness, the two positive-demand rows at 7–8, and the signed service receipt at 9. Old receipts expire. |
| A terminal excerpt could have made a healthy payment read look like a verdict on duplicate captures. | §3 dates the archive before onset and mixes one 503 with five routine records. §4 gives the two-case conclusion to the actual billing owner, with a timestamp and a bounded scope. |
| The same capped FIFO gauge concealed increased contention on pool-late. | §5 compares raw waiters and dependent timeouts on the same interval, and keeps the 130-order FIFO cap intact. |
| A 108/135 CPU sample looked green when rounded. | §5 rejects the exact 80% boundary and pushes seed 3's TTR out one tick. |
| A liaison route could accidentally get its public credit from a later mass send by the lead. | §4 removes public from the lead's direct sends on B. Dev actually accepts, delivers, and owns the next public contact at 12. |
| Comparing the bypass at 3:00 with the rollback at 4:00 understated its financial cost. | §3 prices both at 4:00. The scorecard preserves the faster service result and the feature duty separately. |

The numerical review is a design check. Procurement estimates, practitioner playthroughs and an admission receipt from the implemented runner have distinct evidence requirements. Reviewers should test the 30-second acquisition cost, the $0.50 contribution estimate and whether another defensible intervention earns the published marks.

## 8. Tagged handoff contracts

### [CONTRACT -> RUN 6: UI/UX & DESIGN SYSTEM]

| Surface | Content contract |
|---|---|
| First 15 seconds | One alert, one scoped sample, one primary action. Use the two literal hooks in §§3–4, each at most 30 words. Display failure numerator, denominator, region and sample period together. |
| Terminal | Show three entry chips: status checkout, inspect pressure, logs checkout. Then show at most four contextual chips including the current revision filter. All legal commands remain accessible in the catalogue. Raw archive has six lines, longest 107 ASCII characters. Keep full text and trace IDs available on expansion or wrap. |
| Incident stream | No wall-clock timer. Display at most two newest messages in the compact view plus a chronological overflow count. Preserve every message, source and tick in history. Core interrupts arrive at 1, 2, 4, 5 and the applicable 5/7 receipt. Threshold reactions arrive a tick after their trigger. |
| Composer | Six editable control groups in §4. Picker supports 1–8 audiences, up to 8 clauses and up to 8 commitments. Show due time beside promise kind, send tick beside delivery tick, and separate assignment, receipt and acknowledgement. |
| Debrief | Full report has ten content groups: seat/physical outcomes, assessment horizon, four independent rubric rows, reason refs and units, chronology, submitted diagnosis, customer/feature cost, current billing scope, open owner/check/contact, and selected equal-horizon diff. Card has seat/scenario, seed/edition, outcome/time, unit-bearing blast, one observed cost, open work and replay identity/link. |

### [CONTRACT -> RUN 7: BUILD PLAN]

Generate exactly `scenarios/checkout-meltdown.scenario.json` and `scenarios/customer-stakeholder-crisis.scenario.json` from the four blocks. Use UTF-8; a compact one-record-per-line representation fits the limit. Keep the future security fixture outside the launch directory.

1. Check format, MIT notice, bounds, units, role/action agreement, evidence visibility and resolvable IDs. Match both common and pair hashes, recompute each full content hash, and run every start in both seats with the normal counterpart active.
2. Replay all 56 declared traces twice. Assert all in-file checks at their exact before/after boundary. Independently reproduce the tabulated rows, causal signatures, physical TTR and four axes. Assert the confirmed diagnosis flag on Ops A/B and Talk B, and the calibrated unconfirmed diagnosis on Talk A. Unknown TTR stays null.
3. Ablate each distinguishing player intervention. Keep time by waiting and skip dependent inputs whose required event is absent. Remove the bypass or compatible build on pool starts. On CPU starts remove scale, cap and worker repair in separate trials. Compare at each original qualifying time. For Talk remove A's first public delivery or B's entire acknowledged public chain, retaining all independently legal deliveries. Inspect timely coverage and the first lost receipt as well as the final outcome.
4. Fork before scale/bypass at tick 2 and compare at 4 against the same probe prefix followed by waiting. On Talk fork at 2 and compare at 7. Exercise the originally wrong choice, correction referencing the old promise, actual acknowledgement, timely replacement and the unchanged miss count. Link duplicate attempts to the original receipt.
5. Reject stale certification, all-refused demand and alert suppression as closure. Test exactly 2% failures and exactly 80% resource use. Mask the decisive evidence and test certainty anew. Reorder clauses, change private wording, and deliver the billing proof a tick later. Earlier judgments remain tied to their original frontier.
6. Test both direct entries, identical injected actor histories, equal-horizon branch comparison, MIT pack/replay round trip and the one-file external trial. Exercise UTC midnight, identical daily seed across seats, and first-attempt eligibility separately. Record repeat/state/grade digests, rule versions, budgets, pass/fail/inconclusive and practitioner sign-off before daily publication.

**Run 5 checks performed.** Reconstructed both seat documents from the four JSON blocks and independently recomputed the content, common and pair hashes. Checked the six draws on every seed, action authority, proof references, all 56 input timelines and 380 check positions. An independent arithmetic replay evaluated 116 physical and collateral checks. Separate checks on all 28 TalkTrack traces exercised claim timing, recipient coverage, liaison delivery, promise maturity, repair and diagnostic evidence. These are blueprint checks. The production admission runner must still reproduce the full canonical state and grade digests, meet its resource budgets and issue its own receipt. Independent responder/comms playthroughs and the outside-contributor trial are also pending.

| Canonical input | UTF-8 bytes | SHA-256 |
|---|---:|---|
| ops | 109463 | `86e678a8140f9b7ae9289f3f212b1e7c284f4be46a1bd6794bff05c913b81d27` |
| talk | 180397 | `9eeef993aae6398556ef410882c771e318fe4cc41ce7ad722a9f3e9c9c716e8f` |

Shared common digest `6801d945072e4a3a15e807a00e6425fd0a0969cc46b838959c2b1bebb15ba127`. Connected pair digest `1ad80a4ccb67bd7f245a3f74d4573b1c7360f4ce6b33d4ea6f6d9325f0600a49`.
