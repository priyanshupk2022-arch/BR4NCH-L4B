---
inclusion: always
---
# BranchLab product structure

BranchLab is one incident played from two seats. Rules in `AGENTS.md` take priority over this file.

## Skeleton Crew layout (2 apps + 1 core)
- `packages/branchlab-core/`: pure headless engine, zero-edit JSON loader, solvability gate, shared warm-ivory tokens and UI primitives.
- `apps/opsarena/`: SRE incident war-room (Ops seat).
- `apps/talktrack/`: crisis-comms and stakeholder studio (Talk seat).
- `scenarios/*.scenario.json`: auto-discovered by both apps. Adding a valid file needs no index, route, renderer or rubric edit.
- `blueprint/`: read-only specs. `.kiro/` and `blueprint/` stay tracked, never in `.gitignore`.

## Delivery
- One hash-routed GitHub Pages site at base `/BR4NCH-L4B/` (Vite `base: "./"`, deployed by GitHub Actions).
- One self-contained offline HTML at `dist/offline/branchlab.html` containing both seats, worker, fonts and catalogue.
- Base play, forks, comparisons and exports work offline with no `.env` secrets.
- Founder review happens on phone (Kiro Web/Mobile, GitHub mobile). No local CLI steps.

## Scoped blueprint reading
- One wave or milestone per session and PR. Find it with `rg -n "<milestone>" blueprint/07-build-plan.md`.
- Read only the named sections by heading and line range. Never load a whole blueprint file.
- Open `blueprint/05-scenarios-and-seeds.md` (2,323 lines) only for scenario or seed work, and only the needed section.
- Blueprint map:
  - `02-master-prd.md`: product scope and acceptance tests
  - `03-system-architecture.md`: packages, storage, Pages, CI
  - `04-algorithms-and-engine.md`: engine laws, JSON vocabulary, admission
  - `06a-ux-architecture.md` and `06b-ui-design-and-motion.md`: UX, tokens, motion
  - `07-build-plan.md`: milestones and gates

## Where detail lives
- `.kiro/steering/`: `deterministic-engine`, `warm-ivory-ui`, `scenarios` (file-matched), `release-and-offline` (manual).
- `.kiro/skills/`: `ui-anti-slop-audit`, `scenario-solvability-check` (on demand).
- `.kiro/hooks/`: save-time determinism, scenario and typecheck gates.
