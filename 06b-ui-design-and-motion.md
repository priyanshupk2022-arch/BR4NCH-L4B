# BranchLab UI design and motion specification

**Run 6B · Edition 1 · Implementation contract · 23 November 2026**

A responder should be able to point to the exact order sample that changed their mind. A communications lead should be able to point to the receipt that made a statement safe to send. Build the interface around those two acts. A shared elapsed-time gutter, a named source and a scoped observation are the recurring visual elements from first page to exported postmortem.

This is a design specification. The hex-pair calculations and upstream font-file measurements below were performed for this edition. The rendered shell, human trials, assistive-technology results, bundle sizes and latency traces are deliverables of the coding phase. Numerical incident examples are fixtures for particular histories. Live labels, actions, data graphics, accessible names and exports come from the selected seat’s authorized projection at the selected boundary.

[Research](#research) · [Tokens and semantic states](#tokens) · [Motion](#motion) · [Components](#components) · [Screens and stress cases](#screens) · [Prototype and QA](#prototype) · [Run 7 gates and acceptance trace](#handoff)

<a id="research"></a>

## 1. Research synthesis, skill discovery log and anti-AI-slop charter

### Product authority and discovery boundary

| Input | Decisions carried forward |
|---|---|
| `06a-ux-architecture.md` §§2–8, primary | Seven screens, twelve gap closures, route/focus behavior, cognitive budgets, frequencies, semantic families and the checks in §§5–7 below. |
| `02-master-prd.md` §§3–6 | Two solo responsibilities for one incident, the contributor and practice loops, forty-six binary acceptance tests. |
| `03-system-architecture.md` §§2, 4–8 | Static React/TS/Vite, worker projections, two D3 modules, edition pinning, atomic saves, optional adapters, private BYOK and offline delivery. |
| `04-algorithms-and-engine.md` §§2–8, 11 | Simulation time, acquisition, scope, independent grades, exact fork prestate and aligned causal comparison. |
| `05-scenarios-and-seeds.md` §§2–5, 8 | Launch hooks, observations, sample windows, actor authority, four starts, consequence and comparison fixtures. |

Only those five files supplied project content. The following directory check used the named skills and their nested skill manifests where present. No setup scripts ran.

| Local location checked | Result |
|---|---|
| `.agent/skills/` | Directory absent. |
| `.agents/skills/` | Directory absent. |
| `C:/Users/priya/.gemini/antigravity/skills/` | Directory absent. |
| `C:/Users/priya/.gemini/antigravity/global_skills/` | Directory absent. |
| `C:/Users/priya/.gemini/config/skills/` | Inspected `impeccable/SKILL.md`, its Operate, Typeset, Critique and Audit references, and `anti-slop/SKILL.md`. The latter identifies itself as `install-anti-slop`, a vendored Oxlint installer. |
| `C:/Users/priya/.agents/skills/` | Directory present. No requested design or motion skill matched. |
| `C:/Users/priya/.codex/skills/` | Directory present. No requested design or motion skill matched. |
| `C:/Users/priya/.claude/skills/` | Directory present. No requested design or motion skill matched. |

### Sources inspected and decisions extracted

| Source and method | Rule used in BranchLab |
|---|---|
| Impeccable · local and upstream | Its Operate guidance permits real information density. Use hierarchy, familiar controls and a compact type scale. Inspect the actual rendered size with a fresh human-style critique before reading detector findings, then audit accessibility and performance. Each alert here has a source, scope and action. Remove any surface that only frames another surface. [Upstream toolkit](https://github.com/pbakaus/impeccable) · [Typeset](https://github.com/pbakaus/impeccable/blob/main/skill/reference/typeset.md) |
| Local Anti-Slop · local only | This manifest defines TypeScript/Oxlint rules and an installer. It supplies no visual evidence. The similarly named design repository below was researched independently. |
| Emil Kowalski · web, no local Emil pack or component skills found | Start with how often a gesture repeats. Name its purpose, select the cheapest tool, choose the properties and easing, then specify interruption and exit. Delete both a dispensable animation and any dependency on its completion. A low-alpha divider follows its substrate. An entrance responds fastest at the beginning. [Animate](https://github.com/emilkowalski/skills/blob/main/skills/animate/SKILL.md) · [Remove animations](https://github.com/emilkowalski/skills/blob/main/skills/remove-animations/SKILL.md) · [Design engineering](https://github.com/emilkowalski/skills/blob/main/skills/ask-emil/SKILL.md) |
| Emil’s library and testing skills · web | The published name for “pick-a-ui-library” is `pick-ui-library`. Inventory native and installed primitives first. Use an established accessible composite when complexity earns it. Inject realistic extremes through the same view models, check the actual narrow container and remove the fixture controls from shipping output. [Library selection](https://github.com/emilkowalski/skills/blob/main/skills/pick-ui-library/SKILL.md) · [Break UI](https://github.com/emilkowalski/skills/blob/main/skills/break-ui/SKILL.md) · [Skill inventory](https://github.com/emilkowalski/skills) |
| Hallmark · web | Review the first viewport at its real dimensions. Locate its subject, action and supporting evidence, then test focus, contrast, reduced motion and phone flow. In this product the pager sample is the opening subject. No ornamental illustration competes with it. [Hallmark](https://github.com/Nutlope/hallmark/blob/main/skills/hallmark/SKILL.md) |
| Miqdad Badjuber’s Anti-Slop · web | Apply `antislop-ui` to decorative technical grids and indiscriminate accents, `antislop-human` to unsupported claims, and `antislop-layoutmobile` to the order of mobile content. Recompose a branch comparison by measure on a phone. [UI skill](https://github.com/miqdadbadjuber/anti-slop/blob/main/skills/antislop-ui/SKILL.md) · [Skill inventory](https://github.com/miqdadbadjuber/anti-slop) |
| GoogleChrome modern-web-guidance · web | Ship the static final state first. Add motion within `prefers-reduced-motion: no-preference`. Transition only named properties, inspect compositing in the running browser, and reserve layer promotion for measured need. Use native elements, CSS Grid and container-aware wrapping. [Motion guide](https://github.com/GoogleChrome/modern-web-guidance/blob/main/skills/modern-web-guidance/guides/ui-behaviors/motion.md) · [Browser performance guide](https://web.dev/articles/animations-guide) |
| Oil Motion · web | Its subject is generated sequential media and motion assets. A deterministic topology and fork need exact data-aligned poses. Use their existing SVG geometry. [Author’s workflow](https://github.com/oil-oil/oil-motion/blob/main/README.en.md) |
| Swiss typography and Tufte · web | Reuse a small set of left edges, align unlike elements by baseline, place the short trend beside its label and last value, and retain the same axes across comparisons. Give a blank sample an explicit gap. [Swiss National Library](https://www.nb.admin.ch/en/the-international-style-1950-1970) · [Tufte on sparklines](https://www.edwardtufte.com/notebook/sparkline-theory-and-practice-edward-tufte/) · [Statistical graphics](https://www.edwardtufte.com/book/the-visual-display-of-quantitative-information/) |
| Instrument displays and editorial clarity · web | Rank attention by the action the operator can take. Give an off-nominal measure a name, shape and numerical context. Keep system measurements distinct from someone’s report. Use a subject and verb a recipient could repeat. These are design adaptations. [NASA display standard, appendix F](https://www.nasa.gov/reference/appendix-f-vol-2/) · [FAA alerting guidance](https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC_25.1322-1.pdf) · [Plain language](https://digital.gov/guides/plain-language) |
| WCAG, WAI-ARIA and font publishers · web | Check actual foreground/substrate pairs, non-text boundaries, native focus, alternative chart representations and text scaling. Pin redistributable font assets and licenses in both editions. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [ARIA APG](https://www.w3.org/WAI/ARIA/apg/patterns/) · [Adobe](https://github.com/adobe-fonts/source-sans) · [IBM](https://github.com/IBM/plex) |

### Original visual thesis

Use **one light theme**. Warm ivory behind dark green-black type suits several minutes of reading, keeps a sparse line chart legible in daylight and gives a printed or forwarded report the same hierarchy as the desk. The canvas is matte and flat. The working sheet is a slightly lighter paper. A recessed neutral strip holds previously captured records. Blue ink marks the selected working branch, green qualifies a named service reading, and iron red identifies measured harm or a broken commitment. Keep status ink local to its noun. Forced colors and print have their own rendering rules in §2.

The instrument’s signature is a **time gutter**. To its right the reader sees the actor, then exactly what was observed or promised. Two linked times occupy the same baseline in a receipt. A short open bracket connects their labels. On a branch comparison the gutter becomes the shared time axis and the two outcomes line up. Use the bracket only for an actual relation. Headlines use the same humanist face as the working text, with enough weight and space to read like a well-edited incident report. The BranchLab wordmark is the name in that face, without a permanent icon tile.

### Banned AI-slop ruleset

- Exclude default Inter, neon gradients, glow, glass blur, graph-paper wallpaper, noisy “paper” textures, cartoon mascots, coins, streaks, confetti and animated status lights.
- Use one plane per task. A panel inside a panel needs an independent semantic job such as a popup with its own focus behavior. Divide peer rows with spacing or one rule. Remove empty cards, raised dashboard tiles and the rounded-square icon above every heading.
- Color the data mark or its short status word. Keep body text on neutral paper. No gray text over a colored fill. Reserve a filled dark action for the primary verb of the active task. Keep other actions readable at full contrast.
- Remove ornamental section numbers, redundant eyebrows, slogans, fabricated trends, filler badges, duplicate card titles and instructional text that paraphrases a button. Keep real decision ordinals, dates, denominators, grade reasons and scope. A user should be able to say what would be lost by deleting any visible label.
- No generic “All systems operational”, fake progress percentage, decorative skeleton shimmer, blended success score, leaderboard flourish or celebratory animation. Cards and poster-like composition are reserved for the actual export artifact. Surface one operational question at a time.

<a id="tokens"></a>

## 2. Implementation-ready design system tokens

### Color, material and geometry

These are CSS custom-property values for the future coding repository. Use the surface names for stable layout, the sixteen state properties for visual roles, and the projection bindings below for individual UI states. State is multi-dimensional. A saved branch can contain a missed promise and verified service at once. Each label belongs to its own record.

~~~css
:root {
  color-scheme: light;
  --canvas: #F4F2EB;
  --sheet: #FFFDF7;
  --well: #EAE7DD;
  --float: #FFFFFF;
  --selection: #E6EAF0;
  --arming-surface: #F5E8D4;
  --ink: #182823;
  --ink-secondary: #32453F;
  --ink-caption: #404C46;
  --spruce: #20543E;
  --ochre: #68420D;
  --oxide: #812F2A;
  --blue: #204A6B;
  --slate: #414D53;
  --control-edge: #68756C;
  --focus: #154E79;
  --rule: rgb(24 40 35 / 18%);
  --rule-soft: rgb(24 40 35 / 10%);
  --float-shadow: 0 1px 2px rgb(24 40 35 / 8%), 0 6px 18px rgb(24 40 35 / 10%);
  --action-fill: var(--ink);
  --action-ink: var(--sheet);
  --action-hover: #243E35;
  --action-down: #101D18;
  --link: var(--blue);
  --state-nominal: var(--spruce);
  --state-degraded: var(--ochre);
  --state-critical: var(--oxide);
  --state-confirmed-evidence: var(--blue);
  --state-unverified-lead: var(--ochre);
  --state-open-unknown: var(--slate);
  --state-paused-reading: var(--slate);
  --state-time-committed: var(--blue);
  --state-armed-step-2: var(--ochre);
  --state-in-memory-unsaved: var(--ochre);
  --state-saved-local: var(--spruce);
  --state-lag-pending: var(--ochre);
  --state-promise-active: var(--blue);
  --state-promise-missed: var(--oxide);
  --state-fork-active: var(--blue);
  --state-retired-readonly: var(--slate);
  --plot-a: var(--ink);
  --plot-b: var(--blue);
  --plot-harm: var(--oxide);
  --plot-pressure: var(--ochre);
  --plot-proof: var(--spruce);
  --radius-sheet: 0px;
  --radius-field: 4px;
  --radius-popover: 6px;
  --hairline: 1px;
  --data-line: 2px;
  --focus-line: 3px;
  --focus-offset: 2px;
  --target: 2.75rem;
  --target-secondary: 1.5rem;
  --sp-0: 0;
  --sp-1: .25rem;
  --sp-2: .5rem;
  --sp-3: .75rem;
  --sp-4: 1rem;
  --sp-5: 1.25rem;
  --sp-6: 1.5rem;
  --sp-8: 2rem;
  --sp-10: 2.5rem;
  --sp-12: 3rem;
  --sp-16: 4rem;
  --pane-gap: var(--sp-4);
  --time-gutter: 7ch;
  --layer-sheet: 0;
  --layer-sticky: 10;
  --layer-menu: 20;
  --layer-dialog: 30;
  --type-ui: "Source Sans 3", "BranchLab Arial", Arial, sans-serif;
  --type-data: "IBM Plex Mono", "BranchLab Courier", "Courier New", monospace;
  --type-meta: .8125rem;
  --type-label: .875rem;
  --type-body: 1rem;
  --type-section: 1.25rem;
  --type-title: 1.75rem;
  --type-outcome: 2.25rem;
  --type-entry: 3rem;
  --type-clock: 1.5rem;
  --weight-body: 400;
  --weight-meta: 500;
  --weight-label: 600;
  --weight-title: 650;
  --leading-meta: 1.384615;
  --leading-label: 1.428571;
  --leading-body: 1.5;
  --leading-section: 1.2;
  --leading-title: 1.142857;
  --leading-outcome: 1.111111;
  --leading-entry: 1.083333;
  --tracking-title: -.012em;
  --tracking-entry: -.025em;
  --measure-prose: 65ch;
  --pad-wide: var(--sp-6);
  --pad-laptop: var(--sp-5);
  --pad-phone: var(--sp-4);
  --header-min: 3.5rem;
  --hud-min: 3rem;
  --interactive-row-min: var(--target);
  --plot-a-dash: none;
  --plot-b-dash: 6 4;
  --motion-none: 0ms;
  --motion-down: 60ms;
  --motion-arm: 100ms;
  --motion-receipt: 120ms;
  --motion-topology: 160ms;
  --motion-fork: 180ms;
  --motion-entry: 200ms;
  --motion-card: 220ms;
  --ease-arrive: cubic-bezier(.16,1,.3,1);
  --ease-shift: cubic-bezier(.4,0,.2,1);
  --ease-down: cubic-bezier(.2,0,0,1);
}
~~~

**Surface rule.** One canvas surrounds a continuous sheet. Wells are embedded records or passive text inputs, at the same physical depth. A white float with a 1px control edge and the single shadow is for an overlapping suggestion menu, popover or actual modal. Use solid edges for inputs requiring a visible boundary. The alpha rules align rows and groups already discernible from content and spacing. Shadows and hairlines carry no exclusive information. Keep a 4px clear moat around focusable shapes, allow scroll containers enough inset for their ring, and put a 2px sheet-colored isolation outline behind the outer focus ring on inverse fills. Layer order never gives a receipt permission to obscure the active control.

### Contrast ledger and redundant channels

Computed from opaque sRGB tokens, using the WCAG linearized channel transform (break at 0.04045), luminance weights 0.2126/0.7152/0.0722 and `(Llight + .05)/(Ldark + .05)`. Values below are ratios to one, rounded to two decimals for display. Test pass/fail on unrounded values. We allow normal text only on the listed solid pairs. The table also bounds grayscale values for the status inks. Simulation under protanopia, deuteranopia and tritanopia and inspection with all color removed belong to the render gate. [WCAG text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [Non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

| Ink / job | Sheet | Canvas | Well | Float | Selected | Armed |
|---|---:|---:|---:|---:|---:|---:|
| Primary | 15.11 | 13.72 | 12.42 | 15.37 | 12.73 | 12.71 |
| Secondary | 10.03 | 9.11 | 8.24 | 10.20 | 8.45 | 8.44 |
| Caption / inactive reason | 8.82 | 8.01 | 7.25 | 8.97 | 7.43 | 7.42 |
| Spruce | 8.61 | 7.81 | 7.07 | 8.75 | 7.25 | 7.24 |
| Ochre | 8.70 | 7.90 | 7.15 | 8.85 | 7.33 | 7.32 |
| Oxide | 8.70 | 7.90 | 7.15 | 8.85 | 7.33 | 7.32 |
| Blue | 9.16 | 8.32 | 7.53 | 9.32 | 7.72 | 7.71 |
| Slate | 8.56 | 7.77 | 7.04 | 8.71 | 7.21 | 7.21 |
| Control edge, graphical only | 4.75 | 4.31 | 3.90 | 4.83 | 4.00 | 3.99 |
| Focus ring | 8.61 | 7.82 | 7.08 | 8.76 | 7.25 | 7.25 |

All body/status text pairs clear the 7:1 normal-text AAA contrast threshold. The light sheet label on the dark primary action is 15.11:1 at rest, 11.37:1 on hover and 17.05:1 pressed. Meaningful chart strokes, boundaries and focus clear 3:1 on their listed substrates. Chart intersections use a sheet-colored 2px separator or separate lanes. Since plotted inks can have similar luminance to each other, give intersecting paths distinct dash/marker forms and direct labels. Selection and armed fills alone cannot communicate state. Use state ink on those tints, move secondary prose onto neutral paper and leave all informative text at full opacity throughout motion. Whole-product WCAG conformance requires the additional rendered and interaction tests in §§6–7.

| State property (prefix `--state-`) | Mark, line or pattern at 16–20px | Visible text / scope example | Minimum mark/text contrast on neutral surfaces |
|---|---|---|---:|
| `nominal` | Check in open circle, solid baseline | Health endpoint responded | 7.07 |
| `degraded` | Half-filled triangle and short dash | Degraded · checkout intake | 7.15 |
| `critical` | Solid triangle with cutout exclamation, solid heavy rule | 6 of 100 East orders failed | 7.15 |
| `confirmed-evidence` | Square check with source line | Confirmed · [source, scope, time] | 7.53 |
| `unverified-lead` | Open diamond with dashed stem | Reported by [speaker] | 7.15 |
| `open-unknown` | Open ring with central question mark | Regional settlement · still under review | 7.04 |
| `paused-reading` | Two parallel vertical strokes | 0:00 · holds while you read | 7.04 |
| `time-committed` | Right arrow between endpoint ticks | Acquire · 0:00 → 0:30 | 7.53 |
| `armed-step-2` | Open three-sided bracket facing the named final button | Review change · Apply [change] | 7.15 |
| `in-memory-unsaved` | Open tray, empty base segment | In memory · saving / Session only · export before closing | 7.15 |
| `saved-local` | Closed tray with check | Saved on device · [branch/time] | 7.07 |
| `lag-pending` | Hourglass outline, dashed interval with end tick if known | Pending · earliest effect [time] | 7.15 |
| `promise-active` | Pennant on pole, solid due tick | Update to [recipient] due [time] | 7.53 |
| `promise-missed` | Broken pennant, crossed due tick | Missed [recipient] at [time] | 7.15 |
| `fork-active` | Solid fork junction with double baseline | Playing Branch C | 7.53 |
| `retired-readonly` | Ruled page with closed lock | Read-only postmortem · edition retired | 7.04 |

Draw icons with 1.75–2px strokes at 16px, at least 2px internal gaps and a 2px stem on graph marks. At 20–24px use 2px strokes. Avoid embedded micro-lettering. The adjacent label supplies the accessible name, redundant SVG is hidden from speech. Forced colors use `Canvas`, `CanvasText`, `ButtonText`, `LinkText` and `Highlight` with real outlines, system focus and retained dash/symbol/word. Let the user agent adjust colors. Print on white with ink rules, retained dash and direct labels. Spot-check all marks in §6.

### Full projection-to-presentation registry

Each row below defines a unique CSS property `--<family>-<key>` with the value `var(--state-<role>)`, or `var(--ink)` for role `ink`. For example `--branch-predecision: var(--state-fork-active)`. A component binds the property, the indicated mark or line, **and** the text. Paired alternatives in 6A’s vocabulary have distinct keys here. Changes to translation affect the label only. User-entered identifiers are text. A pending, disabled or unknown value always includes the target, scope and known time or reason. Keys are view aliases and never become simulation inputs. When a state is meaningful without extra chrome, its verb, field or heading is the distinguishing label. Domain geometry and source marks identify the type of record. Independent severity colors the specific condition, so a measured reading may be nominal, degraded or critical.


**Shell and interaction**

| Property | Role | Mark and label |
|---|---|---|
| `--shell-first-visit` | ink | Opening symptom and two seat verbs |
| `--shell-returning` | ink | Resume [seat, branch, time] on its own row |
| `--shell-active` | ink | Current task heading and available input |
| `--shell-loading` | lag-pending | Empty stage square and “Reading [named source]” |
| `--shell-empty` | open-unknown | Open slot and “No [items] here” with legal entry action |
| `--shell-degraded` | degraded | Triangle and a named impaired capability |
| `--shell-offline` | degraded | Disconnected plug and “Offline · [local option]” |
| `--shell-error` | critical | Exclamation and field or operation with correction |
| `--shell-focused` | ink | Outer 3px focus ring and programmatic focus |
| `--shell-selected` | fork-active | Leading tick and selected state on option |
| `--shell-expanded` | ink | Down chevron and expanded disclosure |
| `--shell-collapsed` | ink | Right chevron and collapsed disclosure |
| `--shell-available` | ink | Action verb and normal control edge |
| `--shell-disabled-with-reason` | open-unknown | Bar across mark and adjacent reason or prerequisite |
| `--shell-editing` | ink | Caret and “Draft” on the field group |
| `--shell-preview` | armed-step-2 | Bracket and “Review [action]” |
| `--shell-committing` | time-committed | Arrow and “Issuing [action]” with request identity |
| `--shell-accepted` | confirmed-evidence | Receipt tick and “Accepted at [time]” |
| `--shell-rejected` | critical | Stop bar, reason and last accepted time |
| `--shell-duplicate-receipt` | confirmed-evidence | Return arrow and existing receipt reference |
| `--shell-stale-head` | degraded | Split arrow and current head with Reload or Fork |
| `--shell-cancelled` | ink | Closed bracket and “Cancelled” on the named operation |

**Time and service**

| Property | Role | Mark and label |
|---|---|---|
| `--time-holding-for-input` | paused-reading | Double bar and “Holds while you read” |
| `--time-explicit-wait` | time-committed | Open-ended arrow, elapsed cost and Stop at completed tick |
| `--time-acquiring` | time-committed | Arrow between two ticks, named probe and acquisition window |
| `--time-compulsory-busy` | lag-pending | Closed interval, remaining paid time and Resume acquisition |
| `--time-measured-alert` | ink | Instrument mark, instrument source and actual sample. Independently apply the projected service severity to the signal |
| `--time-reported-alert` | unverified-lead | Open speech mark, attributed speaker and receipt time |
| `--time-possible-side-effect` | unverified-lead | Hollow diamond and “May affect [population or feature]” |
| `--time-active-lag` | lag-pending | Dashed segment and dated accepted/effective bounds |
| `--time-pending` | lag-pending | Hourglass and “Pending [named target or receipt]” |
| `--time-effective` | confirmed-evidence | Solid endpoint and “Effective at [time]” |
| `--time-draining` | degraded | Tapered row marker and outstanding orders plus sample time |
| `--time-cooldown-until` | lag-pending | End cap and “Available at [engine-supplied time]” |
| `--time-qualifying-window` | confirmed-evidence | Bracketed sample and “1 of 2 qualifying windows” |
| `--time-verified-recovery` | nominal | Double check, service scope and verified time |
| `--time-lost-current-proof` | degraded | Broken bracket and “Fresh windows needed” |
| `--time-feature-off` | degraded | Open switch and “[Feature] off” with owner/check |
| `--time-contained` | degraded | Bounded interval and current impairment |
| `--time-handoff` | promise-active | Handoff arrow, owner, check and contact |
| `--time-unresolved` | open-unknown | Open end and actual remaining condition |
| `--time-ended` | ink | Stop tick and final assessed time |

**Evidence and attribution**

| Property | Role | Mark and label |
|---|---|---|
| `--evidence-no-sample` | open-unknown | Gap in path and “Unknown · no sample” |
| `--evidence-unknown` | open-unknown | “Unknown” with missing scope or reading and eligible next check |
| `--evidence-observed-zero` | confirmed-evidence | Plotted zero and dated literal 0 with unit |
| `--evidence-fresh` | confirmed-evidence | Solid point, “Sampled [time]” and current scope |
| `--evidence-stale` | degraded | Hollow older point and “Stale · sampled [time]” |
| `--evidence-historical` | ink | Past tick and “Historical · [source time]” |
| `--evidence-confirmed-evidence` | confirmed-evidence | Checked square, “Confirmed”, authority and scope |
| `--evidence-unverified-lead` | unverified-lead | Dashed diamond, “Reported” or “Suspected” and source |
| `--evidence-open-unknown` | open-unknown | Open ring and unresolved question |
| `--evidence-offered` | unverified-lead | Unopened envelope and “Available to request · [cost]” |
| `--evidence-delivered` | confirmed-evidence | Inbound arrow and recipient/time received |
| `--evidence-available` | ink | Readable record link and delivery time |
| `--evidence-read` | ink | Open page and “Read” at the lawful boundary |
| `--evidence-pinned-in-draft` | ink | Pin and “Pinned to draft” |
| `--evidence-cited-at-decision` | confirmed-evidence | Reference bracket and cited decision/observation IDs |
| `--evidence-unsupported-at-issue` | degraded | Broken citation and “Unsupported when sent” |
| `--evidence-actor-authorized` | confirmed-evidence | Signed line and named authority |
| `--evidence-missing-authority` | open-unknown | Unsigned line, missing authority and request action |
| `--evidence-scope-limited` | ink | Bounded bracket and exact covered population |
| `--evidence-peer-report` | unverified-lead | Speech mark, speaker, audience and date |
| `--evidence-measured-source` | confirmed-evidence | Gauge tick, instrument, unit and sample date |
| `--evidence-counterpart-context` | ink | Byline and “Simulated [role]” on the observation |

**People and commitments**

| Property | Role | Mark and label |
|---|---|---|
| `--people-private-draft` | paused-reading | Unsent sheet and “Private draft” |
| `--people-sent` | time-committed | Outbound arrow and send time |
| `--people-delivered-to-recipient` | confirmed-evidence | Inbound arrow and actual audience/time |
| `--people-delegated` | promise-active | Bent handoff arrow, named liaison and origin |
| `--people-pending-acknowledgement` | lag-pending | Open signature line and “Awaiting [person]” |
| `--people-acknowledged-owner` | confirmed-evidence | Signed line with owner and acknowledgement time |
| `--people-due-later` | promise-active | Pennant, due time and incident time remaining |
| `--people-due-now-inclusive` | promise-active | Double due tick and “Due now · can still send” |
| `--people-overdue` | promise-missed | Past-due tick and first recorded miss |
| `--people-kept-promise` | nominal | Checked pennant and linked timely delivery |
| `--people-broken-promise` | promise-missed | Broken pennant with recipient, promise and time |
| `--people-correction-linked` | confirmed-evidence | Backlink to original assertion and correction time |
| `--people-renegotiated` | promise-active | Paired old/new due ticks with respective scope and owner |
| `--people-repaired` | confirmed-evidence | Linked replacement delivery with earlier miss still visible |
| `--people-unassigned` | open-unknown | Empty owner field and “Unassigned” |
| `--people-unscheduled` | open-unknown | Empty due field and “Unscheduled” |
| `--people-verified-close` | nominal | Checked end and scoped closure proof |
| `--people-responsible-handoff` | promise-active | Handoff arrow and acknowledged owner/check/contact |

**Verification and grade**

| Property | Role | Mark and label |
|---|---|---|
| `--grade-cause-confirmed` | confirmed-evidence | Linked proof and “Cause confirmed” |
| `--grade-cause-suspected` | unverified-lead | Open diamond and “Suspected” with next check |
| `--grade-cause-unknown` | open-unknown | Open ring and “Cause still unknown” with next check |
| `--grade-partial-link` | unverified-lead | One joined link and “Only this link is supported” |
| `--grade-missing-proof` | open-unknown | Open bracket and missing observation or authority |
| `--grade-met` | nominal | Tick and “Met” with earned/possible |
| `--grade-partly-met` | degraded | Half mark and “Partly met” only where authored |
| `--grade-unmet` | critical | Cross and “Unmet” with criterion reason |
| `--grade-not-assessed` | retired-readonly | Em dash and “Not assessed” with absent opportunity |
| `--grade-restored-with-ttr` | nominal | Service proof mark, “Restored” and elapsed TTR |
| `--grade-not-restored` | open-unknown | Open end and “Not restored” with outstanding work |
| `--grade-no-ttr` | open-unknown | Em dash beside the explicit no-restoration reason |
| `--grade-no-delivered-update` | open-unknown | Open envelope and “No delivered update” |
| `--grade-open-work` | open-unknown | Open line, owner/check/contact or explicit missing values |

**Branch and comparison**

| Property | Role | Mark and label |
|---|---|---|
| `--branch-original` | ink | Root square and “Original” |
| `--branch-active-branch` | fork-active | Filled junction, double rail and “Playing [branch]” |
| `--branch-inspected-boundary` | ink | Hollow ring with “Inspecting [kind, sequence, time]” |
| `--branch-predecision` | fork-active | Open left bracket and “Before decision n” |
| `--branch-tick-cursor` | ink | Short cross tick, sequence/phase and elapsed time |
| `--branch-endpoint` | ink | End cap and “Endpoint · includes [last input]” |
| `--branch-forked-branch` | fork-active | Offset child lane with child name, parent and boundary |
| `--branch-returned-copy` | fork-active | Returning elbow and “Returned by [supplied label]” |
| `--branch-detached-history` | retired-readonly | Separate rail and “Detached history” |
| `--branch-common-prefix` | ink | Shared solid stem to last common boundary |
| `--branch-divergence` | fork-active | Split junction and first unequal input or consumed wait |
| `--branch-no-changed-signal` | open-unknown | Level pair and “No different signal yet” |
| `--branch-uncovered-interval` | retired-readonly | Hatched tail with uncovered endpoints |
| `--branch-preparing-history` | lag-pending | Unfilled index mark and “Preparing history” |
| `--branch-ready-to-play` | fork-active | Solid input handle and available lawful action |
| `--branch-sealed` | retired-readonly | Closed fold and “Comparison sealed” |
| `--branch-revealed` | confirmed-evidence | Open fold and “Comparison revealed” after recorded exposure |
| `--branch-read-only-summary` | retired-readonly | Page mark and “Sender’s summary” with provenance |
| `--branch-retired-edition` | retired-readonly | Lock and “Read-only postmortem · edition retired” |
| `--branch-fresh-start` | fork-active | New root square, “Fresh start” and 0:00 |

**Save, edition and transport**

| Property | Role | Mark and label |
|---|---|---|
| `--save-accepted-in-memory` | in-memory-unsaved | Open tray and “In memory” at accepted head |
| `--save-saving` | in-memory-unsaved | Tray plus ellipsis and “Saving [head]” |
| `--save-saved-on-device` | saved-local | Closed tray check and “Saved on device” |
| `--save-session-only` | in-memory-unsaved | Open tray, “Session only · export before closing” and Export replay |
| `--save-space-warning` | degraded | Low-storage mark and Export before deletion |
| `--save-quota` | degraded | Full tray and failed write with Export replay |
| `--save-interrupted` | degraded | Broken write line and “Save interrupted” |
| `--save-last-intact` | saved-local | Closed tray and last complete branch/time |
| `--save-offline-preparing` | lag-pending | Open box and “Preparing offline edition” |
| `--save-offline-ready` | saved-local | Checked box and “Ready offline · [edition]” |
| `--save-incompatible` | retired-readonly | Mismatch bracket, exact revision required |
| `--save-corrupt` | critical | Broken record and reason plus intact exits |
| `--save-matching-file-needed` | open-unknown | Open file and “Import matching file/edition” |
| `--save-missing-or-expired` | open-unknown | Open record and “Link missing or expired” |
| `--save-access-denied` | retired-readonly | Closed lock, named capability and local exit |
| `--save-service-unconfigured` | retired-readonly | Plug outline and “[Capability] unconfigured” |
| `--save-service-offline` | degraded | Disconnected plug and “[Capability] offline” when known |
| `--save-service-unavailable` | degraded | Interrupted plug and “[Capability] unavailable” |
| `--save-service-known-paused` | paused-reading | Pause mark and “[Capability] paused” only on explicit report |
| `--save-pending` | lag-pending | Hourglass with actual requested operation |
| `--save-limit-reached` | degraded | Stop tick and next retry eligibility |
| `--save-retry-eligible` | ink | Manual Retry button beside last failure |
| `--save-published-with-expiry` | confirmed-evidence | Link mark, “Published” and actual expiry date |
| `--save-inline-ready` | confirmed-evidence | Link mark and “Copy inline link” |
| `--save-file-ready` | confirmed-evidence | File mark, kind and download action |

**Practice and community**

| Property | Role | Mark and label |
|---|---|---|
| `--practice-daily-first-attempt` | ink | Calendar and pinned UTC date, seat and first attempt |
| `--practice-resumed-original` | ink | Return arrow and “Resume first attempt” |
| `--practice-practice-only` | ink | Practice label with seed and new branch |
| `--practice-solution-exposed` | degraded | Open fold and exposure consequence |
| `--practice-unreviewed` | open-unknown | Open review line and “Unreviewed · private” |
| `--practice-reviewed` | confirmed-evidence | Checked review line and reviewed revision |
| `--practice-submission-preview` | armed-step-2 | Bracket and actual public cohort/replay preview |
| `--practice-opted-in` | confirmed-evidence | Consent check and chosen submission |
| `--practice-verifying` | lag-pending | Open verification stage with local comparison available |
| `--practice-verified` | confirmed-evidence | Signed replay and named verified metric |
| `--practice-already-submitted` | confirmed-evidence | One receipt reference and “Already submitted” |
| `--practice-ineligible` | retired-readonly | Bar and specific eligibility reason |
| `--practice-insufficient-metric-sample` | open-unknown | Count, 30 minimum, and local comparison |
| `--practice-comparable` | confirmed-evidence | Paired rows with cohort/window/metric and sample size |
| `--practice-community-unavailable` | degraded | Disconnected mark and “Compare my branches” |
| `--practice-rank-earned` | confirmed-evidence | Plain private rank title and earned condition |
| `--practice-rank-condition-open` | open-unknown | Open criterion and remaining distinct reviewed seed count |

**Maker and admission**

| Property | Role | Mark and label |
|---|---|---|
| `--maker-no-key` | open-unknown | Empty masked input and destination before entry |
| `--maker-destination-reviewed` | armed-step-2 | Review bracket, actual origin and selected model |
| `--maker-generating` | lag-pending | Outbound arrow, provider name and Cancel |
| `--maker-checking-local-stage` | lag-pending | Local step name and last completed condition |
| `--maker-invalid-credential` | critical | Key with cross and re-enter action |
| `--maker-allowance-exhausted` | degraded | Stop tick, provider allowance and manual retry when eligible |
| `--maker-provider-blocked-or-unreachable` | degraded | Interrupted line and ambiguous transport/browser reason |
| `--maker-timed-out` | degraded | End tick, “Provider request timed out” and Retry |
| `--maker-failed-condition` | critical | Cross, path, seed and observed failed condition |
| `--maker-budget-inconclusive` | open-unknown | Open stop and “Playability could not be verified” |
| `--maker-admitted-exact-instance` | confirmed-evidence | Signed receipt, exact seed/revisions and Play locally |
| `--maker-private-unranked` | retired-readonly | Private lock and “Private · unranked” |
| `--maker-authorship-confirmed` | confirmed-evidence | Signed notice and confirmed author |
| `--maker-export-ready` | confirmed-evidence | File mark and Export scenario/pack |

### Typography, files and stable first paint

**Source Sans 3** carries speech, controls, headlines and findings. Its open counters keep a two-line utterance readable at 16px. **IBM Plex Mono** carries commands, literal identifiers, signed deltas, clocks and aligned quantities. Restrict mono to strings a player reads character by character or compares down a column. Use upright faces. Plex Mono regular is the only mono weight in the build. Emphasize a quantity with size or an adjacent semibold sans label.

| Role | Face / weight | CSS size / line height at 16px root | Tracking and use |
|---|---|---|---|
| Entry symptom | Source Sans 3 650 | 48/52 desktop, 36/40 below 768 | −0.025em, max 23ch, left aligned |
| Outcome / focal count | Source Sans 3 650 / Plex Mono 400 for a count | 36/40, 28/32 compact | −0.018em for words, normal for numbers |
| Screen heading | Source Sans 3 650 | 28/32 | −0.012em, wrap without ellipsis |
| Section / recipient | Source Sans 3 600 | 20/24 | −0.008em |
| Reading / field / log expansion | Source Sans 3 400, emphasis 600 | 16/24 | Normal, 45–72ch prose, 65ch target |
| Controls / row heading | Source Sans 3 600 | 14/20, 16/24 for touch text inputs | Normal, sentence case |
| Provenance / axis label | Source Sans 3 500 | 13/18 | +0.01em, visible units and scope |
| Numeric cells / clock / command | Plex Mono 400 | 14/20 for rows, 16/24 for entry, 24/28 HUD clock | Normal, right-align equal units |
| Compact log / tick text | Plex Mono 400 | 13/20 | Normal, expansion to 16/24 |

Use rem-based sizes and unitless line heights (e.g. 1rem and 1.5), including equivalent rem values for composite roles. Never set the root to a fixed pixel size. Set `font-optical-sizing: auto` where supported. The pinned sans has a weight axis and the mono is static. The size-specific weights, tracking and line heights above supply the optical decisions. Do not request an imaginary `opsz` axis. Enable `font-variant-numeric: lining-nums tabular-nums` on **all** time, UTC, queue, rate, delta, currency, score and due-time fields including sans controls. Keep units in a separate aligned cell or adjacent nonbreaking token. Use a real minus sign for decreases, + for positive deltas and an explicit 0 for a measured zero. Align decimals by formatting comparable values at equal precision. Use literal glyphs, disable programming ligatures in identifiers and commands, and allow full value selection/copy.

| Unmodified upstream web file | Immutable source, size and SHA-256 for build verification |
|---|---|
| Source Sans 3 VF upright, weight 200–900, release 3.052R | 170,188 bytes · `5f16566f7a40d39b339ad26be151fa5a1ab1f0c2574c7a2e619765584a1acbd8`. [Adobe WOFF2](https://github.com/adobe-fonts/source-sans/blob/ed1808970eb3c7301c9a523bee26473ba0bb62fa/WOFF2/VF/SourceSans3VF-Upright.ttf.woff2) |
| IBM Plex Mono Regular, weight 400 | 49,248 bytes · `ba204497f16b6d334cee9d1e963a831b73e3a56e1d6300a8489d18df7214b350`. [IBM WOFF2](https://github.com/IBM/plex/blob/2e90fe366fdc27c12682db13e5aa20ded3d90908/packages/plex-mono/fonts/complete/woff2/IBMPlexMono-Regular.woff2) |

Both use SIL Open Font License 1.1. Copy upstream copyright and license notices into the distribution and portable edition credits, separate from the original scenario/code MIT notices. The two files total **219,436 bytes**. Budget font transfer separately from entry JS. Serve content-hashed URLs relative to Vite’s project base. Preload the sans on entry and the mono on a direct cockpit route using the exact same-origin URL, `as="font"`, `type="font/woff2"` and matching `crossorigin` mode. Prepare both assets in the integrity-checked offline cache. Embed both as WOFF2 data in the downloadable single HTML and standalone report/card where fonts are needed. No remote font CSS, API, CDN, analytics or license-server request. [Adobe license](https://github.com/adobe-fonts/source-sans/blob/release/LICENSE.md) · [IBM license and redistribution](https://github.com/IBM/plex)

| Face binding | size-adjust | ascent-override | descent-override | line-gap-override |
|---|---:|---:|---:|---:|
| Source Sans 3 primary | 100% | 100% | 32.6% | 0% |
| BranchLab Arial · `local("Arial")`, regular and bold matches | 92% | 108.69565% | 35.43478% | 0% |
| IBM Plex Mono primary | 100% | 102.5% | 27.5% | 0% |
| BranchLab Courier · `local("Courier New")` regular | 100% | 102.5% | 27.5% | 0% |

The primary metrics use a 1,000-unit em. The adjusted sans fallback has the same effective vertical metrics after multiplication by 0.92. Apply overrides to the `@font-face` descriptors. Define one normal sans fallback for weights 200–549 from `local("Arial"), local("ArialMT")` and a second for 550–900 from `local("Arial Bold"), local("Arial-BoldMT")`, both with the BranchLab Arial metrics above. Bind the mono fallback to `local("Courier New"), local("CourierNewPSMT")` at 400. Set `font-synthesis:none` for the instrument and use the fallback stack for any missing glyph. Use `font-display: optional` on each downloadable face, immediate metric-adjusted local fallback, explicit line heights, stable number tracks, and no late script-triggered family swap. If the target face misses first layout, keep the rendered fallback for that visit. Use natural wrapping on first paint, including when Arial/Courier are unavailable. Metrics align baselines, while the no-late-swap rule protects differing word widths. Match real controls at rest, in slow/blocked-font conditions and with the portable file. Require **zero observed font-attributable layout shift** after first visible text, including header position and chip hit rectangles. Export waits for embedded faces to resolve or lays out once with the measured fallback before capture. [Chrome font metrics](https://developer.chrome.com/blog/font-fallbacks) · [Preload and optional fonts](https://web.dev/articles/preload-optional-fonts)

### Spatial rhythm, pane behavior and text economy

Use 4px increments for local alignment, 8px between related items, 12px from an icon to a field label, 16px between label groups, 24px between different questions, 32–48px around a major outcome. The 1–3px values belong to drawing and focus. At desktop, global header min-height 56px, run-context strip min-height 48px, pane heading min-height 44px, compact measured row min-height 32px, interactive row min-height 44px. All expand with content. Horizontal desktop padding is 24px, gap 16px. At 1024 use 20/16px. Below 768 use 16/12px. Keep adjacent actions at least 8px apart. Cockpit, fork and touch actions have ≥44×44px hit areas, including toolbar chips. Other desktop controls have ≥24×24px or a full-row hit area. A small drawn symbol never defines its own hitbox.

Wide workbenches may use independently scrolling evidence/history and work panes under a common header. Each has a visible name, keyboard entry/exit, `min-inline-size:0` and `min-block-size:0`, an internal scroll owner and a stable scrollbar gutter. Apply `scroll-padding` for the actual sticky header height. A long pane never pushes a peer’s commit control off its own scroll path. Use one document scroller below 768px, when height is below 640px, or when zoom/keyboard leaves insufficient work height. No nested transcript scroller inside the single-column work area. Keep its reading anchor by event ID plus offset across reflow. Preserve current draft, selected row, control focus and branch cursor. Keep captured UTC, elapsed simulation time and Daily UTC date named wherever confusion is possible.

Do not repeat a screen heading above an identically named pane. A number without its denominator, an unknown without its scope or a dispatch without its audience needs more text. A repeated “Overview”, “Insights” or “Status” needs less. In dense contexts start by deleting the duplicate words, then shorten the line or move detail to the source record. Never shrink the type to reclaim a row.

<a id="motion"></a>

## 3. Motion architecture and the twenty principles

### Stack decision

**Use native HTML inside React 19.2.0, CSS transitions for reversible button feedback and the Web Animations API (WAAPI) for a few disposable signature marks.** Keep the runtime motion and UI-library dependency increment at **0 bytes**. Keyframes, styles and the small playback code still count toward the product budgets. React owns the SVG. `d3-scale` 4.0.2 and `d3-shape` 3.2.0 compute geometry. Use the edition’s immutable, monotonic seat snapshots with per-pane `useSyncExternalStore` subscriptions. Publish a correct, interactive new projection before optional visual work. Geometry marks and the corresponding table/list use the same ordered records.

| Candidate | What it would buy here | Decision and cost boundary |
|---|---|---|
| CSS + WAAPI | A native pressed state, cancellation, a few coordinated transforms and opacity on a separate overlay | Selected. Static CSS and DOM are always sufficient. Feature-detect `Element.animate`. A missing API gives the final pose immediately. |
| Motion for React | Declarative layout interpolation, shared-element presence and springs | The official guide reports about 3.3 kB for mini `useAnimate`, 23 kB for hybrid, 43 kB for the full motion component and just over 5 kB initially with LazyMotion before features load. These are upstream examples. BranchLab uses fixed lanes and no gesture physics. Exclude from the runtime. [Official size guide](https://motion.dev/docs/react-reduce-bundle-size) |
| GSAP | A timeline, orchestration and optional plugins | Four short, bounded sequences fit native keyframes. A separate scheduler, core and plugins would add code and a second authority over painting. No GSAP import or ScrollTrigger. [GSAP installation](https://gsap.com/docs/v3/Installation/) |
| Oil Motion | Authored image/frame/video assets for continuous media | No asset sequence can express arbitrary measured branches or an unknown sample honestly. It is an authoring workflow and has no runtime role here. [Oil Motion](https://github.com/oil-oil/oil-motion/blob/main/README.en.md) |
| Native / React primitives, Base UI, styled suites | Native form and focus semantics. Headless libraries can supply demanding composites. Styled suites also set visual policy. | Select native links, buttons, inputs, selects, textarea, fieldset, details, table and, only for genuine destructive loss or explicit publication when necessary, native dialog. Use the APG editable combobox, single-tab-stop toolbar and tree keyboard contracts in §4. Keep the chronological native list fully capable. No suite, icon font, global animation provider, or second SVG renderer. Recheck native composite behavior with keyboard and screen reader at release. [Emil’s selection method](https://github.com/emilkowalski/skills/blob/main/skills/pick-ui-library/SKILL.md) · [APG patterns](https://www.w3.org/WAI/ARIA/apg/patterns/) |

**Frame ownership.** The worker computes facts and branch state. Correct input eligibility and fork identity take the direct update path. Coalesce lower-priority chart and transcript paint at the next animation frame. Ignore older projection revisions. A missing delta asks for a full authorized projection. Never reveal out-of-order data to fill a blank. Separate input-start, acknowledged, projection-applied, usable and decorative-finished marks. Only the first four concern responsiveness. No timer, promise resolved by animation end, layout tween, start delay, smooth scroll or blocking exit sits in the input path.

### Principle #20 frequency register

| Zone and Run 6A frequency | Families sharing the rule | Default budget |
|---|---|---|
| A · T1 · 10–50 times per run | All reading, focus, scroll, menus, paging, search, citations, terminal edit/history/completion/chips, paid probes and routine receipts, repeat samples, explicit wait/stop, logs, clock, tick/delta/unread/save updates, pin/unpin, six composer groups, clause order, verification editing, browse a node/list/earlier boundary | 0ms. Update glyph, value, label and focus in place. No fades on results, press animation on chips or movable focus rings. One stable scroll anchor. |
| B · T2 · 2–5 times per run | Stage/edit/cancel/issue mitigation, share sample/arrange watch, review/send/request report/authorize liaison, due/keep/miss/repair, paid verification, choose A/B, graph↔list, rename/revisit, every ready fork, subsequent diff groups, file/import/export/retry/save conflict, leave guard, Maker key/draft/cancel/retry/check failures | Instant authoritative state. Optional single tactile answer for intentional pointer activation or a newly delivered consequential receipt. No sequence for repeated inspection. |
| C · T3 · about once per relevant run | Landing/direct entry/resume/practice/Daily/other-seat entry, opening verification, submit diagnosis/finish, first debrief/diff/rank, explicit sharing/return/reveal/publish/copy/portable export/benchmark participation, Maker entry/generation/admission/exits | Default instant. Only the named signature contexts below get a sequence. First visual explanation of a fork or a confirmed change of limiting resource can use a C treatment. Triggering an actual fork stays B, moving among nodes stays A. |

Frequency applies to the intent across keyboard, pointer, touch and accessible equivalents. Counts describe exposure rather than limits. T1 receipt **arrival** stays quiet. B may mark the consequence of an explicit deliberate change or delivery. Merely reopening its receipt is T1. Repeatedly reopening a signature surface is also quiet. Put the “already shown” flag in presentation state scoped to visit/branch and never in the replay journal.

### Choreography register

All distances refer to CSS pixels at a 16px root. Every required fact, control, target and focus ring is at full opacity at its final position on the first usable render. Where the table names opacity or movement, animate an inert, clipped overlay, a connector mark or a button’s inner plate. Do not transform an input’s hitbox or a body of text that is being read. Overlays are `aria-hidden`, `pointer-events:none` and contain no inaccessible future text. These properties are *eligible* for compositing. Confirm actual behavior in a trace. No blur, stroke-dashoffset drawing, SVG-path morphing, width/height/top animation, blanket `will-change` or forced synchronous layout. [Chrome animation guide](https://web.dev/articles/animations-guide)

| Intent and purpose | Tool → properties → curve and duration | Interrupt / exit | Reduced motion and keyboard |
|---|---|---|---|
| A · every cockpit action and chart arrival | Native DOM/SVG replace and CSS instantaneous states, 0px, 0ms. Read/edit never dispatches a simulation input. | Second input immediately applies to current head. Preserve text/caret, log anchor and visible focus. | Identical. Clocks/stream do not speak per tick. |
| B · pressing a deliberate Apply/Send feels engaged | CSS on the separate inner action plate only. On pointerdown `translateY(0→1px)`, `--ease-down` 60ms. Release/leave returns 1→0px with `--ease-arrive` 60ms. Darken solid fill instantly. | Native click, not pointerdown, commits. Cancel press if dragged off, Escape, pointercancel or disabled. Reversal starts at the current computed pose. | Static darker plate, focus and named button. Keyboard commits on the single native activation with no press travel. |
| B · arm the exact action and identify the irreversible boundary | Bracket and text exist immediately. CSS on a duplicate bracket accent from `translateX(-3px)` to 0, opacity .55→0, ease-arrive 100ms. Named confirm and Cancel already usable. | Edits, scope changes, new head or Escape invalidate the preview synchronously. Destroy the old accent, preserve field values. | Bracket, named confirmation and preview stay static. |
| B · a meaningful dispatch, effective change or engineering receipt lands | New dated record and state icon appear in place. WAAPI on a short margin tick only, `scaleY(.55→1)` and opacity .9→0 over 120ms ease-arrive, origin center. | One per accepted identity. New arrival replaces the old mark, duplicate receipt links to its existing row. No animation on the whole incoming list. | Dated status, issue/delivery times, single polite summary. No motion required. |
| C · first landing / entry locates the action beside the sample | Show entire page at t=0. One 32px alignment rule beside the hook, `scaleX(.25→1)`, left origin, 200ms ease-arrive. No cascade of headings or controls. | Any focus, click, navigation or re-entry settles immediately. No exit. | Full rule and both seat links visible at t=0. |
| C depiction / B action · first fork or rewind explains old prefix → new head | On activation switch legal input to the indexed child immediately. On a later paint, if both endpoints are visible, use WAAPI on a 24×16px duplicate connector in the selected-boundary row. Within that glyph the marker travels from the common stem (4,4) at 0%, past the elbow (10,4) at 55%, to the child side (16,8) at 100% over 180ms ease-shift. The graph keeps its true lane geometry. Mirror and reverse local direction for inspecting a prior boundary. Both real nodes/labels already present. | Cancel on next input, scroll, resize, second fork, unseen endpoint or route exit. No full-graph re-layout, zoom, auto-pan, motion-induced focus or historical replay to draw this. Browsing remains instant. | Static common stem, names and before/tick/endpoint text, correct child input and focus. |
| C depiction · first evidenced topology bottleneck shift | Install the new sampled map instantly. Crossfade only two pre-positioned contour accents over old/new nodes (old 1→0, new 0→1), 160ms ease-shift. Offset their starts by 20ms inside that total. Node labels, values, boundary hatch and stamps stay still. | Only on an authorized, demonstrable change in the resource reading. On repeat sample, navigation or a newer projection, cancel and show current contour. | Current hatch, old/new dated rows and ordered path convey the same change. |
| C · first diff / card reveal shows how a decision travelled into the report | Ready comparison shows both columns and first changed signal immediately. Use the fork mark once if it was not already shown. For card preview only, WAAPI one inert page-edge overlay `translateY(6→0px)`/opacity .65→0, 220ms ease-arrive. At 120ms a second 16px edge accent may settle over the remaining 100ms. No staggered score reveal. | Download, return, copy and fork work during frame one. One-shot per opening intent. Exit and export capture the clean final frame instantly. | Same card/report, headings and source order from t=0. |
| Other T2/T3 events including rank, consent, error and local validation | Static named stages and end-state markers, 0ms. Prepared import or validation shows actual completed stage with a stationary progress mark. | Acknowledge within <400ms, expose Cancel or local exit during long work. | Same status, focus and completion order. |

For WAAPI store at most one handle per affected mark. On interruption cancel the handle, remove its inert overlay, keep authoritative final styling, and release any temporary compositor layer. Finish/error handlers may clean up a mark only. Match media at start **and while playing**. Switching to reduced motion cancels all handles in that turn. With reduced motion suppress CSS transitions, animations and smooth scrolling. Disable optional motion for print, capture, forced colors and immediately repeated intent. There are no springs, overshoot, loops, delayed exits or ease-in entrances in this system. [Emil’s motion process](https://github.com/emilkowalski/skills/blob/main/skills/animate/SKILL.md) · [Removal review](https://github.com/emilkowalski/skills/blob/main/skills/remove-animations/SKILL.md)

### Twenty-principle enforcement matrix

Read each row across the three frequencies. Static application or deliberate removal is a design decision too. The choreography register fixes the executable recipe for each named move. The traditional twelve are adapted from character animation to an instrument operated under pressure. [Principles of traditional animation applied to 3D computer animation](https://www.cs.utexas.edu/~fussell/courses/cs384g-fall2011/projects/animator/lasseter.pdf)

| Principle | A · often | B · deliberate | C · rare / test |
|---|---|---|---|
| **#1 Squash and stretch** | Keep type, chips, curves and numbers rigid. | 1px press depression only. | A short rule changes length. Data and hitboxes retain dimensions at every pose. |
| **#2 Anticipation** | Put target and +30s beside the probe before activation. | Arm with exact cost, recipient or scope and separate confirm. | Show the selected parent and exposed-future consequence before deliberate fork/reveal. |
| **#3 Staging** | One customer symptom, evidence view, task and expanded alert at entry. | Align review, named commit and resulting receipt. | Stage the first divergence before its downstream costs. Use the S1–S7 focal anchors. |
| **#4 Straight ahead and pose to pose** | Render discrete facts at their actual times. | Accepted → pending → effective are real dated poses. | Predefine parent, elbow, child or old/new contours. Interrupted playback lands on the lawful end state. |
| **#5 Follow-through and overlapping action** | None on routine arrivals. | Up to 120ms follow-through on a separate receipt tick. | Topology contours overlap by design. One card-edge accent completes inside 220ms. |
| **#6 Slow in and slow out** | Instant focus and editing. | Fast initial response on release/arm, 60/100ms. | Ease-out entrances, ease-in-out only between two already-visible states. |
| **#7 Arcs** | Keep telemetry literal and selection stationary. | No arc on a confirm button. | Use a 2px-radius elbow at the common branch junction. Keep it inside the connector and use straight geometry for time/value. |
| **#8 Secondary action** | Unread count and save status update quietly. | A small tick supports a receipt while the operator keeps editing. | The secondary contour/page-edge mark has no independent information or blocking behavior. |
| **#9 Timing** | 0ms motion for 10–50 repetitions. Simulation holds during human reading. | 60–120ms feedback. Issue time and earliest effect printed separately. | 160–220ms decorative maximum. Playable fork <16ms, useful feedback <400ms. |
| **#10 Exaggeration** | Give a harmful numerator more type weight. | Intensify the bracket and name the target. | Increase contrast or line weight at one divergence. Never magnify a plotted delta or change its axis. |
| **#11 Solid drawing** | Same baseline, substrate, stroke and stable silhouettes. | A pressed plate moves one physical step inward. | One sheet, shallow float and consistent origin make parent/child and final export legible without shadows. |
| **#12 Appeal** | Clear language, aligned numbers and a responsive working terminal. | A receipt answers who did what, when and to whom. | A quiet report with attributed costs gives a colleague something worth reading. No decorative celebration. |
| **#13 Fitts’s Law** | Chips beside the terminal, steady under incoming logs. | Apply is beside preview and Send beside the intended recipients. | Fork sits beside the selected boundary across all layouts. |
| **#14 Bigger hit areas** | Labeled 44px cockpit targets. | Separate 44px commit and cancel hitboxes with 8px gaps. | 44px fork/phone rows and ≥24px other discrete desktop targets. |
| **#15 Hick’s Law** | Three entry probes or one pin, up to four contextual choices. | One expanded editor/decision and one named commit. | One primary next action on shared/retired entry. |
| **#16 Miller’s Law** | Chunk by question, ≤6 top-level groups. | Keep cost, scope and effects in one review. | Four independent score rows. Page groups in a diff. |
| **#17 Doherty threshold** | Local acknowledgment <400ms for the normal entry point. | Correct legal fork input <16ms, even at same-time/busy handles. | Cold indexing, real receipt and animation finish have separate measurements. |
| **#18 Postel’s Law** | Accept harmless case/spacing. Corrections fill before issue. | Validate canonical IDs, expected head and exact arguments. | Bounded import by content and validated ancestry before attach. |
| **#19 Jakob’s Law** | Familiar history, disclosure and chronological records. | Native form review and focus return. | Git-like parent/child tree with explicit plain-language boundary and equivalent list. |
| **#20 Frequency of use** | Remove animation first. Repeat fifty actions without visual pursuit. | Distinguish an intentional commit from a routine read. | Keep only a few teachable relations and cancel on the next intent. |

<a id="components"></a>

## 4. Visual component and micro-interaction blueprint

### Component state contract

Use one real focus target per action and a separate target for any different action in the same row. Use links to navigate and buttons to perform actions. A selected row has a left tick and `aria-selected` only where its widget role supports it. A playing branch has a double rail and explicit Playing label. Keyboard focus is the outer ring. The comparison baseline has an A heading. All four may occupy different rows. For a pure display, hover/active/focus states belong to its named inspect/action control. A noninteractive mark stays out of the tab order.

**Interaction matrix.** Each row below combines with the next matrix. Together they specify default, hover, focus-visible, active, armed-step-2, disabled, loading, degraded and error for each component. Hover is optional enhancement for a fine pointer, with no hover-only information. “Ring” means §2’s 3px ring plus 2px offset. Labels and glyphs keep contrast through every state.

| Component | Default | Hover | Focus-visible | Active/selection | Armed-step-2 |
|---|---|---|---|---|---|
| HUD / clock | Double bar, elapsed time and active branch | Underline View receipt | Ring around receipt/Wait button | Highlight accepted before→after pair | Wait shows cost and known due boundary. Free reading has no arm |
| Telemetry | Named measure, last sample and value | Locally emphasize nearest observed point | Ring on View data / selected sample row | Direct marker on selected timestamp | Inspect only |
| Service topology | Stable paths and dated node outlines | Increase inspected edge weight by 1px | Ring on path/list control | Bracket both selected endpoints | Only an explicit mitigation can arm in its own deck |
| Terminal / command chips | Editable field, target and per-probe cost | Underline chip verb | Input ring or one roving toolbar item | Exact probe issues once. Suggestion fills | A change opens its own review with Apply |
| Apply / Send control | Staged verb or Review dispatch | Darken available inner plate | Ring follows the particular button | Actual deliberate activation produces one receipt | Bracket + target + cost + distinct named confirmation |
| Frontier / pin | Three labeled knowledge groups | Underline source or pin action | Ring on exact citation or group | Pin mark, scoped attribution stays visible | Pin changes draft only |
| Interrupt stream | Speaker, source, time and audience | Underline Open message | Ring on chronological row / unread button | Inspect record at stable anchor | No arm for reading |
| Promise countdown | Pennant, recipient and due time | Underline linked promise | Ring on promise details | Select obligation or prior delivery | Only a reviewed new dispatch can create an obligation |
| Structured composer | One expanded fieldset and live draft | Underline picker choice | Ring on label-associated field | Native selection updates draft | Current preview names final recipients and Send |
| Incident verification | Note, evidence and next check | Underline source / eligible check | Ring on field or distinct Submit/Finish | Choose reference in place | Review diagnosis, then separate free Submit and Finish inputs |
| Four-axis scorecard | Four aligned rows | Underline reason | Ring on reason link | Expand one reason with cited boundary | Read-only evaluation |
| Branch tree / chronological list | Playing rail and inspected boundary | Highlight one row without switching | Roving tree ring or list action ring | Enter inspects, Fork explicitly creates new branch | No extra step for ready Fork. Exposure guard when applicable |
| Aligned diff | A baseline, B comparison, aligned units | Underline source signal | Ring on metric page/chooser | Choose A/B and page in place | Review exposure before reading a sealed alternate future |
| Postmortem card | Safe summary and separate preview/export | Underline preview/download | Ring on actual export action | Show final canvas, keep artifact selectable | Offline export direct. Publishing has its own consent |
| Persistence / optional service / retired | Labeled local durability, feature status or reader banner | Underline relevant retry/import/export | Ring on legal recovery action | Operate on specifically named branch/service | Review actual destructive loss or deliberate hosted publish |
| Maker / privacy / local gate | Destination before key entry, empty local steps | Underline origin details or control label | Ring on field or Generate | Review topic, destination, format and model | Explicit Generate from review makes one request |

| Component | Disabled / reason | Loading / busy | Degraded | Error and recovery |
|---|---|---|---|---|
| HUD / clock | Horizon or compulsory work explains legal next action | Last valid branch/time and named operation | Session-only header with export | Stale head shows last accepted clock and Reload/Fork |
| Telemetry | Unavailable check names required authority | Last dated sample or “Reading samples” | Stale gap and refresh cost | Projection gap requests refresh, retain last valid row |
| Topology | Uninspectable edge names missing observation | Stable map skeleton of known path only | Ordered adjacency list works without graphics | Missing resource data says Unknown and offers lawful check |
| Terminal / chips | Prerequisite, busy or beyond horizon beside control | “Acquiring [probe]” plus paid interval | Local operation with cached observations dated | Parser/authority errors retain text, example and 0s when rejected |
| Apply / Send | Missing target, field, authority or invalidated preview | Reflect one request identity, retain stage/Cancel where lawful | Local commit and independent unsaved notice | Duplicate reuses receipt. Stale proposal survives for Reload/Fork |
| Frontier / pin | Unread/unreceived evidence has no cite action | Show last authorized frontier and acquisition stage | Historical receipt remains dated | Invalid ref keeps draft and links to eligible facts |
| Interrupt stream | No more arrivals gives a plain end-of-history row | Named “Reading history” at requested page | Local ordered history stays readable | Refresh missing revision at same anchor |
| Promise countdown | No personal promise shows actual required contact cycle | Pending owner/delivery named | Unknown owner/contact explicit | Miss links original to correction and replacement |
| Composer | Missing/malformed fields disable final Send with reasons | Sending and actual delivery separately named | Local draft intact with save/export scope | Inline field error and summary. Edit then review again |
| Verification | Invalid ref or expired paid check explains what is available | “Opening decision evidence” | Unknown with next check, free finish at horizon | Unsupported admissible diagnosis gets its real verdict, malformed field stays editable |
| Scorecard | Absent authority gives Not assessed with reason | Named assessment horizon and loading stage | Local grades or inert supplied summary | Missing reason is a data fault. No inferred grade |
| Branch tree / list | Earlier/cold or terminal selection explains legal controls | “Preparing history” until exact index ready | List fully usable, failed durability offers export | Incompatible/missing ancestry opens detached view |
| Diff | No comparable pair offers first fork | “Checking ancestry” separately from graph paint | Show each full endpoint and uncovered tail | Suppress causal delta for incompatible roots/editions |
| Card | No earned outcome/created link names missing field or companion replay | “Preparing card” only during real export | Offline standalone card and full report | Preserve run. Report local failure and retry/export replay |
| Save / service / retired | Retry after stated time, retired run read-only | Accepted-in-memory vs saving vs optional request pending | Label known condition and immediate local action | First failed write → Export replay. Invalid capsule → import and both seats |
| Maker | No key/topic, invalid outgoing input, or Play disabled before pass | Generating at provider vs local named proof stage | Built-in seed and admitted local import | 401/403, 429, transport/timeout, failed condition or inconclusive each gets its own recovery |

### Incident HUD and logical clock · S2/S3, retained in S4/S5

Use a 56px-min global header followed by a 48px-min run strip. The left identity line names incident, seat, seed, edition and, for Daily, its mode and date. Next line names Playing [branch], origin and most recent boundary. Middle cell holds the time gutter and pause glyph, right cell local durability. On narrow screens wrap into identity → clock/due → durability as a unit. Keep a free-standing first-save-failure action visible. Scope a due item to its recipient. It can share the clock row in TalkTrack.

At rest show **“0:00 incident time · holds while you read.”** Typing, drafting, pinning delivered evidence, reading a prior receipt, expanding a pane and inspecting a node consume **0s**. Do not run a wall-clock interval, animated colon, progress sweep or countdown between inputs. Before issue show **“Acquire next sample · 0:00 → 0:30”** and **+30s** on the control. On accepted receipt show branch, target, issued time, acquisition interval, sample time, unit/scope and the new held clock. Keep the prior capture’s original UTC date/time on historical evidence. An explicit Wait names its tick count/next known boundary, cost and known contact crossed. Stop an interruptible wait only after a completed tick. A compulsory probe or a fork inside it owes the remaining time. At the horizon retain eligible 0s review, diagnosis and finish. Two decision slots are reserved at the 4,096-input bound.

Event order is engine order, including equal-time inputs. Use a persistent polite atomic region for one coalesced consequence per accepted input or same-boundary batch. Clocks, charts and repeated log lines have live updates off. Only a first loss of durability or an immediate blocking failure merits an assertive announcement. Avoid duplicate speech on a field with an associated error. After Back restore the invoker. On explicit fork place focus on its already-usable legal control.

### Telemetry and service topology · S2

**Opening at 1280×800.** The first evidence block spans the task and evidence columns, above the terminal. Within the same alert place two aligned cells on the same sheet. The first leads with **6 of 100 East orders failed**, followed by “Previous 30s · pager · 14:00 UTC”. The second has a 16px spruce check plus **“Health check green”** and the scope “Health endpoint · briefing”. Their headings read “East checkout” and “Readiness endpoint”. A 1px vertical rule and 16px space separate the scopes. Directly below show Support’s attributed spinning Place order report and the primary probe. Keep the whole comparison within a single 1280px viewport and one expanded alert. Below 768px stack the cells within that same block before the first probe. Read harm first in DOM order. The briefing is qualitative, creates no evidence ID and supplies no exact trace, HTTP status or archive time. The paid log probe can reveal `GET /ready 200` at 13:59:54 UTC. A successful probe of that route cannot close the checkout alert. The 6/100 preceding-onset sample never gets added to post-onset cumulative loss.

**Chart anatomy.** A 13/18 source caption identifies measure, scope, unit/denominator, 30-second window where applicable and last sample time. The latest value is 16/24 mono. Put a 72×24px sparkline next to it on wide rows, or a 100%-wide, min-96px-height detail plot on expansion. On mobile prefer the value/table to a squeezed plot. Plot elapsed incident time left to right, linear in ticks, with labeled first/last times and at most three intermediate labels that fit at 13px. On count/volume charts include zero. Percent utilization uses 0–100% or the actual authored domain if values can exceed 100%, labeled explicitly. Equal-unit A/B plots share a domain and horizon. Rates show the denominator and preserve the true thresholds. Use straight segments between observed samples of a continuous measure, steps for discrete changes, gaps for missing windows. A solitary point is a dot with its actual time. No smoothing to manufacture peaks, area fill, dual axes or interpolated values at a cursor.

Draw A as a 2px solid line with round markers and B as a 2px dashed line (6px on, 4px off) with square markers. Reserve a 3px annotated peak/threshold for a measure that needs it. Direct labels, axis ticks, figure caption and a “View data” table make the reading independent of color and hover. Keep ≤240 points per visible series, using equal-width tick buckets and the last point per bucket. Retain full-resolution ordered data in a paged table. Explicit observed zero sits at zero. Unknown is a gap plus text, stale is a dated hollow point with a refresh cost, and loading is a named stage. Keep the chosen sample/time when switching between table and plot.

**Topology.** Fixed lane order follows East edge → checkout → orders pool, with authored optional recommendations and downstream payment impact linked in their actual directions. Show only the present seat’s permitted structure and observed state. Use labeled node rows, min 120×44px where space permits, solid line + arrowhead for a measured flow, dashed for an optional dependency and a bounded striped band for observed pressure. Edge meaning gets a direct relation label. Put quantitative saturation, unit, sample time and current resource by the selected node. A qualitative support report carries its speaker. It does not fill the utilization scale. Compute static orthogonal routes in a viewBox from the verified adjacency and visible lane order, keeping labels parallel to the text baseline. Never run a force simulation under the pointer. A selected edge highlights the corresponding sample and vice versa. “Read affected path” opens ordered source → relation → target, current state and time, with the same actions. If labels cannot fit, show the list first.

**Add-servers stress check.** At the seed 0 pre-scale fork at 1:00, compare at 2:00. Wait versus scale gives 121 versus 146 **raw waiters** and 12 versus 14 **payment timeouts**. On seed 1 the capped FIFO reads 130 on both branches while raw waiters rise from 138 to 163 and payment timeouts from 13 to 16 in the wait-versus-scale comparison. On processor-limited seed 2 the same wait versus scale yields 53 versus 98 **completed originals**. Keep offered, completed, failed and refused originals, retry attempts, raw waiters, queue and timeouts in their own units. Do not label “the bottleneck” from a hidden parameter or teach that scaling always fails. Present the actual paid resource comparison. Show the signature contour only when visible evidence changes. An unchanged node remains still.

**Recovery.** Show accepted → earliest effective → effective revision → draining → actual qualifying windows. If a single worker batch includes both acceptance and first effect, preserve the dated pending interval in history. The reference rollback first takes traffic at 2:00, with two qualifying windows ending 3:30 and 4:00. A valid proof requires two fresh consecutive non-overlapping 30-second windows in the current epoch, positive offers/completions, failures strictly below 2%, resource strictly below 80% and the authored service/integrity conditions. At exactly 2% or 80% the condition fails. Preserve the outstanding queue and old-revision work on a mid-lag fork. Display feature-off, ownership and next check beside an otherwise restored service. A further effective change can invalidate proof. When unresolved show actual open work and absence of TTR.

### Forgiving mini-terminal and command chips · S2

Use a left-aligned 16/24 mono input, visible target label and preview line, full-row control edge, 44px-min height. Use Run 5’s opening hook. “East checkout paged: 6 of the last 100 orders failed. Support sees Place order spinning. Find the limiting resource and show two clean windows.” The alert and its heading can carry portions of this text once. Present exactly `status checkout`, `inspect pressure` and `logs checkout`, each **+30s**. First accessible action name is “Run status checkout · East · +30s”. A literal chip is its own preview and issues in one activation. After first receipt offer ≤4 contextual choices including the current revision filter, with a searchable, paged full catalogue. Select either the investigation or mitigation deck. Reserve the status/cost width on wrap.

Typed and chip entry resolve to the same canonical target/args, cost, expected head, request identity and returned sample. Trim edges, collapse repeated token spaces and normalize ASCII case. Show ≤3 current-catalogue prefix/one-edit matches with the literal result/target/cost. “statuz checkout” can fill “status checkout” after selection. An alias for “add servers” fills a preview for `scale checkout up`. An ambiguous target or revision requires an explicit choice. Reject unsupported text inline, retain buffer, give one supported example and “Time used 0s”. History is local to the seat and preserves the unsent buffer. Mark stale recalled revision explicitly. Reread a received sample for 0s or make a new paid acquisition.

Implement an editable combobox with label, expanded/controls/active-descendant semantics, option list and visible count. Arrows browse suggestions, Enter fills, Escape dismisses, Tab exits. With the popup closed Up/Down browse history. Enter on an exact probe issues, Enter on a change opens the review. Chips in a named toolbar have roving Left/Right, Home/End and Enter/Space. Active input never receives a global Enter action. `logs checkout errors` can isolate the one 503. Preserve all six dated unfiltered lines including the 107-character line and trace IDs. Use wrap/expand and ordinary selection. [APG combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) · [APG toolbar](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/)

### Deliberate arm → confirm · S2/S3

1. **Stage.** Select the action/scope or choose Review dispatch. Build an inline summary tied to current branch, expected head, canonical payload and selected evidence. Preview consumes 0s. Within the same 16px-inset sheet region, show affected population, actor/authority, time cost, known earliest effect/delivery, existing work and any authored side effect. A missing prerequisite links to its lawful check. Only expose known dates.
2. **Confirm.** The second, separately focusable button reads “Apply [change] to [target] · +30s” with the actual authored cost, or “Send to [recipients]” with actual dispatch cost. The amber bracket and one dark, stationary button distinguish armed from committed. Show Edit/Cancel beside it. It has no countdown, hold gesture or arm expiry timer. Selection keeps focus at its origin, announces preview readiness once and places the final button next in the task’s tab sequence. Cancel/Escape returns to the originating control.
3. **Resolve.** A pointer release on the final target or deliberate native Enter/Space issues one request. Ignore key repeat, accidental form submit from a selector, stale review and repeated taps. The request uses one idempotency identity and expected head. A duplicate returns its original receipt. An intervening accepted change or edit disarms the old preview. Keep entered values for review. On stale head show current branch/time and proposed work with Reload or Fork. An intentionally issued wrong turn remains in history, with the eligible operational repair or pre-decision fork. Receipt, effect, follow-up observation and proof have separate labels.

Keep stage and confirm in separate stable hitboxes so a double activation at the first location cannot hit the new confirm. In a narrow layout put the confirm **after** its full preview, both in normal flow. For launch TalkTrack an admissible dispatch costs 0 ticks and can deliver at the same time. Journal Send and Delivered separately. A syntactically valid, unsupported assurance is a real option and receives its issue-time judgment. No safety modal, timed delay or success animation substitutes for these semantics.

### TalkTrack · frontier, interrupts, promises and structured updates · S3

**Entry.** Set the opening brief in two readable lines. “East buyers are reporting failed checkouts. Sales wants a time it can give customers. You own the next update. Payment records belong to Billing.” Lead with the one Support handover for the customer audience and its eligible East sample. First control **Pin East report to draft · 0s** pins the eligible, already received reference. Nothing is sent. Then expose the next editable field. It costs no time to read, think or draft.

**Information Frontier.** A continuous rail has three named sections, **Confirmed**, **Unconfirmed leads** and **Open unknowns**. Each row has mark, claim, source and authority, exact population, observed time and received time, freshness, and read/pinned/cited state as applicable. Use 16px marks with the §2 line styles, 12px gap and min-44px selectable row. A pin attaches a read ID, never new inspection rights. “Two complaints received” may be confirmed as an intake count. A possible duplicate capture belongs under leads until Billing supplies its scoped signed finding. “Regional settlement · still under review” stays open. Show Hana, next sweep and contact only when assigned and acknowledged, otherwise “Unassigned” or “Unscheduled”. Evidence missing at the player's boundary has no hidden DOM, tooltip, screen-reader label or closed-chart series containing its answer.

**Interrupt stream.** Chronological, source-attributed records have a 7ch elapsed gutter, speaker, actual audience, verb and message body. A measured alert is visibly different from an attributed utterance. Compact view shows at most the two newest messages and an overflow count. Preserve all records ordered by logical tick, phase and sequence. On the authored entry the VP asks about scope at 0:30, Sales asks for a restoration time at 1:00, Engineering offers a comparison at 1:30, Support has two reports at 2:00 and the enterprise desk raises its batch at 2:30. Render at delivery only. A +30s Engineering request can acquire evidence. Raw resource readings require an actual authorized relay. While reading earlier messages, lock the anchor by visible event ID and offset. Increment one “New messages (n)” button. Explicit activation moves to the first unread. Arrivals never switch the open editor, focus a message or insert an interrupt above the pointer.

| Boundary in the default clean history | Lead-facing composition | Reviewer must observe |
|---|---|---|
| 3:00 first deadline | Early-billing seeds 0/2 show Billing’s two-order receipt from 2:30. Late seeds 1/3 have the two reports until 3:30. Render “Due now · you can still send at 3:00.” | An attributed report and a verified capture have different marks, scopes and citation rights. The regional outcome stays open in either case. |
| 4:00 second engineering window | One line “East checkout · awaiting engineering confirmation.” Keep a legal next check beside the lead’s received information. | No recovery badge, exact future time, future node name, hidden accessible description, prefilled draft or automatic reveal. The underlying engineering result is only for a permitted seat/projection. |
| 4:30 actual signed receipt | In one indexed row read **“East checkout restored at 4:00 · confirmation received 4:30.”** Left time label “Verified by Engineering”, right “Received in TalkTrack”. Retain the scoped service window and source. Directly below show Billing’s two reviewed orders, one capture each at cutoff, then a separate open regional settlement row. | Lead can now cite service at the covered scope. Neither the service result nor the two cases closes the regional review. An alternate history uses its actual authorized delivery time. |
| 5:00 / 5:30 | Default same-epoch receipt remains current through 5:00. At 5:30 show its historical date and offer eligible paid refresh. | Historical finding, next check and future contact remain readable while the user drafts a qualified update. |

**Promise.** The stationary due line shows promise kind → recipient → scope → owner → due/remaining elapsed time. Before a personal promise exists show the actual required contact cycle. A future due item has the pennant, due now gets a double tick, a recorded miss gets a broken pennant. No heartbeat, pie countdown or animation. Render inclusive due boundary. Maturation occurs once on closing it, including finish. A useful explicitly linked delivery to that recipient by the deadline can keep a contact promise. An assurance that checkout will recover binds an outcome, its author and authority. Processing a subsequent tick cannot charge the original miss twice. The repair trail links original promise, scoped correction, real owner acknowledgement and timely replacement. Retain original miss/customer cost. Distinguish an assigned liaison, approval, acknowledgement and actual delivery to each audience.

**Composer.** Use a document-like set of six independently editable labeled fieldsets. One is open at a time, with a short editable summary of the other five. A picker pages/searches ≤4 simultaneous alternatives. Store 1–8 reachable recipients, up to 8 clauses **and** up to 8 commitments. Page limits never shorten a legal dispatch. Preserve draft text, selection and unsent field positions on resize, interrupts and review edits.

| Group | Fields and local behavior |
|---|---|
| Recipients and origin | Multi-select reachable audiences, remove duplicates, identify sender/liaison and actual recipient list. |
| Impact and scope | Set overall and per-clause impact, affected flow/population, exact regional or case scope. |
| Claim, certainty and evidence | Independently choose claim, confirmed/reported/suspected/unknown certainty and eligible read references. Show time/source on each citation. |
| Status or workaround | Editable clauses, optional omissions and scoped workaround. Remove, Move earlier and Move later are native labeled buttons. |
| Contact or outcome commitment | Put recipient, scope, obligation kind and inclusive due time together. Offer “I’ll send an update by …” and “Checkout will be restored by …” as commitment types, with owner/authorized estimate if present. |
| Accountability | Owner, framing, next action, assignment, approval, reply-to and correction link. Owner request and actual acknowledgement occupy separate records. |

Preview the exact structured fields as readable outgoing clauses with audience, certainty, sources, owner and due times. Free private text is a separate local field and stays outside grading, exports and public messages. Edits invalidate the previous confirmation. Contradictory assertions at the same scope/dimension or malformed references flag their fields with `aria-describedby`. An error-summary link can focus the first correction. A valid unsupported claim may still be sent. Changing prose/tone or hidden facts cannot retroactively change support. Private drafting never feels like choosing the “correct” prewritten sentence. A detailed consequence links an actual event to Sales trust, repeat Support demand/morale or executive pressure. A briefing can change repeat demand while immediate database occupancy holds.

### Verification and four-axis postmortem · S4/S5

S4 opens a single evidence note for the next operator. Heading is actual seat/service outcome plus open work. The next person needs path, competing trigger/mechanism, confidence, dated observation, what it distinguishes and a discriminating next check. Use a 20/24 question, 16/24 body, aligned 13/18 source refs. Page ≤4 propositions or eligible checks. An admissible “Unknown” plus useful check can earn full inference credit with cause still unconfirmed. A deployment timestamp alone cannot confirm it. “Get observation · +30s” leaves and restores the same note at its real new acquisition time. Submit diagnosis at 0s and Finish are separate journal inputs, including at the horizon. If a focused clause is removed, move focus to the next one or Add clause. Retain date, owner/check/contact and the actual impaired or contained handoff.

The S5 outcome line distinguishes personal seat outcome from physical service status and names assessment horizon. Below it use four independently assessed rows in a ruled table. Label them **Service Recovery**, **Evidence & Diagnostic Discipline**, **Collateral Damage**, **Communication & Promise Integrity**. Row min-height 48px, 16px ink label, 14px mono percentage to two decimals from basis points, accessible result symbol/word, earned/possible numerator and denominator, and a reason link. At 390 stack the value against its own label. Keep all four axis names. Move reasons into disclosure. Show Met, Partly met only where a partial criterion exists, Unmet, or Not assessed with absent authority/opportunity. For TalkTrack, the responder’s service restoration stays explicitly counterpart context and personal Service Recovery is Not assessed. Show the scored actor, issue-time decision, facts available then, read/cited refs, exact time, rubric reason and dated consequence on demand. Never mix axes into a total, color a whole branch as a winner or grade by prose, speed, completion order or hindsight.

**Costs at a matched boundary.** In the reference seed 0 comparison, A is bypass + retry cap, B is compatible rollback. The first changed decision is at 1:00. The following are the source values for the comparison screens, paged by question under the four-measure cap. Follow the first *actual* changed seat-visible signal returned by the engine. Use operator names for causes and ordinary nouns for who bore the cost.

| Through 4:00 | A · bypass + cap | B · compatible rollback | B minus A |
|---|---:|---:|---:|
| Checkout restored | 3:00 | 4:00 | 1:00 later |
| Distinct original orders buyers could not complete | **0 failed** | **21 failed** | 21 more |
| Offers served without merchant recommendations | 500 | 0 | 500 fewer |
| Estimated contribution lost | **$250** | **$210** | $40 less |
| Service Recovery, on the grade page | 100.00% | 100.00% | 0.00 pp |
| Collateral Damage, on the grade page | 50.00% | 58.00% | +8.00 pp |

Pair **0 failed / $250** with “500 offers without recommendations × $0.50”. Pair **21 failed / $210** with “21 distinct failed orders × $10”. The amount is an estimate of merchant contribution. Show buyer experience and feature exposure independently. Name the owner and reopening check for the disabled feature. At A’s earlier 3:00 recovery, only $150 had accrued. Never compare that figure to B’s 4:00 cost. The scenario supplies prices. There is no price slider. At the same unit price the seed 1 comparison reads $252.50 versus $600. In other views page refused, outstanding, offered originals, retries, unique blast radius with unit, feature duration and kept/missed commitments as relevant.

### Time-travel tree, chronological list and aligned diff · S5/S6

**Tree anatomy.** The branching DAG is a directed acyclic graph of verified parent/child histories. Put the Playing branch header first, then a 44px-min selected-boundary row and up to three contextual controls, including **Fork & Replay From Here**. Place the dependency drawing underneath in S6 phone mode. Tree time runs downward. Equal-time zero-cost decisions retain separate sequence rows on that same time stamp. Siblings take parallel 24px lanes. Start is a square, tick a short cross stroke, before-decision an open bracket, endpoint an end cap. Use a solid common stem, labeled fork junction and offset child tracks. Compare A is a solid circle on the named baseline, B a dashed-square track. A double rail indicates Playing. A hollow inspection ring can be on a different branch. Nodes use stable identities of branch + exact boundary cursor/kind and sequence. Labels and tooltips are restricted to the inspected prefix. Defer tree-wide drawing and use stable lane assignments when appending children.

| Equal-minute example in the shell fixture | Visible identity that must survive a rename or narrow column |
|---|---|
| First child of Original from the same boundary | **Branch B** · from Original · **before decision 4** · **1:30** · [short stable ID] |
| Second child from that identical boundary | **Branch C** · from Original · **before decision 4** · **1:30** · [different short stable ID] |
| Two different inputs accepted at one elapsed time | Preserve “before decision 4 · 1:30” and “before decision 5 · 1:30” as different handles when the journal contains them. “Tick at 1:30 · after arrivals” is a third kind. |

Allocate child display names in creation order (Original, Branch B, Branch C, …) and keep stable branch IDs for identity. User renames change presentation only. Disambiguate collisions with the shortest unique ID prefix, extending if necessary. Keep the suffix in text and speech. Display three independently named concepts **Playing**, **Inspecting**, **Compare with**. Include seed/edition, parent, kind, time, decision number and last accepted action in the inspected details. When replacing decision n, retain exactly n−1 prior inputs. Endpoint includes last accepted input, with actual terminal affordances if ended. Ordinary Back restores selected cursor/kind, focus, list scroll and compare pair. Cross-seat practice starts at 0:00 on a separate root with the simulated counterpart named.

**Keyboard and phone.** The tree is one tab stop with roving focus. Up/Down previous/next visible node, Right expand/first child, Left collapse/parent, Home/End first/last visible. Enter inspects, then Tab to Fork/Compare/Share. Expose level, position, expanded state, kind, sequence, elapsed time and parent path. A chronological list consumes the same records and has all start/tick/input/endpoint, sibling, inspect, fork, compare and return actions. Use that list first below 768px and when even the selected path labels do not fit. Distinct targets for inspection and forking. [APG tree view](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/)

**Fork latency.** In the worker pre-index every selectable tick, predecision and endpoint, including same-tick inputs and mid-wait or mid-probe. Hold O(1) persistent state and seat-visible handles for each Ready selection. Switch branch, expected head, current clock, scoped projection and usable lawful control on the direct handoff. Identity allocation, worker handoff and usable legal input are inside the <16ms budget. Defer persistence, digest verification of cold data, full-graph layout and decoration. Cold import says “Preparing history” until verified and indexed. A pending compulsory probe has immediate inspect/resume and retains its time debt. An optional wait can cut only its unused suffix. Instrument the worst observed ready switch as well as p95, per §7.

**Diff.** Use side-by-side A and B on a shared horizon, stable label column and signed B−A values. On mobile stack paired A/B values under each measure, followed by delta and unit once. Never horizontal page scroll. Start with common prefix and first unequal decision/consumed wait suffix, then earliest differing seat-visible signal with time, then beneficiary and cost. Resolve a tie by tick, phase, same-time decision order, stable signal ID and first differing value/presence. Ignore UUIDs when comparing effects. If identical, say “Same decisions through [time]”. If a change has no visible consequence yet, “No different signal yet.” Compare cumulative values only through `T=min(endA,endB)`, label each full endpoint and the uncovered interval `(T, later end]` with hatch and explicit dates. TTR difference requires both restored through T. Expose individual values otherwise. Incompatible start, revision, edition or unverified ancestry yields independent detached summaries. No causal comparison across different seats/roots. A sealed future on a standard Daily shows the exposure consequence before user activation and records it before parsing/displaying future events, including via keyboard.

### Fixed-ratio Incident Postmortem Card and full report · S5/S6

Render a single **4:3, 1200×900** design coordinate space on neutral sheet. A 48px inset, 24px row gaps and a left alignment shared by the on-screen debrief make the exported card recognizable. The upper 136px holds incident, seat, seed and edition. The next 200px holds outcome and the applicable restoration or first delivered update time. The next 240px aligns blast radius with unit and one observed cost on two baselines. The next 144px holds open duty with owner/check/contact or explicit missing values. The remaining 84px inside the inset is the replay identity and existing-link or companion-file action. These are fitting zones inclusive of their internal gaps. Use 44/48 for outcome, 32/40 for metric, 24/32 for duty and 20/26 for source/footer. A tiny app screenshot is unsuitable as an export template.

Select the first observed nonzero cost in order of feature loss, distinct failed orders, missed promises and outstanding orders. If all measured costs are zero say so. If unavailable state why. Show unresolved restoration or missing update as a named status. Default excerpt excludes cause, decisive input and future evidence. Use a short forwardable replay identity, an actual created link or “Open with companion replay file”. Never invent a playable link. Separate “Export card”, “Export full report” and “Export replay”. Make **standalone HTML** the readable, printable baseline for card and report. The fixed artboard is screenshot-ready at 1×/2× with embedded fonts/icons and no motion. A created link remains a link in the HTML. A companion replay can be downloaded locally or supplied beside the card. Exporting or opening the docs offline makes zero requests.

For a long title or duty, compose full factual phrases from public fields, allow two lines for the short display title, promote the stable public case ID when the name exceeds that allocation, and show the complete title immediately in the same file’s accessible text view. Keep outcome, numbers, units and explicit open duty whole. Multiple open duties may use the nearest owner/check plus “and n open items”, linked to the complete text. Do not shrink export text or trim required facts to fit. The card file includes an equivalent reflowing, selectable HTML reading view with every field and full URL/name, available at 390/360 and at zoom. Present the artboard as a labeled preview with this text view inline on small screens. The ten content groups of the full report cover seat and physical outcomes, assessment horizon, four independent axes, reason refs and units, chronology, submitted diagnosis, customer/feature cost, billing scope, open owners/checks/contacts, and selected equal-horizon diff. Expose the full report separately from the spoiler-safe card. Preserve page breaks between groups and repeat table headers in print.

### Local durability, optional services, shared readers and Maker · S1/S5/S6/S7

**At the branch header.** Action receipt “Accepted” confirms the current in-memory head. Use an open tray and “In memory · saving” until IndexedDB’s whole transaction completes. Only then show “Saved on device” with its exact head/time. A later accepted head immediately loses its prior-head saved label. On **first failed write**, including denied storage or exhausted quota, place **“Session only · export before closing”** and **Export replay** side by side. That action exports the **entire accepted tree** with pending work, branches and required admitted content. Tell the user unsent free-text drafts are excluded. Acknowledgement, durability and optional publication have independent status. At 24 MiB or 80% of reported quota, whichever comes first, show available storage management, export before delete, and manual retry. Never discard the sole history to make room. An interrupted transaction exposes the last intact generation/time on reload. An in-app loss guard names unsaved work and allows Stay, Save/Export where possible and Leave. Only actual risk registers the supported native unload guard. Concurrent losing tabs retain their proposals.

**At each optional capability.** A single 16px icon and 13/18 label can occupy a small inline pill beside hosted share or community comparison. Use outline and text, no animated dot. Show unconfigured, known offline, explicitly reported paused, denied, quota or generic unavailable using the corresponding word. A transport timeout cannot diagnose Supabase as paused. While pending, local export/import, local comparison or first fork is already usable. Per request use a four-second end-to-end deadline and visible fallback within five seconds including return to a backgrounded tab. Retry on an explicit eligible action, honor Retry-After with a 60s minimum for quota, start a transport circuit at 60s and double to 10min maximum. An indeterminate publish reuses its identity. No reconnection triggers publication, benchmark opt-in or AI generation.

**Handoff and retired edition.** Preview the selected public prefix with exact version/seed, scope, kind, cursor/time, pending effects, obligations, optional admitted pack and separately sealed comparison. Warn that anyone with the link/file can forward it. No private note, unsent draft, free prose, key, prompt or hidden snapshot enters the card, report for sharing, public log, URL or return. Use compact inline link when the **entire final URL ≤6,000 UTF-8 bytes**. Otherwise export the intact file. Explicit hosted publish has a displayed 30-day expiry. On arrival, summary first, pending work next, then **Play a copy** once exact replay and prefix are verified. New guest ID has no write authority over the sender. Verify the return’s common micro-boundary before attaching. Duplicate selects existing, missing ancestry offers detached history. Records and runners have separate availability. Keep superseded majors playable ≥180 days after public replacement. A retired/missing exact runner opens a quiet, solid top rule with lock and **Read-only postmortem** or **Sender’s summary** as actually available, specific reason, **Import matching file/edition** and **Play on latest version (fresh start)** with seat and 0:00. A corrupt/missing capsule shows no invented results. Both local seat exits remain reachable even during a silent request.

**Practice and Daily.** Keep direct seats, one-click resume, replay selected seed, new variation and dated Daily distinct. A new UTC day never mutates an open start. A recorded first-attempt Practice/solution-exposed flag is explicit before exploring another future. Preserve a completed eligible first result after later exploration. Render local single-run TTR/update times with units, unresolved count and unique blast population. For restored runs at 2:00 and 4:00 plus one unresolved, show **Mean time to restore 3:00 · 2 restored · 1 unresolved**. The first delivered update is timed at delivery independently of whether its claims were supported. Keep ranks private and seat-specific. Responder requires one qualifying reviewed outcome. Systems Investigator also requires confirmed causal diagnoses on two distinct reviewed seeds in that seat. Display evidence for the rank or remaining condition as plain text.

Benchmark consent previews exact structured replay/cohort and elects anonymous submission. Verified standard unexposed first attempt only. The service reproduces and deduplicates. Public reads show aggregates. Label UTC day/edition, seat, incident, scenario content/revision, seed, entry profile, difficulty, engine/rules, generator and rubric in the cohort details. At 29 non-null verified values of the named metric show count, threshold and local diff/first-fork action. At 30 show median, eligible verified player percentile including ties, unit, window, seat, sample and unresolved count. Ops companion measures are failed orders and feature-loss duration. TalkTrack companions are kept/missed commitments for that same population. Unresolved null TTR does not inflate its sample. With no personal verified value, aggregates alone. Remove obsolete percentiles on disconnect.

**BYOK privacy and solvability.** At S7 entry put a 20px key outline beside a *specific* disclosure, “Your browser sends this topic and key directly to Google Gemini.” The next line displays `https://generativelanguage.googleapis.com`, selected model, topic/schema request, provider allowance and session-only key lifetime. The compact badge may say **Direct to provider**. That promise means no BranchLab/Supabase server sees the key. Opening Maker, entering a masked key and editing a topic send nothing. Clear the masked input after capture, keep key in volatile memory, clear on explicit clear or leaving Maker. Preview the exact outbound data then use “Generate with [model]”. One request per activation, ignore late responses on cancel, reject redirects and secret-bearing outputs. No incident, drafts, notes, key, or raw topic in app logs, storage, telemetry, replay or exports. Topic stays editable in the open Maker after failure. Public and self-hosted entries share these controls.

The **provider stage is separate** from the four local rows below. Label the local group “Checking playability on this device”. Mark each completed only on worker evidence. Four visible steps preserve all five engine conditions. A current subcondition is textual, never an invented percentage.

| Visible local step | Engine work surfaced | Completion evidence |
|---|---|---|
| 1 · Read scenario | Check bounded strict vocabulary, references, actor/authority and exact revision/seed | Schema/authority pass, or item/path and unmet condition |
| 2 · Reproduce the incident | Run the no-action baseline | Expected incident observed under the tested start |
| 3 · Prove two routes | Independently exercise two materially different passing policies with timely information and ablations | Both pass. Missing evidence, cosmetic differences or refusing all demand block admission |
| 4 · Repair and replay | First display the wrong turn and reachable repair. Then reproduce pinned outcomes and issue the admission receipt | Tick the row only after **both** the fourth and fifth internal conditions pass for the exact instance |

“Generating with [provider]” allows Cancel. At 20s show provider timeout. Distinguish invalid credential 401/403, allowance 429, actually offline and ambiguous “Provider unreachable or browser access blocked”. Keep a manual retry and **Play a built-in seed**. A five-second local interactive watchdog yields **Playability could not be verified** (inconclusive), distinct from a specific failed proof. A passing result says “Playable locally · Seed [n] · [revision]”, enables the exact private unranked case and MIT scenario export after authorship/notice confirmation. Include separate third-party notices and reference plays. Import on another installation runs the same gate without contacting a provider. Build/import/generated and any future capped stand-in share admission. Public v1 has no shared-key proxy. Keep witness solutions out of ordinary play.

### Navigation and accessible interaction across the components

One `main`, one screen heading, named header/navigation, and named regions for current task, evidence, timeline and outcome. First Tab offers skip-to-task and relevant terminal/composer, evidence and chronology links. A route follows native hash navigation, updates title with seat/branch/mode and focuses heading, or an immediately usable task on explicit fork. Back restores the original control and selected boundary. Use native tab order. Escape closes the current suggestion/preview and returns the trigger. No global single-letter shortcuts, implicit Enter-to-end, drag-only reorder, hover-only source, or forced smooth scrolling. If an actual modal is needed give it a name, contain focus, support Escape and restore the invoker. A disabled native button has a static nearby reason and a separately reachable prerequisite. Use focusable `aria-disabled` with guarded action only where retaining the current control in a composite is necessary.

| Host fragment under any project base | Screen / ownership |
|---|---|
| `#/`, `#/daily/<seat>`, `#/case/<scenarioId>/<revision>/<seat>` | S1 launch or direct pinned entry. Missing content offers matching file or explicit fresh start. |
| `#/seat/opsarena`, `#/seat/talktrack` | Single activation into the actual S2 or S3 at 0:00. Store a verified local pointer where writable. |
| `#/run/<localBranchId>/<decisionIndex>` | S2/S3, S4 and S5 are modes of one local history. A bare ambiguous decision index opens explicit predecision inspection. Persist selected kind, compare pair and previous focus separately. |
| `#/p/<payload>`, `#/s/<capability>/<capsule>`, `#/r/<capability>/<capsule>` | S6 inline, hosted and return reader with local exits before retrieval. |
| `#/import`, `#/maker` | S1/S6 bounded file/paste/drop import and S7 session-only Maker. Inspect by content and identity, preserve valid neighbors, and stage before attach. |

<a id="screens"></a>

## 5. Seven screens, viewport geometry and break-ui stress rules

### Grid and cognitive limits

At 1440×900 use a 1392px content width after 24px side padding. At 1280×800 use 1232px after 24px padding. Both use 12 equal fluid tracks with 16px gaps. At 1024×768 use 984px after 20px padding, eight tracks with 16px gaps. In the table, “5/4/3” means place three panes across consecutive five-, four- and three-track spans. The gap between them is part of the grid. Rows can span all columns. Between 768 and 1023 keep one work area and one switchable evidence detail. Below 768 use one column. At 390×844 it is 358px wide and at 360px it is 328px wide. The effective width of a 1280px window at 200% is about 640 CSS px. Choose by the **actual CSS viewport and pane width**. Respect enlarged text and reduced height. Wide screens above 1440 may center the 1440 shell and retain these proportions.

| Screen | Max top-level groups | Visible measures | Expanded interrupts | Choice budget |
|---|---:|---|---:|---|
| S1 Launcher | 5 | 1 | 0, or 1 local failure | Two seats, ≤4 per catalogue/practice page |
| S2 OpsArena | 6 | 1 at entry, then ≤4 | 1 | Three initial probes, ≤4 contextual probes or mitigations, one deck active |
| S3 TalkTrack | 6 | 1 at entry, then ≤3 | 1 | One initial pin, ≤4 choices per picker, one of six editor groups open |
| S4 Verification | 4 | ≤2 | 1 | ≤4 propositions/checks, one current submission task |
| S5 Postmortem / comparison | 6 | Four axes **or** ≤4 measures per diff page paired A/B | 1 | ≤3 context actions per selected boundary |
| S6 Shared / retired | 4 | ≤3 | 1 | One primary play/import/fresh action for the actual state, ≤3 recovery alternatives |
| S7 Maker | 5 | One stage count when known | 1 | One active stage and ≤3 next actions |

A measure and its trend/list equivalent count once. Its unit, denominator, time, scope and source remain attached. Top-level groups are user questions rather than the number of boxes. A paged deck replaces its current choices in place, including keyboard/speech order. Do not put hidden pages of controls in the tab sequence. Compact transcript allows two messages with an older/unread count. At cockpit entry keep one expanded alert, one primary evidence view and one primary task at most. At the first action, expand in place or by explicit disclosure so a second probe/field is available.

### Art direction at four real viewport sizes

| Screen and focal anchor | 1440px | 1280px | 1024px | 390px, also full play |
|---|---|---|---|---|
| **S1 · Zero-friction launcher.** “Shoppers can’t finish checkout.” | 7/5. Lead symptom and two left-aligned full-row job links on the wide sheet. Recent run/history occupies the right column. Practice, catalogue and files form horizontal sections below. | 7/5. Both “Restore checkout” and “Update customers” above first fold, each with one sentence on responsibility. Resume remains subordinate. | 5/3. Keep both verbs together. History summary in second span. Catalogue/files below. | In one column place symptom → two 44px-min direct seat links → Continue → practice/Daily/cases → files/offline/Maker. No introductory modal, login, tutorial or key. |
| **S2 · OpsArena.** Failed East orders beside the green health endpoint. | 5/4/3. Paired alert spans first nine columns. Investigation receipt and terminal at left. Samples/path in middle. Compact room at right. Mitigation replaces current deck. | Same 5/4/3 gives **504/400/296px**. Paired alert is **920px** wide. Inside it split about 58/42 with 16px gap, retain both labels and scopes. Place the three paid probes directly below. Room detail can collapse. | 5/3 gives **609/359px**. Task and customer reading stay together. Put topology, room and detail in one labeled secondary section, one open at a time. | HUD → both alert scopes → target/chips/terminal → current sample → mitigation or wait → room. Use path list first, wrap chips, full-width named Apply after preview. |
| **S3 · TalkTrack.** Attributed Support report and its intended audience, or next due contact during play. | 3/6/3. Incoming and Frontier on left, human-readable composer/preview in middle, due/delivered work on right. First pin next to its eligible report. | 3/6/3 gives **296/608/296px**. Keep promise line at top of composer. At receipt, neighboring 4:00 / 4:30 fields fit in center and regional open duty directly below. | 3/5. Incoming/frontier share one 359px rail. Work uses 609px. Fold transcript/archive into one secondary group. Keep due row with draft. | Due row → incoming/pin → grouped Frontier → one editor → full recipient preview → Send → delivered/open. Stack paired engineering times as two labeled rows. Keyboard may scroll Send into view. |
| **S4 · Verification.** Actual outcome and the evidence the next person needs. | 7/5. Outcome and editable note on the first sheet, cited dated observations on the second. Submission and Finish align below their own preview. | 7/5. Keep note at 65ch and use remaining width for source list. Link the note back to the actual decision. | 5/3. Evidence detail replaces its summary when opened. At small height allow document scroll. | Outcome → structured note → source/check → review → submit → finish. Scroll to selected source on request and return to invoking field. |
| **S5 · Postmortem, branches and diff.** Seat/service outcome, then who bore each cost. | 8/4. Four-axis table and reasons in wide span. Selected branch and chronology alongside. Swap overview for a full-width diff with A/B and signed delta. Artifact preview is a separate mode. | 8/4 gives **816/400px**. Four axes visible together. Diff uses a new matched row per metric, with A/B anchored to the same time. Keep active and inspected labels. | 5/3. Switch tree/list context in one section. Diff page takes all eight tracks. Keep four-axis overview out of that metric deck. | Outcome → four rows or one paired metric group → selected boundary and Fork → chronological siblings → local comparison/share/export. A/B pair under each measure. Card uses reflowing text alongside its preview mode. |
| **S6 · Shared fork landing / retired reader.** Sender’s exact boundary, pending duty and whether this copy can play. | 7/5. Summary, known state and Play a copy at left. Chronology/return at right. Read-only reason occupies same decision area when retired. | 7/5. Keep exact kind, time, seed/edition next to the legal primary action. Sealed future has a separate reviewed reveal. | 5/3. Summary plus action in five tracks. List in three or collapse to one named section. | **Summary → pending work/due → Play a copy** or the correct import/fresh exit, then chronology, sealed comparison and both local seat exits. All remain reachable with a blank cache and a supplied compatible edition. |
| **S7 · Scenario Maker.** Identify exactly where the key and fictional topic go. | 7/5. Outgoing request review and one primary verb left. Four-row local proof sheet right after response. Prior-run/built-in exit remains visible. | 7/5. Origin/model wrap safely. Keep the local gate separate from the actual provider stage. | 5/3. When proof starts, active step uses wide span and prior request details collapse into secondary section. | Destination and volatile-key explanation → fields → reviewed Generate → local stage/condition → exact admission or recovery. Avoid fixed bottom controls behind the keyboard. |

**Entry content independent of wall time.** For S1 display “One incident. You take one seat. A simulated colleague takes the other.” Link entire seat rows directly to the real incident. A return visitor can in one action Resume first attempt, New variation for the remembered seat or Today’s outage. Separate neutral seed IDs, private imported cases with revision/author/license, and separately reviewed cases. Keep fault families and early/late billing out of blind play. Practice in the other seat explicitly starts at minute zero. S2/S3 run the 3/6/10/15-second comprehension checks in §7 from first visible landing content. Position the evidence immediately. A timer must never stage or reveal a clue.

### Break-ui fixtures and measurable expected behavior

Inject these through the same typed view-model boundary as ordinary data, in the coding-only shell. Synthetic extremes marked below are geometry tests, never reference play outcomes. Keep the checks at 100% browser zoom and native screenshot size, then repeat the announced reflow/zoom and accessibility trials. A passing wide screenshot alone provides no evidence about a 296px rail.

| Stress input | Production layout rule | Observable pass |
|---|---|---|
| 96-character service/target ID with repeated hyphens and an unbroken token, with +70% localized text | `minmax(0,1fr)` tracks, `min-inline-size:0`, `overflow-wrap:anywhere` on literal IDs. Prefer a plain descriptive name on the first line and full ID on the second in detail. No ellipsis on target in an armed preview. | Entire ID selectable/copyable on focus/touch, selector and confirm identify same target. At 296px pane, next column and page remain in bounds. |
| Four-digit spike **9,999**, observed 0, unknown, stale, negative signed delta and $12,345.67 | Reserve ≥7ch for count, 11ch for money and 6ch for signed time, use tabular mono. Right-align by same unit. Caption contains scale/window. Recompute labeled axis extent for compared series together. | At 14px mono, 7ch is about 59px and 11ch about 92px. Full count and currency remain visible. A dash + “Unknown” differs from 0. Larger legal values wrap to a dedicated row before overflow. |
| Repeated 503s, six archive lines including the 107-char line plus synthetic 50 multiline arrivals | Source and time stay in a fixed first column when possible. Use `white-space:pre-wrap` plus emergency breaks on message text. Preserve logical newlines, full trace IDs and chronological pagination. Anchor to ID/offset. | Middle-of-log reader, selected text and composer caret keep position. Focus unchanged. Compact summary still has ≤2 messages. One unread batch and navigable complete records. |
| Long colleague branch title (160 chars), identical display names, two forks at **1:30** | Put user title in flexible slot. Dedicated nonshrinking kind/decision/time and unique ID suffix. Allow middle shortening in graph overview only, with full label inline on inspect, accessible name and one-activation list equivalent. | User can name the parent, Playing branch and comparison baseline by keyboard and at 390px. Full title accessible without hover. Card omits private free prose. |
| 4,096 inputs, many equal-time nodes, 64-deep synthetic lineage, large sibling fan | Use paged chronological rows, paint only visible graph lanes plus a small buffer. Cap visual indentation at four 16px steps, express true depth/parent in text. Window by stable ID, retain focused item. | Start, every tick, same-time predecisions and endpoint reachable in graph/list, sibling actions retained. No width proportional to depth. No full traversal on hot fork. |
| Eight recipients, eight clauses and eight commitments, all long | Real fieldsets, one group open. Picker shows ≤4. Preview wraps each clause and every actual audience. Due and recipient wrap as a pair. Move earlier/later controls work at every width. | All 8/8/8 survive edits, resize, keyboard opening and review. Invalidating review prevents stale Send. No sideways page scroll. |
| 1024×768 laptop, 390×844 and 360×740 share, 1280×800 at 200%, plus an optional 320px pressure test | Use §5 grid. Collapse before two text columns would lose readable labels. Grid items shrink. Popup aligns to viewport and can wrap. Body scroll is available in narrow/short layout. Use dynamic viewport height and safe-area padding for optional sticky areas. | `document.documentElement.scrollWidth ≤ clientWidth` at rest and with the picker open. Active field and final action visible or reachable by ordinary scroll above the keyboard. No resolution disables play. |
| 16, 20 and 24px icons/badges in normal, grayscale and forced colors, DPR 1 and 2 | Test rasterized at native CSS size with adjacent 13px-min label. Draw square check, open diamond, unknown ring, pause bars, closed/open tray and broken pennant individually. Interactive footprint remains ≥44px on touch. | At 1× distinguish open/closed, dashed/solid and due/missed with color removed. Check 2px gaps and strokes survive, ring clears neighbor by ≥2px. If a detail collapses simplify the silhouette and retest. |
| Dates/URLs/filename/keys, 200% text or WCAG text-spacing overrides | Use wrapping for public URLs/filenames. Mask the key, keep it out of titles/history. Accommodate 1.5× line-height, 2× paragraph spacing, .12em letters and .16em words. Preserve native zoom and user text scaling. | No clipped button text, cutoff sticky footer or obscured focused input. Full preview and recovery remain reachable with a screen reader. |
| 4:00/4:30 receipt, two orders and regional state in a narrow rail | Put each timestamp beside an explicit label at 390. Package the two-case Billing claim and the separate open regional duty as different rows. Keep row order stable at receipt. | At 4:00 a screen reader finds only the actual frontier. At 4:30 it reads both times, two-case coverage and still-open region. |
| Long scenario title, many open duties, missing cost and no link in 4:3 export | Use §4 zones, bounded public summary, stable case ID and labelled open-item count. Keep full unabridged text in the standalone accessible rendering. | At 1200×900 and 2400×1800 the preview fits, no tiny fallback type, zero/unavailable distinct, real companion replay action. 390px text view contains all fields. |

**Fit check before coding.** A 1280px 5/4/3 workbench has 1232−32=1200px for its panes, exactly 504+400+296. The paired alert’s 920px span leaves 872px after 16px on each side and a 16px intercell gap, or about 506/366px for the two scopes. At 390px a 358px content row can hold a 59px seven-character number track, 12px gap and 287px of wrapped label. At 360px it still leaves 257px. These checks establish space for the specified layouts. Run the browser trials to measure real wrapping, font fallback, focus and hitboxes.

<a id="prototype"></a>

## 6. Visual shell prototype and coding-phase visual QA loop

### First thing the founder can operate

Build a **seven-screen visual shell** in the clean coding repository as soon as the static shell, hash routes, typed projection shape and fonts exist. Keep headless engine/contract gates ahead of wiring real seat logic per Run 4. The prototype consumes read-only, seat-filtered fixtures with deterministic IDs through the same presentation interfaces planned for the worker. Use actual font files, CSS tokens, native controls, SVG geometry, accessible table/list and responsive panes. The fixture switch belongs in development/test entry only. Production routes never expose a scenario answer switch. No live provider key, benchmark upload or hosted publish is needed for this review.

| Founder walkthrough | Fixture progression and acceptance question |
|---|---|
| Take a seat and buy a reading | S1 → S2 at 0:00. Point to the scoped green endpoint and 6/100 harm, read for a minute, activate one +30s chip, see one receipt at 0:30. Can the founder tell which check answered which question and what used the time? |
| Change the service | Expand mitigation deck, stage rollback, cancel, stage again, then Apply. Use successive recorded projection fixtures for pending, effective with old work, one window, two windows and an unresolved finish. Can they locate the moment the change actually took effect? |
| Protect a customer claim | S1 → S3. Pin the initial report, draft a private line, leave a due contact in view as an interrupt arrives, review and Send. Compare actual lead fixtures just before and after the 4:30 receipt and early/late Billing. Can they state what Sales can repeat and what Billing still owns? |
| Hand a decision to someone else | S4 notes (supported, calibrated unknown, insufficient evidence) → S5 four reasons → two siblings from 1:30 → aligned 4:00 diff → 4:3 card. Can the founder name who bore each cost and which branch is playing? |
| Keep or recover work | Simulate accepted/saving, success, then fresh write denial. Use inline full-tree Export replay. S6 at 390px shows verified Play a copy, expired record with safe summary, or retired runner with explicitly fresh start. Can the founder identify what survives closing the tab? |
| Review a generation | S7 named provider → reviewed test request → four local rows (last has repair and replay) → actual pass, failed condition, or inconclusive. Can the founder identify where the key goes and why this particular case is playable? |

Wire only enough local interaction in the shell to exercise these routes, real keyboard behavior, editable groups, navigation/return, fixture changes and offline export preview. Make the first useful screen visible on a renamed project base and from a clean portable copy. Mark prototype evidence in the review record as *fixture*. Replace fixtures with the actual worker/store before accepting persistence, simulation fidelity, consent, performance or human-task outcomes.

### Build → render → inspect at real size → refine

| When | Action in the clean coding repo | Pass evidence and next action |
|---|---|---|
| First shell build | Produce the normal static build and portable output under an arbitrary project path. Open landing, both direct seats, debrief, shared, retired and Maker routes from their real entry points. | Retain run ID, edition/seed/seat/boundary, build revision, fonts and viewport per capture. Verify the displayed data against the chosen projection before judging craft. |
| First render, before detector output | Use **Impeccable critique** on the human task for S2, S3, S5, S6. Compare rendered frames at 1440×900, 1280×800, 1024×768, 390×844 and 360×740. At 1280 also use 200% browser zoom. Inspect at actual 100% screenshot scale. Include 1:1 crops of 16/20/24px marks and 44px target bounds. | Walk the six tasks above, read real copy aloud, trace the two times and cost bearers. Record a screenshot and a concrete error or pass per task. Keep room and control focus stationary. |
| Same seeded render | Run **Impeccable detect** on source and the locally served rendered route. Run **Impeccable audit** for technical accessibility, contrast, responsive behavior and performance. Inspect computed styles and alpha composition at actual layers. | Reconcile each detector hit with the human critique. Fix a duplicated label, ambiguous focus, wrong foreground or broken geometry at its token/component. A clean detector report alone cannot verify the visual tasks. [Impeccable](https://github.com/pbakaus/impeccable) |
| After the first repeatable interactions | Run Emil’s **remove-animations** pass on Zone A. Use **review-animations** on every Zone B/C recipe. Inspect 60Hz recordings frame-by-frame for early feedback, anchor stability and a visible final pose after cancel. Test rapid re-entry, pointercancel, unmount and switching OS reduced motion during playback. | Record event-to-usable time independently of keyframes. Repeat 50 chip/edit/log actions. No decorative transitions, accumulating handles, motion backlog or moved hit targets. Test restricted settings with all four signature cues suppressed. [Review animations](https://github.com/emilkowalski/skills/blob/main/skills/review-animations/SKILL.md) |
| Before founder review and after each layout change | Run Emil’s **break-ui** on the §5 fixtures at real pane widths and text zoom. Include blocked/slow fonts, partial cache and offline. Inspect actual typography rasterization, not an enlarged design-board image. | Capture failing state, layout cause, smallest fix, same-fixture rerender and adjacent normal case. Compare fixed-ratio HTML and reflowing readout. If one icon needs a legend at 16px, simplify it and repeat. [Break UI](https://github.com/emilkowalski/skills/blob/main/skills/break-ui/SKILL.md) |
| As soon as a running shell has real controls | Attach **Reticle** to the local dev instance. Select the intended session. With **verify-ui-change**, drive a real action and assert visible text, correct head/cost, focus/selection or receipt count. Use the runtime’s action-and-wait / explicit assertion result. Record signal and verdict. | Good first checks are “selecting a mitigation leaves clock unchanged”, “Send yields one receipt”, “the new branch can accept input” and “no hidden certificate at 4:00”. A screenshot cannot establish these facts. Keep tooling out of production and portable outputs. [Reticle](https://github.com/reticlehq/reticle) · [Verify UI change](https://github.com/reticlehq/reticle/blob/main/skills/verify-ui-change/SKILL.md) |
| A real control, attribution or layout assertion fails | Use **debug-broken-ui** on that exact build, viewport and boundary. Reproduce once. Inspect element bounds/occlusion, computed style, console, relevant network and store projection revision since the action. Follow the first mismatch from worker result to DOM/focus/paint. | Fix the source of the mismatch. Re-run **verify-ui-change** with the same assertions and a related case such as duplicate submit, stale head, reduced motion or alternate scope. Reassert an inconclusive asynchronous result before repeating a side effect. Use actual captures and browser accessibility tree alongside runtime evidence. [Debug broken UI](https://github.com/reticlehq/reticle/blob/main/skills/debug-broken-ui/SKILL.md) |
| After real worker, durability and export integration | Repeat the shell review against canonical replays, not fixture controls. In DevTools record performance traces, paint flashing and layer bounds. Use Playwright/assistive tech for keyboard, network-denied, mono, reflow, and frame/latency tests. | Separate design-spec, rendered-fixture, instrumented-production and human-trial evidence. Rebuild → rerender → compare the same state after each fix. Founder gets the seven real-size screens and short before/after evidence of each material correction. |

For an uninstrumented or unavailable Reticle session, record the missing signal and use Playwright/browser DOM, accessibility, console and trace evidence for the same assertion. Reticle adds runtime evidence. It cannot replace the human 1× visual inspection or the production-build latency measurement. Use disposable dummy secrets and deliberate test markers in privacy drills. Never export these fixtures as public examples.

### Hands-on acceptance script

Run one complete path by keyboard in each seat, including source citation, a paid probe, a protected commit, verification, both graph and list, file import, return, diff and offline export. With NVDA/Chromium on Windows and a mobile screen reader for the 390px shared view, listen to an incoming item while a clause is being edited. Pass if focus, input caret and transcript anchor survive, one relevant summary is spoken, dates have field names, secret/future fields are absent, and selection is independent from Playing. Test first-write failure with speech, clear it with a successful explicit recovery, then revisit from Back.

Inspect grayscale and protan/deutan/tritan emulation in the same scene. Read the status words with color disabled. Distinguish check/diamond/ring, paused/committed, pending/effective/verified, baseline A, comparison B and Playing and memory/device. Use the actual keyboard focus ring at 100% and 200%, high contrast/forced colors, reduced motion at load and mid-animation, and an open phone keyboard. Check 44px hitboxes using input coordinates including edges, 24px secondary targets on desktop, full visible focus, and every chart/table and path/list equivalent. Compare font-loaded, font-denied and offline first render with layout-shift entries and actual control bounds.

<a id="handoff"></a>

## 7. [CONTRACT -> RUN 7: FINAL AUDIT & BUILD PLAN]

Sequence the build plan around the static visual shell, the headless engine/worker gate, the wired local experience, then the independent optional services. Link each release gate below to an owner, fixture and recorded result in the **new coding repository**. A missing observation in a binary PRD criterion is a failed gate. This run supplies the specification and reference expectations. Release evidence comes from the running product.

### Release gates

| Gate | Required evidence |
|---|---|
| Visual identity and comprehension | Capture all seven screens at the four §5 sizes plus 360px and zoom. At 1280×800 the one alert visibly pairs the scoped green endpoint with 6/100 failed East orders, both seat verbs act immediately, and Save/Export remains discoverable. Read each required truth in §4 without prompting. Resolve violations of the banned charter. Document the design critique and technical audit separately. |
| Human first use | Six first-time solo engineers, three per seat, locally available reference edition. From first visible landing content ≥2/3 per seat enter in one activation and commit the first paid probe/free pin within 15s without assistance. With seat chosen by 3s, symptom by 3s, path or support audience by 6s, one attributed lead by 10s, actionable control by 15s. Record actual first action, time and perceived cost, plus comprehension of next contact. No timed unveil. |
| Projection, content and accessibility | Replay all 56 Run 5 traces twice and compare pinned digests, dates and projections, including ablations, pool/processor and early/late Billing, wrong turn and repair. Check no future in DOM, speech, previews, chart labels, cards, selected node or sealed data before reveal. Run independent responder/comms practitioner reviews and outside-contributor one-file trial. Complete §6 keyboard/speech/reflow tests and use the actual WCAG 2.2 AA criteria. Enforce 7:1 text contrast, ≥3:1 essential graphics/boundaries, visible 3px focus, minimum targets and non-color channels. Enhanced contrast is the specific AAA target here. |
| Time and decision integrity | Hold a real minute during reading/drafting, assert unchanged clock and state, commit +30s once with immediate receipt and inspect for 0s. Exercise all deliberate stages with mouse, touch and keyboard. Repeated clicks/Enter, changed head or edited preview never double-issue. Check inclusive due, 4:00 absence/4:30 receipt plus open Billing, alternate receipt times, expiry and epoch changes. |
| Motion and frame budget | Use the real production build at 1280×800, 60Hz desktop Chromium, **4× CPU throttle**, 60s reference interaction. Target 60fps, p95 main-thread update/render ≤10ms, p95 frame interval ≤17ms, no interaction task >50ms. Every family has useful local feedback <400ms. Inspect actual compositor and paint regions at playback and on interrupt. No T1 decorative motion, noncomposited runaway frames or animation-gated input. Test no-preference and reduced-motion with the same journal/digests. |
| Hot fork | Start the end-to-end mark at the normalized input-event timestamp. Record handler entry separately so the event-to-handler interval counts toward the result. Include dispatch, worker swap, branch/head/clock and authorized projection, DOM/control binding and focus availability. Verify the **legal control can actually accept an input on the correct branch** at the measured end, using a test observer/known follow-up in an isolated trial. No synchronous digest, disk, replay, full graph layout, extra frame wait or animation-completion dependency. Iterate **every** indexed tick, input, same-minute node, start, busy handle and endpoint in both seats. At a terminal boundary test its lawful inspection/fork control. **p95 and worst observed strictly <16ms.** Report device/browser/sample count, event-to-handler delay, worker transit, usable end, and cold verify/index separately. An immediate preview or CSS switch alone fails. |
| Bundles, fonts and portability | Entry JS ≤200 KiB gzip. Core worker plus two launch data assets ≤350 KiB gzip. Portable HTML ≤8 MiB and complete static release ≤100 MiB. Measure emitted artifacts including shared chunks once. List font/media bytes separately. Pin/hash both §2 WOFF2 files, verify OFL notices, zero remote font requests and zero font-induced layout shift. Test renamed Pages base, prepared cache, update interruption, supplied portable HTML opened with empty cache/offline, and both independently readable exports. Include the same logic’s cooperative engine adapter if a local worker is blocked. |
| Privacy, durability and services | Deny first IndexedDB write, exhaust mid-run, interrupt transaction, race two tabs and clear storage. Resume/export/import exact accepted tree. Labels match durability. Disable both optional capabilities independently, verify deadline/fallback and no implicit publish. Test inline/hosted/file handoff and return, 30-day record expiry vs supported/retired runner, no fabricated summary, 29/30 verified metric threshold, opt-in and UTC midnight. Inspect private markers in DOMs, URLs, network, logs and exports including Maker’s single disclosed destination. Distinguish provider timeout, admission failure and five-second inconclusive. |
| Decision evidence and trade-offs | On S5 verify separate seat/physical outcome, all four axes, reason links, disabled feature and open duty. Match the 4:00 equal-horizon costs of **0 failed / $250** and **21 failed / $210**. Repeat with different end times, new epoch, identical prefix, no TTR, and detached root. Show the returned branch’s earliest observable divergence. Compare rendered output with §5 stress fixtures and offline card/report data. |

### Twelve Run 6A gap closures

| Locked gap | Where to exercise it | Binary observation |
|---|---|---|
| G01 · reading, acquisition, rollout | S2 HUD/probe/staged mitigation | A real reading minute costs 0s, one exact probe advances 30s, the change has separate acceptance, effect and verification dates. |
| G02 · same-minute forks / Back | S5 tree and list | Independently identify Playing, Inspecting, baseline, parent and before/tick/endpoint at 1:30. Back restores cursor and focus. |
| G03 · knowledge scope / receipt lag | S3 at 4:00 and 4:30 | Only delivered evidence appears. Technical time, receipt time, two reviewed orders and region still open are separately legible. |
| G04 · accidental or repeated commit | S2/S3 selectors, suggestions, Apply/Send | Select fills/arms only, final named control commits once, stale request preserves proposal, repair/fork is available. |
| G05 · repeat entry and Daily | S1 original/returning | Direct seat links remain primary. Resume first attempt, new variation and practice replay have distinct labels and identities. |
| G06 · other seat | S5 fresh-practice action | New root, same start, 0:00 and named simulated counterpart. Cross-seat roots cannot claim a causal diff. |
| G07 · memory vs durable vs published | HUD/S1/S6 | Action accepted independently of transaction. First failure has full-tree export. Interrupted save offers last intact head. |
| G08 · provider and proof | S7 | One disclosed provider call, editable topic and separate local stages. Failed condition and inconclusive both preserve built-in play. |
| G09 · intrusive arrivals | S2/S3 while reading or editing | Stable scroll anchor, caret and focus. Unread batch and one polite consequence at most per relevant action/batch. |
| G10 · phone crowding | S6 at 390/360. S3 with keyboard | Boundary, due duty and primary action precede list. Draft persists across reflow. Ordinary scroll reaches Send. |
| G11 · mixed horizons and denominators | S2/S5 | See raw waiters beside any capped queue, distinct originals vs retries, B−A through shorter endpoint and uncovered tail. |
| G12 · Daily exposure / retired substitution | S5/S6 preview and reveal | Warn before viewing, record exposure before future read. Completed eligible result persists. Latest edition opens a clearly fresh root. |

### PRD acceptance trace

The source tests in Run 2 §6 and the Run 6A §8 trace retain their full binary definitions. The table names the specific UI or paired observation that the build plan must carry into each test. Shell inspection verifies placement. The originating test verifies the engine, storage, network or human result behind it.

| ID | Surface(s) | Build-plan observation |
|---|---|---|
| AC-01 | S1–S5 | Exactly two flagship seat entries. Each direct route completes solo, through diagnosis and debrief, with no login/key/prior completion. |
| AC-02 | S2/S3 | Reproduce shared region/clock/queue, scoped to each seat. Raw pool reaches lead only by attributed relay. Support briefing changes repeat inquiries while immediate occupancy matches. |
| AC-03 | S2–S5 | Repeat same pinned start and ordered inputs in fresh browsers, varying real reading time. Visible facts, queue, obligations, clock and four axes agree at each decision. |
| AC-04 | S1–S3 | Four starts × both seats offline. Paid pre-scale reading distinguishes resource, scale worsens pool contention and helps processor completions. Early/late Billing supports different claims at the first deadline. |
| AC-05 | S1–S5 | Outside contributor adds the fictional partner-key case in one file, then discovers, completes two routes, verifies, forks, compares and exports through these same components. Recheck both original runs. |
| AC-06 | S1/S6/S7 | Build/import/generation use identical admission. Reject broken ref, executable content and cosmetic duplicate policy with path/condition. Pass includes exact versions, no-action and distinct witnesses. |
| AC-07 | S1/S6/S7 | Preserve original MIT notice and attribution plus separate material notices. Single file and two-scenario pack round-trip selected identities and references. Changed content under same revision prompts conflict. |
| AC-08 | S2/S3 | Read/draft/free review holds time. Accepted action charges once. Duplicate reuses original receipt, stale head preserves proposal and last accepted boundary can resume. |
| AC-09 | S2 | One projection supplies measures, affected path, timed alert and teammate report. Show units/window/source/timestamp and explicit Unknown where unsampled. |
| AC-10 | S2 | Same exact probe by typing and chip has same target, cost, time and outcome. History/completion/typo supported, unknown command gives example and 0s. |
| AC-11 | S2/S5 | Two free rereads then paid resource sample. Fork pre-scale. Pool wait versus scale changes raw waiters and payment timeouts at the same time. |
| AC-12 | S2/S5 | Rollback acceptance, lag interval, effective revision, old queued work and two later drain samples remain visible. Mid-lag fork preserves pending work. |
| AC-13 | S2/S5 | Both qualifying preserve-feature/degraded routes earn Recovery. Earlier restoration carries feature exposure. No sequence deduction for containment before diagnosis. |
| AC-14 | S2/S4/S5 | Stale, suppressed and all-refused windows cannot close. Alternative lawful order can recover. Ending impaired shows owner/check and null TTR. |
| AC-15 | S3 | Edit each dispatch field, remove and reorder, review/edit/review/send. Only final structured fields create deliveries/obligations. |
| AC-16 | S3 | Trigger scoped Support, VP and Sales consequences. Show speaker/time/audience, pending vs acknowledged authority and traceable trust/demand/morale effects. |
| AC-17 | S3/S5 | Direct delivery and acknowledged liaison’s actual public delivery can both meet cadence with honest unknown cause and open duties. Counterpart’s physical work is context only. |
| AC-18 | S3/S5 | Same facts at due time, contact vs restoration promise. On-time update, unsupported assurance, temporary relief and one later miss remain attributable. |
| AC-19 | S3/S5 | Link correction to original, request owner, observe acknowledgement, deliver replacement at due. Earlier miss and customer impact persist. |
| AC-20 | S3–S5 | Hidden cause swap with frontier fixed preserves send-time grade. Equal structured fields with changed prose/order/tone preserve all axes. |
| AC-21 | S4 | Matched supported mechanism confirms cause. Deployment timestamp alone and calibrated unknown with next check retain their actual verdicts. Equivalent aliases earn equal credit. |
| AC-22 | S4/S5 | Four independent reasons link facts then, actor/authority, time and consequence. N/A explains missing opportunity. When only the customer claim changes, the engineering trajectory holds and the applicable claim judgment changes. |
| AC-23 | S5 | Replace every selected input from its prestate, including two decisions at one time. Preserve start, tick, endpoint, pending obligations, future events and original siblings. |
| AC-24 | S5/S6 | Tree/list give common ancestor, first unequal decision and earliest visible effect. Customer/feature/promise/time differences use the common endpoint, signed units and uncovered tail. Unrelated histories stay separate. |
| AC-25 | S5/S6 | Export and reopen distinct standalone spoiler-safe card and complete full report offline. Without created link offer companion replay. Check ten report groups and zero network. |
| AC-26 | S5 | TTR per run, restored-only 3:00 mean across two and one unresolved, blast unit. Two distinct confirmed reviewed seeds in the same seat plus qualifying outcome for Systems Investigator. |
| AC-27 | S1–S6 | Complete both seats, variation, diagnosis, fork, comparison and export with empty storage on reachable static hosting, then with paused/unreachable/quota failures. Repeat offline with prepared cache and a clean supplied edition. |
| AC-28 | S1/S2/S3/S5 | Exact saved node/clock/obligations survive reload. First denied or quota write shows session-only plus full tree export. Finish/fork in memory and restore file in writable browser. |
| AC-29 | S1/S6 | Interrupted transaction exposes intact head. Cleared store accepts compatible export. Corrupt/incompatible imports preserve every existing branch and have explicit exits. |
| AC-30 | S5/S6 | Share pending effect/obligation at exact boundary. Guest plays owned copy, returns branch. Original retained and duplicate return deduped. Repeat by offline file. |
| AC-31 | S5/S6 | For missing, expired, corrupt, unsupported, denied, quota and silent failures, name the known condition and offer import or local entry. Offer export for failed publish. Fallback visible ≤5s and fresh run labeled. |
| AC-32 | S1/S5 | Same UTC date, edition and seat across zones gives same start. Midnight changes new entry only. Changing any cohort field excludes the result. |
| AC-33 | S5 | No upload before opt-in. Trusted replay deduplicates and excludes fork/guided/exposed/unsupported or inflated claims. Public readers see aggregates only. |
| AC-34 | S5 | 29 non-null verified values gives local compare, 30 gives eligible percentile/median with sample/window/seat/unresolved and companions. Disconnect clears stale percentile. |
| AC-35 | S1/S2/S3/S6 | Deep-link/reload each seat and fork entry under renamed free Pages project path with no service credentials. Download and use static portable edition fully offline. |
| AC-36 | S5–S7 | Actual share/return/card contains no private markers, unsent prose/topic/key. Original has no guest write permission. Unshared runs isolated. Sealed future requires deliberate reveal. |
| AC-37 | S1/S7 | Browser and self-host Maker show origin, key lifetime and payload, one explicit request then local checks. Flagships/variants work without a key. |
| AC-38 | S7 | Instrument logs, storage, exports and network. Key exists only in volatile session and authorized provider request. Denied/quota/offline/CORS/timeout gives reason, manual retry and built-in seed. Previous run preserved. |
| AC-39 | S7 | No-action baseline, timely independent routes, wrong turn/repair and replay proof. Reject impossible clue, unauthorized required act, cosmetic routes and all-refusal. Watchdog yields inconclusive. Exact proven instance/set only. |
| AC-40 | S1/S6/S7 | Play admitted case, export original MIT JSON with confirmed authorship, import without provider in second install, reproduce both routes and grades. Private/unranked until separately admitted. |
| AC-41 | S7 | Capped stand-in test uses same destination review/validator for accepted, invalid and quota. Public v1 never calls a shared-key service. |
| AC-42 | S1–S3 | Time real first-time operators from landing to single-activation seat and first meaningful action, ≥2/3 per seat within 15s. |
| AC-43 | S1–S3 | 3/6/10/15-second observable order, one alert/evidence/task, second probe or next editor group reachable immediately after first action. |
| AC-44 | S2–S6 | Complete both seats by keyboard through pin, send, verification, graph and equivalent list, diff and export. Visible focus and stable transcript during interrupt. |
| AC-45 | All | 360px and 1280px at 200% zoom, no horizontal page scrolling. Monochrome status cues, accessible chart values/path, full reduced-motion parity. |
| AC-46 | S2–S5 | Distinguish loading, unknown, stale, quota and confirmed. Charts label measure/unit/window/time, peer vs measured alert attributed, unresolved owner/check/contact explicit. |

### Later tooling for the new coding repository

These commands are for the new coding repository only, run from its root. They install authoring or development tools. Keep them outside the app’s runtime, offline package and simulation identity. For repeatable reviews record the resolved tool version or source commit with the evidence. The named critique and motion checks use Impeccable and Emil’s skill pack. Reticle supplies separate browser evidence. The other craft references are optional.

| Purpose | Exact command for the coding phase | Where to use it |
|---|---|---|
| Impeccable, project-scoped Codex provider | `npx impeccable install --providers=codex --scope=project` | Use the installed skill’s `critique` and `audit` on named routes. For detection use `npx impeccable detect src/` (or the actual UI source directory) and `npx impeccable detect http://localhost:5173` with the actual served URL/fragment. [Installer and detector](https://github.com/pbakaus/impeccable) |
| Emil’s UI skills | `npx skills@latest add emilkowalski/skills` | Choose project scope. Select `animate`, `remove-animations`, `review-animations`, `break-ui` and `pick-ui-library`. Invoke the individual skills in the host’s supported syntax. [Official installer](https://github.com/emilkowalski/skills) |
| Modern Web Guidance | `npx modern-web-guidance@latest install` | Choose the coding project in the installer. A single lookup also works with `npx modern-web-guidance@latest search "prefers-reduced-motion"`. [Official CLI](https://github.com/GoogleChrome/modern-web-guidance) |
| Hallmark / visual Anti-Slop | `npx skills add nutlope/hallmark` and, separately, `npx skills add miqdadbadjuber/anti-slop` | Choose project scope and the UI/mobile/copy guidance needed. The local Oxlint installer serves a different purpose. [Hallmark](https://github.com/Nutlope/hallmark) · [Visual Anti-Slop](https://github.com/miqdadbadjuber/anti-slop) |
| Reticle dev-only browser verification | `npx @reticlehq/server init --dry-run` then `npx @reticlehq/server init --no-prompt-capture` in the new repo at the integration milestone. For a multi-app repo target the existing web app with the documented `--app` option. | Connect the actual dev build, restart/reload as needed, check `npx @reticlehq/server status`, then run the §6 verify/debug workflows. Keep real provider credentials out of the dev instrumentation. [Reticle setup](https://github.com/reticlehq/reticle) · [Verification workflow](https://github.com/reticlehq/reticle/blob/main/skills/verify-ui-change/SKILL.md) |

### Disposition for the final audit

The light ledger trades a separate night palette for one controlled set of ink relationships across play, print and offline sharing. The two complete typefaces add about 214.3 KiB of WOFF2 transfer. The phone trades a full graph canvas for complete chronological actions. The hot-fork contract makes pre-indexing and a small immediate React update more important than any visual flourish. If the frame test fails, remove optional marks and fix the worker-to-input path, then rerun every ready boundary. A loader or faster-looking preview cannot discharge the test.

Run 6B’s deliverable is this file. Its scope covers all seven screens, the twelve gap checks, the full sixteen-role semantic palette and expanded Run 6A state registry, twenty principles and AC-01 through AC-46. The fresh Run 7 final audit can use the traced gates above to turn these design choices into measured build-plan milestones.
