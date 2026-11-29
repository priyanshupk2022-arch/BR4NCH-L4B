/**
 * S5 · Four-axis postmortem, time-travel tree and aligned comparison (06a §5 S5, 06b §4).
 * Outcome → four independent axes → selected boundary with Fork & Replay From Here → tree or
 * chronological list → A/B diff at the shared horizon → 4:3 card preview. Playing, Inspecting
 * and Compare with are named separately. Browsing is free; only Fork creates a branch.
 */
import { useEffect, useId, useRef, useState } from "react";
import type { Ref } from "react";
import { clock, percent } from "../format.ts";
import { CARD_ACCENT, CARD_EDGE, FORK_CONNECTOR, cancelMark, playOnce } from "../motion.ts";
import { Disclosure, Mark, RunHeader, SkipLinks, StateLabel, StatusRegion, Tree } from "../primitives.tsx";
import type { TreeItem } from "../primitives.tsx";
import type { AxisView, BranchView, CardView, PostmortemView, TreeNodeView } from "../view.ts";

export type PostmortemIntent =
  | { readonly kind: "fork"; readonly nodeId: string }
  | { readonly kind: "compare"; readonly branchId: string }
  | { readonly kind: "other-seat" }
  | { readonly kind: "export-replay" };

export interface PostmortemProps {
  readonly view: PostmortemView;
  readonly onIntent: (intent: PostmortemIntent) => void;
  readonly headingRef: Ref<HTMLHeadingElement>;
  readonly status: string;
}

const RESULT_WORD: Readonly<Record<AxisView["result"], string>> = {
  met: "Met",
  "partly-met": "Partly met",
  unmet: "Unmet",
  "not-assessed": "Not assessed",
};

function branchName(branches: readonly BranchView[], id: string): string {
  const b = branches.find((x) => x.id === id);
  if (b === undefined) return id;
  const base = b.title ?? b.name;
  const others = branches.filter((other) => other.id !== b.id && (other.title ?? other.name) === base);
  if (others.length === 0) return base;
  // Shortest unique ID prefix, at least six characters, kept in text and speech (06b §4).
  let n = 6;
  while (n < b.id.length && others.some((o) => o.id.startsWith(b.id.slice(0, n)))) n += 1;
  return `${base} · ${b.id.slice(0, n)}`;
}

function nodeKind(n: TreeNodeView): string {
  switch (n.kind) {
    case "start":
      return "Start";
    case "tick":
      return "Tick · after arrivals";
    case "predecision":
      return `Before decision ${String(n.decision ?? 0)}`;
    case "endpoint":
      return `Endpoint${n.lastInput === null ? "" : ` · includes ${n.lastInput}`}`;
  }
}

function nodeLabel(n: TreeNodeView, branches: readonly BranchView[]): string {
  return `${branchName(branches, n.branchId)} · ${nodeKind(n)} · ${clock(n.tick)}`;
}

function AxisRow({ axis }: { readonly axis: AxisView }) {
  const state = axis.result === "met" ? "grade-met" : axis.result === "partly-met" ? "grade-partly-met" : axis.result === "unmet" ? "grade-unmet" : "grade-not-assessed";
  return (
    <tr className="pm-axis">
      <th scope="row" className="pm-axis__name">
        {axis.name}
      </th>
      <td className="pm-axis__result">
        <StateLabel state={state} word={RESULT_WORD[axis.result]} />
      </td>
      <td className="bl-num pm-axis__score">{axis.scoreBp === null ? "—" : percent(axis.scoreBp)}</td>
      <td className="pm-axis__basis">{axis.basis}</td>
      <td className="pm-axis__reason">
        <Disclosure summary={`Reason · ${axis.name}`}>
          <p>{axis.reason}</p>
          {axis.criteria.length === 0 ? null : (
            <ul className="pm-criteria">
              {axis.criteria.map((c) => (
                <li key={c.criterion}>
                  <span className="pm-criteria__name">{c.criterion}</span> <span className="bl-num">{`${String(c.numerator)}/${String(c.denominator)}`}</span> · {c.reason} · {c.actor} at {clock(c.tick)}
                </li>
              ))}
            </ul>
          )}
        </Disclosure>
      </td>
    </tr>
  );
}

