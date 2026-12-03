# Tasks · 08 Optional Supabase, BYOK Maker, end-to-end QA and MIT release (Wave 9 · Milestone 9)

A box is checked only after the named evidence passed on this branch. Commands run from the repository root.
Local evidence: `BRANCHLAB_BROWSERS=chromium BRANCHLAB_PARITY_BROWSERS=chromium BRANCHLAB_PG_BIN=<postgres 16.4 bin> BRANCHLAB_DENO=<deno 2.5.6> npm run gate:m9` (exit 0 in 637 s, commit `af94346`) on Node 22.23.4, Linux x86_64 (Xeon 8488C × 8), Chromium 141 headless shell. Every M1–M8 step passed again (test:visual 35, test:contrast 44, test:break-ui 12, test:storage 12, test:daily 4, test:offline 4, test:packs 5, test:ops 26, test:frames 2, test:talk 16, test:diagnosis 5, test:branch 12, test:exports 2, check:budget: entry JS 177.4 KiB gzip of 200 KiB, portable 1,859 KiB of 8 MiB), then test:cloud (20 gateway + 1 Edge parity), test:maker (5 Vitest + 7 Playwright), test:compat (5 + 2), test:ac (46 cases), test:e2e (4), check:release (machine checks pass; v1 tag blocked on human evidence). Firefox and WebKit host libraries are absent in this sandbox, so those parity browsers run only in CI.
CI evidence: GitHub Actions run 46939476832 (commit `74ee98c`, ubuntu-24.04, AMD EPYC 9V74, Node 24.11.1) passed `npm run gate:m9` with Chromium, Firefox and WebKit parity: test:unit 300, test:determinism 48 plus worker parity in all three browsers, test:cloud 21 against the runner's PostgreSQL and Deno 2.5.6, check:budget 177.4 KiB entry / 1,859 KiB portable, production fork bench (4× CPU throttle, n=54) p50 9.3 ms, p95 10.1 ms, worst 14.2 ms.
Circuit breaker log: V2 strict worst-case gate, two distinct attempts, both kept (design.md "V2 performance lock"); no third attempt. CI run 46946594670 then failed V2 on a slower EPYC 7763 runner with unchanged code. I stopped and reported, and the founder chose runner calibration (option b, E3). Other first-attempt fixes: verifier responses serialized with JCS rejected fractional medians (switched to plain JSON for responses, which are never hashed); an expired parent surfaced as `missing` instead of `parent-missing` (mapped at the gateway); the Maker kept its review armed after submit (disarmed on commit); malformed `#/s/` links lost the M1 "Shared link unavailable" page (restored; only hosted-form payloads open the reader).

## A. Pure hosted contracts (`packages/branchlab-core/src/cloud/`)
- [x] A1 `daily.ts`: edition digest, UTC index, strict dates and the previous UTC day, shared with the browser Daily. _R5.5_ Evidence: `tests/unit/cloud-attempt.test.ts`, `tests/local/daily.test.ts` unchanged and passing.
- [x] A2 `attempt.ts`: bounded canonical attempt codec, official start, replay from zero within 10,000 events, typed rejections (late, start mismatch, ineligible, sequence, illegal, budget, unfinished, boundary, integrity, unsupported), cohort tuple and ID. _R5.2, R5.5_ Evidence: `tests/unit/cloud-attempt.test.ts` (10), `tests/cloud/gateway.test.ts`.
- [x] A3 `edition.ts`: pinned verifier edition from shipped bytes and a manifest; mismatch fails closed. `supabase/functions/verify/edition.json` generated from the review registry (`--check` in check:release). _R5.2_ Evidence: check:release, `tests/cloud/gateway.test.ts` unreviewed case.
- [x] A4 Lint purity extended to `cloud/`; `validateSolvability` gains a pure `onStage` callback. _R6.4_ Evidence: `npm run lint`, `npm run test:solvability`, `npm run test:determinism`.

## B. Gateway (`supabase/`)
- [x] B1 `migrations/0001_gateway.sql`: five tables in a non-exposed schema, forced RLS, revoked PUBLIC/anon/authenticated/service_role including defaults, NOLOGIN owner/gateway/maintenance roles, execute-only Edge logins, fixed search paths, Realtime drop. _R3.1–R3.3_ Evidence: `tests/cloud/gateway.test.ts` "schema, RLS and privileges" (5).
- [x] B2 Routines: idempotent share create/read, return against parent, verifier budget, attempt commit once per guest/day/seat, single-statement aggregate read, budgets, capacity, footprint, maintenance. _R3.5, R3.6, R5.3, R5.4_ Evidence: gateway suites "hosted share", "budgets and capacity" (5) and "verifier" (5).
- [x] B3 `functions/_shared/pg.ts` (SCRAM, extended protocol) and `gateway.ts` (origin, size caps without Content-Length, install secret, HMAC tags, prefix check for returns, no payload logging); Deno entries for share, benchmark and verify; `config.toml`, `deno.json`. _R3.4, R4.5_ Evidence: `npm run test:cloud` (`deno check` + 21 tests against PostgreSQL 16 and Deno 2.5.6; logs contain no capability or secret).
- [x] B4 Edge runtime parity: all 56 flagship traces byte-identical in Node and Deno. _R7.1_ Evidence: `tests/cloud/edge-parity.test.ts`.

