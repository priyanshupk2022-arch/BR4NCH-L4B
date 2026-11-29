---
inclusion: fileMatch
fileMatchPattern: "packages/branchlab-core/**"
---
# Deterministic engine rules
Distilled from `blueprint/04-algorithms-and-engine.md` §§1-3, 7-10. The blueprint wins on any conflict.

## Purity
- Engine subpaths and their transitive imports must not touch React, DOM, storage, network, host timers, `Date.now()` or `Math.random()`.
- Entry points are pure and serializable: `initRun`, `stepTick`, `applyAction`, `evaluateRun`, `forkFromNode`, `validateSolvability`.
- Failures are typed errors with atomic rollback. No silent wrap, clamp or fallback.

## Arithmetic and time
- Exact integers only. Use transient BigInt for products and ratios. Persist integers within ±(2^53-1).
- `floorDiv` rounds toward negative infinity. `bp(x,y)=min(10000,floorDiv(10000*x,y))`. A zero denominator gives typed `null/noSample`.
- A tick is 30,000 simulated ms. Horizon H is 8-240 ticks. No sub-tick scheduling.
- Compare thresholds by integer cross-product before any display rounding.

## Randomness
- Mulberry32 edition 1 with `Math.imul` and `>>> 0`. Seed 0 yields 1144304738, 1416247, 958946056, 627933444.
- Range draw is `l + floorDiv(word*(u-l+1), 2^32)`. It consumes one draw even for a singleton.
- Pre-draw all mutation slots at init in sorted slot order. Probes, painting and forks consume zero draws.

## Canonical bytes and hashes
- Strict UTF-8 JSON with no BOM, duplicate keys or lone surrogates. Integer tokens match `0|-?[1-9][0-9]*`. Reject decimals, exponents and `-0`.
- Serialize with RFC 8785 JCS. Hash with SHA-256 as 64 lowercase hex digits.
- `P0=hash(["bl.start.1",start])`, `P_i=hash(["bl.input.1",P_(i-1),i,t,a_i])`, `S=hash(["bl.state.1",state])`, `G=hash(["bl.grade.1",grade])`.
- UUIDs, request IDs, paint revision, locale and caches never enter a hash.

## Transition order at boundary t+1
1. Integrate flows, emit rows, update windows.
2. Apply scheduled changes, then observations, reports, acknowledgements, deliveries.
3. Evaluate rules and counterparts on frozen state, in rule-ID order. No same-tick recursion.
4. Integrate the people ledger once, then open the boundary.
- Sort events by `(dueTick,phase,sourceId,originInputIndex,emissionOrdinal)`.

## Commands and forks
- Every command carries expected head and stable request ID. Exact retry returns the original receipt. Different bytes give `requestConflict`. A stale head gives `staleHead`.
- Prepared fork swap targets under 16 ms. Selecting decision n means prefix n-1.

## Admission
- Parse, compile and prove solvability before play. Insufficient budget is `inconclusive` and blocks play.
- Property-based tests cover purity, replay equality and digest stability.
