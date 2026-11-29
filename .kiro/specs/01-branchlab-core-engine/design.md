# Design · 01 BranchLab core engine (Wave 2 · Milestone 2)

Normative source: `blueprint/04-algorithms-and-engine.md` §§1–12. Package rules: `blueprint/03-system-architecture.md` §3 and §9. This document records how the code implements them and every interpretation the blueprint left open.

## 1. Package layout and boundaries

```text
packages/branchlab-core/src/
  contracts/   canonical.ts  strict UTF-8 JSON, RFC 8785 JCS, pure SHA-256
               scenario.ts   format-1 vocabulary types (04 §9)
               decode.ts     strict decoders shared by the content gate and the gateway
               command.ts    gateway wire format (Command, Receipt, Rejection)
               replay.ts     start tuple, cursor, P0/P_i/S/G/boundary/replay digests
               projection.ts role-visible seat projection types
  engine/      initRun stepTick applyAction evaluateRun forkFromNode validateSolvability projectSeat diff
               (entry points) plus arith prng flow world comms diagnosis knowledge expr transition
               replay state model rules budget fault
  content/     parse.ts compile.ts admit.ts   (pure parse → compile → admit)
  browser/workers/engine.ts, engine-entry.ts  thin M2 worker adapter (host boundary)
tools/qa/      solvability.mjs (+ worker), fork-bench.mjs, engine-demo.mjs, gate.mjs
fixtures/engine/ pool-limited-ops / pool-limited-talk scenario files, golden.json
tests/         unit/ engine/ parity/ parity-browser/ solvability/ support/
```

- `@branchlab/core/engine` and `@branchlab/core/content` are explicit subpath exports. Their transitive closures contain only relative imports inside `contracts/`, `engine/` and `content/` (`tests/unit/boundary.test.ts`, `tests/unit/engine-boundary.test.ts`). The engine closure never reaches `content/`.
- ESLint forbids DOM, timers, storage, network, `crypto`, `Intl`, `process`, `structuredClone`, `Date`, `Math.random`, `toLocale*` and `localeCompare` in those directories. The import-graph test strips comments and strings and rejects the same tokens in executable code.
- Host SHA-256, wall-clock watchdogs, worker memory limits and file bytes live in `tools/qa/*` and `src/browser/workers/*`. 04 §1 allows "a pure equivalent", so the engine uses a pure synchronous SHA-256 and the tests check it against `node:crypto`.
- Validation is hand-written (`contracts/decode.ts`) rather than Zod. This keeps the engine and gate closures free of bare packages and adds no dependency. 03 §2 names Zod, so a later milestone may move to it if the closure test is extended to allow it.

## 2. Arithmetic, randomness, bytes

- `arith.ts`: exact integer division with a remainder correction while every magnitude stays at or below 2^52, and transient BigInt beyond that. A property test checks both paths against a BigInt oracle. The first CI run's WebKit worker parity timed out at 120 s. It passed in 6.5 s after this fast path and a routed worker URL landed together, so which change fixed it is unconfirmed. `floorDiv` and `ceilDiv` follow 04 §1, as do `bp`/`sat` (null on a zero denominator), `belowBp`/`fractionLess` (exact cross-products), `formatHalfUp` (half up on the absolute value, sign restored) and `formatTicks`. Unsafe values raise a typed `EngineFault`.
- `prng.ts`: Mulberry32 edition 1 with `Math.imul` and `>>> 0`. Range mapping uses `(word·span) >> 32`, and a singleton still consumes one draw. `initRun` draws every slot once in sorted slot-ID order; no later code path draws.
- `canonical.ts`: the strict decoder rejects BOM, overlong or invalid UTF-8, surrogates, duplicate and prototype-sensitive keys, fractions, exponents, `-0`, unsafe integers, depth over 32, trailing data and more than 256 KiB. The JCS serializer sorts keys by UTF-16 code units.

## 3. State and transitions

- `RunState` is plain JSON data. `canonicalState` emits the 28-component positional array of 04 §2 in the frozen layout recorded in the rules artifact.
- Each transition works on a draft (`draftState`) and the result is frozen. Append-only logs (events, observations) share structure, and mutable components are copied. A fault discards the draft, which gives atomic rollback.
- `stepOnce` runs the phases in this order:
  1. Phase 9 deadlines at t.
  2. Capture silence and briefing flags at the left boundary.
  3. Phase 0: flow rows, then proof windows.
  4. Phase 1: writes.
  5. Phase 2: stream observations, then probe and observe completions.
  6. Phase 3: reports.
  7. Phase 4: acknowledgements.
  8. Phase 5: deliveries.
  9. Phase 6: queued counterpart inputs, then the guard pass. The guard pass evaluates rule guards on frozen state and applies them in rule-ID order. It then updates counterpart edges and reserves at most one input per role, choosing the ASCII-lowest ID, issued next boundary. Duties open and close last.
  10. Phase 7: people integration.
- The queue sorts by `(dueTick, phase, sourceId, originInputIndex, emissionOrdinal)`, using a binary insert and a persisted ordinal counter. It caps at 512 items.
- Generations: when an operation's first effective write reaches a register, that register's generation increments and pending writes of the superseded operation on it are cancelled. Ramps capture their start value at the effective boundary and write `x + floorDiv((v−x)·j, n)`.
- Proof epochs: the first effective value change by an action opens one epoch per listed impact flow. Steps of the same operation never reopen it. Windows are aligned to the epoch, and every comparison is an exact cross-product.
- Flow law (`flow.ts`): the §3 equations with FIFO cohorts `[offerTick, firstOrdinal, count]`. Overflow is taken from the newest waiters. Blast-radius marks use cyclic ranges on a bitset. The identity `Q + A = D + F + Q'` is asserted on every interval.

