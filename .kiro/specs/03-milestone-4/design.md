# Design · 03 Rendered visual shell and founder approval (Wave 4 · Milestone 4)

Sources: `blueprint/07-build-plan.md` §3 M4 and §4 V4/V6, `blueprint/06b-ui-design-and-motion.md` §§1–7, `blueprint/06a-ux-architecture.md` §§2–5, 7, `blueprint/04-algorithms-and-engine.md` §11. This file records how the code meets them and the interpretations M4 settled.

## 1. Layout

```text
packages/branchlab-core/
  assets/fonts/                    two pinned WOFF2 files, OFL-SourceSans3.md, OFL-IBMPlexMono.txt, README.md (provenance)
  src/ui/
    tokens.css                     06b §2 tokens, 16 roles, 172 registry aliases, forced-colors and print rules
    fonts.css                      @font-face: two primary faces and three metric-adjusted local fallbacks
    base.css                       element defaults, shell, primitives, grid
    screens.css                    S1–S7 layouts and the 4:3 card
    states.ts                      typed registry: 16 roles, 172 aliases, marks, words
    motion.ts                      WAAPI recipes, reduced-motion watch, one handle per mark
    format.ts                      clock, counts, money, signed deltas, Unknown
    view.ts                        typed seat view contract (04 §11 streams → 06b §4 components)
    primitives.tsx                 marks, labels, gutter, HUD, measures, arm/confirm, toolbar, tree, plot, disclosure, status
    credits.tsx                    font provenance and the verbatim OFL notices
    screens/{Launcher,Verification,Postmortem,Shared,Maker}.tsx
apps/opsarena/src/screens/OpsArena.tsx   S2 war room (terminal combobox, chip toolbar, decks, topology)
apps/talktrack/src/screens/TalkTrack.tsx S3 studio (frontier, interrupts, six-group composer, preview, send)
fixtures/ui/                       typed, frozen visual fixtures per screen plus break-ui stress fixtures
tools/qa/browser/                  QA shell: shell.html, shell-main.tsx, shell-fixtures.ts (registry, transitions, test hook), qa.css
tools/qa/shell.mjs                 npm run demo:shell: build the QA shell on the renamed base and as a portable test edition
vite.shell.config.ts               QA shell build, output dist-shell/
playwright.ui.config.ts            tests/ui against dist/ and dist-shell/ under renamed bases
tests/ui/{shell,motion,contrast,break-ui}.spec.ts
```

The engine boundary is unchanged: nothing under `engine/`, `contracts/` or `content/` imports `ui/`. `ui/` may import pure engine formatting helpers. Apps import only explicit `@branchlab/core` subpaths. The new subpath `@branchlab/core/ui/screens` exports the five shared screens; `@branchlab/core/ui/fonts.css` and `@branchlab/core/ui/screens.css` export the stylesheets.

## 2. Production versus QA shell

The production entry (`tools/edition/entry/main.tsx`) keeps the M3 routes and the engine-backed picker and adopts the new tokens, fonts, shell and credits. It never imports `fixtures/` or `tools/qa/`. The QA shell is a second Vite entry with its own output directory (`dist-shell/`), so the Pages artifact and `dist/offline/branchlab.html` cannot contain a fixture switch. `tests/unit/edition.test.ts` asserts the absence of fixture labels and the QA hook in the built production files.

The QA shell routes are `#/`, `#/seat/opsarena`, `#/seat/talktrack`, `#/verify`, `#/postmortem`, `#/shared`, `#/maker`, each with `?fixture=<id>`. A labelled QA bar above the shell names the fixture and offers a native select of the fixtures recorded for that screen. Screen intents (`probe`, `apply`, `pin`, `send`, `submit`, `fork`, …) map to the next recorded fixture. An intent without a recorded continuation is reported in the QA bar and changes nothing.

## 3. View contract and fixtures

`ui/view.ts` defines one view type per screen built from shared records: run header (incident, seat, seed, edition, playing branch, clock, durability), boundaries, measures with sample state, messages, commands, receipts, topology, mitigations, change chain, frontier rows, due line, draft, deliveries, duties, axes, tree nodes, diff rows, card, shared summary and Maker stages. Times are elapsed ticks of 30 s. Money is integer cents. Scores are basis points. Unknown is `null`, never 0.