function Card({ card, preview }: { readonly card: CardView; readonly preview: boolean }) {
  const edge = useRef<HTMLSpanElement>(null);
  const accent = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!preview) return;
    playOnce("card-preview", "card-edge", edge.current, CARD_EDGE);
    playOnce("card-preview-accent", "card-accent", accent.current, CARD_ACCENT);
    return () => {
      cancelMark("card-edge");
      cancelMark("card-accent");
    };
  }, [preview]);
  const duties = card.openDuties.length <= 1 ? card.openDuties : [card.openDuties[0] ?? "", `and ${String(card.openDuties.length - 1)} open items`];
  return (
    <div className="pm-card">
      <figure className="pm-card__board" aria-label="Incident Postmortem Card preview, 4:3">
        <span className="pm-card__edge" ref={edge} aria-hidden="true" />
        <span className="pm-card__accent" ref={accent} aria-hidden="true" />
        <div className="pm-card__inner">
          <div className="pm-card__zone pm-card__zone--id">
            <p className="pm-card__incident">{card.incident.length > 64 ? card.caseId : card.incident}</p>
            <p className="pm-card__meta">
              {card.seatTitle} · Seed {card.seed} · {card.edition}
            </p>
          </div>
          <div className="pm-card__zone pm-card__zone--outcome">
            <p className="pm-card__outcome">{card.outcome}</p>
            <p className="pm-card__time">{card.time}</p>
          </div>
          <div className="pm-card__zone pm-card__zone--metric">
            <p className="pm-card__metric">{card.blast}</p>
            <p className="pm-card__metric">{card.cost}</p>
          </div>
          <div className="pm-card__zone pm-card__zone--duty">
            {duties.map((d) => (
              <p key={d} className="pm-card__duty">
                {d}
              </p>
            ))}
          </div>
          <div className="pm-card__zone pm-card__zone--footer">
            <p className="pm-card__footer">
              Replay {card.replayId} · {card.link ?? "Open with companion replay file"}
            </p>
          </div>
        </div>
      </figure>
      <section className="pm-card__text" aria-label="Card text view">
        <h3>Card text</h3>
        <dl>
          <dt>Incident</dt>
          <dd>
            {card.incident} · <span className="bl-mono">{card.caseId}</span>
          </dd>
          <dt>Seat</dt>
          <dd>
            {card.seatTitle} · Seed {card.seed} · {card.edition}
          </dd>
          <dt>Outcome</dt>
          <dd>
            {card.outcome} · {card.time}
          </dd>
          <dt>Blast radius</dt>
          <dd>{card.blast}</dd>
          <dt>Observed cost</dt>
          <dd>{card.cost}</dd>
          <dt>Open work</dt>
          <dd>
            <ul className="bl-list">
              {card.openDuties.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </dd>
          <dt>Replay</dt>
          <dd>
            <span className="bl-mono">{card.replayId}</span> · {card.link ?? "Open with companion replay file"}
          </dd>
        </dl>
      </section>
    </div>
  );
}

