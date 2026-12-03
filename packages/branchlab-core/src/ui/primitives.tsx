/**
 * Shared warm-ivory primitives (06b §4). Native elements first; one real focus target per
 * action; marks are decorative SVG beside a word that carries the meaning; colour comes only
 * from tokens. Nothing here starts a timer, reads storage or touches the network.
 */
import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode, Ref } from "react";
import { clock, count, money, percent, UNKNOWN_TEXT } from "./format.ts";
import { stateEntry, ROLE_MARK } from "./states.ts";
import type { AliasRole, MarkKind, StateKey, StateRole } from "./states.ts";
import type { ClockView, RunHeaderView, SamplePoint, SaveView, Ticks, ValueFormat } from "./view.ts";
import type { Cue } from "./sound.ts";

/* ---------- Marks ---------- */

const MARK_PATHS: Readonly<Record<MarkKind, ReactNode>> = {
  nominal: (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M5.2 8.3l2 2 3.7-4.1" />
    </>
  ),
  degraded: (
    <>
      <path d="M8 1.8 14.6 13.8H1.4Z" />
      <path d="M8 1.8 1.4 13.8H8Z" className="bl-mark__fill" />
    </>
  ),
  critical: <path className="bl-mark__fill" fillRule="evenodd" d="M8 1.2 15.2 14.4H.8Z M7.1 5.4h1.8v4.6H7.1Z M7.1 11h1.8v1.8H7.1Z" />,
  "confirmed-evidence": (
    <>
      <rect x="2" y="2" width="12" height="12" rx="1" />
      <path d="M4.8 8.2l2.1 2.1 4.3-4.6" />
    </>
  ),
  "unverified-lead": (
    <>
      <path d="M8 1.5 12.5 6 8 10.5 3.5 6Z" />
      <path d="M8 10.5V15" strokeDasharray="1.6 1.4" />
    </>
  ),
  "open-unknown": (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M6.1 6.3a1.95 1.95 0 1 1 2.9 1.7c-.6.35-1 .75-1 1.45v.4" />
      <circle cx="8" cy="11.75" r=".95" className="bl-mark__fill" />
    </>
  ),
  "paused-reading": <path d="M5.5 3v10M10.5 3v10" />,
  "time-committed": <path d="M2 4.5v7M14 4.5v7M4 8h7.2M9 5.6 11.4 8 9 10.4" />,
  "armed-step-2": <path d="M10.5 2.5H4.5v11h6" />,
  "in-memory-unsaved": <path d="M2 7v6.5h3.5M10.5 13.5H14V7M2 7h3M11 7h3" />,
  "saved-local": <path d="M2 7v6.5h12V7M5.3 6.6l2 2 3.6-4.1" />,
  "lag-pending": <path d="M4.5 2h7L8 8l3.5 6h-7L8 8Z" />,
  "promise-active": <path d="M4 1.8v12.4M4 2.5l8 3-8 3M2 14.2h5" />,
  "promise-missed": <path d="M4 1.8v5M4 9.6v4.6M4 2.5l8 3-4.4 1.65M9.6 11.2l3.8 3.8M13.4 11.2l-3.8 3.8" />,
  "fork-active": (
    <>
      <path d="M8 11.6V8.5M8 8.5 4 3M8 8.5 12 3M3.5 12.6h9M3.5 14.8h9" />
      <circle cx="8" cy="8.5" r="1.7" className="bl-mark__fill" />
    </>
  ),
  "retired-readonly": (
    <>
      <path d="M10.5 7V1.5H2v12h5M4 4.5h4.5M4 7h4.5M4 9.5h2.5" />
      <rect x="8.6" y="9.6" width="5.8" height="4.9" rx=".6" className="bl-mark__fill" />
      <path d="M10 9.6V8.3a1.5 1.5 0 0 1 3 0v1.3" />
    </>
  ),
  "ink-dot": <rect x="5.25" y="5.25" width="5.5" height="5.5" className="bl-mark__fill" />,
  "chevron-down": <path d="M3.5 6l4.5 4.5L12.5 6" />,
  "chevron-right": <path d="M6 3.5l4.5 4.5L6 12.5" />,
  cross: <path d="M4 4l8 8M12 4l-8 8" />,
  dash: <path d="M3 8h10" />,
  tick: <path d="M3.2 8.4l3.1 3.1 6.5-7" />,
  half: (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M8 1.75a6.25 6.25 0 0 0 0 12.5Z" className="bl-mark__fill" />
    </>
  ),
  speech: <path d="M2.5 3h11v7.5H7l-3 2.8v-2.8H2.5Z" />,
  instrument: <path d="M2.5 11a5.5 5.5 0 0 1 11 0M8 11l3-4.2M2 13.5h12" />,
  plug: <path d="M5.5 1.8v3M10.5 1.8v3M3.8 4.8h8.4v2.7a4.2 4.2 0 0 1-8.4 0ZM8 11.7v2.5" />,
  key: (
    <>
      <circle cx="5.2" cy="8" r="3" />
      <path d="M8.2 8h6M12.2 8v2.6M14.2 8v1.8" />
    </>
  ),
};

