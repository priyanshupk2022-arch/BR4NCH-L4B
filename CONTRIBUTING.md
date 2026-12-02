# Contributing a scenario

BranchLab discovers every valid `scenarios/*.scenario.json` at build time. Adding a case is **one file**: no index, route, renderer or rubric edit. This guide takes a fresh fork to a playable, validated scenario.

## 1. Start from the annotated original

`fixtures/contributor/partner-containment.scenario.json` is an original MIT scenario kept **outside** the launch catalogue. Read it beside `docs/scenario-format.md`; it uses every part of the format a contributor needs (roles, flows, probes, rules, duties, witnesses).

## 2. The one-file procedure

1. Fork the repository and clone your fork.
2. `npm install`
3. Copy the fixture to `scenarios/<your-scenario-id>.scenario.json`. The file name must equal its `scenarioId`.
4. Change `scenarioId`, `incidentId`, `author`, `fictionalSourceNote`, `objective` and the content. Keep `license: "MIT"` and the MIT `licenseNotice`.
5. Check that your change list holds exactly that one file: `git status --porcelain` shows one `??` line.

## 3. Validate

```bash
npm run validate:scenarios   # strict schema, references, license, and the six-stage solvability gate
npm run test:extension       # discovery and headless outcomes for added files
npm run build                # the same gate inside the build; an invalid file fails it
```

## 4. Preview locally

`npm run dev`, open the printed URL, choose your case in the launcher's case picker and play both paths your witnesses describe. Fork, compare and export the card and report as for the built-in cases.

## Why a file is rejected

The gate names the JSON path or the failed condition. Common reasons:

- an unknown key, an executable field, a URL, raw HTML or a non-integer number;
- a clue that cannot be obtained before the decision that needs it, or an action no role is authorized to take;
- the inaction baseline recovers on its own, or the two passing policies differ only in wording;
- "recovery" by refusing all customer demand, or a repair that cannot reach its outcome;
- repeat replay digests differ, or the work budget is exhausted (inconclusive blocks play too);
- changed bytes under an existing `scenarioId` and `scenarioVersion` (give it a new `scenarioVersion`).

Never edit witnesses, golden traces or hashes to force a pass.

## Reviewed Daily policy

Admission proves a scenario is playable; it does not make it official. Only a pair with recorded practitioner review (`tools/catalogue/review-registry.ts`, one responder and one communications lead per exact content hash) can back the official Daily and verified community comparisons. Unreviewed cases are private, unranked practice and a clearly labelled local rehearsal Daily.

## Code contributions

Follow `AGENTS.md`: strict TypeScript, no `as any`, `@ts-ignore` or `eslint-disable`, no skipped tests, typed errors with recovery, and `npm run typecheck && npm run lint && npm run test:unit && npm run build` green before a PR. Keep one milestone per PR.
