# BranchLab

**Rehearse one production incident from two seats, then rewind any decision and play the other future.**

**▶ Play now: [priyanshupk2022-arch.github.io/BR4NCH-L4B](https://priyanshupk2022-arch.github.io/BR4NCH-L4B/)** · no install, no account, works offline.

Pick a crisis → make your move → fork time in under 16 ms.

BranchLab is a browser game for on-call engineers and the people who write the customer updates. One fictional checkout outage runs in two connected seats:

- **OpsArena**, the SRE war room: read telemetry, buy probes with incident time, stage a rollback or a bypass, and prove recovery with fresh windows.
- **TalkTrack**, the crisis-comms studio: pin evidence, promise only what you can keep, and hand over to Sales and the VP on time.

After either run you get a four-axis debrief (service, evidence, collateral damage, communication), a branch tree of every decision, and **Fork & Replay From Here** at any boundary. Two forks of the same minute are compared at a common horizon: "0 failed orders and $250 at 4:00" against "21 failed orders and $210".

**Who it is for.** Solo engineers who want deliberate incident practice without a team exercise, and teams who want a shared, replayable postmortem artefact.

**How it feels.** A bright, tactile mission board: colour-coded action cards you tap instead of guessing commands, live meters for the incident clock, service health and recovery proof, stakeholder cards with avatars and trust bars, and a postmortem multiverse tree with animated score meters and ▲/▼ delta pills. Every meter reads the deterministic engine; nothing on screen is invented. Optional synthesized micro-sounds (Web Audio, no files, off by default) sit behind the **Sound** pill.

**Why it matters.** Real incidents happen once. BranchLab's engine is deterministic: the same seed and the same decisions give byte-identical outcomes in every browser, in Node and in the Edge verifier, so "what if we had rolled back at 1:30?" has an exact answer.

## Play

- Live site: [`https://priyanshupk2022-arch.github.io/BR4NCH-L4B/`](https://priyanshupk2022-arch.github.io/BR4NCH-L4B/) (hash routes: `#/seat/opsarena`, `#/seat/talktrack`, `#/daily/opsarena`).
- Offline: download `offline/branchlab.html` from the site or the CI artifact and open it directly. It contains both seats, the engine, the fonts and the catalogue, and makes no network request.
- Working copy: `npm install && npm run dev`. `npm run build` writes `dist/` (the site), `dist/offline/branchlab.html` and the edition and archive manifests.

Everything works with **zero configuration**: base play, forks, comparisons, card and report exports, replay files and inline links are local-first. There is no `.env`, no account and no analytics.

## Optional services (opt-in, default off)

| Capability | Enable with | What leaves the device |
| --- | --- | --- |
| Hosted share and return links | `VITE_BRANCHLAB_SHARE_URL` | The selected public decision prefix and its summary, after an explicit review and confirm. 30-day expiry. |
| Verified Daily comparison | `VITE_BRANCHLAB_VERIFY_URL`, `VITE_BRANCHLAB_BENCHMARK_URL` | The previewed, consented first Daily attempt. The server replays it from 0:00 and keeps only recomputed measures. Aggregates only; percentiles need 30 verified values. |
| BYOK Scenario Maker (`#/maker`) | Always available, sends nothing until you hold a key and confirm one request | Your fictional topic and the format request, sent by your browser straight to `https://generativelanguage.googleapis.com` with your own Gemini key. |

Each hosted capability has a 4-second deadline, a visible fallback within 5 seconds and manual retry only. The Maker key lives in memory only and is cleared on Clear, on leaving the Maker and on page hide. Every generated scenario passes the same local admission gate as built-in content before it can be played or exported. See `supabase/` for the migration, the three Edge functions and `blueprint/07-build-plan.md` "Optional hosting later" for deployment.

## Security boundaries

- The engine (`packages/branchlab-core/src/{engine,contracts,content,cloud}`) is pure: no DOM, storage, network, timers or `Math.random()`. Lint enforces it.
- The database schema is not exposed; RLS is forced on all tables; browser roles have no grants; each Edge login can execute only its own routines. Installation secrets and capabilities are stored as HMAC tags and digests only.
- Provider keys, private notes, unsent drafts and raw topics have no field in any export, link, share or BranchLab request. `npm run test:maker` checks this with marker strings.

## Built with Kiro

This repository was built spec-first with Kiro:

- **Specs:** `.kiro/specs/01-branchlab-core-engine` through `08-milestone-9`, each with EARS requirements, a design and a task list checked off only with passing evidence.
- **Steering:** `.kiro/steering/` holds the deterministic-engine, product-structure, scenario, UI (`warm-ivory-ui.md`, now the founder-approved vibrant tactile game rules) and release rules that every session loads.
- **Hooks:** `.kiro/hooks/` run the typecheck, the determinism suite and scenario validation on save.
- **Skills:** `.kiro/skills/` hold the scenario solvability check and the UI anti-slop audit.
- `AGENTS.md` and `blueprint/` are the read-only contract the specs trace back to.

## Quality gates

`npm run gate:m9` runs every milestone gate cumulatively: typecheck, lint, unit, build, determinism (Node, Chromium, Firefox and WebKit; the Deno Edge runtime in `test:cloud`), solvability, scenario validation, visual, contrast, break-ui, storage, offline, both seats, branches, exports, budgets, the hot-fork benchmark (p95 and worst under 16 ms), the hosted gateway against PostgreSQL, the Maker, compatibility, the 46-case acceptance registry, end-to-end and the release check.

## Licenses

BranchLab's code and original scenarios are MIT (`LICENSE`). Source Sans 3 and IBM Plex Mono are self-hosted under the SIL Open Font License 1.1 (`packages/branchlab-core/assets/fonts/`). Every shipped package and its license text is listed in `THIRD-PARTY-NOTICES.md`.
