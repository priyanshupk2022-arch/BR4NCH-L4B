---
name: ui-anti-slop-audit
description: Browser verification for BranchLab UI work. Use after changing anything under apps/ or shared UI primitives, or before marking a UI milestone ready. Checks DOM and accessibility tree, contrast, 360px layout, zoom, keyboard paths, focus retention, reduced motion, break-ui stress and the offline HTML file in real Playwright browsers.
---

# UI anti-slop audit

Run this in Kiro Cloud/Web or GitHub Actions with real Playwright browsers. Never sign off from code reading or from a single wide screenshot. Report each step as pass or fail with evidence. If a step cannot run, say so.

Rules source: `.kiro/steering/warm-ivory-ui.md` and `AGENTS.md`. Detail source: `blueprint/06b-ui-design-and-motion.md` §5 (break-ui) and `blueprint/06a-ux-architecture.md` §7 (keyboard and semantics). Read only those sections.

## Procedure
Repeat every step for both seats (`#/seat/opsarena`, `#/seat/talktrack`) and for the launcher.

1. **Render and inspect.** Serve the built site. Open each route and take a screenshot at 1280x800 and 390x844. Look at the screenshot. Reject generic dark dashboards, neon, dark theme and cartoon clutter. Confirm the bright warm canvas, deep ink, coloured pane caps and tactile keys from `.kiro/steering/warm-ivory-ui.md`, the ruled time column, and that Source Sans 3 and IBM Plex Mono actually loaded (`document.fonts`). Confirm every gauge states its value in words.
2. **DOM and accessibility tree.** Use `page.accessibility.snapshot()` or an ARIA snapshot. Check one `h1`, one `main`, named landmarks, skip links, labelled controls, table captions, disclosure state. No `div` or `span` buttons. No unnamed interactive nodes.
3. **Contrast.** Compute from rendered computed styles, not from tokens. Text must be at least 7:1. Essential controls, focus ring and state glyphs at least 3:1. Check default, hover, focus, disabled and armed states.
4. **Mobile 360px.** Set viewport 360x740 (also 390x844). Assert `document.documentElement.scrollWidth <= clientWidth` at rest and with a picker open. Check long IDs wrap and touch targets are at least 44px.
5. **Zoom and spacing.** Test 200% zoom at 1280x800 and WCAG text-spacing overrides (line-height 1.5, paragraph 2x, letter .12em, word .16em). Nothing clipped. Final action stays reachable.
6. **Keyboard.** Complete a full play path with keyboard only. Tab order is logical. Toolbars have one tab stop with arrow keys. Tree has roving focus. Escape closes popups and restores the trigger. `Apply` and `Send` need separate arm and confirm, and editing or a head change disarms.
7. **Focus retention.** Trigger an interrupt, a route change, a fork and a projection update. Focus must stay on the originating control or move to the specified target. Record `document.activeElement` before and after.
8. **Reduced motion.** Emulate `prefers-reduced-motion: reduce`. Final poses appear without travel. Also confirm play works with `Element.animate` stubbed out.
9. **break-ui stress.** Inject the 06b §5 fixtures through the typed view-model boundary: 96-char ID, 9,999 and $12,345.67 values, 50 multiline log arrivals, 160-char branch title with two forks at 1:30, 4,096 inputs, 8/8/8 recipients/clauses/commitments. Assert the stated pass conditions. Synthetic fixtures must not leak into engine results.
10. **Offline HTML.** Open `dist/offline/branchlab.html` directly from `file://` with the network disabled (`context.setOffline(true)` and request blocking). Exercise base play, a fork, a comparison and an export in both seats. Zero failed or external requests.
11. **Console and network.** No console errors. No requests to third-party origins. No key or draft strings in any URL or storage.

## Output
Write a short report: route, viewport, step, result, evidence (command or screenshot path). Attach screenshots as session artifacts. Do not commit them. Give the exact failing command and a hypothesis for each failure. Apply the three-strike rule from `AGENTS.md` to repeated failures.

Do not install or search for missing Reticle or Emil skills. Use Reticle only if already installed.
