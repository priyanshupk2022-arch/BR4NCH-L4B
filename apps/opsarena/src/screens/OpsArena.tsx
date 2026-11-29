/**
 * S2 · OpsArena interactive war room (06a §5 S2, 06b §4–5). Consumes only `OpsView`.
 * Reading order: HUD → paired alert → task (target, chips or changes, terminal, receipts)
 * → current samples and path → room. Reading, typing and inspecting cost 0s; only a paid
 * probe, an applied change or an explicit wait reaches `onIntent`.
 */
import {
  ArmedPreview,
  CommitButton,
  Disclosure,
  Elapsed,
  Mark,
  RECEIPT_TICK,
  RoleLabel,
  RuledList,
  RuledRow,
  RunHeader,
  SkipLinks,
  Sparkline,
  StateLabel,
  StatusRegion,
  Toolbar,
  Value,
  cancelMark,
  clock,
  costText,
  formatValue,
  playOnce,
  useWidth,
} from "@branchlab/core/ui";
import type { ChangeView, CommandView, MeasureView, MessageView, MitigationView, OpsView, ReceiptView, TopologyEdgeView, TopologyNodeView } from "@branchlab/core/ui";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, Ref } from "react";

export type OpsIntent =
  | { readonly kind: "probe"; readonly command: string }
  | { readonly kind: "apply"; readonly command: string }
  | { readonly kind: "wait"; readonly ticks: number }
  | { readonly kind: "finish" }
  | { readonly kind: "export-replay" };

export interface OpsArenaScreenProps {
  readonly view: OpsView;
  readonly onIntent: (intent: OpsIntent) => void;
  readonly headingRef: Ref<HTMLHeadingElement>;
  readonly status: string;
}

const cost = costText;

/* ---------- Terminal matching (06b §4 forgiving mini-terminal) ---------- */