## C. Browser adapters (`packages/branchlab-core/src/adapters/`)
- [x] C1 `breaker.ts`: 4 s deadline, 60 s → 10 min circuit, Retry-After ≥ 60 s, manual probe only, abandoned and late responses ignored, paused only on report. _R2_ Evidence: `tests/unit/breaker.test.ts` (8).
- [x] C2 `http.ts`, `share.ts`, `benchmark.ts`, `config.ts`: bounded exchange, idempotent publish identities, fragment links, aggregate parsing, 06a copy at 29/30, independent HTTPS enablement. _R1.2, R4.2, R4.3, R5.4_ Evidence: `tests/unit/cloud-attempt.test.ts`, `tests/cloud/gateway.test.ts` (adapters over HTTP).
- [x] C3 `generate.ts`, `gemini.ts`: one port, typed replies, key closure, one request with `x-goog-api-key`, no retries, 20 s timeout, key-echo rejection. _R6.2, R6.3, R6.6_ Evidence: `tests/maker/port.test.ts` (5, incl. capped stand-in valid/invalid/exhausted).

## D. Screens and composition
- [x] D1 S5 hosted share panel and Daily community panel (review → confirm, preview of exact bytes, receipt, 29/30 copy, unavailable/limited states with file export and local comparison exits), memoized so forks do not redraw the debrief. _R4.1, R5.1_ Evidence: `tests/e2e/hosted.spec.ts`, `npm run bench:fork -- --surface=production`.
- [x] D2 S6 hosted reader: summary first, one read, loading and service-unavailable states with manual retry, verified Play a copy / Attach the returned fork. _R4.4, R2.5_ Evidence: `tests/e2e/hosted.spec.ts` (A→B→A round trip, duplicate attach selects the same branch).
- [x] D3 S7 Maker route: adapter-held key, cleared on Clear/unmount/pagehide; one submit; provenance check; dedicated admission worker with four live rows and a 5 s watchdog; in-page cooperative fallback; play and export. _R6_ Evidence: `tests/maker/maker.spec.ts` (7: marker key, note, draft and topic across requests, storage, IndexedDB, caches, DOM and export; 401/403/429; offline; 20 s timeout).
- [x] D4 Routes `#/maker` and hosted `#/s/…`, `#/r/…`; adapters only in lazy chunks; provider origin only in the Maker chunk. _R1.1, R1.3_ Evidence: `tests/unit/routes.test.ts`, `tests/unit/edition.test.ts`, `tests/bootstrap/pages.spec.ts`, check:budget.

## E. Performance lock (M8 handoff)
- [x] E1 Attempt 1: memoized Daily choice, idle-time device commits, fork-bar containment. _R7.2_ Evidence: production bench p95 12.5 ms, worst 14.8 ms.
- [x] E2 Attempt 2: deferred URL write after the fork. Strict worst-case gate restored in `tools/qa/fork-bench-production.mjs`. _R7.2_ Evidence: gate run hot n=54 p50 10.1 ms, p95 12.4 ms, worst 15.9 ms (raw samples in the gate log; warm-up separate).

- [x] E3 Calibrated CI throttle (founder option b): `rate = clamp(4 × 7.7 ms / measured workload ms, 2, 8)`, logged with CPU model, ratio and applied rate; strict p95 and worst gates unchanged. _R7.2_ Evidence: `tests/unit/bench-calibration.test.ts` (2); local bench on the reference host: workload 8.00 ms, ratio 1.039, applied 3.85×, hot n=54 p50 9.6 ms, p95 10.9 ms, worst 14.6 ms.

## F. Compatibility, release and docs
- [x] F1 `tools/edition/archive.mjs` + build: archive manifest, 64 MiB dedup budget, 180-day retention. _R8.1, R8.2_ Evidence: `tests/release/compat.test.ts` (5).
- [x] F2 Older pinned engine opens read-only with a labelled fresh start; damaged capsule and foreign local address show only local exits. _R8.3_ Evidence: `tests/release/compat.spec.ts` (2).
- [x] F3 `THIRD-PARTY-NOTICES.md` (generated, `--check`), `README.md`, `CONTRIBUTING.md`, `docs/scenario-format.md`, licenses copied into `dist/licenses/`. _R9.1_ Evidence: check:release.
- [x] F4 `tests/ac/registry.json` + `tools/qa/ac.mjs`; `evidence/release/` schema and validator; `tools/qa/release.mjs` with `--tag`. _R9.2, R9.3_ Evidence: `npm run test:ac`, `node tools/qa/ac.mjs AC-41` (16 passed, none skipped), `tests/release/evidence.test.ts`, `tests/release/first-use.spec.ts`.
- [x] F5 `gate:m9` and CI: `ci.yml` and `deploy-pages.yml` run `npm run gate:m9` with pinned, checksum-verified Deno and the runner's PostgreSQL binaries. _R9.4_ Evidence: local gate exit 0; CI run linked in the PR.

## Not done in this milestone (blocking a v1 tag, not this PR)
- [ ] Human evidence records in `evidence/release/`: six newcomer first-use trials, practitioner review, outside-contributor trial, founder screen review, screen-reader passes, live BYOK smoke.
- [ ] Live Supabase deployment and `npm run smoke:pages -- "<site URL/>"` on the published URL.
