---
inclusion: manual
---
# Release, offline and privacy rules
Distilled from `blueprint/03-system-architecture.md` §§4-8 and `blueprint/07-build-plan.md`. Use `#release-and-offline` to load it.

## GitHub Pages
- Public MIT repo. Pages source is GitHub Actions. Vite `base: "./"` with relative worker and download URLs.
- Public URL is `https://<owner>.github.io/BR4NCH-L4B/`. Hash routes only (`#/seat/opsarena`, `#/seat/talktrack`, `#/daily/<seat>`, `#/case/...`). No 404 rewrite.
- Workflow 1 (PR gate) uses a read-only token and no secrets. Workflow 2 (deploy) needs `pages:write` and `id-token:write` only in the deploy job.
- Pin third-party actions to reviewed commit SHAs. Serialize deployments. Smoke-test the real URL after publish.

## Offline HTML
- `npm run build` emits one `dist/` site, one edition manifest and `dist/offline/branchlab.html`.
- That file embeds both seats, the shared worker, fonts and catalogue. Verify it with networking disabled.
- Exercise base play, forks, comparisons and both exports in both seats.

## Storage and archive limits
- IndexedDB `branchlab:<base>:v1`. Write atomically. Show `Saved` only after transaction commit.
- Budget 32 MiB per installation, warn at 24 MiB or 80% of quota. Never evict a user's sole history.
- On write failure show "Session only · export before closing" and offer full-tree export.
- `localStorage` holds only locale, reduced-motion override and last seat. No game state or keys.
- Per branch: 16 MiB expanded, 4,096 decisions. Per scenario: 256 KiB. Action entry: 2 KiB.
- Cloud share: 64 KiB stored, 256 KiB expanded, 30-day TTL. Link URL at most 6,000 bytes, else export a file.
- Archive: static published editions at most 64 MiB. Superseded majors stay playable at least 180 days. Block a release that evicts an unexpired edition.

## Supabase (opt-in only)
- Hosted sharing and benchmarks are optional. Local play never depends on them. Failure returns to local play at once.
- Server recomputes metrics by replay from pinned bytes. Clients cannot insert verified attempts.
- Percentiles need at least 30 eligible values. No raw replay, hidden evidence or credentials in public aggregates.
- No `.env` secrets are needed for base play.

## BYOK key handling
- Hold the key only in volatile memory. Clear it on capture, close, pagehide and reload.
- Never put it in URLs, logs, storage, caches, exports, shares, crash payloads or any BranchLab or Supabase request.
- Send it only to the allowlisted HTTPS provider origin, with redirects rejected, no cookies and no referrer.
- Show the destination origin, model and topic before consent. The model never grades or supplies code.
