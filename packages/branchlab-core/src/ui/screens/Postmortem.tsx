/**
 * S5 · Four-axis postmortem, time-travel tree and aligned comparison (06a §5 S5, 06b §4).
 * Outcome → four independent axes → selected boundary with Fork & Replay From Here → tree or
 * chronological list → A/B diff at the shared horizon → 4:3 card preview. Playing, Inspecting
 * and Compare with are named separately. Browsing is free; only Fork creates a branch.
 */
import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";
import { clock } from "../format.ts";
import { CARD_ACCENT, CARD_EDGE, FORK_CONNECTOR, cancelMark, playOnce } from "../motion.ts";
import { Axes } from "../postmortem/Axes.tsx";
import { BranchList } from "../postmortem/BranchList.tsx";
import { BranchTree, Multiverse } from "../postmortem/BranchTree.tsx";
import { Diff } from "../postmortem/Diff.tsx";
import { Practice } from "../postmortem/Practice.tsx";
import { Mark, RunHeader, SkipLinks, StateLabel, StatusRegion } from "../primitives.tsx";
import type { BranchView, CardView, PostmortemView, TreeNodeView } from "../view.ts";

export type PostmortemIntent =
  | { readonly kind: "fork"; readonly nodeId: string }
  | { readonly kind: "compare"; readonly branchId: string }
  | { readonly kind: "other-seat" }
  | { readonly kind: "export-replay" }
  | { readonly kind: "inspect"; readonly nodeId: string }
  | { readonly kind: "rename"; readonly branchId: string; readonly name: string }
  | { readonly kind: "export-card" }
  | { readonly kind: "export-report" }
  | { readonly kind: "export-moment"; readonly nodeId: string }
  | { readonly kind: "export-return" }
  | { readonly kind: "make-link"; readonly nodeId: string };

export interface PostmortemProps {
  readonly view: PostmortemView;
  readonly onIntent: (intent: PostmortemIntent) => void;
  readonly headingRef: Ref<HTMLHeadingElement>;
  readonly status: string;
  /** Optional hosted services, composed by the caller (memoized so a fork does not redraw the debrief). */
  readonly community?: ReactNode;
  readonly hostedShare?: ReactNode;
}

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
      return n.inside === undefined || n.inside === null ? "Tick · after arrivals" : `Tick · inside ${n.inside}`;
    case "predecision":
      return `Before decision ${String(n.decision ?? 0)}`;
    case "endpoint":
      return `Endpoint${n.lastInput === null ? "" : ` · includes ${n.lastInput}`}`;
  }
}

