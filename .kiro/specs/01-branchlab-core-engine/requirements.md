# Requirements · 01 BranchLab core engine (Wave 2 · Milestone 2)

Scope: `blueprint/07-build-plan.md` §3 "M2 — Pure deterministic engine, math, fork and solvability" and V1/V2 rows for M2.
Normative rules: `blueprint/04-algorithms-and-engine.md` §§1–12 and `blueprint/03-system-architecture.md` §3 and §9 (Run 4 contract).
Edition-1 flagship scenarios (`blueprint/05-scenarios-and-seeds.md`) are out of scope and belong to M3.

Glossary: **engine** = `packages/branchlab-core/src/{contracts,engine}`; **content gate** = `packages/branchlab-core/src/content`; **gateway** = the single command entry `submitCommand`; **witness** = an authored reference trace in a scenario file; **head** = the boundary digest of the branch's latest accepted cursor.

## R1 Purity and import boundary
1.1 THE engine and content gate SHALL import only relative modules inside `contracts/`, `engine/` and `content/`, with no bare package specifier.
1.2 THE engine SHALL NOT reference React, DOM globals, storage, network, host timers, `Date`, `Math.random`, locale-sensitive APIs or Node I/O, and lint plus an import-graph test SHALL reject any such reference.
1.3 WHEN host SHA-256, UTC dates, wall-clock budgets or file bytes are needed, THE system SHALL receive them through an outer adapter (`tools/qa/*`, `src/browser/workers/*`).

## R2 Exact arithmetic
2.1 THE engine SHALL compute all laws over integers, using transient BigInt for products and ratios, and SHALL persist only safe integers within ±(2^53−1).
2.2 THE engine SHALL implement `floorDiv` toward negative infinity, `ceilDiv(a,b)=−floorDiv(−a,b)`, `bp(x,y)=min(10000,floorDiv(10000x,y))`, `sat`, `clip` and half-up display rounding of a signed fraction.
2.3 IF a denominator is zero, THEN THE engine SHALL return a typed `noSample` null that fails every window predicate.
2.4 IF a value overflows its declared bounds, is unsafe, non-integer or an unexpected zero divisor occurs, THEN THE engine SHALL raise a typed error and leave the input state unchanged.
2.5 THE engine SHALL compare every threshold by exact integer cross-product before any display rounding.

## R3 Seeded randomness
3.1 THE engine SHALL implement Mulberry32 edition 1 and seed 0 SHALL yield 1144304738, 1416247, 958946056, 627933444.
3.2 THE engine SHALL map an inclusive range with `l + floorDiv(word·(u−l+1), 2^32)` and SHALL consume one draw for a singleton.
3.3 WHEN a run initializes, THE engine SHALL pre-draw every mutation slot once in sorted slot order, and probes, forks and projections SHALL consume zero further draws.
3.4 THE engine SHALL accept canonical unsigned decimal seeds 0…4294967295 and reject leading zeros or out-of-range text.

## R4 Canonical bytes and digests
4.1 THE parser SHALL reject a BOM, invalid UTF-8, lone surrogates, duplicate keys, prototype-sensitive keys, fractions, exponents, `-0`, unsafe integers and trailing data.
4.2 THE serializer SHALL emit RFC 8785 JCS bytes so that reordered object keys produce identical bytes.
4.3 THE engine SHALL hash with SHA-256 as 64 lowercase hex digits and the empty input SHALL hash to `e3b0c442…b855`.
4.4 THE engine SHALL derive `P0`, `P_i`, `S`, `G`, the boundary digest and the replay digest exactly as 04 §1 and §8 define, and request IDs, branch IDs and labels SHALL never enter them.

## R5 Ordered transition system
5.1 WHEN `stepTick` advances t→t+1, THE engine SHALL apply closing deadlines at t, flow integration, scheduled changes, observations, reports, acknowledgements, deliveries, queued counterpart inputs, rule and counterpart guards on frozen state, people integration, then open t+1.
5.2 THE engine SHALL order scheduled items by `(dueTick, phase, sourceId, originInputIndex, emissionOrdinal)` and SHALL not recurse same-tick triggers.
5.3 THE engine SHALL serialize canonical state as the 28-component positional array of 04 §2.
5.4 THE engine SHALL integrate each flow by the §3 laws and SHALL keep `Q + A = D + F + Q'` on every interval.
5.5 WHEN a superseding independent write to a register becomes effective, THE engine SHALL increment that register's generation and cancel the superseded operation's pending steps.
5.6 WHEN a customer-impacting action first changes an effective value, THE engine SHALL open a fresh proof epoch for each listed impact flow.

