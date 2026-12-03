/**
 * Forgiving mini-terminal, entry chips and the command catalogue (06b §4, 06a S2, APG combobox
 * and toolbar). Typed and chip entry resolve to the same literal catalogue command, so they carry
 * the same target, cost, expected head and request semantics. Typing, browsing history and
 * reading suggestions cost 0s; only an exact probe on Enter or a chip activation is issued, and a
 * change opens its review instead. Unsupported text keeps the buffer and reports "Time used 0s".
 */
import { Disclosure, Mark, StateLabel, Toolbar, clock, costText, playCue } from "@branchlab/core/ui";
import type { CommandView, OpsView } from "@branchlab/core/ui";
import { useId, useMemo, useState } from "react";
import type { KeyboardEvent, Ref } from "react";

export function normalize(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

/** True when two strings differ by at most one insertion, deletion or substitution. */
export function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
      continue;
    }
    edits += 1;
    if (edits > 1) return false;
    if (a.length > b.length) i += 1;
    else if (a.length < b.length) j += 1;
    else {
      i += 1;
      j += 1;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

export interface Resolution {
  readonly exact: CommandView | null;
  readonly suggestions: readonly CommandView[];
}

/** Exact match, else at most three alias, prefix or one-edit suggestions from the current catalogue. */
export function resolve(input: string, view: Pick<OpsView, "commands" | "aliases">): Resolution {
  const text = normalize(input);
  if (text === "") return { exact: null, suggestions: [] };
  const byText = (t: string) => view.commands.find((c) => normalize(c.text) === t) ?? null;
  const exact = byText(text);
  if (exact !== null) return { exact, suggestions: [] };
  const suggestions: CommandView[] = [];
  const push = (c: CommandView | null) => {
    if (c !== null && !suggestions.includes(c) && suggestions.length < 3) suggestions.push(c);
  };
  for (const alias of view.aliases) if (normalize(alias.text) === text) push(byText(normalize(alias.command)));
  for (const c of view.commands) if (normalize(c.text).startsWith(text)) push(c);
  for (const c of view.commands) if (withinOneEdit(normalize(c.text), text)) push(c);
  return { exact: null, suggestions };
}

/* ---------------------------------------------------------------- chips */

type Tone = "teal" | "indigo" | "violet" | "amber";

/** Colour and icon family for a quick-action card, from the command's first word. Presentation only. */
export function toneOf(text: string): Tone {
  const verb = normalize(text).split(" ")[0] ?? "";
  if (verb === "status" || verb === "health" || verb === "check") return "teal";
  if (verb === "logs" || verb === "log" || verb === "trace" || verb === "tail") return "indigo";
  if (verb === "inspect" || verb === "diff" || verb === "describe" || verb === "show") return "violet";
  return "amber";
}

const ICON: Readonly<Record<Tone, string>> = {
  teal: "M2 11h4l2-6 4 12 2-6h4",
  indigo: "M3 5h14M3 10h10M3 15h12",
  violet: "M8.5 3a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11ZM12.5 13l4.5 4.5",
  amber: "M11 2 4 11h5l-1 7 7-9h-5Z",
};

function ActionIcon({ text }: { readonly text: string }) {
  const tone = toneOf(text);
  return (
    <span className="bl-chip__icon" data-tone={tone} aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 20 20" focusable="false">
        <path d={ICON[tone]} />
      </svg>
    </span>
  );
}

export function ProbeChips({ view, held, onProbe }: { readonly view: OpsView; readonly held: string | null; readonly onProbe: (command: CommandView) => void }) {
  const ids = useId();
  return (
    <>
      <Toolbar
        label="Probes"
        {...(held === null ? {} : { describedBy: `${ids}-held` })}
        items={view.chips.map((c) => ({
          id: c.id,
          accessibleName: `Run ${c.text} · ${c.target} · ${costText(c.costTicks)}`,
          disabled: !c.available || held !== null,
          label: (
            <>
              <ActionIcon text={c.text} />
              <span className="bl-chip__verb">{c.text}</span>
              <span className="bl-chip__cost">{costText(c.costTicks)}</span>
            </>
          ),
        }))}
        onActivate={(id) => {
          const c = view.chips.find((x) => x.id === id);
          if (c !== undefined && c.available && held === null) onProbe(c);
        }}
      />
      {held === null ? null : (
        <p className="bl-reason" id={`${ids}-held`}>
          {held}
        </p>
      )}
    </>
  );
}

/* ---------------------------------------------------------------- terminal */

export interface TerminalProps {
  readonly view: OpsView;
  readonly inputRef: Ref<HTMLInputElement>;
  /** Reason commits are held (refreshing projection, busy interval, finished run), or null. */
  readonly held: string | null;
  readonly onProbe: (command: CommandView) => void;
  readonly onStage: (command: CommandView) => void;
  /** Editing the buffer invalidates a review the terminal opened. */
  readonly onEdit: () => void;
  readonly input: string;
  readonly setInput: (text: string) => void;
}

export function Terminal({ view, inputRef, held, onProbe, onStage, onEdit, input, setInput }: TerminalProps) {
  const ids = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [history, setHistory] = useState<readonly string[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const resolution = useMemo(() => resolve(input, view), [input, view]);
  const listId = `${ids}-suggestions`;
  const optionId = (i: number) => `${ids}-opt-${String(i)}`;
  const options = resolution.suggestions;
  const expanded = open && options.length > 0;
  const recalled = cursor === null ? null : history[cursor] ?? null;
  const from = view.header.clock.tick;

  const remember = (text: string) => {
    setHistory((h) => (h[h.length - 1] === text ? h : [...h, text]));
    setCursor(null);
    setDraft("");
  };

  const submit = (command: CommandView) => {
    if (!command.available) {
      setError(`${command.text} is not available now: ${command.reason ?? "no reason supplied"}. Time used 0s.`);
      playCue("alert");
      return;
    }
    if (held !== null) {
      setError(`${held}. Time used 0s.`);
      playCue("alert");
      return;
    }
    remember(command.text);
    setError(null);
    if (command.kind === "probe") {
      setInput("");
      onProbe(command);
    } else {
      onStage(command);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (expanded) {
        const delta = event.key === "ArrowDown" ? 1 : -1;
        setActive((a) => (a + delta + options.length) % options.length);
        return;
      }
      if (history.length === 0) return;
      if (event.key === "ArrowUp") {
        const next = cursor === null ? history.length - 1 : Math.max(0, cursor - 1);
        if (cursor === null) setDraft(input);
        setCursor(next);
        setInput(history[next] ?? "");
      } else if (cursor !== null) {
        if (cursor >= history.length - 1) {
          setCursor(null);
          setInput(draft);
        } else {
          setCursor(cursor + 1);
          setInput(history[cursor + 1] ?? "");
        }
      }
      setError(null);
      return;
    }
    if (event.key === "Escape") {
      if (expanded) {
        event.preventDefault();
        setOpen(false);
        setActive(-1);
      }
      return;
    }
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (event.repeat) return;
    const chosen = expanded && active >= 0 ? options[active] : undefined;
    if (chosen !== undefined) {
      setInput(chosen.text);
      setOpen(false);
      setActive(-1);
      setError(null);
      return;
    }
    if (resolution.exact !== null) {
      submit(resolution.exact);
      return;
    }
    if (normalize(input) === "") return;
    const example = view.chips[0]?.text ?? view.commands[0]?.text ?? "";
    setError(`“${input.trim()}” is not a supported command. Try ${example}. Time used 0s.`);
    playCue("alert");
    setOpen(options.length > 0);
  };

  const preview = (() => {
    if (error !== null) return error;
    const c = resolution.exact;
    if (c === null) {
      const first = options[0];
      return first === undefined ? "Type a command or choose a chip. Reading and typing use 0s." : `Did you mean ${first.text} · ${costText(first.costTicks)}? Choose a suggestion to fill it.`;
    }
    const stale = recalled !== null && normalize(recalled) === normalize(c.text) && !c.available ? ` · recalled command is out of date: ${c.reason ?? "not available now"}` : "";
    if (!c.available) return `${c.text} · not available now: ${c.reason ?? "no reason supplied"}${stale}`;
    return c.kind === "probe"
      ? `Run ${c.text} · ${c.target} · ${costText(c.costTicks)} · acquire ${clock(from)} → ${clock(from + c.costTicks)}`
      : `Review ${c.text} · ${c.target} · ${costText(c.costTicks)} · Enter opens the review`;
  })();

  return (
    <div className="ops-terminal">
      <label htmlFor="terminal" className="ops-terminal__label">
        Command · {view.target.name}
      </label>
      <input
        id="terminal"
        ref={inputRef}
        className="ops-terminal__input"
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
        aria-describedby={`${ids}-preview ${ids}-count`}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        value={input}
        onChange={(event) => {
          setInput(event.target.value);
          setError(null);
          setCursor(null);
          setOpen(true);
          setActive(-1);
          onEdit();
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      />
      <p id={`${ids}-preview`} className={error === null ? "ops-terminal__preview" : "ops-terminal__preview ops-terminal__preview--error"}>
        {error === null ? null : <Mark kind="critical" />}
        <span>{preview}</span>
      </p>
      {error === null ? null : <p className="ops-terminal__quip">No harm done: the clock did not move. Tap an action card or pick a suggestion and try again.</p>}
      <ul id={listId} role="listbox" aria-label="Suggestions" className="ops-suggest" hidden={!expanded}>
        {options.map((c, i) => (
          <li
            key={c.id}
            id={optionId(i)}
            role="option"
            aria-selected={i === active}
            className="ops-suggest__option"
            onMouseDown={(event) => {
              event.preventDefault();
              setInput(c.text);
              setOpen(false);
              setActive(-1);
            }}
          >
            <span className="bl-mono">{c.text}</span> · {c.target} · {costText(c.costTicks)}
          </li>
        ))}
      </ul>
      <p className="bl-meta" id={`${ids}-count`}>
        {expanded ? `${String(options.length)} suggestion${options.length === 1 ? "" : "s"}` : `History ${String(history.length)} · Up and Down browse it`}
      </p>
    </div>
  );
}

/* ---------------------------------------------------------------- catalogue */

const PAGE = 4;

/** Every legal command for this seat, searchable and paged; choosing one only fills the terminal. */
export function CommandCatalogue({ view, filter, onFill }: { readonly view: OpsView; readonly filter: string; readonly onFill: (command: CommandView) => void }) {
  const [page, setPage] = useState(0);
  const q = normalize(filter);
  const matches = q === "" ? view.commands : view.commands.filter((c) => normalize(c.text).includes(q) || normalize(c.label).includes(q));
  const pages = Math.max(1, Math.ceil(matches.length / PAGE));
  const at = Math.min(page, pages - 1);
  const shown = matches.slice(at * PAGE, at * PAGE + PAGE);
  return (
    <Disclosure summary={`Command catalogue (${String(view.commands.length)})`} className="ops-catalogue">
      <p className="bl-meta">
        {q === "" ? "All commands for this seat." : `${String(matches.length)} matching “${filter.trim()}”.`} Choosing a command fills the terminal; nothing runs until you press Enter.
      </p>
      <ul className="ops-catalogue__list">
        {shown.map((c) => (
          <li key={c.id} className="ops-catalogue__row">
            <span className="ops-catalogue__text">
              <span className="bl-mono">{c.text}</span> · {c.label} · {c.target} · <span className="bl-num">{costText(c.costTicks)}</span>
              {c.available ? null : (
                <span className="bl-block">
                  <StateLabel state="shell-disabled-with-reason" word="Not available now">
                    {c.reason ?? ""}
                  </StateLabel>
                </span>
              )}
            </span>
            <button type="button" className="bl-button bl-button--quiet" onClick={() => onFill(c)}>
              Fill {c.text}
            </button>
          </li>
        ))}
      </ul>
      {pages > 1 ? (
        <p className="ops-pager">
          <button type="button" className="bl-button bl-button--quiet" onClick={() => setPage((p) => (Math.min(p, pages - 1) + 1) % pages)}>
            More commands · page {at + 1} of {pages}
          </button>
        </p>
      ) : null}
    </Disclosure>
  );
}
