# Scenarios

Each file here is one independently playable case: `scenarios/<slug>.scenario.json`, UTF-8, with the slug equal to its `scenarioId`.

Both seats and the offline file discover this directory by sorted path. Adding a valid file needs no index, route, renderer or rubric edit. Every file passes the same parse, compile and six-stage solvability gate before either seat shows it. A stray name, a broken file, a conflicting identity or an unproven witness fails `npm run validate:scenarios` and the build.

Edition 1 ships exactly two files, both assembled from the JSON blocks in `blueprint/05-scenarios-and-seeds.md` §1:

- `checkout-meltdown.scenario.json` (OpsArena)
- `customer-stakeholder-crisis.scenario.json` (TalkTrack)

They share byte-identical `common` and `variation`. `node tools/catalogue/materialize.ts --check` proves they still carry the blueprint's canonical content. Changed bytes under an existing identity need a new `scenarioVersion`.

The contributor trial file lives outside this directory in `fixtures/contributor/` and does not ship.