Fixtures are TypeScript modules typed with `satisfies`, so `npm run typecheck` rejects any fixture that leaves the contract; the registry deep-freezes them at load. Each fixture carries id, screen, seat, the walkthrough step it shows and the M4 label. OpsArena seed-0 rows, windows and the A/B comparison were transcribed from real engine replays of `scenarios/checkout-meltdown.scenario.json` (start `a-pool-early`, traces policyA and policyB). TalkTrack arrivals and duties were transcribed from `scenarios/customer-stakeholder-crisis.scenario.json`. `tests/unit/ui-fixtures.test.ts` replays those traces and compares the transcribed values, so a fixture cannot drift from the engine.

## 4. Fonts and the offline file

Vite emits the two WOFF2 files once each with content-hashed names. `index.html` preloads both through relative URLs that Vite rewrites to the same hashed files the CSS uses. `tools/edition/portable.mjs` removes the preload tags and replaces each `url(…woff2)` in the inlined CSS with `data:font/woff2;base64,…` from the emitted bytes, then rejects any remaining relative or external reference. `tools/edition/build.mjs` copies the two notices to `dist/licenses/`. The footer credits render both notices verbatim from `?raw` imports, so the portable files carry them too. The two OFL URLs inside the notice text are allow-listed literals in the edition test; they are text, never fetched.

On the site, `font-display: optional` with preload means a face that misses first layout is never swapped in later, which is the no-late-swap rule. In the offline files the faces are already embedded, so only WOFF2 decode separates them from first layout; `portable.mjs` rewrites those two embedded faces to `font-display: block`, whose block period covers the decode. Browser runs showed that `optional` on embedded data lost the race against a fast bundle and left the fallback in place. Explicit unitless line heights and metric overrides keep row heights equal under fallback.

## 5. Motion

`motion.ts` exports `playReceiptTick`, `playEntryRule`, `playForkConnector`, `playContour` and `playCardEdge`. Each feature-detects `Element.animate`, returns immediately under reduced motion, forced colours or print, keeps one handle per mark key, cancels the previous handle on re-entry and removes its inert overlay on finish or cancel. A single `matchMedia('(prefers-reduced-motion: reduce)')` listener cancels all handles when the preference changes. Nothing awaits an animation. Press and arm feedback are CSS transitions on an inner plate and a duplicate bracket accent, suppressed by the reduced-motion rule in `base.css`.

## 6. Verification

- `test:unit` adds fonts (bytes, hashes, notices, descriptors), tokens and registry (exact values, 172 aliases, contrast ledger), motion (recipes and cancellation with a fake `animate`), fixtures (engine cross-check, immutability, seat filtering) and production-graph exclusion.
- `test:visual` (`tests/ui/shell.spec.ts`, `tests/ui/motion.spec.ts`) captures every screen at 1440×900, 1280×800, 1024×768, 390×844, 360×740 and 1280×800 at 200 % zoom, checks landmarks, overflow, rendered fonts through CDP, keyboard paths, arm/confirm, focus retention, the founder walkthrough, the production routes, both offline files with networking disabled, layout shift and blocked fonts; and checks motion recipes, Zone A silence, reduced motion at load and mid-animation and a missing `Element.animate`.
- `test:contrast` recomputes the 10×6 ledger from emitted custom properties and walks every rendered text node, control boundary, focus ring and state mark on each screen and state.
- `test:break-ui` loads the stress fixtures through the same contract at 296 px rails, 360, 390, 1024 and 1280 px and 200 % zoom with text-spacing overrides.

Playwright runs Chromium for the UI suite because the rendered-font assertion uses the Chromium DevTools protocol. 200 % zoom on a 1280×800 window is reproduced as a 640×400 CSS viewport at device scale 2. Screenshots go to `visual-captures/` (git-ignored, outside every Playwright output directory) and CI uploads them; they are not committed.

## 7. Interpretations

- 07 names `shell-fixtures.ts`; JSX needs a `.tsx` entry, so `shell-fixtures.ts` holds the registry and transitions and `shell-main.tsx` renders.
- 06b preloads the mono "on a direct cockpit route". Hash routes share one document, so both fonts are preloaded on entry, which covers direct cockpit entry.
- Exports, hosted sharing, storage and the worker are later milestones. Their controls appear in the QA shell only where a fixture state needs them, with a nearby reason when the fixture cannot perform them.
- Founder approval is a human gate before M5 and cannot be produced by CI; it is tracked as open in `tasks.md`.
