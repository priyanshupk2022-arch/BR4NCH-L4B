---
inclusion: fileMatch
fileMatchPattern: ["apps/**", "**/*.css", "**/*.tsx"]
---
# BranchLab UI rules: vibrant tactile game UI
Evolved from `blueprint/06a-ux-architecture.md` and `blueprint/06b-ui-design-and-motion.md`. In PR #11 the founder approved replacing the austere paper-document look with a vibrant, tactile game UI (Mini Metro, Duolingo, Monument Valley cards, a crisp mission-control board). Tokens live in `packages/branchlab-core/src/ui/tokens.css`. Every metric, gauge, action and branch stays driven by the deterministic engine.

## Look
- One bright warm light canvas (`--canvas #F8F5EE`, `--sheet #FFFEFA`) with deep indigo ink (`--ink #151A33`). No dark mode, no neon, no glow-on-black dashboards, no cartoon clutter.
- Purposeful colour roles: emerald and teal for healthy systems and OpsArena, indigo and violet for time forks and TalkTrack, amber for pressure and warnings, crimson for critical alerts.
- Use only tokens: vivid graphic colours (`--emerald`, `--teal`, `--indigo`, `--violet`, `--amber`, `--crimson`), deep fills for white text (`--*-deep`), light tints behind text (`--*-tint`) and depth tokens (`--lip-*`, `--elev-*`, `--radius-*`). Never hardcode hex, `rgb()` or `hsl()` outside `tokens.css`.
- Screens are game boards on a quiet dot-grid canvas. Panes are tinted surfaces with a 1px rule and `--elev-1`, not stacks of white boxes with coloured top borders. Controls are tactile keys with a thick bottom lip.
- Layout, fold and disclosure rules (Play above the fold at 1280×800, one tray or dock tab open at a time, no underlined link walls, the OpsArena service map) live in `.kiro/skills/game-board-ui/SKILL.md`.
- Fonts: self-hosted Source Sans 3 (text) and IBM Plex Mono (numbers, IDs, commands). No CDN fonts.
- Time stays a ruled column. Playing, Inspecting and Baseline stay visibly distinct even at equal simulation time.
- Banned: Tailwind, Framer Motion, GSAP, heavy UI kits, icon fonts, global animation providers, audio files.

## Tactile depth and performance
- Draw the lip as a thick bottom border, not a `box-shadow`. Press and hover only change colours: no transform, border width or other geometry change on `:hover` or `:active`.
- No `:has()` selectors. Put state on a data attribute (`data-open`, `data-checked`, `data-sample`, `data-outcome`) instead.
- Keep `.pm-forkbar` `contain: layout style`. The production fork bench (`bench:fork -- --surface=production`) must keep p95 and worst under 16 ms.

## Contrast and sizing
- Text >=7:1 on every substrate and tint. Essential controls, vivid graphics and focus >=3:1. `tests/unit/tokens.test.ts` and `tests/support/contrast.ts` hold the ledger.
- Never use colour alone for state: open/closed and due/missed need shape too. Meters always state their value in words.
- Touch targets >=44px. Mono numbers use tabular figures. Unknown shows a dash plus "Unknown", never 0.
- Decorative icons, avatars and meters are `aria-hidden`. Never put text in CSS `content` on a labelled control, because it becomes part of the accessible name.

## Semantics and keyboard
- Native elements first: links, buttons, fieldset, table with caption, details. Native `dialog` only for destructive loss or explicit publish.
- One `h1` and `main`. Skip links to current task, terminal, evidence, timeline.
- Toolbars have one tab stop with arrow keys. Tree uses roving focus. Escape closes popups and restores the trigger.
- Preserve focus across interrupts and route changes. Disabled controls show a nearby reason.
- `Apply` and `Send` need separate arm and confirm steps. Editing or a head change invalidates arming.
- The simulation clock pauses while the user reads. No timer stages or reveals a clue.

## Motion (Principle #20)
- Native CSS keyframes and the Web Animations API only, on `transform` and `opacity`. Feature-detect `Element.animate`. Static DOM must be fully usable.
- The OpsArena cockpit has zero running animations or transitions during routine work (Zone A). Card arrivals and meter fills belong to the launcher and the postmortem.
- Honor `prefers-reduced-motion` with the final pose and no travel.
- Animation never gates input, state or focus. No promise resolved by animation end.

## Sound
- Optional micro-sounds come from `packages/branchlab-core/src/ui/sound.ts`: Web Audio synthesis only, no files, no network.
- Off by default and held in memory only. The header Sound pill turns sound on inside a click. Cues are tagged with `data-sfx` (`click`, `fork`, `alert`, `victory`).

## Layout
- Grid: 12 tracks at 1440/1280, 8 at 1024, one column below 768.
- Support 360px width, 200% zoom and WCAG text-spacing overrides. `scrollWidth <= clientWidth` at rest.
- Use `minmax(0,1fr)`, `min-inline-size:0` and `overflow-wrap:anywhere` for literal IDs. Pills that hold engine text must be able to wrap.

## Copy
- Short, warm, lightly witty game copy that always ends in an obvious next action ("No harm done: the clock did not move."). Never change engine-produced text or claim a number the engine did not compute.

## Verify
- Read `.kiro/skills/web-design-guidelines`, `.kiro/skills/frontend-design` and `.kiro/skills/game-board-ui` before a layout change.
- Run the `ui-anti-slop-audit` skill in real Playwright browsers before calling UI work done. `tests/ui/fold.spec.ts` (in `npm run test:visual`) holds the 1280×800 fold assertions.
- Inject break-ui fixtures through the typed view-model boundary (06b §5).
