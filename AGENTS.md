# BranchLab · BR4NCH-L4B · Kiroween 2026 Skeleton Crew

## Engineering integrity
- Trace each failure from the real entry point to the first violated invariant. Fix its cause at the owning boundary and replay the failing case.
- Forbid `TODO`, `FIXME`, `stub`, `mock`, `placeholder`, `coming soon`, `not implemented` and dummy fallback data in production paths.
- Limit the sole exception to explicitly labeled M4 visual fixtures during M4. Keep them out of engine calculations and results.
- Compute scenario outputs, metrics, costs, timestamps and hashes through the deterministic engine from real scenario JSON. Forbid hardcoded results and test-only production branches.
- Ban `as any`, `@ts-ignore`, `@ts-expect-error` and `eslint-disable`. Fix the underlying type or lint violation.
- Never skip tests (`it.skip`, `test.skip`), commit focused-only tests, weaken or delete assertions, or substitute empty suites.
- Surface typed errors with actionable recovery. Forbid empty `catch {}` blocks, swallowed errors and silent fallbacks.
- Treat `blueprint/**`, `AGENTS.md` and authored golden traces and hashes as strictly read-only. Never change expectations to manufacture a pass.
- Claim completion only after verifying actual exit codes from the required build, tests and browser gates on the exact revision and inspecting rendered output.

## Three-strike circuit breaker
- Count distinct root-cause fix attempts against the same build, typecheck, test or browser error. Record each hypothesis, change and result.
- Stop immediately if the third distinct fix leaves the error. Never loop, bypass the gate or start a fourth attempt.
- Report the exact failing command, root cause and blocker in the session or PR. Mark an unconfirmed cause as unconfirmed.

## Scoped context
- Keep each session and PR to one milestone or wave. Locate its section in `blueprint/07-build-plan.md` with `rg -n`.
- Treat `blueprint/02-master-prd.md` through `blueprint/07-build-plan.md` as authoritative. Read only the sections named for that milestone, by heading and line range.
- Open `blueprint/05-scenarios-and-seeds.md` only for scenario or seed work, and only at the relevant section.
- Leave scenario and archive constants in the blueprints. Use plain backticked path pointers here and scope detailed rules under `.kiro/steering/` with `fileMatch` or `manual`.
- Load repeatable audits from `.kiro/skills/` on demand. Honor `.kiro/hooks/`. Check off `.kiro/specs/` tasks only with passing evidence, including core engine property-based tests.
- Make surgical edits and run quiet, targeted checks during iteration. Preserve exit codes, show relevant diagnostics and reuse full-suite evidence only for the same revision.

## Phone-only delivery
- Apply the same gates to Kiro Web, Mobile and IDE work. Keep founder review entirely on Kiro Web/Mobile and GitHub mobile with zero local CLI steps.
- Run setup, font downloads, builds, tests and offline packaging entirely in Kiro Cloud or GitHub Actions. Deploy Pages through GitHub Actions.
- End every PR with exactly five plain-English bullets covering what works, how to try it on a phone, exact checks passed, the available preview or artifact link, and merge readiness or blocker.

## Skeleton Crew architecture
- Keep the pure headless engine, zero-edit JSON loader, solvability gate and shared warm-ivory tokens and primitives in `packages/branchlab-core/`.
- Isolate engine subpath exports and their transitive imports from React, DOM, storage and network code. Export UI primitives separately.
- Build the technical SRE incident war-room in `apps/opsarena/` and the crisis-comms and stakeholder studio in `apps/talktrack/`.
- Auto-discover `scenarios/*.scenario.json` in both apps. Require zero index, route, renderer or rubric edits to add a valid scenario.
- Ship both seats in one hash-routed GitHub Pages site based at `/BR4NCH-L4B/` and in one downloadable, self-contained offline HTML file.
- Use React, strict TypeScript, Vite, D3, Vitest and Playwright. Add runtime dependencies only when already justified in `blueprint/03-system-architecture.md`.
- Ban Tailwind, Framer Motion, GSAP, heavy UI kits and dark-mode templates.
- Keep `.kiro/` and `blueprint/` tracked and out of `.gitignore`. Preserve the root MIT `LICENSE` and separate OFL font notices.

## Engine, privacy and interface
- Use integer or quantized math. Exclude I/O, locale dependence, host timers, `Math.random()` and `Date.now()` from the engine.
- Hash canonical UTF-8 JSON bytes with SHA-256. Route every command through one gateway with an expected head and stable request ID.
- Make exact retries idempotent and reject new commands against stale heads. Target `<16ms` for a prepared fork.
- Parse, compile and prove solvability before admission. Block invalid or unproven content from both seats.
- Keep base play, forks, comparisons and exports fully offline with zero `.env` secrets. Make hosted sharing and benchmarks opt-in with an immediate return to local play.
- Write atomically to IndexedDB. Show `Saved` only after transaction commit. On failure, visibly switch to session-only play and offer full-tree export.
- Hold BYOK API keys only in volatile browser memory. Exclude them from servers, URLs, logs, storage, caches and exports.
- Use one warm-ivory light theme, dark ink, a ruled time column and self-hosted Source Sans 3 and IBM Plex Mono. Reject generic AI dashboards and neon styling.
- Meet ≥7:1 text and ≥3:1 essential-control contrast. Follow Principle #20 with native CSS and the Web Animations API. Honor `prefers-reduced-motion`.
- Pause the simulation clock while reading. Require separate arm and confirm steps for `Apply` and `Send`. Invalidate arming on edit or head change.
- Preserve focus across interrupts. Keep Playing, Inspecting and Baseline visibly distinct even when forks share a simulation time.

## Verification gates
- Before opening or updating a PR as ready, pass `npm run typecheck`, `npm run lint`, `npm run test:unit` and `npm run build` on the PR head.
- Pass cumulative `npm run gate:mN` with the current milestone number substituted for `N`.
- From M2 onward, also pass `npm run test:determinism` and `npm run test:solvability`. From M3 onward, also pass `npm run validate:scenarios`.
- Verify UI milestones in real Playwright browsers in Kiro Cloud/Web. Inspect rendered output, DOM and accessibility tree in both seats.
- Exercise keyboard paths, focus across interrupts, both contrast thresholds, `360px` mobile width, zoom, `prefers-reduced-motion` and `break-ui` stress.
- Open the downloadable HTML directly with networking disabled. Exercise base play, forks, comparisons and exports in both seats.
- Use Reticle only if already installed. Never spend turns searching for or installing missing Reticle or Emil skills.