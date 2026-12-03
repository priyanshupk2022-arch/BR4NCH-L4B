---
name: game-board-ui
description: BranchLab-specific layout rules for the game lobby (Home), the OpsArena game board, the TalkTrack studio and the Postmortem multiverse. Use when changing any screen layout under apps/ or packages/branchlab-core/src/ui/, together with web-design-guidelines and frontend-design, and before running ui-anti-slop-audit.
---

# Game board UI (BranchLab)

BranchLab is played, not read. Every screen opens on the thing a player can act on, keeps secondary records one click away, and draws its pictures from the deterministic engine. These rules sit on top of `.kiro/steering/warm-ivory-ui.md` (tokens, contrast, motion, semantics) and `AGENTS.md`. Where they disagree, `AGENTS.md` and the blueprint win.

Companion skills: `web-design-guidelines` (interface rules and the `file:line` review format) and `frontend-design` (one bold element, quiet surroundings, plain copy). Read both before a layout change.

## Hard rules

### 1. Above-the-fold playability at 1280×800
Measure in a real Chromium page at a 1280×800 viewport, scrolled to the top, after fonts load.
- **Home:** both seat **Play** controls (`OpsArena` and `TalkTrack`) end above `y = 800`.
- **OpsArena:** the topology map, the `Active deck` switch, the first probe chip (or the first mitigation when the change deck is open) and the command input `#terminal` all end above `y = 800`.
- **TalkTrack:** the first incoming `Pin …` control and the open composer step's first control end above `y = 800`.
- **Postmortem:** the branch tree and the four-axis score bars both start above `y = 800`, side by side at 1280.
- Keep this as an automated assertion in `tests/ui/fold.spec.ts`. Never satisfy it by shrinking text below `--type-meta`, by clipping, or by hiding a primary control.

### 2. Progressive disclosure, never a dump
- Never show `Saved runs`, `Daily`, `Offline`, `Room`, `Branches`, `Export` and raw hashes (`head 091fb0`, `rev-c81f2a`) open at the same time.
- Group secondary records into one tab set (ARIA `tablist` with arrow keys, one panel visible) or one native `<details>` drawer.
- Home: one tray below the mission cards with the tabs Saved runs · Daily & practice · Offline & files (plus Contributed cases when present).
- OpsArena: one crisis line and the attributed lead stay visible (07 V4 needs both). The second alert cell and the objective live in the `Full brief` drawer. Receipts stay under the deck in the task column, because 06a S2 expands each sample after its receipt. The right column is a dock with two tabs, `Live feed` and `Timeline & debrief`.
- Raw head digests live in the save badge's `title` and its accessible text, not as visible body copy.
- A hidden panel is never the only route to required evidence: it stays one activation away and keeps its accessible name.

### 3. No raw blue underlined link walls
- Navigation and utility entries render as pills, tabs or tactile cards (`.bl-entry`), with the label in ink and weight, not underlined link blue.
- Underlines are for links inside running prose only.
- Lists of entries show at most four cards per tab (06a §3 density limits).

### 4. Visual-first gameplay
- OpsArena shows an inline SVG topology map in the board, laid out from the scenario's own nodes and edges. Node fill and edge colour come from the node's engine `state` (`critical`, `degraded`, `nominal`, `unknown`). The reading printed on a node is the engine reading or the word `Unknown`. Settings are labelled as settings.
- Every node is a real `<button>` with an accessible name holding its label, state and reading. Activating it selects the node and shows its relations and readings. Selection costs 0s and never issues a command.
- The ordered text path list stays available for screen readers and narrow widths.
- Home mission cards carry an inline SVG artwork header. Artwork is decorative (`aria-hidden`), uses tokens only and never prints an invented number.
- Meters state their value in words beside the bar, always.

## Layout recipes (1280 px, 12 tracks)

```text
Home                                   OpsArena
[hero: badge · h1 · premise | steps ]  [HUD 56px: branch · clock · health · proof · saved●]
[ OpsArena card  ][ TalkTrack card ]   [ board (9): h1 · crisis line · lead · drawer ][dock (3)]
[ tray: tabs ─ one panel           ]   [   SVG map                                  ][ tabs  ]
                                       [   deck switch · chips · terminal           ][ feed  ]

TalkTrack                              Postmortem
[HUD][due band                     ]   [HUD                                        ]
[ people & incoming (4) ][ deck (8)]   [ multiverse tree (7)  ][ score bars (5)    ]
                                       [ selected boundary · fork ][ compare · card ]
```

## Surfaces
- Canvas: a subtle dot grid (`radial-gradient` with `--rule-soft` dots) on `--canvas`, painted once on `html`.
- Panes: tinted surfaces (`--sheet`, seat tints) with a 1px rule and `--elev-1`. Use coloured caps only where colour carries meaning (severity, seat).
- One radius per level: `--radius-sheet` for panes, `--radius-card` for cards, `--radius-pill` for pills and tabs.
- Generous whitespace: `--sp-4` minimum between groups, `--sp-6` around the hero.

## Verify
1. `npm run build`, serve `dist/`, and capture 1280×800 screenshots of Home, OpsArena, TalkTrack and Postmortem. Open and look at each one.
2. Run `tests/ui/fold.spec.ts` (part of `npm run test:visual`).
3. Run `ui-anti-slop-audit` for contrast, 360px, zoom, keyboard and break-ui.
4. Keep `npm run check:budget` and `npm run bench:fork -- --surface=production` green. Layout work must not add running animations to the OpsArena cockpit.
