---
inclusion: fileMatch
fileMatchPattern: "scenarios/**"
---
# Scenario JSON contract (zero-edit)
Distilled from `blueprint/05-scenarios-and-seeds.md` §1 and `blueprint/04-algorithms-and-engine.md` §§9-10. Read the blueprint section only when a detail is missing.

## One-file rule
- A scenario is one UTF-8 file at `scenarios/<slug>.scenario.json`. Adding it needs no index, route, renderer or rubric edit.
- Both apps discover files by sorted path. The same parse, compile and admit path serves CI, import, generated candidates and replay.
- Changed bytes under an existing identity need a new `scenarioVersion`.

## Top-level members (exactly 16)
- Header (13): `formatVersion` (1), `scenarioId`, `scenarioVersion`, `incidentId`, `seat` (`ops|talk`), `engineCompatibility`, `generatorVersion`, `rubricVersion`, `author`, `license` (`"MIT"`), `licenseNotice`, `fictionalSourceNote`, `objective`.
- Body (3): `common`, `variation`, `witnesses`.
- The three version strings match the engine edition exactly. Review status lives in the release registry, not the file.

## Closed vocabulary
- Unknown keys, executable semantics, arbitrary property paths, external references, raw HTML and URLs are errors.
- IDs match `[a-z][a-z0-9-]{0,63}`. Numbers are JSON integers only. Units are statically checked.
- Nullable fields are explicit `null`. Sets are sorted by ASCII ID.
- Variation uses `mulberry32-1` with 1-16 seed entries. Slot targets are unique and in register bounds.
- Flagship pair files must share byte-identical `common` and `variation` (pair hash equality).

## Admission (must pass before play)
1. Bounded parse and type check.
2. Inaction baseline to H fails visibly.
3. Two materially different passing witnesses, replayed from zero.
4. Wrong-turn then repair trace, plus stale and false-close negative controls.
5. Every required clue obtainable before its decision. Every authority reachable.
6. Repeat replay digests match. Inconclusive blocks play.

## Authoring rules
- Do not hand-edit golden traces, witnesses or hashes to force a pass.
- Keep MIT notice and fictional provenance in the header.
- Check with `npm run validate:scenarios` and `npm run test:solvability`.
- Open `blueprint/05-scenarios-and-seeds.md` only by section heading, never in full.
