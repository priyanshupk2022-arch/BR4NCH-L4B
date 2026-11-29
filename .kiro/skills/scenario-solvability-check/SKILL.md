---
name: scenario-solvability-check
description: Validate a BranchLab scenario file and prove it is solvable by deterministic replay. Use when adding, editing or reviewing any file in scenarios/, or when validate:scenarios or test:solvability fails.
---

# Scenario solvability check

A scenario is playable only after schema validation and a replayed solvability proof. Never edit expectations, witnesses or hashes to force a pass.

Rules source: `.kiro/steering/scenarios.md`. For details, read only the needed section of `blueprint/05-scenarios-and-seeds.md` (§1 contract) or `blueprint/04-algorithms-and-engine.md` §§9-10, found by heading with `rg -n`. Never load the whole of either file.

## Workflow
1. **Identify the target.** List changed files with `git diff --name-only -- scenarios/`. Each must be `scenarios/<slug>.scenario.json`.
2. **Schema validation.** Run `npm run validate:scenarios`. Expect: 16 top-level members, closed vocabulary, integer-only numbers, unique sorted IDs, MIT license and notice, matching version triplet, and `common` and `variation` byte-identical across a flagship pair. Output names file, JSON path, start, seat and failed condition.
3. **Solvability replay.** Run `npm run test:solvability`. For every declared seed, seat and profile the gate must:
   - run the inaction baseline to horizon H and show visible failure with positive demand,
   - replay two materially different passing witnesses from zero,
   - prove their effective change classes differ and each route fails when its distinguishing step is removed,
   - replay a wrong-turn then repair trace from the same pre-action boundary,
   - pass stale-closure and false-close negative controls,
   - confirm every required clue is obtainable before its decision and every authority is reachable,
   - repeat each replay and match prefix, state and grade digests.
4. **Read the result.** `pass` binds only that exact instance. `fail` names the failed condition. `inconclusive` (budget exhausted) blocks play and is treated as failure. Budgets: 2,000,000 fuel per witness, 20,000,000 per file, 10,000 events per witness.
5. **Fix at the source.** Trace the failure to the first violated invariant in the scenario JSON, such as an unreachable clue, a missing second route, an unlisted impacted flow or an out-of-range slot. Fix the JSON. Then rerun steps 2 and 3. Do not touch engine code to admit a scenario.
6. **Determinism spot check.** Run `npm run test:determinism` if the engine changed. Hash and replay results must not vary between runs.

## Report
State: files checked, exact commands and exit codes, and per-seed result. On failure give the command, JSON path, root cause (mark unconfirmed causes) and the fix attempt number. Stop after three distinct failed fix attempts, as `AGENTS.md` requires.

## Notes
- Both scripts exist only after the Wave 1 scaffold. If `npm run` reports a missing script, report that and stop. Do not create stand-ins.
- Reviewed daily status is granted separately after practitioner play. Do not claim it.