function normalize(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

function withinOneEdit(a: string, b: string): boolean {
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

interface Resolution {
  readonly exact: CommandView | null;
  readonly suggestions: readonly CommandView[];
}

function resolve(input: string, view: OpsView): Resolution {
  const text = normalize(input);
  if (text === "") return { exact: null, suggestions: [] };
  const byText = (t: string) => view.commands.find((c) => normalize(c.text) === t) ?? null;
  const alias = view.aliases.find((a) => normalize(a.text) === text);
  const exact = byText(text);
  if (exact !== null) return { exact, suggestions: [] };
  const suggestions: CommandView[] = [];
  const push = (c: CommandView | null) => {
    if (c !== null && !suggestions.includes(c) && suggestions.length < 3) suggestions.push(c);
  };
  if (alias !== undefined) push(byText(normalize(alias.command)));
  for (const c of view.commands) if (normalize(c.text).startsWith(text)) push(c);
  for (const c of view.commands) if (withinOneEdit(normalize(c.text), text)) push(c);
  return { exact: null, suggestions };
}

interface Staged {
  readonly command: string;
  readonly origin: "deck" | "terminal";
  /** Head the preview was built against; a different head disarms it during render. */
  readonly head: string;
}

/* ---------- Pieces ---------- */

function AlertPair({ view, headingRef }: { readonly view: OpsView; readonly headingRef: Ref<HTMLHeadingElement> }) {
  const { harm, endpoint } = view.alert;
  return (
    <section className="ops-alert" aria-labelledby="page-title" id="evidence-alert">
      <h1 id="page-title" tabIndex={-1} ref={headingRef} className="ops-alert__title">
        {view.target.name} paged
      </h1>
      <div className="ops-alert__cells">
        <div className="ops-alert__cell">
          <h2 className="ops-alert__scope">{harm.heading}</h2>
          <p className="ops-alert__statement">
            <RoleLabel role={harm.severity} word={harm.statement} size={20} />
          </p>
          <p className="bl-meta">{view.alert.sample}</p>
        </div>
        <div className="ops-alert__cell">
          <h2 className="ops-alert__scope">{endpoint.heading}</h2>
          <p className="ops-alert__statement">
            <RoleLabel role={endpoint.severity} word={endpoint.statement} size={20} />
          </p>
          <p className="bl-meta">{endpoint.scope}</p>
        </div>
      </div>
      <p className="ops-alert__lead">
        <StateLabel state="time-reported-alert" word={`Reported by ${view.lead.speaker}`}>
          · {view.lead.role} · <Elapsed ticks={view.lead.tick} /> · “{view.lead.text}”
        </StateLabel>
      </p>
      <p className="ops-alert__objective">{view.hook}</p>
    </section>
  );
}

function ReceiptRow({ receipt }: { readonly receipt: ReceiptView }) {
  return (
    <RuledRow tick={receipt.sampleTo} id={`receipt-${receipt.id}`} className="ops-receipt">
      <p className="ops-receipt__head">
        <StateLabel state="shell-accepted" word={receipt.command}>
          · {receipt.target} · issued {clock(receipt.issuedTick)} · sample {clock(receipt.sampleFrom)} → {clock(receipt.sampleTo)}
        </StateLabel>
      </p>
      {receipt.rows.length === 0 ? null : (
        <dl className="ops-receipt__rows">
          {receipt.rows.map((row) => (
            <div key={row.label} className="ops-receipt__row">
              <dt>{row.label}</dt>
              <dd>
                <Value value={row.value} format={row.format} unit={row.unit} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {receipt.lines.length === 0 ? null : (
        <ol className="ops-log" aria-label={`${receipt.command} lines`}>
          {receipt.lines.map((text, i) => (
            <li key={`${receipt.id}-${String(i)}`} className="ops-log__line">
              {text}
            </li>
          ))}
        </ol>
      )}
      <p className="bl-meta">Source · {receipt.source} · request {receipt.requestId}</p>
    </RuledRow>
  );
}

function ChangeChain({ change }: { readonly change: ChangeView }) {
  const passed = change.windows.filter((w) => w.pass).length;
  const tickRef = useRef<HTMLSpanElement>(null);
  const identity = change.effectiveTick === null ? `${change.command}@pending` : `${change.command}@effective`;
  useEffect(() => {
    if (change.effectiveTick !== null) playOnce(identity, `change-${change.command}`, tickRef.current, RECEIPT_TICK);
    return () => cancelMark(`change-${change.command}`);
  }, [identity, change.command, change.effectiveTick]);
  return (
    <section className="ops-change" aria-labelledby="ops-change-title">
      <h2 id="ops-change-title">
        {change.label} · {change.target}
      </h2>
      <RuledList label="Change consequences">
        <RuledRow tick={change.acceptedTick}>
          <StateLabel state="shell-accepted" word="Accepted">
            {change.command} · revision {change.revision}
          </StateLabel>
        </RuledRow>
        <RuledRow tick={change.acceptedTick}>
          <StateLabel state="time-active-lag" word={`Pending ${clock(change.acceptedTick)} → ${clock(change.earliestEffect)}`}>
            · earliest effect at {clock(change.earliestEffect)}
          </StateLabel>
        </RuledRow>
        {change.effectiveTick === null ? null : (
          <RuledRow tick={change.effectiveTick}>
            <span className="bl-receipt-tick" ref={tickRef} aria-hidden="true" />
            <StateLabel state="time-effective" word={`Effective at ${clock(change.effectiveTick)}`}>
              · {change.revision} taking traffic
            </StateLabel>
          </RuledRow>
        )}
        {change.outstanding === null ? null : (
          <RuledRow tick={change.outstanding.sampleTick}>
            <StateLabel state="time-draining" word="Old orders still waiting">
              · <Value value={change.outstanding.orders} format="count" unit="orders" /> outstanding · sampled {clock(change.outstanding.sampleTick)}
            </StateLabel>
          </RuledRow>
        )}
        {change.windows.map((w) => (
          <RuledRow key={w.endTick} tick={w.endTick}>
            {w.pass ? (
              <StateLabel state="time-qualifying-window" word="Qualifying window">
                · {w.reason}
              </StateLabel>
            ) : (
              <StateLabel state="time-lost-current-proof" word="Window not qualifying">
                · {w.reason}
              </StateLabel>
            )}
          </RuledRow>
        ))}
      </RuledList>
      <p className="ops-change__count">
        <span className="bl-num">{passed}</span> of <span className="bl-num">{change.required}</span> qualifying windows
      </p>
    </section>
  );
}

function MitigationPreview({ m, view }: { readonly m: MitigationView; readonly view: OpsView }) {
  const from = view.header.clock.tick;
  return (
    <dl>
      <dt>Change</dt>
      <dd>
        <span className="bl-mono">{m.command}</span> · {m.label}
      </dd>
      <dt>Target</dt>
      <dd className="bl-mono">{m.target}</dd>
      <dt>Affected</dt>
      <dd>{m.affected}</dd>
      <dt>Authority</dt>
      <dd>{m.authority}</dd>
      <dt>Time</dt>
      <dd>
        <span className="bl-num">{cost(m.costTicks)}</span> · {clock(from)} → {clock(from + m.costTicks)}
      </dd>
      <dt>Earliest effect</dt>
      <dd className="bl-num">{clock(from + m.costTicks + m.effectiveDelay)}</dd>
      <dt>Existing work</dt>
      <dd>{m.existingWork ?? "None reported"}</dd>
      <dt>Side effect</dt>
      <dd>{m.sideEffect ?? "None declared"}</dd>
      <dt>Branch</dt>
      <dd>
        {view.header.playing.name} · head <span className="bl-mono">{view.header.save.head}</span>
      </dd>
    </dl>
  );
}

function Review({
  m,
  view,
  onCancel,
  onApply,
}: {
  readonly m: MitigationView;
  readonly view: OpsView;
  readonly onCancel: () => void;
  readonly onApply: () => void;
}) {
  const armKey = `${m.command}|${view.header.save.head}`;
  return (
    <ArmedPreview
      title={`${m.label} · ${view.target.name}`}
      onCancel={onCancel}
      commit={<CommitButton label={`Apply ${m.command} to ${view.target.name} · ${cost(m.costTicks)}`} armKey={armKey} onCommit={onApply} />}
    >
      <MitigationPreview m={m} view={view} />
    </ArmedPreview>
  );
}

function MeasureRow({ m, horizon }: { readonly m: MeasureView; readonly horizon: number }) {
  return (
    <li className="ops-measure">
      <div className="ops-measure__head">
        <h3 className="ops-measure__label">{m.label}</h3>
        <p className="bl-meta">
          {m.scope} · {m.source}
          {m.window === null ? "" : ` · ${m.window} window`}
          {m.denominator === null ? "" : ` · ${m.denominator}`}
        </p>
      </div>
      <div className="ops-measure__reading">
        <span className="ops-measure__value">
          <Value value={m.latest.value} format={m.format} unit={m.unit} />
        </span>
        <span className="ops-measure__spark">
          <Sparkline points={m.points} horizon={horizon} domainMax={m.domainMax} />
        </span>
      </div>
      <p className="ops-measure__state">
        {m.latest.state === "fresh" ? (
          <StateLabel state="evidence-fresh" word={`Sampled ${clock(m.latest.tick)}`}>
            {m.severity === null ? null : `· ${m.severity}`}
          </StateLabel>
        ) : m.latest.state === "stale" ? (
          <StateLabel state="evidence-stale" word={`Stale · sampled ${clock(m.latest.tick)}`}>
            {m.refresh === null ? null : `· ${m.refresh.command} for a current reading · ${cost(m.refresh.costTicks)}`}
          </StateLabel>
        ) : m.latest.state === "historical" ? (
          <StateLabel state="evidence-historical" word={`Historical · ${clock(m.latest.tick)}`} />
        ) : (
          <StateLabel state="evidence-no-sample" word="Unknown · no sample for this window">
            {m.refresh === null ? null : `· ${m.refresh.command} · ${cost(m.refresh.costTicks)}`}
          </StateLabel>
        )}
      </p>
      <Disclosure summary={`View data · ${m.label}`}>
        <table className="bl-table">
          <caption>
            {m.label} · {m.unit} · {m.scope}
          </caption>
          <thead>
            <tr>
              <th scope="col">Sample end</th>
              <th scope="col" className="bl-num">
                Value
              </th>
            </tr>
          </thead>
          <tbody>
            {m.points.map((p) => (
              <tr key={p.tick}>
                <th scope="row" className="bl-num">
                  {clock(p.tick)}
                </th>
                <td className="bl-num">{p.value === null ? "— Unknown" : formatValue(p.value, m.format)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Disclosure>
    </li>
  );
}

const NODE_W = 128;
const NODE_H = 44;

function TopologyMap({ nodes, edges }: { readonly nodes: readonly TopologyNodeView[]; readonly edges: readonly TopologyEdgeView[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const lanes = Math.max(1, ...nodes.map((n) => n.lane + 1));
  const rows = new Map<number, number>();
  const placed = nodes.map((n) => {
    const row = rows.get(n.lane) ?? 0;
    rows.set(n.lane, row + 1);
    return { n, row };
  });
  const maxRows = Math.max(1, ...rows.values());
  const fits = width >= lanes * NODE_W + (lanes - 1) * 24;
  const gap = fits && lanes > 1 ? (width - lanes * NODE_W) / (lanes - 1) : 0;
  const height = maxRows * (NODE_H + 28);
  const pos = new Map(placed.map(({ n, row }) => [n.id, { x: n.lane * (NODE_W + gap), y: row * (NODE_H + 28) }]));
  return (
    <div ref={ref} className="ops-map" data-fits={fits ? "true" : "false"}>
      {!fits || width === 0 ? null : (
        <svg width={width} height={height} viewBox={`0 0 ${String(width)} ${String(height)}`} aria-hidden="true" focusable="false" className="ops-map__svg">
          {edges.map((e) => {
            const a = pos.get(e.from);
            const b = pos.get(e.to);
            if (a === undefined || b === undefined) return null;
            const x1 = a.x + NODE_W;
            const y1 = a.y + NODE_H / 2;
            const x2 = b.x;
            const y2 = b.y + NODE_H / 2;
            const mid = x1 + (x2 - x1) / 2;
            const d = y1 === y2 ? `M${String(x1)} ${String(y1)}H${String(x2 - 6)}` : `M${String(x1)} ${String(y1)}H${String(mid)}V${String(y2)}H${String(x2 - 6)}`;
            return (
              <g key={`${e.from}-${e.to}`} className={e.kind === "optional" ? "ops-map__edge ops-map__edge--optional" : "ops-map__edge"}>
                <path d={d} fill="none" strokeWidth={2} strokeDasharray={e.kind === "optional" ? "6 4" : undefined} />
                <path d={`M${String(x2 - 7)} ${String(y2 - 4)}L${String(x2 - 1)} ${String(y2)}L${String(x2 - 7)} ${String(y2 + 4)}`} fill="none" strokeWidth={2} />
              </g>
            );
          })}
          {placed.map(({ n }) => {
            const p = pos.get(n.id);
            if (p === undefined) return null;
            return (
              <g key={n.id} className="ops-map__node" data-state={n.state}>
                <rect x={p.x + 1} y={p.y + 1} width={NODE_W - 2} height={NODE_H - 2} rx={2} />
                {n.state === "critical" || n.state === "degraded" ? (
                  <rect x={p.x + 1} y={p.y + NODE_H - 7} width={NODE_W - 2} height={6} className="ops-map__pressure" />
                ) : null}
                <text x={p.x + 10} y={p.y + 19}>
                  {n.label}
                </text>
                <text x={p.x + 10} y={p.y + 35} className="ops-map__reading">
                  {n.reading ?? "Unknown"}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

function PathList({ nodes, edges }: { readonly nodes: readonly TopologyNodeView[]; readonly edges: readonly TopologyEdgeView[] }) {
  const name = (id: string) => nodes.find((n) => n.id === id)?.label ?? id;
  return (
    <ol className="ops-path" aria-label="Affected path, source to target">
      {edges.map((e) => {
        const target = nodes.find((n) => n.id === e.to);
        return (
          <li key={`${e.from}-${e.to}`} className="ops-path__row">
            <span className="ops-path__relation">
              {name(e.from)} <span className="ops-path__verb">{e.relation}</span> {name(e.to)}
              {e.kind === "optional" ? " · optional dependency" : " · measured flow"}
            </span>
            <span className="ops-path__state">
              {target === undefined || target.reading === null ? (
                <StateLabel state="evidence-unknown" word="Unknown">
                  · no reading for {name(e.to)}
                </StateLabel>
              ) : (
                <StateLabel state={target.state === "critical" ? "shell-error" : target.state === "degraded" ? "shell-degraded" : target.state === "nominal" ? "time-verified-recovery" : "evidence-unknown"} word={target.reading}>
                  {target.sampleTick === null ? null : `· sampled ${clock(target.sampleTick)}`}
                </StateLabel>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Message({ m }: { readonly m: MessageView }) {
  return (
    <RuledRow tick={m.tick} id={`msg-${m.id}`}>
      <p className="room__line">
        {m.kind === "measured" ? (
          <StateLabel state="evidence-measured-source" word={m.speaker}>
            · {m.role}
          </StateLabel>
        ) : m.kind === "receipt" ? (
          <StateLabel state="evidence-delivered" word={m.speaker}>
            · {m.role}
          </StateLabel>
        ) : (
          <StateLabel state="evidence-peer-report" word={m.speaker}>
            · {m.role}
            {m.audience === null ? "" : ` to ${m.audience}`}
          </StateLabel>
        )}
      </p>
      <p className="room__text">{m.text}</p>
    </RuledRow>
  );
}

/* ---------- Screen ---------- */

export function OpsArenaScreen({ view, onIntent, headingRef, status }: OpsArenaScreenProps) {
  const ids = useId();
  const [deck, setDeck] = useState<"investigate" | "change">("investigate");
  const [stagedRaw, setStagedRaw] = useState<Staged | null>(null);
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [history, setHistory] = useState<readonly string[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const terminalRef = useRef<HTMLInputElement>(null);
  const stageButtons = useRef(new Map<string, HTMLButtonElement | null>());

  const head = view.header.save.head;
  // A new accepted head invalidates any armed preview synchronously (06b §4 arm → confirm).
  const staged = stagedRaw !== null && stagedRaw.head === head ? stagedRaw : null;
  const setStaged = (next: Omit<Staged, "head"> | null) => setStagedRaw(next === null ? null : { ...next, head });

  const resolution = useMemo(() => resolve(input, view), [input, view]);
  const stagedMitigation = staged === null ? undefined : view.mitigations.find((m) => m.command === staged.command);
  const pageSize = 4;
  const pages = Math.max(1, Math.ceil(view.mitigations.length / pageSize));
  const shown = view.mitigations.slice(page * pageSize, page * pageSize + pageSize);

  const restoreFocus = (s: Staged | null) => {
    if (s === null) return;
    if (s.origin === "terminal") terminalRef.current?.focus();
    else stageButtons.current.get(s.command)?.focus();
  };
  const cancelStage = () => {
    const prior = staged;
    setStaged(null);
    restoreFocus(prior);
  };

  const issue = (command: CommandView) => {
    setHistory((h) => [...h, command.text]);
    setCursor(null);
    setError(null);
    if (command.kind === "probe") {
      setInput("");
      onIntent({ kind: "probe", command: command.text });
    } else {
      setDeck("change");
      setStaged({ command: command.text, origin: "terminal" });
    }
  };

  const onTerminalKey = (event: KeyboardEvent<HTMLInputElement>) => {
    const options = resolution.suggestions;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (open && options.length > 0) {
        const delta = event.key === "ArrowDown" ? 1 : -1;
        setActive((a) => (a + delta + options.length) % options.length);
      } else if (history.length > 0) {
        const next = cursor === null ? history.length - 1 : Math.max(0, Math.min(history.length - 1, cursor + (event.key === "ArrowUp" ? -1 : 1)));
        setCursor(next);
        setInput(history[next] ?? "");
      }
      event.preventDefault();
      return;
    }
    if (event.key === "Escape") {
      if (open) {
        setOpen(false);
        setActive(-1);
        event.preventDefault();
      }
      return;
    }
    if (event.key !== "Enter" || event.repeat) return;
    event.preventDefault();
    const chosen = open && active >= 0 ? options[active] : undefined;
    if (chosen !== undefined) {
      setInput(chosen.text);
      setOpen(false);
      setActive(-1);
      return;
    }
    if (resolution.exact !== null) {
      if (!resolution.exact.available) {
        setError(`${resolution.exact.text} is not available now: ${resolution.exact.reason ?? "no reason supplied"}. Time used 0s.`);
        return;
      }
      issue(resolution.exact);
      return;
    }
    const example = view.chips[0]?.text ?? view.commands[0]?.text ?? "";
    setError(`“${input.trim()}” is not a supported command. Try ${example}. Time used 0s.`);
    setOpen(options.length > 0);
  };

  const preview = (() => {
    if (error !== null) return error;
    const c = resolution.exact;
    if (c === null) return resolution.suggestions.length > 0 ? `Did you mean ${resolution.suggestions[0]?.text ?? ""} · ${cost(resolution.suggestions[0]?.costTicks ?? 0)}?` : "Type a command or choose a chip. Reading and typing use 0s.";
    const from = view.header.clock.tick;
    return c.kind === "probe" ? `Run ${c.text} · ${c.target} · ${cost(c.costTicks)} · acquire ${clock(from)} → ${clock(from + c.costTicks)}` : `Review ${c.text} · ${c.target} · ${cost(c.costTicks)} · Enter opens the review`;
  })();

  const listId = `${ids}-suggestions`;
  const optionId = (i: number) => `${ids}-opt-${String(i)}`;

  return (
    <div className="bl-screen ops">
      <SkipLinks
        links={[
          { href: "#task", label: "Skip to current task" },
          { href: "#terminal", label: "Skip to terminal" },
          { href: "#evidence", label: "Skip to evidence" },
          { href: "#timeline", label: "Skip to room and history" },
        ]}
      />
      <RunHeader header={view.header} onExport={() => onIntent({ kind: "export-replay" })} />
      <div className="ops-grid">
        <AlertPair view={view} headingRef={headingRef} />

        <section className="ops-task" id="task" aria-labelledby={`${ids}-task`} tabIndex={-1}>
          <h2 id={`${ids}-task`}>{deck === "investigate" ? "Investigate" : "Change the service"}</h2>
          <p className="bl-meta">
            Target · {view.target.name} · <span className="bl-mono">{view.target.id}</span>
          </p>
          <div className="ops-deckswitch" role="group" aria-label="Active deck">
            <button type="button" className="bl-button bl-button--quiet" aria-pressed={deck === "investigate"} onClick={() => setDeck("investigate")}>
              Investigate
            </button>
            <button type="button" className="bl-button bl-button--quiet" aria-pressed={deck === "change"} onClick={() => setDeck("change")}>
              Change the service
            </button>
          </div>

          {deck === "investigate" ? (
            <Toolbar
              label="Probes"
              items={view.chips.map((c) => ({
                id: c.text,
                accessibleName: `Run ${c.text} · ${c.target} · ${cost(c.costTicks)}`,
                disabled: !c.available,
                label: (
                  <>
                    <span className="bl-chip__verb">{c.text}</span>
                    <span className="bl-chip__cost">{cost(c.costTicks)}</span>
                  </>
                ),
              }))}
              onActivate={(id) => {
                const c = view.chips.find((x) => x.text === id);
                if (c !== undefined) onIntent({ kind: "probe", command: c.text });
              }}
            />
          ) : (
            <div className="ops-deck">
              <ul className="ops-mitigations">
                {shown.map((m) => (
                  <li key={m.command} className="ops-mitigation">
                    <div className="ops-mitigation__text">
                      <span className="bl-mono">{m.command}</span>
                      <span>{m.label}</span>
                      <span className="bl-meta">
                        {m.group} · {cost(m.costTicks)} · earliest effect {clock(view.header.clock.tick + m.costTicks + m.effectiveDelay)}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="bl-button bl-button--quiet"
                      ref={(el) => {
                        stageButtons.current.set(m.command, el);
                      }}
                      disabled={!m.available}
                      aria-describedby={m.missing === null ? undefined : `${ids}-missing-${m.id}`}
                      onClick={() => setStaged({ command: m.command, origin: "deck" })}
                    >
                      Review {m.command}
                    </button>
                    {m.missing === null ? null : (
                      <p className="bl-reason" id={`${ids}-missing-${m.id}`}>
                        {m.missing.reason} · run <span className="bl-mono">{m.missing.check}</span> first
                      </p>
                    )}
                    {staged?.origin === "deck" && staged.command === m.command ? (
                      <Review m={m} view={view} onCancel={cancelStage} onApply={() => onIntent({ kind: "apply", command: m.command })} />
                    ) : null}
                  </li>
                ))}
              </ul>
              {pages > 1 ? (
                <p className="ops-pager">
                  <button type="button" className="bl-button bl-button--quiet" onClick={() => setPage((p) => (p + 1) % pages)}>
                    More changes · page {page + 1} of {pages}
                  </button>
                </p>
              ) : null}
              <div className="ops-wait" role="group" aria-label="Wait">
                {view.waits.map((w) => (
                  <button key={w.ticks} type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "wait", ticks: w.ticks })}>
                    {w.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="ops-terminal">
            <label htmlFor="terminal" className="ops-terminal__label">
              Command · {view.target.name}
            </label>
            <input
              id="terminal"
              ref={terminalRef}
              className="ops-terminal__input"
              type="text"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={open && resolution.suggestions.length > 0}
              aria-controls={listId}
              aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
              aria-describedby={`${ids}-preview`}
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
                if (staged?.origin === "terminal") setStaged(null);
              }}
              onKeyDown={onTerminalKey}
              onBlur={() => setOpen(false)}
            />
            <p id={`${ids}-preview`} className={error === null ? "ops-terminal__preview" : "ops-terminal__preview ops-terminal__preview--error"}>
              {error === null ? null : <Mark kind="critical" />}
              <span>{preview}</span>
            </p>
            <ul id={listId} role="listbox" aria-label="Suggestions" className="ops-suggest" hidden={!open || resolution.suggestions.length === 0}>
              {resolution.suggestions.map((c, i) => (
                <li
                  key={c.text}
                  id={optionId(i)}
                  role="option"
                  aria-selected={i === active}
                  className="ops-suggest__option"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    setInput(c.text);
                    setOpen(false);
                  }}
                >
                  <span className="bl-mono">{c.text}</span> · {c.target} · {cost(c.costTicks)}
                </li>
              ))}
            </ul>
            <p className="bl-meta" aria-hidden={!open}>
              {open ? `${String(resolution.suggestions.length)} suggestion${resolution.suggestions.length === 1 ? "" : "s"}` : ""}
            </p>
            {staged?.origin === "terminal" && stagedMitigation !== undefined ? (
              <Review m={stagedMitigation} view={view} onCancel={cancelStage} onApply={() => onIntent({ kind: "apply", command: stagedMitigation.command })} />
            ) : null}
          </div>

          {view.change === null ? null : <ChangeChain change={view.change} />}

          <section className="ops-receipts" aria-labelledby={`${ids}-receipts`}>
            <h2 id={`${ids}-receipts`}>Receipts</h2>
            {view.receipts.length === 0 ? (
              <p>
                <StateLabel state="shell-empty" word="No receipts yet.">
                  Each probe uses its shown cost; reading uses 0s.
                </StateLabel>
              </p>
            ) : (
              <RuledList label="Receipts, newest first">
                {[...view.receipts].reverse().map((r) => (
                  <ReceiptRow key={r.id} receipt={r} />
                ))}
              </RuledList>
            )}
          </section>

          {view.verdict === null ? null : (
            <section className="ops-verdict" aria-labelledby={`${ids}-verdict`}>
              <h2 id={`${ids}-verdict`}>{view.verdict.statement}</h2>
              {view.verdict.state === "restored" ? (
                <StateLabel state="grade-restored-with-ttr" word="Restored">
                  · time to restore {view.verdict.ttrTicks === null ? "—" : clock(view.verdict.ttrTicks)}
                </StateLabel>
              ) : (
                <StateLabel state="time-unresolved" word="Not restored">
                  · no time to restore
                </StateLabel>
              )}
              <ul className="ops-open">
                {view.verdict.open.map((d) => (
                  <li key={d.id}>
                    <StateLabel state={d.owner === null ? "people-unassigned" : "time-handoff"} word={d.what}>
                      · {d.owner ?? "Unassigned"} · {d.check ?? "no check named"} · next contact {d.contactTick === null ? "Unscheduled" : clock(d.contactTick)}
                    </StateLabel>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <p>
            <button type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "finish" })}>
              Review and finish
            </button>
          </p>
          <StatusRegion message={status} />
        </section>

        <section className="ops-evidence" id="evidence" aria-labelledby={`${ids}-evidence`} tabIndex={-1}>
          <h2 id={`${ids}-evidence`}>Current samples</h2>
          {view.measures.length === 0 ? (
            <p>
              <StateLabel state="evidence-no-sample" word="Unknown · no sample yet">
                · run a probe to read the service
              </StateLabel>
            </p>
          ) : (
            <ul className="ops-measures">
              {view.measures.slice(0, 4).map((m) => (
                <MeasureRow key={m.id} m={m} horizon={Math.max(2, view.header.clock.tick)} />
              ))}
            </ul>
          )}
          <h2 className="ops-evidence__path">Affected path</h2>
          <TopologyMap nodes={view.nodes} edges={view.edges} />
          <PathList nodes={view.nodes} edges={view.edges} />
        </section>

        <section className="ops-room" id="timeline" aria-labelledby={`${ids}-room`} tabIndex={-1}>
          <h2 id={`${ids}-room`}>Room</h2>
          <RuledList label="Two newest messages">
            {view.room.slice(-2).map((m) => (
              <Message key={m.id} m={m} />
            ))}
          </RuledList>
          {view.room.length > 2 ? (
            <Disclosure summary={`Earlier messages (${String(view.room.length - 2)})`}>
              <RuledList label="Earlier messages, oldest first">
                {view.room.slice(0, -2).map((m) => (
                  <Message key={m.id} m={m} />
                ))}
              </RuledList>
            </Disclosure>
          ) : null}
        </section>
      </div>
    </div>
  );
}
