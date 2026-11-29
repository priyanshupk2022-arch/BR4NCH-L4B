---
inclusion: fileMatch
fileMatchPattern: ["apps/**", "**/*.css", "**/*.tsx"]
---
# Warm-ivory UI rules
Distilled from `blueprint/06a-ux-architecture.md` and `blueprint/06b-ui-design-and-motion.md`. Tokens live in 06b §2.

## Look
- One warm-ivory light theme with dark ink. No dark mode, neon styling or generic AI dashboards.
- Fonts: self-hosted Source Sans 3 (text) and IBM Plex Mono (numbers, IDs). No CDN fonts.
- Use the CSS custom properties from 06b §2 (`--canvas #F4F2EB`, `--sheet #FFFDF7`, `--ink #182823`, `--focus #154E79`, and the rest). Never hardcode new hex values in components.
- Time is a ruled column. Playing, Inspecting and Baseline stay visibly distinct even at equal simulation time.
- Banned: Tailwind, Framer Motion, GSAP, heavy UI kits, icon fonts, global animation providers.

## Contrast and sizing
- Text >=7:1. Essential controls and focus >=3:1. Never use color alone for state (open/closed, due/missed need shape too).
- Touch targets >=44px. Mono numbers use tabular figures. Unknown shows a dash plus "Unknown", never 0.

## Semantics and keyboard
- Native elements first: links, buttons, fieldset, table with caption, details. Native `dialog` only for destructive loss or explicit publish.
- One `h1` and `main`. Skip links to current task, terminal, evidence, timeline.
- Toolbars have one tab stop with arrow keys. Tree uses roving focus. Escape closes popups and restores the trigger.
- Preserve focus across interrupts and route changes. Disabled controls show a nearby reason.
- `Apply` and `Send` need separate arm and confirm steps. Editing or a head change invalidates arming.
- The simulation clock pauses while the user reads. No timer stages or reveals a clue.

## Motion (Principle #20)
- Native CSS transitions and Web Animations API only. Feature-detect `Element.animate`. Static DOM must be fully usable.
- Honor `prefers-reduced-motion` with the final pose and no travel.
- Animation never gates input, state or focus. No promise resolved by animation end.

## Layout
- Grid: 12 tracks at 1440/1280, 8 at 1024, one column below 768.
- Support 360px width, 200% zoom and WCAG text-spacing overrides. `scrollWidth <= clientWidth` at rest.
- Use `minmax(0,1fr)`, `min-inline-size:0` and `overflow-wrap:anywhere` for literal IDs.

## Verify
- Run the `ui-anti-slop-audit` skill in real Playwright browsers before calling UI work done.
- Inject break-ui fixtures through the typed view-model boundary (06b §5).