function nodeLabel(n: TreeNodeView, branches: readonly BranchView[]): string {
  return `${branchName(branches, n.branchId)} · ${nodeKind(n)} · ${clock(n.tick)}`;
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

function RenameForm({ branch, onRename }: { readonly branch: BranchView; readonly onRename: (name: string) => void }) {
  const ids = useId();
  const [name, setName] = useState(branch.title ?? branch.name);
  useEffect(() => setName(branch.title ?? branch.name), [branch.id, branch.name, branch.title]);
  return (
    <form
      className="pm-rename"
      onSubmit={(event) => {
        event.preventDefault();
        onRename(name);
      }}
    >
      <label className="bl-label" htmlFor={`${ids}-name`}>
        Rename {branch.name}
      </label>
      <div className="bl-row">
        <input id={`${ids}-name`} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="bl-button bl-button--quiet" disabled={name.trim().length === 0}>
          Save name
        </button>
      </div>
    </form>
  );
}

export function Postmortem({ view, onIntent, headingRef, status, community, hostedShare }: PostmortemProps) {
  const ids = useId();
  const live = view.live;
  const [selected, setSelected] = useState(view.selectedNodeId);
  const [mode, setMode] = useState<"tree" | "list">(() =>
    typeof window !== "undefined" && window.matchMedia("(min-width: 48rem)").matches ? "tree" : "list",
  );
  const [showCard, setShowCard] = useState(false);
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

  const inspect = (nodeId: string) => {
    setSelected(nodeId);
    if (live !== undefined) onIntent({ kind: "inspect", nodeId });
  };
  const node = view.nodes.find((n) => n.id === selected) ?? view.nodes[0];
  const label = (n: TreeNodeView) => nodeLabel(n, view.branches);
  const byId = new Map(view.nodes.map((n) => [n.id, n]));
  const listNodes = live === undefined ? view.nodes : live.chronological.flatMap((id) => {
    const n = byId.get(id);
    return n === undefined ? [] : [n];
  });
  const playing = view.header.playing;
  const compare = view.compare;
  const inspectedBranch = node === undefined ? undefined : view.branches.find((b) => b.id === node.branchId);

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
          <p className="bl-meta">{live?.assessed ?? `Assessed at ${clock(view.horizonTick)} · four independent axes, no combined score`}</p>
          <Axes axes={view.axes} horizonTick={view.horizonTick} live={live} onInspect={inspect} />
          {live === undefined ? null : (
            <>
              <h2 className="pm-subhead">Open work at {clock(view.horizonTick)}</h2>
              {live.openWork.length === 0 ? (
                <p>No open work at this boundary.</p>
              ) : (
                <ul className="pm-open">
                  {live.openWork.map((d) => (
                    <li key={d.id}>
                      <StateLabel state="grade-open-work" word={d.what}>
                        · {d.owner ?? "Unassigned"} · {d.check ?? "no next check"} · next contact {d.contactTick === null ? "Unscheduled" : clock(d.contactTick)}
                      </StateLabel>
                    </li>
                  ))}
                </ul>
              )}
              <h2 className="pm-subhead">Submitted diagnosis</h2>
              <p>
                {live.diagnosis === null ? (
                  <StateLabel state="grade-missing-proof" word="No diagnosis submitted on this branch" />
                ) : (
                  <>
                    {live.diagnosis.statement}
                    {live.diagnosis.missing === null ? "" : ` · still missing: ${live.diagnosis.missing}`}
                  </>
                )}
              </p>
              <Practice view={live.practice} />
              {community ?? null}
            </>
          )}
          <p>
            <button type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "other-seat" })}>
              {view.otherSeat}
            </button>
          </p>
          <StatusRegion message={status} />
        </section>

        <section className="pm-branches" id="timeline" aria-labelledby={`${ids}-branches`} tabIndex={-1}>
          <h2 id={`${ids}-branches`}>Branches</h2>
          <Multiverse nodes={view.nodes} selectedId={selected} playingId={playing.id} branchName={(id) => branchName(view.branches, id)} onInspect={inspect} />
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
                <button type="button" className="bl-button pm-fork" data-sfx="fork" onClick={() => onIntent({ kind: "fork", nodeId: node.id })} disabled={node.kind === "start" && view.branches.length === 0}>
                  <svg className="pm-fork__icon" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
                    <path d="M5 2v14M5 7c0 3 3 3.5 6 3.5h3M11 7.5l3 3-3 3" />
                  </svg>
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
                {live === undefined ? null : (
                  <button type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "export-moment", nodeId: node.id })}>
                    Share this moment · replay file
                  </button>
                )}
              </div>
              {live === undefined || inspectedBranch === undefined ? null : <RenameForm branch={inspectedBranch} onRename={(name) => onIntent({ kind: "rename", branchId: inspectedBranch.id, name })} />}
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
            <BranchTree nodes={view.nodes} selectedId={selected} label={label} onInspect={inspect} />
          ) : (
            <BranchList nodes={listNodes} selectedId={selected} label={label} onInspect={inspect} onFork={(nodeId) => onIntent({ kind: "fork", nodeId })} />
          )}
        </section>

        <section className="pm-diff" id="evidence" aria-labelledby={`${ids}-diff`} tabIndex={-1}>
          <h2 id={`${ids}-diff`}>{compare === null ? "Compare branches" : `Compare ${compare.a} with ${compare.b}`}</h2>
          {compare === null ? (
            <p>
              <StateLabel state="branch-no-changed-signal" word="One branch so far.">
                {view.branches.length > 1 ? "Choose a branch under Compare with." : "Fork from a boundary to make a comparison branch."}
              </StateLabel>
            </p>
          ) : (
            <Diff compare={compare} />
          )}

          <h2 className="pm-card__title">Incident Postmortem Card</h2>
          <p>
            <button type="button" className="bl-button bl-button--quiet" aria-expanded={showCard} onClick={() => setShowCard((s) => !s)}>
              <Mark kind={showCard ? "chevron-down" : "chevron-right"} />
              {showCard ? "Hide card preview" : "Preview card"}
            </button>
          </p>
          {showCard ? <Card card={view.card} preview={showCard} /> : null}
          {live === undefined ? (
            <>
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
            </>
          ) : (
            <>
              <div className="pm-exports" role="group" aria-label="Exports" aria-describedby={`${ids}-export-note`}>
                <button type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "export-card" })}>
                  Export card
                </button>
                <button type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "export-report" })}>
                  Export full report
                </button>
                <button type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "export-replay" })}>
                  Export replay
                </button>
                {playing.parentId === null ? null : (
                  <button type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "export-return" })}>
                    Return fork
                  </button>
                )}
                {node === undefined ? null : (
                  <button type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "make-link", nodeId: node.id })}>
                    Make a link to this moment
                  </button>
                )}
              </div>
              <p className="bl-meta" id={`${ids}-export-note`}>
                Card and full report are separate standalone HTML files written on this device. Nothing is uploaded. Anyone with a link or file can forward it.
              </p>
              {live.link.state === "none" ? null : live.link.state === "ready" && live.link.href !== null ? (
                <p className="pm-link">
                  <StateLabel state="save-inline-ready" word="Link ready">
                    · <a href={live.link.href}>{live.link.detail ?? "Open the shared moment"}</a>
                  </StateLabel>
                </p>
              ) : (
                <p className="pm-link">
                  <StateLabel state="save-file-ready" word="Use the replay file">
                    · {live.link.detail ?? "This moment does not fit in a 6,000-byte link."}
                  </StateLabel>
                </p>
              )}
              {hostedShare ?? null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