## R6 Worked proof reproduction
6.1 WHEN the authored pool-limited fixture is replayed under the wait, scale, bypass and rollback inputs, THE engine SHALL compute all 128 cells (8 intervals × 4 branches × retries/completions/queue/new failures) of 04 §4.
6.2 AT the common 4:00 boundary, THE engine SHALL compute TTR null/null/3:00/4:00, distinct failures 361/416/0/21, outstanding 130/130/0/0, exposures 0/0/500/0, feature-loss 0/0/2:30/0 and cents 361000/416000/25000/21000.
6.3 THE engine SHALL compute the worked payment timeouts (12 vs 14 at 2:00) and qualifying pool windows (103/180, 100/180, 220/360, 100/360).
6.4 THE engine SHALL compute the processor-limited scale reversal (K 90→135, completions 53→98).
6.5 THE engine SHALL compute the 04 §5 worked people fork values (6120,6100,4900) and (5820,5850,4870) and the single missed-promise expiry delta.
6.6 All expected values SHALL be literal blueprint numbers or an independent test oracle, never engine output.

## R7 Single command gateway
7.1 THE gateway SHALL be the only path that mutates a branch and every command SHALL carry an expected head and a stable request ID.
7.2 WHEN a request ID repeats with identical canonical bytes, THE gateway SHALL return the original receipt and add zero events, effects or time, even against an older head.
7.3 IF a request ID repeats with different bytes, THEN THE gateway SHALL return `requestConflict` with no state change.
7.4 IF a new command names a stale head, THEN THE gateway SHALL return `staleHead` with no history mutation.
7.5 IF a command is unauthorized, malformed, lacks evidence, is busy or would charge past H, THEN THE gateway SHALL return a typed reason with remaining time and no state change.

## R8 Fork, cursor and comparison
8.1 WHEN a fork targets a predecision, a tick inside a multi-tick input, the start or an endpoint, THE engine SHALL reconstruct the exact parent boundary including RNG cursor, pending work, obligations and known evidence.
8.2 WHEN a fork is created, THE engine SHALL leave the parent branch history and digests unchanged.
8.3 WHEN a replacement cuts an interruptible wait, THE engine SHALL encode `cutWait(elapsed)` in the next semantic input and replay SHALL reproduce the cursor-specific prefix.
8.4 WHEN a prepared (pre-indexed) fork is selected, THE engine harness SHALL complete the swap and accept the next lawful input in under 16 ms at p95 and worst observed on the CI host.
8.5 WHEN two branches share a root, THE diff SHALL find the longest common prefix and report raw signed deltas at `T=min(endA,endB)`, with a numeric TTR delta only when both are restored by T.

## R9 Knowledge, people and promises
9.1 THE engine SHALL judge every sent assertion and commitment at send time against the sender's read frontier and authority, and later facts SHALL NOT change that judgment.
9.2 THE engine SHALL integrate the §5 ticket and silence equations once per interval and apply discrete reaction rows in table order per recipient.
9.3 THE engine SHALL close each promise as kept or missed exactly once by compare-and-set.

## R10 Four independent axes
10.1 THE evaluator SHALL compute Service Recovery, Evidence & Diagnostic Discipline, Collateral Damage and Communication & Promise Integrity separately, with Met, declared Partly met, Unmet or Not assessed and a reason.
10.2 EACH mark SHALL reference its decision tick, actor, frontier refs or missing proof, authority and raw numerator/denominator.
10.3 WHEN only hidden cause, wording or clause order changes with the frontier fixed, THE four axes SHALL be identical.
10.4 THE evaluator SHALL never average across axes.

## R11 Parse, compile, admit and solvability gate
11.1 THE content gate SHALL parse strict UTF-8 JSON, validate the closed format-1 vocabulary and authoring limits, and name the JSON path of the first failure.
11.2 THE compiler SHALL resolve references, unit-check expressions and reject unknown operators, ambiguous references and unsafe visibility.
11.3 THE solvability gate SHALL run the six stages of 04 §10: bound/type, inaction baseline, both policies, material difference with ablations, trap/repair with negative controls, and repeat digests.
11.4 IF any stage fails, THEN THE gate SHALL return `fail(path,start,seat,condition,event)` and admit nothing.
11.5 IF the event or fuel budget is exhausted, THEN THE gate SHALL return `inconclusive` and block play, without substituting another seed.
11.6 THE same parse/compile/admit entry SHALL serve CLI, CI and worker adapters, and the CLI SHALL apply a 5 s watchdog and a 128 MiB worker memory limit.

## R12 Property-based verification
12.1 THE determinism suite SHALL show bit-for-bit equal P/S/G/replay digests across repeated fresh runs, reordered keys and a second runtime (browser worker).
12.2 THE property suite SHALL show conservation and integer bounds across generated bounded command sequences.
12.3 THE property suite SHALL show gateway idempotency and stale-head rejection across generated command sequences.
12.4 THE property suite SHALL show fork parity at every generated cursor within the fork budget.
12.5 THE solvability suite SHALL show that generated invalid documents and unproven witnesses are never admitted.

## R13 Gates and CI
13.1 THE repository SHALL provide `test:determinism`, `test:solvability`, `bench:fork` and a cumulative `gate:m2` that runs typecheck, lint, test:unit, build, test:pages, test:determinism and test:solvability, each exiting nonzero on failure or empty selection.
13.2 THE CI workflow SHALL run `gate:m2` on every pull request.
