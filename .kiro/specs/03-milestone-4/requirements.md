# Requirements · 03 Rendered visual shell and founder approval (Wave 4 · Milestone 4)

Scope: `blueprint/07-build-plan.md` §3 "M4 — Rendered visual shell and founder approval" and the M4 rows of V4 and V6 (§4).
Normative design: `blueprint/06b-ui-design-and-motion.md` §§1–7 (tokens §2, motion §3, components §4, screens and break-ui §5, shell walkthrough §6, release gates §7), `blueprint/06a-ux-architecture.md` §§2–5, 7, `blueprint/04-algorithms-and-engine.md` §11.
Out of scope: persistence and the connected launcher (M5), the wired OpsArena war room (M6), the wired TalkTrack studio (M7), production export, comparison and hot-fork timing (M8), optional services, BYOK and release (M9).

Glossary: **QA shell** = the development/test-only entry at `tools/qa/browser/` that renders all seven screens from fixtures; **visual fixture** = an explicitly labelled, immutable, seat-filtered view projection in `fixtures/ui/`; **view contract** = the typed seat view projection in `packages/branchlab-core/src/ui/view.ts`; **production edition** = `dist/` and `dist/offline/branchlab.html`; **portable test edition** = `dist-shell/offline/branchlab-shell.html`.

## R1 Tokens and the semantic registry
1.1 THE design system SHALL define every 06b §2 custom property with its exact value in `packages/branchlab-core/src/ui/tokens.css`.
1.2 THE tokens SHALL define the sixteen `--state-*` roles and all 172 projection-to-presentation aliases `--<family>-<key>`, each bound to `var(--state-<role>)` or `var(--ink)` exactly as 06b §2 lists.
1.3 THE typed registry in `packages/branchlab-core/src/ui/states.ts` SHALL list the same 172 aliases with the same roles, a mark and a label, and a check SHALL fail when the CSS and the registry disagree.
1.4 Components SHALL NOT hardcode hex colours outside `tokens.css`.
1.5 WHEN forced colours are active or the page prints, THE UI SHALL keep real outlines, dashes, symbols and words with system or ink colours.

## R2 Self-hosted fonts and notices
2.1 THE repository SHALL hold the unmodified Source Sans 3 VF upright 3.052R WOFF2 (170,188 bytes, SHA-256 `5f16566f…acbd8`) and IBM Plex Mono Regular WOFF2 (49,248 bytes, SHA-256 `ba204497…b350`) in `packages/branchlab-core/assets/fonts/`, and a check SHALL fail on any other bytes.
2.2 THE upstream copyright and SIL OFL 1.1 notices SHALL ship beside the fonts, in `dist/licenses/`, and in the credits of the production and portable editions, separate from the MIT notice.
2.3 `fonts.css` SHALL declare both faces with `font-display: optional`, the 06b §2 metric overrides, the two BranchLab Arial fallbacks (200–549 and 550–900) and the BranchLab Courier fallback from `local()` sources.
2.4 THE production site SHALL preload both fonts with relative, same-origin, content-hashed URLs, `as="font"`, `type="font/woff2"` and `crossorigin`.
2.5 THE offline HTML files SHALL embed both fonts as WOFF2 data whose bytes hash to the pinned values.
2.6 WHEN either edition renders, THE page SHALL make zero remote font, CSS, API or CDN requests, and Chromium SHALL report Source Sans 3 and IBM Plex Mono as the rendered faces.
2.7 WHEN fonts load late or are blocked, THE page SHALL show zero font-attributable layout shift after first visible text and keep header and control heights unchanged.

## R3 Contrast
3.1 THE emitted CSS SHALL give at least 7:1 for all 48 text-ink and substrate pairs and at least 3:1 for the 12 control-edge and focus pairs, computed with WCAG sRGB luminance on unrounded values.
3.2 THE action label SHALL meet at least 7:1 on the action fill at rest, hover and pressed.
3.3 WHEN any screen renders, EVERY visible text node SHALL meet at least 7:1 against its alpha-composited background, and EVERY essential control boundary, focus ring and state mark SHALL meet at least 3:1.
3.4 THE UI SHALL never use colour alone for a state; each state SHALL have a mark shape and a word.

## R4 Motion (Principle #20)
4.1 THE motion runtime SHALL use only native CSS transitions and the Web Animations API, with a 0-byte motion dependency.
4.2 Zone A interactions (reading, chips, probes, terminal edits, logs, routine receipts, navigation) SHALL produce zero animations.
4.3 THE named Zone B/C recipes (press plate, arm accent, consequential receipt tick, first-landing rule, fork connector, topology contour, card edge) SHALL use the 06b §3 properties, durations and curves on inert, `aria-hidden`, non-interactive overlays.
4.4 WHEN `prefers-reduced-motion: reduce` matches at load or changes mid-animation, THE UI SHALL show final poses with no travel and cancel every running handle in the same turn.
4.5 WHEN `Element.animate` is missing, THE UI SHALL show the final state with no error.
4.6 THE motion runtime SHALL keep at most one handle per mark, cancel on re-entry, and SHALL NOT gate input, state or focus on an animation or a promise resolved by one.

