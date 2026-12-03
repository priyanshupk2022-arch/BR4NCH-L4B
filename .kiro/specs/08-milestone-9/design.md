# Design · 08 Optional Supabase, BYOK Maker, end-to-end QA and MIT release (Wave 9 · Milestone 9)

Source of truth: `blueprint/07-build-plan.md` §3 M9 and §4 V1–V8. Section numbers refer to the blueprint documents named in `requirements.md`.

## Layering

```text
packages/branchlab-core/src/
   cloud/                     pure, engine-side (lint-enforced purity): attempt envelope codec, verifyAttempt (replay
                              from zero), cohort tuple + ID, daily identity (edition digest, UTC index, previous day),
                              verifier edition loader, application ceilings
   adapters/                  browser network code, outside the engine subpaths
      breaker.ts              per-capability state machine: 4 s deadline, 60 s→10 min circuit, Retry-After ≥ 60 s,
                              manual half-open, abandoned/late responses ignored, no timers
      http.ts                 bounded JSON exchange: credentials omit, no referrer, redirect error, no-store
      share.ts                hosted publish/read/return, idempotent identities, fragment-only links
      benchmark.ts            consented submit, aggregate read, 06a S5 community copy
      generate.ts, gemini.ts  generation port and the direct BYOK adapter (key closure)
      config.ts               explicit, independent enablement from build-time public values
   browser/workers/admission.ts, admission-entry.ts
                              same gate with live stage rows (validateSolvability onStage callback, pure), worker
                              with network constructors removed; in-page cooperative fallback
   ui/postmortem/{HostedShare,Community}.tsx, ui/screens/{Maker,Shared,Postmortem}.tsx
supabase/
   migrations/0001_gateway.sql   schema, forced RLS, roles, fixed routines, budgets, capacity, maintenance
   functions/_shared/pg.ts       dependency-free PostgreSQL wire client (SCRAM, extended protocol)
   functions/_shared/gateway.ts  runtime-agnostic handlers: origin, size, install secret, capability, routine call
   functions/_shared/deno.ts     Deno binding (env, TCP/TLS, Deno.serve)
   functions/{share,benchmark,verify}/index.ts, verify/edition.json, config.toml, deno.json
tools/edition/{archive,notices,verifier-edition}   archive manifest + budget, third-party notices, verifier pin
tools/edition/entry/{services.ts,hosted.tsx,maker.tsx}   composition root for adapters (lazy chunks only)
tools/qa/{cloud,ac,release,evidence}.mjs   test:cloud, test:ac, check:release
```

## Decisions

- **Local stack.** `test:cloud` starts a throwaway PostgreSQL cluster (`initdb`, `pg_ctl`), recreates Supabase's API roles and the Realtime publication, applies the migration as written, and runs the three functions under the actual Deno runtime. This is the Supabase stack's data plane and Edge runtime without the Docker images: the sandbox has no working container runtime, and GitHub's runner ships the PostgreSQL server binaries. Missing binaries fail with the variable to set; nothing is skipped.
- **No database driver dependency.** The Edge functions talk to PostgreSQL through `_shared/pg.ts` (startup, SCRAM-SHA-256, simple and extended query, text parameters). No new npm package; every value is a bound parameter. `fflate` (already approved) is mapped as `npm:fflate@0.8.2` for Deno.
- **One snapshot for aggregates.** `aggregate_read` computes counts, medians, companions and the own percentile in one SQL statement, so every number reads the same snapshot.
- **Cohort ID** is SHA-256 of the JCS tuple `["branchlab-cohort-v1", day, edition, scenarioId, scenarioVersion, contentHash, engine, generator, rubric, seed, seat, profile, difficulty]`, computed by the verifier and the browser from the same module.
- **Wire size.** Attempts are sent as canonical JSON ≤ 64 KiB, so the expanded size equals the wire size and stays under 256 KiB. Shares store the canonical moment ≤ 64 KiB; the server bounds expanded rows at 256 KiB.
- **Installation secret** is a 256-bit Web Crypto value held in tab memory (03 §4 allows memory when not persisted). A new tab is a new anonymous guest; the server's per-day tag still deduplicates within one identity.
- **Reviewed Daily only.** `supabase/functions/verify/edition.json` is generated from the review registry (`node tools/edition/verifier-edition.ts`); the launch pair has no recorded review yet, so the hosted verifier refuses official cohorts. Tests use an explicitly labelled isolated test cohort manifest.
- **Adapters are lazy.** The provider origin appears only in the Maker chunk; hosted adapters only in the debrief/shared chunk. The main entry and base play carry no network code.
- **Workflows.** The user's instruction names `ci.yml` and `deploy-pages.yml`; both now run `npm run gate:m9` (07 M9 names them `quality.yml`/`pages.yml`; the content is the same, the names are kept so existing required checks keep working).

## V2 performance lock (M8 handoff)

M8 deferred strict worst < 16 ms until the session host moved off the main thread. A trace of the production fork showed the remaining cost was not engine work: input delay ≈ 4 ms and ≈ 7 ms of click-task work, a third of which was `history.replaceState` in the click handler, plus two SHA-256 Daily hashes per render and device commits queued on `setTimeout(0)`.

1. Attempt 1 (kept): memoized `store.daily()` per UTC date; device commits wait on `requestIdleCallback` (1 s bound; `setTimeout` where unavailable); `contain: layout style` on the fork bar. Result: hot p50 11.3 ms, p95 12.5 ms, worst 14.8 ms.
2. Attempt 2 (kept): the URL follows Playing one task after the fork (latest href wins). Result: hot p50 9.9 ms, p95 10.9 ms, worst 12.1 ms.

Both attempts reached the target, so the session host stays in the page: moving it into a worker would change every M5–M8 path without further headroom need. The bench now fails on worst ≥ 16 ms again.

## V2 calibration on heterogeneous runners (founder decision, option b)

CI run 46939476832 (AMD EPYC 9V74) passed V2 with hot p95 10.1 ms and worst 14.2 ms. Run 46946594670 (AMD EPYC 7763) ran the same code with a docs-only change and failed: p50 15.2 ms, p95 22.9 ms, worst 36.6 ms. The engine bench there was about 1.3× slower too. A fixed 4× throttle simulates a different device on each runner.

- Before throttling, the bench times a fixed main-thread workload unthrottled on a blank document in the same browser. The workload builds JSON, sorts it, hashes a string and lays out 600 rows. It reports the median of 15 runs after 5 warm-ups.
- `rate = clamp(4 × REFERENCE_MS / measuredMs, 2, 8)` with `REFERENCE_MS = 7.7`. That value is the workload median on the M8/M9 reference host (Xeon Platinum 8488C, Chromium 141 headless shell), measured in 6 contexts at 7.60–8.50 ms, where the 4× rate was set.
- The 2× floor means calibration can never remove more than half the reference slowdown, so a genuine regression still fails. The 8× cap bounds very fast hosts. A non-positive or NaN measurement fails the bench.
- The bench logs the CPU model, the measured workload, the ratio to the reference, the raw and applied rate, and the bounds. Both gates stay strict: hot p95 < 16 ms and worst observed < 16 ms.

## Deferred, not claimed

- Human evidence (six newcomer trials, practitioner review, outside-contributor trial, founder screen review, screen-reader passes, live BYOK smoke) cannot be produced by CI. `check:release` lists each missing record; `check:release -- --tag` blocks a v1 tag until they exist.
- A live Supabase deployment and `smoke:pages` on the reported public URL are optional deployment steps outside this PR.
- The installation secret is not persisted across tabs (see above).