export function Postmortem({ view, onIntent, headingRef, status }: PostmortemProps) {
  const ids = useId();
  const [selected, setSelected] = useState(view.selectedNodeId);
  const [mode, setMode] = useState<"tree" | "list">(() =>
    typeof window !== "undefined" && window.matchMedia("(min-width: 48rem)").matches ? "tree" : "list",
  );
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [showCard, setShowCard] = useState(false);
  const [listPage, setListPage] = useState(0);
  const connector = useRef<SVGCircleElement>(null);
  const forked = useRef(view.branches.length);

  useEffect(() => {
    setSelected(view.selectedNodeId);
  }, [view.selectedNodeId]);
  useEffect(() => {
    // First visual explanation of a fork: one connector glyph in the selected-boundary row.
    if (view.branches.length > forked.current) playOnce("first-fork", "fork-connector", connector.current, FORK_CONNECTOR);
    forked.current = view.branches.length;
    return () => cancelMark("fork-connector");
  }, [view.branches.length]);

  const node = view.nodes.find((n) => n.id === selected) ?? view.nodes[0];
  const parentOf = new Map(view.nodes.map((n) => [n.id, n.parentNodeId]));
  const children = new Set(view.nodes.map((n) => n.parentNodeId).filter((p): p is string => p !== null));
  const hidden = (n: TreeNodeView): boolean => {
    let p = parentOf.get(n.id) ?? null;
    while (p !== null) {
      if (collapsed.has(p)) return true;
      p = parentOf.get(p) ?? null;
    }
    return false;
  };
  const items: TreeItem[] = view.nodes
    .filter((n) => !hidden(n))
    .map((n) => ({
      id: n.id,
      level: n.depth + 1,
      label: nodeLabel(n, view.branches),
      detail: `${n.depth > 4 ? `depth ${String(n.depth)} · ` : ""}${n.lastInput === null ? "no input yet" : `last input ${n.lastInput}`}`,
      parentId: n.parentNodeId,
      hasChildren: children.has(n.id),
      expanded: !collapsed.has(n.id),
    }));
  const PAGE = 40;
  const listPages = Math.max(1, Math.ceil(view.nodes.length / PAGE));
  const listNodes = view.nodes.slice(listPage * PAGE, listPage * PAGE + PAGE);
  const playing = view.header.playing;
  const compare = view.compare;

  return (
    <div className="bl-screen pm">
      <SkipLinks
        links={[
          { href: "#task", label: "Skip to outcome" },
          { href: "#timeline", label: "Skip to branches" },
          { href: "#evidence", label: "Skip to comparison" },
        ]}
      />
      <RunHeader header={view.header} onExport={() => onIntent({ kind: "export-replay" })} />
      <div className="pm-grid">
        <section className="pm-outcome" id="task" aria-labelledby="page-title" tabIndex={-1}>
          <h1 id="page-title" tabIndex={-1} ref={headingRef}>
            {view.outcome}
          </h1>
          <p className="pm-physical">{view.physical}</p>
          <p className="bl-meta">Assessed at {clock(view.horizonTick)} · four independent axes, no combined score</p>
          <table className="bl-table pm-axes">
            <caption>Four independent axes at {clock(view.horizonTick)}</caption>
            <thead>
              <tr>
                <th scope="col">Axis</th>
                <th scope="col">Result</th>
                <th scope="col" className="bl-num">
                  Score
                </th>
                <th scope="col">Earned against possible</th>
                <th scope="col">Reason</th>
              </tr>
            </thead>
            <tbody>
              {view.axes.map((a) => (
                <AxisRow key={a.id} axis={a} />
              ))}
            </tbody>
          </table>
          <p>
            <button type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "other-seat" })}>
              {view.otherSeat}
            </button>
          </p>
          <StatusRegion message={status} />
        </section>

        <section className="pm-branches" id="timeline" aria-labelledby={`${ids}-branches`} tabIndex={-1}>
          <h2 id={`${ids}-branches`}>Branches</h2>
          <dl className="pm-identities">
            <div>
              <dt>Playing</dt>
              <dd>
                <StateLabel state="branch-active-branch" word={branchName(view.branches, playing.id)} />
              </dd>
            </div>
            <div>
              <dt>Inspecting</dt>
              <dd>
                <StateLabel state="branch-inspected-boundary" word={node === undefined ? "—" : nodeLabel(node, view.branches)} />
              </dd>
            </div>
            <div>
              <dt>Compare with</dt>
              <dd>{view.compareWith === null ? "No comparison branch yet" : branchName(view.branches, view.compareWith)}</dd>
            </div>
          </dl>
          {node === undefined ? null : (
            <div className="pm-selected" aria-label="Selected boundary">
              <p className="pm-selected__what">
                <StateLabel state={node.kind === "predecision" ? "branch-predecision" : node.kind === "endpoint" ? "branch-endpoint" : "branch-tick-cursor"} word={nodeKind(node)}>
                  · {clock(node.tick)} · {branchName(view.branches, node.branchId)}
                </StateLabel>
                {view.branches.length > 1 ? (
                  <svg className="pm-connector" width="24" height="16" viewBox="0 0 24 16" aria-hidden="true" focusable="false">
                    <path d="M2 4H10Q12 4 13 6L16 10" fill="none" stroke="currentColor" strokeWidth="2" />
                    <circle ref={connector} cx="0" cy="0" r="2" className="bl-mark__fill" transform="translate(16 8)" />
                  </svg>
                ) : null}
              </p>
              <div className="pm-selected__actions">
                <button type="button" className="bl-button" onClick={() => onIntent({ kind: "fork", nodeId: node.id })} disabled={node.kind === "start" && view.branches.length === 0}>
                  Fork &amp; Replay From Here
                </button>
                <label className="bl-label pm-compare">
                  Compare with
                  <select value={view.compareWith ?? ""} onChange={(event) => onIntent({ kind: "compare", branchId: event.target.value })}>
                    <option value="" disabled>
                      Choose a branch
                    </option>
                    {view.branches
                      .filter((b) => b.id !== playing.id)
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          {branchName(view.branches, b.id)}
                        </option>
                      ))}
                  </select>
                </label>
              </div>
            </div>
          )}
          <div className="pm-mode" role="group" aria-label="History view">
            <button type="button" className="bl-button bl-button--quiet" aria-pressed={mode === "tree"} onClick={() => setMode("tree")}>
              Tree
            </button>
            <button type="button" className="bl-button bl-button--quiet" aria-pressed={mode === "list"} onClick={() => setMode("list")}>
              Chronological list
            </button>
          </div>
          {mode === "tree" ? (
            <Tree
              label="Branch tree"
              items={items}
              selectedId={selected}
              onInspect={setSelected}
              onToggle={(id, expanded) =>
                setCollapsed((c) => {
                  const next = new Set(c);
                  if (expanded) next.delete(id);
                  else next.add(id);
                  return next;
                })
              }
            />
          ) : (
            <>
              <ol className="pm-list" aria-label={`Chronological boundaries, page ${String(listPage + 1)} of ${String(listPages)}`}>
                {listNodes.map((n) => (
                  <li key={n.id} className="pm-list__row" aria-current={n.id === selected ? "true" : undefined}>
                    <span className="pm-list__label">{nodeLabel(n, view.branches)}</span>
                    <span className="pm-list__actions">
                      <button type="button" className="bl-button bl-button--quiet" onClick={() => setSelected(n.id)} aria-pressed={n.id === selected}>
                        Inspect
                      </button>
                      <button type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "fork", nodeId: n.id })}>
                        Fork
                        <span className="bl-visually-hidden"> from {nodeLabel(n, view.branches)}</span>
                      </button>
                    </span>
                  </li>
                ))}
              </ol>
              {listPages > 1 ? (
                <div className="pm-pager">
                  <button type="button" className="bl-button bl-button--quiet" disabled={listPage === 0} onClick={() => setListPage((p) => Math.max(0, p - 1))}>
                    Earlier boundaries
                  </button>
                  <span className="bl-meta">
                    Page {listPage + 1} of {listPages} · {view.nodes.length} boundaries
                  </span>
                  <button type="button" className="bl-button bl-button--quiet" disabled={listPage >= listPages - 1} onClick={() => setListPage((p) => Math.min(listPages - 1, p + 1))}>
                    Later boundaries
                  </button>
                </div>
              ) : null}
            </>
          )}
        </section>

        <section className="pm-diff" id="evidence" aria-labelledby={`${ids}-diff`} tabIndex={-1}>
          <h2 id={`${ids}-diff`}>{compare === null ? "Compare branches" : `Compare ${compare.a} with ${compare.b}`}</h2>
          {compare === null ? (
            <p>
              <StateLabel state="branch-no-changed-signal" word="One branch so far.">
                Fork from a boundary to make a comparison branch.
              </StateLabel>
            </p>
          ) : (
            <>
              <ul className="pm-diff__facts">
                <li>
                  <StateLabel state="branch-common-prefix" word={compare.commonThrough} />
                </li>
                <li>
                  <StateLabel state="branch-divergence" word="First changed decision">
                    · {compare.firstChange}
                  </StateLabel>
                </li>
                <li>
                  <StateLabel state="branch-divergence" word="First changed signal">
                    · {compare.firstSignal}
                  </StateLabel>
                </li>
              </ul>
              <table className="bl-table pm-diff__table">
                <caption>
                  Through {clock(compare.horizonTick)} · A {compare.a} · B {compare.b}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Measure</th>
                    <th scope="col" className="bl-num">
                      A · {compare.a}
                    </th>
                    <th scope="col" className="bl-num">
                      B · {compare.b}
                    </th>
                    <th scope="col" className="bl-num">
                      B minus A
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {compare.rows.map((r) => (
                    <tr key={r.measure}>
                      <th scope="row">
                        {r.measure}
                        <span className="bl-meta bl-block">{r.unit}</span>
                      </th>
                      <td className="bl-num" data-label={`A · ${compare.a}`}>
                        {r.a}
                      </td>
                      <td className="bl-num" data-label={`B · ${compare.b}`}>
                        {r.b}
                      </td>
                      <td className="bl-num" data-label="B minus A">
                        {r.delta}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {compare.uncovered === null ? null : (
                <p>
                  <StateLabel state="branch-uncovered-interval" word="Uncovered interval">
                    · {compare.uncovered}
                  </StateLabel>
                </p>
              )}
            </>
          )}

          <h2 className="pm-card__title">Incident Postmortem Card</h2>
          <p>
            <button type="button" className="bl-button bl-button--quiet" aria-expanded={showCard} onClick={() => setShowCard((s) => !s)}>
              <Mark kind={showCard ? "chevron-down" : "chevron-right"} />
              {showCard ? "Hide card preview" : "Preview card"}
            </button>
          </p>
          {showCard ? <Card card={view.card} preview={showCard} /> : null}
          <div className="pm-exports" role="group" aria-label="Exports" aria-describedby={`${ids}-export-reason`}>
            <button type="button" className="bl-button bl-button--quiet" disabled>
              Export card
            </button>
            <button type="button" className="bl-button bl-button--quiet" disabled>
              Export full report
            </button>
            <button type="button" className="bl-button bl-button--quiet" disabled>
              Export replay
            </button>
          </div>
          <p className="bl-reason" id={`${ids}-export-reason`}>
            This visual fixture has no recorded replay, so nothing can be exported from it. Exports are written from a played branch.
          </p>
        </section>
      </div>
    </div>
  );
}