## R5 Shared primitives
5.1 `primitives.tsx` SHALL provide state marks and labels, the ruled time gutter, the incident HUD clock that holds while reading, measures with Unknown distinct from 0, an arm → confirm pair, a single-tab-stop toolbar, a roving tree, a plot with a data table, disclosures, skip links and one polite status region.
5.2 THE arm → confirm pair SHALL use separate stable hitboxes, ignore key repeat and repeated activation, and disarm when the reviewed payload or head changes or on Cancel or Escape, restoring focus to the trigger.

## R6 Seven screens
6.1 THE QA shell SHALL render S1 Launcher, S2 OpsArena, S3 TalkTrack, S4 Verification, S5 Postmortem, S6 Shared and S7 Maker with the normal React components in `packages/branchlab-core/src/ui/screens/` and `apps/*/src/screens/`.
6.2 EACH screen SHALL have one `h1`, one `main`, named landmarks, skip links, native controls and labelled tables, and SHALL keep its 06a §3 group, measure, interrupt and choice budgets.
6.3 EACH screen SHALL consume only its view-contract type, so a later worker projection can replace the fixture without a component change.
6.4 THE screens SHALL support the 06b §6 founder walkthrough: buy a chip, stage, cancel and apply a rollback through pending, effective, one window, two windows and an unresolved finish; pin, choose recipients, review and send; 4:00 and 4:30; two 1:30 siblings; the 4:3 card; first-save failure; shared verified, expired and retired; and the Maker stages.

## R7 Visual fixtures and the QA shell
7.1 Visual fixtures SHALL be typed against the view contract, deeply frozen, seat-filtered and labelled "Visual fixture · recorded projection · not a played run".
7.2 Fixture values that the engine can reproduce (the OpsArena seed-0 rows and the 4:00 A/B comparison) SHALL be checked against a real engine replay of the admitted scenario.
7.3 A TalkTrack fixture before 4:30 SHALL NOT contain the engineering restoration receipt in its DOM or accessibility tree.
7.4 THE QA shell SHALL build under a renamed base and as a portable single-file test edition.
7.5 THE production and portable release editions SHALL NOT contain visual fixtures, the fixture switch or the QA test hook.

## R8 Layout, zoom and break-ui
8.1 THE screens SHALL use 12 tracks at 1440/1280, 8 at 1024 and one column below 768, with `minmax(0,1fr)` tracks and `min-inline-size: 0`.
8.2 AT 1440, 1280, 1024, 390 and 360 px and at 1280 px with 200 % zoom, `document.documentElement.scrollWidth` SHALL NOT exceed `clientWidth` at rest or with a picker open.
8.3 WITH WCAG text-spacing overrides, no control text SHALL be clipped and the final action SHALL stay reachable.
8.4 THE 06b §5 break-ui fixtures SHALL enter through the same view contract and meet their pass conditions: full 96-char ID, 9,999 and $12,345.67 visible, Unknown distinct from 0, 50 multiline arrivals with the reader anchor kept, 160-char branch titles with unique suffixes, 4,096 inputs paged with depth capped, and 8/8/8 recipients, clauses and commitments.
8.5 Cockpit, fork and touch targets SHALL be at least 44×44 px and secondary desktop targets at least 24×24 px.

## R9 Keyboard, focus and speech
9.1 Toolbars SHALL have one tab stop with Left/Right/Home/End; the tree SHALL use roving focus with Up/Down/Left/Right/Home/End; Escape SHALL close a popup or preview and restore its trigger.
9.2 WHEN an interrupt, new sample or fixture update arrives, THE UI SHALL keep focus, caret and reading anchor, and increment an unread count instead of moving focus.
9.3 WHEN the route changes, THE UI SHALL update the title and focus the heading.
9.4 Clocks, charts and repeated logs SHALL NOT be live regions; one polite atomic region SHALL announce one summary per accepted input.

## R10 Production edition
10.1 THE production routes SHALL keep their M3 behaviour and adopt the tokens, fonts and shell primitives.
10.2 THE offline HTML SHALL open from `file://` with networking disabled and render both seats with the embedded fonts and zero non-file requests.

## R11 Gates and CI
11.1 `npm run gate:m4` SHALL run every `gate:m3` step, then `demo:shell`, `test:visual`, `test:contrast` and `test:break-ui`, and exit nonzero on the first failure or an empty selection.
11.2 CI SHALL run `npm run gate:m4` on every pull request and push to `main`, and upload the production edition, the portable test edition and the visual captures as artifacts.

## R12 Founder approval
12.1 THE founder SHALL approve the rendered build before M5 wiring starts; the approval, rejected observations and fixes SHALL be recorded separately from engine proof.
