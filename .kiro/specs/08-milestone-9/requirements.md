# Requirements · 08 Optional Supabase, BYOK Maker, end-to-end QA and MIT release (Wave 9 · Milestone 9)

Source of truth: `blueprint/07-build-plan.md` §3 M9 (goal and files, read/model, implement and gate, founder demo), §2 command convention and §4 V1–V8. Sections read: 03 §§4–8 (optional service state machine, schema, RLS, limits, daily identity, verifier, read contract, compatibility envelope, retention, BYOK, Pages/CI) · 04 §§7, 10 · 06a S5–S7 and §6. M8 handoff: `.kiro/specs/07-milestone-8/{design,tasks}.md` (session host move and the strict V2 worst-case gate). Root `AGENTS.md` and `.kiro/steering/` apply throughout.

EARS keywords: **WHEN** (event), **WHILE** (state), **IF … THEN** (unwanted behaviour), **WHERE** (feature present), **THE SYSTEM SHALL** (always).

## R1 · Local-first by default (03 §§4, 8, AC-27, AC-35, AC-41)
1. THE SYSTEM SHALL ship the public site and `branchlab.html` with every hosted adapter unconfigured, and SHALL make no request outside its own origin during base play, forks, comparisons, exports, the shared reader or opening the Maker.
2. WHERE a deployment sets `VITE_BRANCHLAB_SHARE_URL`, `VITE_BRANCHLAB_BENCHMARK_URL` or `VITE_BRANCHLAB_VERIFY_URL`, THE SYSTEM SHALL enable only that capability, and SHALL accept only HTTPS (or loopback HTTP) plain function URLs and a publishable key, never a secret.
3. THE SYSTEM SHALL keep the main entry JS ≤ 200 KiB gzip and the portable file ≤ 8 MiB, and SHALL load adapters only with the debrief, shared and Maker routes.

## R2 · Optional service state machine (03 §4, 06a §6, AC-31)
1. WHEN a share, benchmark or verify request starts, THE SYSTEM SHALL give that capability its own pending state, abort controller and a 4-second end-to-end deadline, and SHALL show the named fallback within 5 seconds.
2. IF the service fails in transport or with 5xx, THEN THE SYSTEM SHALL open that capability's circuit for 60 s, doubling to at most 10 min, and SHALL name "paused" only when the service reports it.
3. IF the service answers 429, THEN THE SYSTEM SHALL show "Limit reached" and honour Retry-After with a 60-second minimum.
4. THE SYSTEM SHALL permit only a manual half-open request after a cooldown, ignore responses for abandoned attempts or after the absolute deadline, and never retry, republish or resubmit automatically.
5. IF a hosted record is missing, expired, corrupt or unsupported, THEN THE SYSTEM SHALL name the condition without tripping the circuit and keep import, file export and both local seats available.

## R3 · Gateway schema, privileges and limits (03 §5, V7)
1. THE SYSTEM SHALL create `shares`, `cohorts`, `attempts`, `rate_buckets` and `capacity` in a non-exposed schema owned by a NOLOGIN role, with RLS enabled and forced on all five.
2. THE SYSTEM SHALL revoke all schema, table, sequence and routine privileges from PUBLIC, anon, authenticated and service_role, including defaults, and publish none of the relations to Realtime.
3. THE SYSTEM SHALL run fixed SECURITY DEFINER routines as a NOLOGIN, non-superuser, non-BYPASSRLS role distinct from the owner, with a fixed search path; each Edge login SHALL execute only its own routines and have no table access.
4. THE SYSTEM SHALL store only SHA-256 digests of 256-bit read capabilities and purpose-separated HMAC tags of installation secrets, and SHALL never log a body, capability, secret or address.
5. THE SYSTEM SHALL enforce per-guest (5 publishes/h, 60 reads/h, 3 verifications/day/seat), per-network /24 or /56 (30, 300, 30) and global (250 publishes/day, 200 verifications/day, 3,000 requests/day, 256 MiB/month) budgets, and capacity ceilings (1,000 shares/48 MiB, 20,000 attempts, 1,000 cohorts, 12,000 rate rows, 160 MiB database), refusing at the limit plus one.
6. THE SYSTEM SHALL set share expiry from server time at 30 days, keep a return's own expiry when its parent is deleted, and run a bounded maintenance routine that deletes expired rows and reconciles counters.

## R4 · Hosted share and return (03 §§4–6, 06a S5/S6, AC-30, AC-31, AC-36)
1. WHEN the player reviews a hosted link, THE SYSTEM SHALL preview the shared prefix, size, what leaves the device and the 30-day expiry, and SHALL publish only after a separate confirm.
2. THE SYSTEM SHALL keep its proposed capability and publication UUID across explicit retries so an exact retry returns the same receipt, and SHALL reject conflicting reuse.
3. THE SYSTEM SHALL put the capability and summary capsule only in the URL fragment (`#/s/<capability>/<capsule>`, `#/r/<capability>/<capsule>`) and request body.
4. WHEN a hosted link is opened, THE SYSTEM SHALL render the sender's summary and local exits first, read the record once, and verify it by replay before offering Play a copy or Attach the returned fork.
5. WHEN a return is published, THE SYSTEM SHALL verify on the server that its rows equal the parent's prefix through the declared ancestor before inserting a separate row; IF the parent is missing or expired, THEN THE SYSTEM SHALL direct the guest to return by file.