export interface MarkProps {
  readonly kind: MarkKind;
  readonly size?: 16 | 20 | 24;
}

/** Decorative state mark. The adjacent text supplies the accessible name. */
export function Mark({ kind, size = 16 }: MarkProps) {
  return (
    <svg
      className="bl-mark"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth={size === 16 ? 1.75 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      data-mark={kind}
    >
      {MARK_PATHS[kind]}
    </svg>
  );
}

function toneOf(role: AliasRole): string {
  return role === "ink" ? "var(--ink)" : `var(--state-${role})`;
}

export interface StateLabelProps {
  /** Registry alias such as `branch-predecision`. */
  readonly state: StateKey;
  /** Short status word, coloured with its mark. */
  readonly word: string;
  /** Neutral detail after the word: target, scope, time or reason. */
  readonly children?: ReactNode;
  readonly size?: 16 | 20 | 24;
}

/** Mark + status word + neutral detail. Colour never stands alone (06b §2). */
export function StateLabel({ state, word, children, size = 16 }: StateLabelProps) {
  const entry = stateEntry(state);
  const tone = `var(--${entry.family}-${entry.key})`;
  return (
    <span className="bl-state" data-state={state} data-role={entry.role}>
      <span className="bl-state__mark" style={{ color: tone }}>
        <Mark kind={entry.mark} size={size} />
      </span>
      <span className="bl-state__text">
        <span className="bl-state__word" style={{ color: tone }}>
          {word}
        </span>
        {children === undefined ? null : <span className="bl-state__detail"> {children}</span>}
      </span>
    </span>
  );
}

/** Role mark + word for a severity or role with no more specific registry alias (06b §2 ledger rows). */
export function RoleLabel({ role, word, children, size = 16 }: { readonly role: StateRole; readonly word: string; readonly children?: ReactNode; readonly size?: 16 | 20 | 24 }) {
  const tone = toneOf(role);
  return (
    <span className="bl-state" data-role={role}>
      <span className="bl-state__mark" style={{ color: tone }}>
        <Mark kind={ROLE_MARK[role]} size={size} />
      </span>
      <span className="bl-state__text">
        <span className="bl-state__word" style={{ color: tone }}>
          {word}
        </span>
        {children === undefined ? null : <span className="bl-state__detail"> {children}</span>}
      </span>
    </span>
  );
}

/** Role-only mark for places that have no registry alias of their own. */
export function RoleMark({ role, size = 16 }: { readonly role: AliasRole; readonly size?: 16 | 20 | 24 }) {
  return (
    <span className="bl-state__mark" style={{ color: toneOf(role) }}>
      <Mark kind={ROLE_MARK[role]} size={size} />
    </span>
  );
}

/* ---------- Time ---------- */

function isoDuration(ticks: Ticks): string {
  const seconds = ticks * 30;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `PT${String(minutes)}M${String(rest)}S`;
}

/** Elapsed incident time in tabular mono with a machine-readable duration. */
export function Elapsed({ ticks }: { readonly ticks: Ticks }) {
  return (
    <time className="bl-num" dateTime={isoDuration(ticks)}>
      {clock(ticks)}
    </time>
  );
}

export interface RuledRowProps {
  readonly tick: Ticks | null;
  readonly children: ReactNode;
  readonly id?: string;
  readonly className?: string;
}

/** One row of the ruled time column: elapsed time in the gutter, actor and record to its right. */
export function RuledRow({ tick, children, id, className }: RuledRowProps) {
  return (
    <li className={className === undefined ? "bl-ruled__row" : `bl-ruled__row ${className}`} id={id}>
      <span className="bl-gutter">{tick === null ? <span className="bl-num">—</span> : <Elapsed ticks={tick} />}</span>
      <div className="bl-ruled__body">{children}</div>
    </li>
  );
}

export function RuledList({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <ol className="bl-ruled" aria-label={label}>
      {children}
    </ol>
  );
}

/** HUD clock: incident time holds while the reader reads; no interval, no countdown. */
export function Clock({ clock: view }: { readonly clock: ClockView }) {
  switch (view.mode) {
    case "holding":
      return (
        <p className="bl-clock">
          <StateLabel state="time-holding-for-input" word={clock(view.tick)}>
            incident time · holds while you read
          </StateLabel>
        </p>
      );
    case "acquiring":
    case "compulsory-busy":
      return (
        <p className="bl-clock">
          <StateLabel state={view.mode === "acquiring" ? "time-acquiring" : "time-compulsory-busy"} word={clock(view.tick)}>
            incident time · {view.busyLabel ?? "acquisition"} until {view.busyUntil === null ? "—" : clock(view.busyUntil)}
          </StateLabel>
        </p>
      );
    case "explicit-wait":
      return (
        <p className="bl-clock">
          <StateLabel state="time-explicit-wait" word={clock(view.tick)}>
            incident time · waiting until {view.busyUntil === null ? "—" : clock(view.busyUntil)}
          </StateLabel>
        </p>
      );
    case "ended":
      return (
        <p className="bl-clock">
          <StateLabel state="time-ended" word={clock(view.tick)}>
            incident time · ended at the assessed horizon
          </StateLabel>
        </p>
      );
  }
}

/* ---------- Durability ---------- */

export interface SaveStatusProps {
  readonly save: SaveView;
  readonly onExport: () => void;
}

/** Local durability. "Saved on device" only after the whole transaction commits (06b §4). */
export function SaveStatus({ save, onExport }: SaveStatusProps) {
  switch (save.state) {
    case "accepted-in-memory":
      return <StateLabel state="save-accepted-in-memory" word="In memory">at head {save.head}</StateLabel>;
    case "saving":
      return <StateLabel state="save-saving" word="In memory · saving">head {save.head}</StateLabel>;
    case "saved-on-device":
      return (
        <StateLabel state="save-saved-on-device" word="Saved on device">
          head {save.head} at {clock(save.tick)}
        </StateLabel>
      );
    case "last-intact":
      return (
        <StateLabel state="save-last-intact" word="Last intact save">
          head {save.head} at {clock(save.tick)}
        </StateLabel>
      );
    case "session-only":
    case "space-warning":
      return (
        <span className="bl-save-risk">
          {save.state === "session-only" ? (
            <StateLabel state="save-session-only" word="Session only · export before closing" />
          ) : (
            <StateLabel state="save-space-warning" word="Storage almost full · export before deleting" />
          )}
          <button type="button" className="bl-button bl-button--quiet" onClick={onExport}>
            Export replay
          </button>
        </span>
      );
  }
}

/* ---------- Run header (HUD strip) ---------- */

function boundaryText(header: RunHeaderView): string {
  const from = header.playing.from;
  if (from === null || header.playing.parentName === null) return "";
  const kind = from.kind === "predecision" && from.decision !== null ? `before decision ${String(from.decision)}` : from.kind;
  return ` · from ${header.playing.parentName}, ${kind} at ${clock(from.tick)}`;
}

export interface RunHeaderProps {
  readonly header: RunHeaderView;
  readonly onExport: () => void;
  readonly extra?: ReactNode;
  /** Live game meters (seat-specific), shown between the clock and the save badge. */
  readonly meters?: ReactNode;
}

/** Full durability line for the save badge's tooltip; the visible badge keeps only the word. */
function saveTitle(save: SaveView): string {
  switch (save.state) {
    case "saved-on-device":
      return `Saved on device · head ${save.head} at ${clock(save.tick)}`;
    case "last-intact":
      return `Last intact save · head ${save.head} at ${clock(save.tick)}`;
    case "accepted-in-memory":
      return `In memory · head ${save.head}`;
    case "saving":
      return `Saving · head ${save.head}`;
    case "session-only":
      return "Session only · export before closing";
    case "space-warning":
      return "Storage almost full · export before deleting";
  }
}

/** 48px-min run strip: identity → playing branch → clock → seat meters → durability (06b §4 HUD). */
export function RunHeader({ header, onExport, extra, meters }: RunHeaderProps) {
  const name = header.playing.title ?? header.playing.name;
  const suffix = header.playing.title === null ? "" : ` (${header.playing.name} · ${header.playing.id.slice(0, 6)})`;
  return (
    <section className={meters === undefined ? "bl-hud" : "bl-hud bl-hud--meters"} aria-label="Run">
      <div className="bl-hud__identity">
        <p className="bl-hud__line" title={`${header.incident} · ${header.seatTitle} · Seed ${String(header.seed)} · ${header.edition}${header.mode === null ? "" : ` · ${header.mode}`}`}>
          {header.incident} · {header.seatTitle} · Seed <span className="bl-num">{header.seed}</span> · {header.edition}
          {header.mode === null ? null : ` · ${header.mode}`}
        </p>
        <p className="bl-hud__line">
          <StateLabel state="branch-active-branch" word={`Playing ${name}`}>
            {suffix}
            {boundaryText(header)}
          </StateLabel>
        </p>
        {header.lastAccepted === null ? null : <p className="bl-hud__line bl-meta" title={`Last accepted · ${header.lastAccepted}`}>Last accepted · {header.lastAccepted}</p>}
      </div>
      <div className="bl-hud__clock">
        <Clock clock={header.clock} />
        {extra}
      </div>
      {meters === undefined ? null : <div className="bl-hud__meters">{meters}</div>}
      <div className="bl-hud__save" title={saveTitle(header.save)} data-save={header.save.state}>
        <SaveStatus save={header.save} onExport={onExport} />
      </div>
    </section>
  );
}

/* ---------- Values ---------- */

export function formatValue(value: number, format: ValueFormat): string {
  switch (format) {
    case "count":
      return count(value);
    case "bp":
      return percent(value);
    case "money-cents":
      return money(value);
    case "ms":
      return `${count(value)} ms`;
  }
}

export interface ValueProps {
  readonly value: number | null;
  readonly format: ValueFormat;
  readonly unit?: string;
}

/** A measured value in tabular mono. Unknown is a dash plus the word, never 0. */
export function Value({ value, format, unit }: ValueProps) {
  if (value === null) {
    return (
      <span className="bl-unknown">
        <span className="bl-num">—</span> Unknown
      </span>
    );
  }
  return (
    <span className="bl-value">
      <data className="bl-num" value={String(value)}>
        {formatValue(value, format)}
      </data>
      {unit === undefined || unit === "" ? null : <span className="bl-unit">{`\u00a0${unit}`}</span>}
    </span>
  );
}

export { UNKNOWN_TEXT };

/* ---------- Buttons: arm → confirm ---------- */

export interface CommitButtonProps {
  readonly label: string;
  /** Identity of the reviewed payload and head. A new key re-enables one activation. */
  readonly armKey: string;
  readonly onCommit: () => void;
  readonly disabled?: boolean;
  readonly describedBy?: string;
  readonly buttonRef?: Ref<HTMLButtonElement>;
  /** Optional micro-sound played on activation when sound is on (default: confirm chime). */
  readonly sfx?: Cue;
}

/**
 * The single named final control (Apply / Send / Submit). Native click commits once per
 * reviewed payload; key repeat and repeated activation are ignored. Pointer press moves only
 * the inner plate one pixel; the hitbox never moves (06b §3 B · press).
 */
export function CommitButton({ label, armKey, onCommit, disabled = false, describedBy, buttonRef, sfx = "click" }: CommitButtonProps) {
  const fired = useRef<string | null>(null);
  const [pressed, setPressed] = useState(false);
  const release = useCallback(() => setPressed(false), []);
  return (
    <button
      type="button"
      ref={buttonRef}
      className="bl-commit"
      disabled={disabled}
      aria-describedby={describedBy}
      data-pressed={pressed ? "" : undefined}
      data-sfx={sfx}
      onPointerDown={(event) => {
        if (event.button === 0) setPressed(true);
      }}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onKeyDown={(event) => {
        if (event.repeat) event.preventDefault();
        if (event.key === "Escape") setPressed(false);
      }}
      onClick={() => {
        setPressed(false);
        if (fired.current === armKey) return;
        fired.current = armKey;
        onCommit();
      }}
    >
      <span className="bl-commit__plate">{label}</span>
    </button>
  );
}

export interface ArmedPreviewProps {
  readonly title: string;
  readonly children: ReactNode;
  readonly onCancel: () => void;
  readonly commit: ReactNode;
  readonly id?: string;
}

/**
 * Armed review region: amber bracket, the full preview, then the named commit and Cancel in
 * normal flow (06b §4 "Deliberate arm → confirm"). Escape cancels and the caller restores focus.
 */
export function ArmedPreview({ title, children, onCancel, commit, id }: ArmedPreviewProps) {
  const headingId = useId();
  return (
    <section
      className="bl-armed"
      aria-labelledby={headingId}
      id={id}
      onKeyDown={(event: KeyboardEvent<HTMLElement>) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onCancel();
        }
      }}
    >
      <span className="bl-armed__accent" aria-hidden="true" />
      <h3 className="bl-armed__title" id={headingId}>
        <StateLabel state="shell-preview" word="Review">
          {title}
        </StateLabel>
      </h3>
      <div className="bl-armed__body">{children}</div>
      <div className="bl-armed__actions">
        {commit}
        <button type="button" className="bl-button bl-button--quiet" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </section>
  );
}