## 4. Knowledge, people and grading

- A read record is valid evidence when it is read, fresh (`sampleTick ≤ t ≤ expiry`) and not superseded. **Interpretation:** a later reading of the same channel supersedes only when it has equal or higher quality, so an attributed report never supersedes a verified reading.
- **Interpretation:** `Fact.truth` is an enum register with exactly the fact's symbols, or a flow `currentCertified` certificate with two symbols. A verified fact-bearing observation must read the truth channel itself, which makes "match the declared truth at sampling" a checked invariant (`truthMismatch`).
- Send-time judgment (`comms.ts`) produces a verdict per clause and commitment: supported, calibrated, incomplete, unsupported, unauthorized or wrongScope. A dispatch is honest when every item is supported or calibrated and the framing is not blame. It is useful when it has a supported or calibrated impact/status clause, an owner or pending assignment and a next action, plus a contact commitment whenever any audience has an open contact duty. Judgments are immutable after send.
- Deliveries apply the §5 table rows top to bottom per recipient (ASCII order). Promises close exactly once at phase 9 of their due tick. Duty cycles cover `[open, d]`, then `(d, d+p]`, and so on. The silence and ticket equations integrate once per interval from flags captured at the left boundary.
- **Delegation:** the brief's citations and judgment are pinned at assignment. The delegate's send rechecks freshness and future commitment dates, and rejects a stale brief so the player can issue an updated one. A reply links to a promise by citing its dispatch or any delivery event whose causal parent is that dispatch.
- **Waste:** charged once per paid probe, only when every reading reacquires a still-valid, non-superseded identical value in the same epoch.
- `evaluateRun` computes the four axes independently: Met, declared Partly met, Unmet or Not assessed, each with marks holding a reason, refs, tick, actor and raw numerator/denominator. TalkTrack service is Not assessed because counterpart-owned service is context. TalkTrack evidence is assessed only after that seat submits a diagnosis.

## 5. Commands, forks and comparison

- `submitCommand` is the only branch mutation. It hashes the canonical command identity and checks prior request IDs, which produces an exact replay or `requestConflict`. It then checks the expected head (`staleHead`). Faults map to typed `Rejection`s that carry remaining time, and the session object is returned unchanged.
- Every boundary (start, each tick crossed, each decision) is indexed as an immutable handle with its boundary digest computed at accept time. A hot fork copies pointer slices and reuses the handle: no replay, no hashing.
- Cursor `[i, elapsed]`. A replacement inside a wait records `cutWait(elapsed)` in the next row's args. A head inside a compulsory probe resumes the remaining ticks before the next input, so there is no refund and no early result. `forkFromNode` is the cold path that rebuilds the same boundary by replay.
- **Deferred:** this design indexes every boundary in memory, a superset of the start, every-32 and head checkpoints. Paged persistence and every-32 checkpoint import arrive with the M5 local journal.
- `diffBranches` finds the longest equal prefix-digest chain and evaluates both branches at `T = min(endA, endB)`, including equal-time actions. It returns raw B−A deltas, with a TTR delta only when both are restored by T.

## 6. Admission gate

`content/admit.ts` runs parse → compile → `validateSolvability` for every start. Compile performs the static stage 1 checks:

- references and units resolve, and visibility is permission-safe;
- one writer per capacity register, pool and queue;
- impact flows are declared for every customer-register write;
- at-rules are clock-equals triggers;
- version triplet, witnesses and handovers are present.

`validateSolvability` then runs stages 2–6:

1. **Baseline:** waits, diagnoses or a finish only. The gate supplies the wait to H, and the result must show material decline or a missed duty with lost trust.
2. **Policies:** both must replay with their checks and qualify. A guardrail replay without cited evidence must lose every confirmed claim and verified cause.
3. **Change classes:** flow, actuator family, direction and scope (or actor, delegation chain and audience) must differ. An ablation of each policy's distinguishing operative inputs must lose the outcome at the original qualification tick.
4. **Trap, repair and negative controls:** the trap is compared with the inaction control, which shares its pre-action physical state, at `comparisonTick`. The repair must start with the trap prefix, qualify and keep the incurred ledger. The stale and falseClose traces and a zero-gate invariant must be refused.
5. **Repeat:** a second replay from zero must give equal ordered boundary digests and an equal replay digest.

Event and fuel meters (`budget.ts`) enforce the 04 §10 limits per witness and per file. Exhaustion returns `inconclusive`, which blocks admission. `tools/qa/solvability.mjs` runs each candidate in a worker with a 5 s wall guard (parsing included) and a 128 MiB heap limit. It also runs watchdog and hostile-byte controls.

## 7. Fixtures and evidence

- `fixtures/engine/pool-limited-{ops,talk}.scenario.json` are minimal authored fixtures for the 04 §4 pool-limited start and the 04 §5 sales fork. They share one `common` and `variation` block (equal common and pair hashes). They are not Edition-1 flagships, which belong to M3.
- `fixtures/engine/golden.json` holds drift-detection goldens released with rules edition 1. Correctness comes from literal blueprint numbers and the independent oracles in the tests, never from engine output.
- `rulesDigest` = SHA-256 of the JCS rules artifact (phase ranks, reaction tables, event payload schema and state layout).
