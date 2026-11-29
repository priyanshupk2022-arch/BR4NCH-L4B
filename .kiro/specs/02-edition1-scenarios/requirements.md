# Requirements · 02 Edition-1 scenarios, zero-edit discovery and the scenario gate (Wave 3 · Milestone 3)

Scope: `blueprint/07-build-plan.md` §3 "M3 — Automatic JSON loader, both flagships and four variations" and the M3 rows of V1 and V3 (§4).
Normative content: `blueprint/05-scenarios-and-seeds.md` §1 (contract and the four `wire:` blocks), §6 (one-file extension), §8 Run 7 contract. Engine rules: `blueprint/04-algorithms-and-engine.md` §§6, 9, 10.
The interactive war room, composer and visual shell are out of scope (M4, M6, M7).

Glossary: **flagship** = one of the two Edition-1 files assembled from 05 §1; **gate** = the six-stage parse → compile → admit path in `packages/branchlab-core/src/content`; **catalogue** = the set of admitted files discovered in `scenarios/`; **launch directory** = `scenarios/`; **contributor fixture** = `fixtures/contributor/partner-containment.scenario.json`.

## R1 Flagship bytes
1.1 THE repository SHALL ship exactly `scenarios/checkout-meltdown.scenario.json` and `scenarios/customer-stakeholder-crisis.scenario.json` in the launch directory.
1.2 EACH flagship SHALL consist of the 13 header members of its seat block, `common` from `wire:common`, `variation` from `wire:variation` and `witnesses` from its seat block, with exactly 16 top-level members.
1.3 THE canonical JCS bytes of each flagship SHALL equal the byte count and SHA-256 published in 05 §8, and both files SHALL produce the published common and connected-pair digests.
1.4 THE flagship files SHALL be UTF-8 with one record per line and SHALL fit 256 KiB.
1.5 THE flagship content SHALL be derived only from the read-only blueprint, and a check SHALL fail when the files drift from it.

## R2 Admission of every Edition-1 start
2.1 WHEN a flagship is admitted, THE gate SHALL pass all six stages for each of its four starts in its own seat with the normal counterparts active.
2.2 THE gate SHALL replay all 56 declared traces twice from zero and assert all 380 dated in-file checks at their exact `at,after` boundary.
2.3 THE gate SHALL record the confirmed diagnosis on Ops A/B and Talk B and the calibrated unconfirmed diagnosis on Talk A.
2.4 THE gate SHALL prove each reference route necessary by ablation, the wrong turn worse at its comparison tick, the repair qualifying with its incurred ledger, and the stale, false-close and zero-gate controls refused.
2.5 IF the engine disagrees with the authored content, THEN THE fix SHALL be made at the owning engine boundary against blueprint/04 and blueprint/05, the M2 golden digests SHALL stay unchanged, and the authored bytes SHALL NOT be edited.

## R3 Zero-edit discovery
3.1 THE catalogue SHALL enumerate `scenarios/` in path byte order and accept only `scenarios/<slug>.scenario.json` whose slug equals `scenarioId`.
3.2 IF a file is a stray name or extension, a subdirectory, malformed, schema-invalid, uncompilable, a duplicate identity, a second file for one incident seat, or a pair whose common or variation differs, THEN THE catalogue SHALL refuse it with path, stage, location and reason.
3.3 THE catalogue SHALL admit each stage-1 file through the full gate, and a rejected or inconclusive file SHALL NOT reach either seat.
3.4 THE picker entry, seat, start list and witness runner SHALL be derived from the admitted document, so a new valid file needs no index, route, renderer or rubric edit.
3.5 THE Vite build SHALL embed the raw text and the build-time gate receipt in one regenerated virtual module, and SHALL fail on any refused file.
3.6 WHILE the dev server runs, adding, changing or removing a launch file SHALL regenerate the module and reload the page without a restart.
3.7 WHEN the page loads, THE browser adapter SHALL re-parse and re-compile each file and block any file whose content hash differs from the admitted hash.
3.8 BOTH seat apps and the offline HTML file SHALL show only the admitted cases for their own seat and list every blocked file.

## R4 Review status
4.1 THE file SHALL NOT carry review status, and admission SHALL NOT grant it.
4.2 THE system SHALL show a case as unreviewed until the release registry records both a responder and a communications-lead review for its exact content hash.

## R5 One-file contributor trial
5.1 THE contributor fixture SHALL live outside the launch directory and SHALL NOT ship.
5.2 THE contributor fixture SHALL use only the existing vocabulary to separate partner and ordinary populations, require an owner-acknowledged replacement on one route and partner-only admission control on the other, and refuse a blanket cutoff.
5.3 WHEN the contributor fixture is copied into a disposable launch directory, THE change list SHALL contain exactly that file, and validation, the real build and the ordinary picker SHALL include it while both original content hashes and replay digests stay unchanged.
5.4 WHEN the file is removed, THE catalogue SHALL return to the two originals.
5.5 IF the trial file is malformed, unsolvable, misnamed or has an unsupported extension, or a flagship changes under its old revision, THEN validation SHALL fail with an explicit reason and a malformed file SHALL fail the build.

## R6 Gates and CI
6.1 THE repository SHALL provide `validate:scenarios`, `test:flagships`, `test:extension` and a cumulative `gate:m3` that runs every M2 step plus those three, each exiting nonzero on failure or empty selection.
6.2 THE CI workflow SHALL run `gate:m3` on every pull request and every push to `main`, and the Pages deploy SHALL run the same gate.
6.3 `test:solvability` SHALL include the launch directory and the contributor fixture.