/* ---------- Toolbar ---------- */

export interface ToolbarItem {
  readonly id: string;
  readonly label: ReactNode;
  readonly accessibleName: string;
  readonly disabled?: boolean;
}

export interface ToolbarProps {
  readonly label: string;
  readonly items: readonly ToolbarItem[];
  readonly onActivate: (id: string) => void;
  readonly describedBy?: string;
}

/** APG toolbar: one tab stop, Left/Right/Home/End roving focus, Enter/Space activate. */
export function Toolbar({ label, items, onActivate, describedBy }: ToolbarProps) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = Math.min(active, Math.max(0, items.length - 1));
  const move = (next: number) => {
    const bounded = (next + items.length) % items.length;
    setActive(bounded);
    refs.current[bounded]?.focus();
  };
  return (
    <div
      role="toolbar"
      aria-label={label}
      aria-describedby={describedBy}
      className="bl-toolbar"
      onKeyDown={(event) => {
        if (items.length === 0) return;
        if (event.key === "ArrowRight") move(index + 1);
        else if (event.key === "ArrowLeft") move(index - 1);
        else if (event.key === "Home") move(0);
        else if (event.key === "End") move(items.length - 1);
        else return;
        event.preventDefault();
      }}
    >
      {items.map((item, i) => (
        <button
          key={item.id}
          type="button"
          className="bl-chip"
          ref={(el) => {
            refs.current[i] = el;
          }}
          tabIndex={i === index ? 0 : -1}
          aria-label={item.accessibleName}
          aria-disabled={item.disabled === true ? "true" : undefined}
          onFocus={() => setActive(i)}
          onClick={() => {
            if (item.disabled === true) return;
            onActivate(item.id);
          }}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Tree ---------- */

export interface TreeItem {
  readonly id: string;
  readonly level: number;
  readonly label: string;
  readonly detail: ReactNode;
  readonly parentId: string | null;
  readonly hasChildren: boolean;
  readonly expanded: boolean;
}

export interface TreeProps {
  readonly label: string;
  readonly items: readonly TreeItem[];
  readonly selectedId: string;
  readonly onInspect: (id: string) => void;
  readonly onToggle: (id: string, expanded: boolean) => void;
}

/** APG tree view: one tab stop with roving focus; Enter inspects; arrows never fork. */
export function Tree({ label, items, selectedId, onInspect, onToggle }: TreeProps) {
  const selected = Math.max(0, items.findIndex((item) => item.id === selectedId));
  const [focusIndex, setFocusIndex] = useState(selected);
  const refs = useRef<(HTMLLIElement | null)[]>([]);
  const index = Math.min(focusIndex, Math.max(0, items.length - 1));
  const focusAt = (next: number) => {
    const bounded = Math.max(0, Math.min(items.length - 1, next));
    setFocusIndex(bounded);
    refs.current[bounded]?.focus();
  };
  const siblings = (item: TreeItem) => items.filter((other) => other.parentId === item.parentId);
  return (
    <ul
      role="tree"
      aria-label={label}
      className="bl-tree"
      onKeyDown={(event) => {
        const item = items[index];
        if (item === undefined) return;
        switch (event.key) {
          case "ArrowDown":
            focusAt(index + 1);
            break;
          case "ArrowUp":
            focusAt(index - 1);
            break;
          case "Home":
            focusAt(0);
            break;
          case "End":
            focusAt(items.length - 1);
            break;
          case "ArrowRight":
            if (item.hasChildren && !item.expanded) onToggle(item.id, true);
            else if (item.hasChildren) focusAt(index + 1);
            break;
          case "ArrowLeft":
            if (item.hasChildren && item.expanded) onToggle(item.id, false);
            else if (item.parentId !== null) focusAt(items.findIndex((other) => other.id === item.parentId));
            break;
          case "Enter":
          case " ":
            onInspect(item.id);
            break;
          default:
            return;
        }
        event.preventDefault();
      }}
    >
      {items.map((item, i) => {
        const peers = siblings(item);
        return (
          <li
            key={item.id}
            role="treeitem"
            ref={(el) => {
              refs.current[i] = el;
            }}
            tabIndex={i === index ? 0 : -1}
            aria-level={item.level}
            aria-setsize={peers.length}
            aria-posinset={peers.indexOf(item) + 1}
            aria-expanded={item.hasChildren ? item.expanded : undefined}
            aria-selected={item.id === selectedId}
            className="bl-tree__item"
            data-indent={Math.min(4, item.level - 1)}
            onFocus={() => setFocusIndex(i)}
            onClick={() => onInspect(item.id)}
          >
            <span className="bl-tree__label">{item.label}</span>
            <span className="bl-tree__detail">{item.detail}</span>
          </li>
        );
      })}
    </ul>
  );
}

/* ---------- Plot ---------- */

/** Equal-width tick buckets keeping the latest point per bucket, at most `cap` points (04 §11). */
export function thin(points: readonly SamplePoint[], horizon: Ticks, cap = 240): readonly SamplePoint[] {
  if (points.length <= cap) return points;
  const width = Math.max(1, Math.ceil((horizon + 1) / cap));
  const buckets = new Map<number, SamplePoint>();
  for (const point of points) buckets.set(Math.floor(point.tick / width), point);
  return [...buckets.values()];
}

export interface SparklineProps {
  readonly points: readonly SamplePoint[];
  readonly horizon: Ticks;
  readonly domainMax: number;
  readonly width?: number;
  readonly height?: number;
  readonly dashed?: boolean;
}

/** 72×24 sparkline: straight segments between observed samples, gaps for unknown windows. */
export function Sparkline({ points, horizon, domainMax, width = 72, height = 24, dashed = false }: SparklineProps) {
  const shown = thin(points, horizon);
  const x = scaleLinear().domain([0, Math.max(1, horizon)]).range([2, width - 2]);
  const y = scaleLinear().domain([0, Math.max(1, domainMax)]).range([height - 2, 2]);
  const path =
    line<SamplePoint>()
      .defined((p) => p.value !== null)
      .x((p) => x(p.tick))
      .y((p) => y(p.value ?? 0))(shown) ?? "";
  const last = [...shown].reverse().find((p) => p.value !== null);
  return (
    <svg className="bl-spark" width={width} height={height} viewBox={`0 0 ${String(width)} ${String(height)}`} aria-hidden="true" focusable="false">
      <path d={path} fill="none" stroke="currentColor" strokeWidth={2} strokeDasharray={dashed ? "6 4" : undefined} strokeLinejoin="round" />
      {last === undefined || last.value === null ? null : <circle cx={x(last.tick)} cy={y(last.value)} r={2.5} fill="currentColor" />}
    </svg>
  );
}

export interface TrendPlotProps {
  readonly points: readonly SamplePoint[];
  /** Last incident tick to plot; the x axis is linear in ticks from 0. */
  readonly horizon: Ticks;
  readonly domainMax: number;
  readonly width: number;
  readonly height?: number;
  /** A declared threshold drawn as an annotated 3px rule, e.g. the pool limit of the recovery test. */
  readonly threshold?: { readonly value: number; readonly label: string } | null;
  readonly format: ValueFormat;
}

/**
 * Detail plot (06b §4 chart anatomy): zero-based linear axes from d3-scale, straight segments
 * between observed samples from d3-shape, gaps for unknown windows, a dot for a solitary point,
 * first/last time labels and at most three intermediate ticks. No smoothing, fill or dual axes.
 * Decorative: the caption and the adjacent "View data" table carry every value.
 */
export function TrendPlot({ points, horizon, domainMax, width, height = 96, threshold = null, format }: TrendPlotProps) {
  const shown = thin(points, horizon);
  const left = 8;
  const right = width - 8;
  const top = 8;
  const bottom = height - 22;
  const span = Math.max(1, horizon);
  const ceiling = Math.max(1, domainMax, threshold?.value ?? 0);
  const x = scaleLinear().domain([0, span]).range([left, right]);
  const y = scaleLinear().domain([0, ceiling]).range([bottom, top]);
  const path =
    line<SamplePoint>()
      .defined((p) => p.value !== null)
      .x((p) => x(p.tick))
      .y((p) => y(p.value ?? 0))(shown) ?? "";
  const ticks = x.ticks(Math.min(4, span)).filter((t) => Number.isInteger(t) && t > 0 && t < span).slice(0, 3);
  const solitary = shown.filter((p, i) => p.value !== null && (shown[i - 1]?.value ?? null) === null && (shown[i + 1]?.value ?? null) === null);
  return (
    <svg className="bl-plot" width={width} height={height} viewBox={`0 0 ${String(width)} ${String(height)}`} aria-hidden="true" focusable="false">
      <line x1={left} x2={right} y1={bottom} y2={bottom} className="bl-plot__axis" />
      {threshold === null ? null : (
        <g className="bl-plot__threshold">
          <line x1={left} x2={right} y1={y(threshold.value)} y2={y(threshold.value)} strokeWidth={3} />
          <text x={right} y={y(threshold.value) - 4} textAnchor="end">
            {threshold.label} {formatValue(threshold.value, format)}
          </text>
        </g>
      )}
      <path d={path} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />
      {shown.map((p) =>
        p.value === null ? null : <circle key={p.tick} cx={x(p.tick)} cy={y(p.value)} r={solitary.includes(p) ? 3.5 : 2.5} fill="currentColor" />,
      )}
      <text x={left} y={height - 6} className="bl-plot__label">
        0:00
      </text>
      {ticks.map((t) => (
        <text key={t} x={x(t)} y={height - 6} textAnchor="middle" className="bl-plot__label">
          {clock(t)}
        </text>
      ))}
      <text x={right} y={height - 6} textAnchor="end" className="bl-plot__label">
        {clock(span)}
      </text>
    </svg>
  );
}

/** Width of an element, tracked with ResizeObserver. 0 until measured. */
export function useWidth<T extends HTMLElement>(): readonly [Ref<T>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null || typeof ResizeObserver === "undefined") return;
    setWidth(Math.floor(el.getBoundingClientRect().width));
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry !== undefined) setWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

/* ---------- Disclosure and status ---------- */

export interface DisclosureProps {
  readonly summary: ReactNode;
  readonly children: ReactNode;
  readonly open?: boolean;
  readonly className?: string;
}

/** Native details/summary with a visible chevron for the expanded state. */
export function Disclosure({ summary, children, open, className }: DisclosureProps) {
  return (
    <details className={className === undefined ? "bl-details" : `bl-details ${className}`} open={open}>
      <summary>
        <span className="bl-details__chev bl-details__chev--closed" aria-hidden="true">
          <Mark kind="chevron-right" />
        </span>
        <span className="bl-details__chev bl-details__chev--open" aria-hidden="true">
          <Mark kind="chevron-down" />
        </span>
        <span>{summary}</span>
      </summary>
      <div className="bl-details__body">{children}</div>
    </details>
  );
}

/* ---------- Tabs: one visible panel, arrow keys move and select ---------- */

export interface TabItem {
  readonly id: string;
  readonly label: ReactNode;
  readonly panel: ReactNode;
}

export interface TabsProps {
  readonly label: string;
  readonly items: readonly TabItem[];
  /** Initially selected tab id; the first tab when absent or unknown. */
  readonly initial?: string;
  readonly className?: string;
}

/**
 * ARIA tabs (automatic activation): one tab stop, ArrowLeft/ArrowRight/Home/End move and select.
 * Every panel stays mounted so its own state (arming, scroll, inputs) survives a tab switch; only
 * the selected one is visible. Selection is presentation state and never reaches the engine.
 */
export function Tabs({ label, items, initial, className }: TabsProps) {
  const ids = useId();
  const [chosen, setChosen] = useState(initial ?? items[0]?.id ?? "");
  const refs = useRef(new Map<string, HTMLButtonElement | null>());
  const current = items.some((t) => t.id === chosen) ? chosen : items[0]?.id ?? "";
  const at = items.findIndex((t) => t.id === current);
  const move = (next: number) => {
    const t = items[(next + items.length) % items.length];
    if (t === undefined) return;
    setChosen(t.id);
    refs.current.get(t.id)?.focus();
  };
  const tabId = (id: string) => `${ids}-tab-${id}`;
  const panelId = (id: string) => `${ids}-panel-${id}`;
  return (
    <div className={className === undefined ? "bl-tabs" : `bl-tabs ${className}`}>
      <div
        role="tablist"
        aria-label={label}
        className="bl-tabs__list"
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") move(at + 1);
          else if (event.key === "ArrowLeft") move(at - 1);
          else if (event.key === "Home") move(0);
          else if (event.key === "End") move(items.length - 1);
          else return;
          event.preventDefault();
        }}
      >
        {items.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={tabId(t.id)}
            className="bl-tabs__tab"
            aria-selected={t.id === current}
            aria-controls={panelId(t.id)}
            tabIndex={t.id === current ? 0 : -1}
            ref={(el) => {
              refs.current.set(t.id, el);
            }}
            onClick={() => setChosen(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {items.map((t) => (
        <div key={t.id} role="tabpanel" id={panelId(t.id)} aria-labelledby={tabId(t.id)} className="bl-tabs__panel" hidden={t.id !== current}>
          {t.panel}
        </div>
      ))}
    </div>
  );
}

/** The workspace's single polite, atomic status region: one summary per accepted input. */
export function StatusRegion({ message }: { readonly message: string }) {
  return (
    <p className="bl-status" role="status" aria-live="polite" aria-atomic="true">
      {message}
    </p>
  );
}

export interface SkipLinksProps {
  readonly links: readonly { readonly href: string; readonly label: string }[];
}

/** First Tab exposes named skip links to the task, terminal or composer, evidence and timeline. */
export function SkipLinks({ links }: SkipLinksProps) {
  return (
    <nav className="bl-skips" aria-label="Skip links">
      <ul>
        {links.map((link) => (
          <li key={link.href}>
            <a href={link.href} onClick={(event) => focusTarget(event, link.href)}>
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Hash routes own the fragment, so skip links move focus without changing the URL. */
function focusTarget(event: { preventDefault(): void }, href: string): void {
  const id = href.startsWith("#") ? href.slice(1) : href;
  const target = document.getElementById(id);
  if (target === null) return;
  event.preventDefault();
  if (!target.hasAttribute("tabindex") && !(target instanceof HTMLInputElement || target instanceof HTMLButtonElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) {
    target.setAttribute("tabindex", "-1");
  }
  target.focus();
}

/** Focus a heading when a screen mounts after a route change. */
export function useHeadingFocus(enabled: boolean): Ref<HTMLHeadingElement> {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (enabled) ref.current?.focus();
  }, [enabled]);
  return ref;
}
