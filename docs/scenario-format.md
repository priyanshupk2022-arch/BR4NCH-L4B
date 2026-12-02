# BranchLab scenario format 1

The authoritative contract is `blueprint/04-algorithms-and-engine.md` §9 (closed JSON vocabulary) and §10 (admission), with the edition content in `blueprint/05-scenarios-and-seeds.md`. This page is the contributor's map; the blueprint wins on any conflict.

## File

- One UTF-8 file, `scenarios/<scenarioId>.scenario.json`, at most 256 KiB, depth at most 32.
- Strict JSON: no BOM, duplicate keys or lone surrogates; numbers are integers only (`0|-?[1-9][0-9]*`); nullable fields are explicit `null`; sets are sorted by ASCII ID.
- IDs match `[a-z][a-z0-9-]{0,63}`.
- Unknown keys, executable semantics, arbitrary property paths, external references, raw HTML and URLs are errors.

## Top level (exactly 16 members)

| Member | Meaning |
| --- | --- |
| `formatVersion` | `1` |
| `scenarioId`, `scenarioVersion` | Identity. Changed bytes under the same identity need a new version. |
| `incidentId` | Connects two seat files of one incident. |
| `seat` | `"ops"` or `"talk"`. |
| `engineCompatibility`, `generatorVersion`, `rubricVersion` | Must equal the engine edition exactly. |
| `author`, `license` (`"MIT"`), `licenseNotice` | Original authorship and the MIT notice. |
| `fictionalSourceNote` | States that names, systems and numbers are simulated. |
| `objective` | One sentence the player sees. |
| `common` | The incident: `tickMs`, `horizon`, `roles`, `entities`, `edges`, `registers`, `populations`, `flows`, `groups`, `facts`, `observations`, `claims`, `diagnoses`, `actions`, `rules`, `counterparts`, `duties`, `objectives`, `handover`. |
| `variation` | `generator` (`mulberry32-1`), 1 to 16 `starts` with literal seeds, and `hooks`. |
| `witnesses` | Per start: `baseline`, `policyA`, `policyB`, `trap`, `repair`, `stale`, `falseClose` traces with `checks`, plus `comparisonTick`. |

## Time and arithmetic

A tick is 30,000 simulated ms; the horizon is 8 to 240 ticks. All values are exact integers; ratios are basis points (`bp(x,y) = min(10000, floor(10000·x/y))`); a zero denominator is "no sample", never zero.

## Admission (must pass before either seat shows the file)

1. Bounded parse and type check.
2. The inaction baseline to the horizon fails visibly.
3. Two materially different passing witnesses, replayed from zero, with every required clue obtainable in time.
4. Each passing route loses its outcome when its necessary inputs are removed.
5. The trap worsens a signed measure; its repair starts from the trap's wrong prefix and still qualifies; the stale and false-close controls are refused.
6. Every trace replays again to identical digests.

Budgets: 4,096 inputs, 10,000 events and 2,000,000 fuel per witness; 200,000 events and 20,000,000 fuel per file. Exhaustion is **inconclusive** and blocks play.

## Annotated original

`fixtures/contributor/partner-containment.scenario.json` is a complete original outside the launch catalogue: a partner-credential containment drill whose two passing routes cap only the affected partner flow while ordinary customers keep ordering, and whose blanket cutoff fails.
