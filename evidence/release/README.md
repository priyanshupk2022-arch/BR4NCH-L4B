# Release evidence

Build-bound human sign-offs for the MIT v1 release (`blueprint/07-build-plan.md` M9, §4 V3, V4, V6, V8).
`npm run check:release` validates every file here against `schema.json` and the tested commit.
A v1 tag (`npm run check:release -- --tag`) is blocked until every required observation has a passing record.

Required observations, one JSON file each:

| File | Observation | Owner |
| --- | --- | --- |
| `first-use-ops.json` | AC-42/43: three first-time solo engineers in OpsArena, at least two reach the paid probe within 15 s | Founder |
| `first-use-talk.json` | AC-42/43: three first-time solo engineers in TalkTrack, at least two pin the eligible sample within 15 s | Founder |
| `practitioner-review.json` | Responder and communications-lead review of price, probe cost, valid routes and role fairness | Practitioners |
| `outside-contributor.json` | AC-05/V3: a contributor outside the team follows `CONTRIBUTING.md` from a fresh fork with a one-file diff | Contributor |
| `founder-screens.json` | V6: founder review of the seven wired screens and the branch trade-off | Founder |
| `screen-reader.json` | V6: NVDA/Chromium and a mobile screen reader through both seats, verification, tree, return and export | Accessibility reviewer |
| `live-byok.json` | V8: optional live smoke with a disposable free-quota key, redacted destination and result only | Engineering |

Each record names the commit SHA and build ID it observed, the date, the reviewer role (never a personal identifier),
the outcome and, for timed trials, every run including the unsuccessful ones. Records are appended, never edited.