## R5 · Verified Daily and aggregate-only reads (03 §5, AC-32–AC-34)
1. THE SYSTEM SHALL submit a Daily attempt only after previewing the exact structured replay and cohort and a separate confirm, and only for the unbranched, unexposed first attempt of that UTC day and seat.
2. THE SYSTEM SHALL recreate the official start from the pinned reviewed edition, replay the log from zero within 10,000 events and the per-witness fuel, and reject forged boundaries, tampered claims, exposure, late days, wrong starts and illegal inputs; an unreviewed edition SHALL have no official cohort.
3. THE SYSTEM SHALL insert recomputed metrics once per guest, UTC day and seat across cohorts, return the existing receipt for identical concurrent retries, and discard the raw log.
4. THE SYSTEM SHALL return, in one statement's snapshot, only the count and an insufficient flag below 30 non-null values of the named metric; at 30 or more the median (midpoint for even N), denominator, unresolved count, window, seat, companion medians and, for the verified submitter only, `100 × count(time ≥ own) / N` with ties included.
5. THE SYSTEM SHALL derive the same cohort ID from the 12-field tuple in browser and server, and any differing field SHALL select a different cohort.

## R6 · BYOK Maker (03 §7, 06a S7, AC-37–AC-41, V8)
1. THE SYSTEM SHALL show the destination origin, model and topic before key entry, capture the key from a masked input into the direct adapter's memory closure, clear the input, and drop the key on Clear, on leaving the Maker and on pagehide.
2. WHEN the player confirms one generation, THE SYSTEM SHALL send exactly one HTTPS `generateContent` request to `generativelanguage.googleapis.com` with the key only in `x-goog-api-key`, no cookies, no referrer, redirects rejected, no retries and a 20-second timeout.
3. THE SYSTEM SHALL name 401/403, 429, known offline, ambiguous transport, timeout and cancel, and SHALL keep the topic editable with manual retry and built-in play.
4. THE SYSTEM SHALL discard a reply that echoes the key or copies the topic into a provenance field, then check the candidate in a dedicated worker with no network constructors through the same admission gate, with four rows that change only on reported gate stages and a 5-second watchdog that yields inconclusive.
5. WHEN a candidate is admitted, THE SYSTEM SHALL offer Play locally as private, unranked practice and Export scenario only after confirmed authorship, writing the exact admitted bytes with the MIT notice; a fresh installation SHALL import it with no provider call.
6. THE SYSTEM SHALL expose one replaceable `generateDraft(topic, schemaRevision, model, signal)` port; swapping in a capped stand-in SHALL not change the gate, the seats, the format or grading.

## R7 · Edge runtime parity and performance (V1, V2, M8 handoff)
1. THE SYSTEM SHALL produce byte-identical prefix, boundary, state, grade and replay digests in Node and in the Deno Edge runtime for all 56 flagship witness traces.
2. THE SYSTEM SHALL gate `npm run bench:fork -- --surface=production` on hot p95 < 16 ms **and** worst observed < 16 ms (1280×800, 4× CPU throttle), restoring the strict V2 gate deferred by M8.

## R8 · Compatibility and retention (03 §6, V5 §5)
1. THE SYSTEM SHALL write an archive manifest per build naming each edition's version tuple, digests, retirement data and latest equivalent seats, and SHALL fail a release over 64 MiB after deduplication without pruning any unexpired edition.
2. THE SYSTEM SHALL keep a superseded edition through day 179 after its replacement and permit retirement from day 180; a past-due runner may stay.
3. WHEN a link pins another engine, THE SYSTEM SHALL open the read-only postmortem with the sender's summary, "Import matching file or edition" and a labelled "Play on latest version (fresh start)" at 0:00, without inventing results.

## R9 · Release readiness (07 M9, V3, V4, V8)
1. THE SYSTEM SHALL ship the MIT `LICENSE`, a generated `THIRD-PARTY-NOTICES.md` with every shipped package's license text, the OFL font notices, `README.md`, `CONTRIBUTING.md` and `docs/scenario-format.md`, and copy the notices into `dist/licenses/`.
2. `npm run test:ac` SHALL require AC-01…AC-46 exactly once with existing, non-skipped suites, and SHALL run a selection with zero skipped tests.
3. `npm run check:release` SHALL verify notices, pinned font digests, manifests, the verifier edition, tracked `.kiro/` and `blueprint/`, ignored `.env`, no credential patterns, the AC registry and `npm run test:first-use`; `--tag` SHALL additionally fail until every human observation in `evidence/release/` passes for the tested commit.
4. `npm run gate:m9` SHALL run every prior gate plus `test:cloud`, `test:maker`, `test:compat`, `test:ac`, `test:e2e` and `check:release`, and CI SHALL run it on every pull request and push to `main`.
