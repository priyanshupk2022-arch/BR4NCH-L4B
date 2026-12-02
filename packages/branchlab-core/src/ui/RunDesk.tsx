/**
 * Seat run desk (07 M5): the real run header, durability, the seat-authorized actions that take
 * no arguments, an explicit wait, received evidence with zero-cost reading, open duties, a
 * deliberate finish, branches of this run and the case and variation switcher. Every value comes
 * from the session snapshot's seat projection. Commands carry the head this view rendered and a
 * fresh request ID per activation.
 */
import { useId, useState } from "react";
import type { ReactNode } from "react";
import type { RunDeskView } from "../browser/session/views.ts";
import { ArmedPreview, CommitButton, Disclosure, RunHeader, StateLabel } from "./primitives.tsx";

export interface RunDeskHandlers {
  readonly onAct: (actionId: string, expectedHead: string) => void;
  readonly onWait: (expectedHead: string) => void;
  readonly onRead: (ref: readonly [number, number, number, number], expectedHead: string) => void;
  readonly onFinish: (intent: "close" | "handoff" | "unresolved", expectedHead: string) => void;
  readonly onForkBefore: (decision: number, expectedHead: string) => void;
  readonly onExport: () => void;
  readonly onRetry: () => void;
  readonly onReloadSaved: () => void;
  readonly onKeepMine: () => void;
  readonly onStartCase: (contentHash: string, startId: string) => void;
  readonly onExportScenario: (contentHash: string) => void;
  readonly onExportPack: () => void;
}

export interface RunDeskProps {
  readonly view: RunDeskView;
  readonly handlers: RunDeskHandlers;
  /** Optional seat-specific panel, e.g. the reference plays library. */
  readonly library?: ReactNode;
}

const INTENTS = [
  ["close", "Close the incident"],
  ["handoff", "Hand off with open work"],
  ["unresolved", "End unresolved"],
] as const;

export function RunDesk({ view, handlers, library }: RunDeskProps) {
  const ids = useId();
  const [intent, setIntent] = useState<(typeof INTENTS)[number][0]>("close");
  const [arming, setArming] = useState<string | null>(null);
  const head = view.headDigest;
  const armedKey = `${head}:${intent}`;
  const armed = arming === armedKey;

  return (
    <div className="bl-desk" data-head={head} data-index={view.index}>
      <RunHeader header={view.header} onExport={handlers.onExport} />
      <RunNotice view={view} handlers={handlers} />
      {view.requested !== null && view.requested !== view.index ? (
        <p className="bl-meta">
          This link names decision {view.requested}; the branch head is decision {view.index}. Use “Branch from an earlier decision” to play from another point.
        </p>
      ) : null}

      <section className="bl-desk__task" aria-labelledby={`${ids}-task`} id="task">
        <h2 id={`${ids}-task`} className="bl-section">
          Current task
        </h2>
        {view.busy === null ? null : <p className="bl-meta">In progress: {view.busy}</p>}
        {view.terminal ? (
          <p>
            <StateLabel state="time-ended" word="Finished">
              Outcome {view.outcome}. Inspect, branch from an earlier decision or export.
            </StateLabel>
          </p>
        ) : null}
        <ul className="bl-deck" aria-label="Available actions">
          {view.actions.filter((a) => a.available).map((a) => (
            <li key={a.id}>
              <button type="button" className="bl-button bl-button--quiet bl-deck__action" onClick={() => handlers.onAct(a.id, head)}>
                <span className="bl-deck__label">{a.label}</span> <span className="bl-num bl-deck__cost">{a.cost}</span>
              </button>
            </li>
          ))}
          <li>
            <button type="button" className="bl-button bl-button--quiet bl-deck__action" disabled={!view.wait.available} aria-describedby={view.wait.reason === null ? undefined : `${ids}-wait-why`} onClick={() => handlers.onWait(head)}>
              <span className="bl-deck__label">Wait</span> <span className="bl-num bl-deck__cost">+30s</span>
            </button>
            {view.wait.reason === null ? null : (
              <span className="bl-meta bl-block" id={`${ids}-wait-why`}>
                {view.wait.reason}
              </span>
            )}
          </li>
        </ul>
        {view.actions.some((a) => !a.available) ? (
          <Disclosure summary={`Not available at this boundary (${String(view.actions.filter((a) => !a.available).length)})`}>
            <ul className="bl-deck" aria-label="Unavailable actions">
              {view.actions.filter((a) => !a.available).map((a) => (
                <li key={a.id}>
                  <button type="button" className="bl-button bl-button--quiet bl-deck__action" disabled aria-describedby={`${ids}-${a.id}-why`}>
                    <span className="bl-deck__label">{a.label}</span> <span className="bl-num bl-deck__cost">{a.cost}</span>
                  </button>
                  <span className="bl-meta bl-block" id={`${ids}-${a.id}-why`}>
                    {a.reason}
                  </span>
                </li>
              ))}
            </ul>
          </Disclosure>
        ) : null}
        {view.terminal ? null : (
          <div className="bl-desk__finish">
            <label className="bl-label">
              Finish
              <select value={intent} onChange={(e) => setIntent(INTENTS.find(([k]) => k === e.target.value)?.[0] ?? "close")}>
                {INTENTS.map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {armed ? (
              <ArmedPreview
                title={`Finish · ${INTENTS.find(([k]) => k === intent)?.[1] ?? intent}`}
                onCancel={() => setArming(null)}
                commit={<CommitButton label="Finish run" armKey={armedKey} onCommit={() => handlers.onFinish(intent, head)} />}
              >
                <p>Finishing ends incident time at the current boundary. Open duties stay listed in the outcome.</p>
              </ArmedPreview>
            ) : (
              <button type="button" className="bl-button bl-button--quiet" onClick={() => setArming(armedKey)}>
                Review finish
              </button>
            )}
          </div>
        )}
      </section>

      <section className="bl-desk__evidence" aria-labelledby={`${ids}-evidence`} id="evidence">
        <h2 id={`${ids}-evidence`} className="bl-section">
          Evidence received
        </h2>
        {view.unread.length === 0 ? null : (
          <ul className="bl-list" aria-label="Unread arrivals">
            {view.unread.map((u) => (
              <li key={u.key}>
                {u.label}{" "}
                <button type="button" className="bl-button bl-button--quiet" onClick={() => handlers.onRead(u.ref, head)}>
                  Read · <span className="bl-num">0s</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {view.read.length === 0 ? (
          <p>
            <StateLabel state="shell-empty" word="Nothing read yet." />
          </p>
        ) : (
          <table className="bl-table">
            <caption>Readings this seat has received</caption>
            <thead>
              <tr>
                <th scope="col">Reading</th>
                <th scope="col">Value</th>
                <th scope="col">Sample</th>
              </tr>
            </thead>
            <tbody>
              {view.read.map((r) => (
                <tr key={r.key}>
                  <th scope="row">{r.label}</th>
                  <td className="bl-mono">{r.value}</td>
                  <td>
                    {r.sampled} · {r.fresh ? "current" : "stale"} · {r.quality === "verified" ? "measured" : "report"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="bl-desk__duties" aria-labelledby={`${ids}-duties`}>
        <h2 id={`${ids}-duties`} className="bl-section">
          Open work
        </h2>
        {view.duties.length === 0 ? (
          <p>
            <StateLabel state="shell-empty" word="No open duty for this seat." />
          </p>
        ) : (
          <ul className="bl-list">
            {view.duties.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        )}
      </section>

      <BranchesPanel view={view} handlers={handlers} />
      <CasePanel view={view} handlers={handlers} />
      {library}
    </div>
  );
}

export interface PanelProps {
  readonly view: RunDeskView;
  readonly handlers: RunDeskHandlers;
}

/** Persistent durability notice beside its own actions (06a §6 IndexedDB row). */
export function RunNotice({ view, handlers }: PanelProps) {
  const ids = useId();
  return (
    <>
      {view.notice === null ? null : (
        <section className="bl-notice" aria-labelledby={`${ids}-notice`} data-kind={view.notice.kind}>
          <h2 id={`${ids}-notice`} className="bl-visually-hidden">
            Save status
          </h2>
          {view.notice.kind === "session-only" ? (
            <p>
              <StateLabel state="save-session-only" word="Session only · export before closing">
                {view.notice.text} The whole tree stays playable in this tab. Unsent free-text drafts are not part of a replay.
              </StateLabel>
            </p>
          ) : view.notice.kind === "conflict" ? (
            <p>
              <StateLabel state="save-accepted-in-memory" word="Not saved">
                {view.notice.text}
              </StateLabel>
            </p>
          ) : view.notice.kind === "last-intact" ? (
            <p>
              <StateLabel state="save-last-intact" word="Last intact save">
                {view.notice.text}
              </StateLabel>
            </p>
          ) : (
            <p>
              <StateLabel state="save-space-warning" word="Storage almost full · export before deleting">
                {view.notice.text}
              </StateLabel>
            </p>
          )}
          <div className="bl-row">
            <button type="button" className="bl-button" onClick={handlers.onExport}>
              Export replay
            </button>
            {view.notice.kind === "session-only" ? (
              <button type="button" className="bl-button bl-button--quiet" onClick={handlers.onRetry}>
                Retry saving
              </button>
            ) : null}
            {view.notice.kind === "conflict" ? (
              <>
                <button type="button" className="bl-button bl-button--quiet" onClick={handlers.onReloadSaved}>
                  Reload saved branch
                </button>
                <button type="button" className="bl-button bl-button--quiet" onClick={handlers.onKeepMine}>
                  Keep mine as a new branch
                </button>
              </>
            ) : null}
          </div>
        </section>
      )}

    </>
  );
}

/** Branches of this run, Export replay and a fork from an earlier decision (04 §8 prefix n−1). */
export function BranchesPanel({ view, handlers, sectionId = "timeline" }: PanelProps & { readonly sectionId?: string | null }) {
  const ids = useId();
  const head = view.headDigest;
  const [forkAt, setForkAt] = useState<number>(view.decisions[view.decisions.length - 1]?.index ?? 0);
  return (
      <section className="bl-desk__branches" aria-labelledby={`${ids}-branches`} id={sectionId ?? undefined}>
        <h2 id={`${ids}-branches`} className="bl-section">
          Branches of this run
        </h2>
        <p>
          <a className="bl-button bl-button--quiet" href={view.debriefHref}>
            Open debrief and branch tree
          </a>{" "}
          <span className="bl-meta">Four axes, every boundary, fork and compare</span>
        </p>
        <p>
          <button type="button" className="bl-button bl-button--quiet" onClick={handlers.onExport}>
            Export replay
          </button>{" "}
          <span className="bl-meta">The whole tree of this run as one file, from memory</span>
        </p>
        <ul className="bl-list">
          {view.branches.map((b) => (
            <li key={b.branchId}>
              {b.current ? (
                <StateLabel state="branch-active-branch" word={`Playing ${b.name}`}>
                  {b.detail}
                </StateLabel>
              ) : (
                <a href={b.href}>
                  {b.name} · {b.detail}
                </a>
              )}
            </li>
          ))}
        </ul>
        {view.decisions.length === 0 ? null : (
          <div className="bl-row">
            <label className="bl-label">
              Branch from an earlier decision
              <select value={forkAt} onChange={(e) => setForkAt(Number(e.target.value))}>
                {view.decisions.map((d) => (
                  <option key={d.index} value={d.index}>
                    {d.label}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="bl-button bl-button--quiet" onClick={() => handlers.onForkBefore(forkAt, head)}>
              Create branch
            </button>
          </div>
        )}
      </section>

  );
}

/** Case and variation switcher plus scenario and pack export. */
export function CasePanel({ view, handlers }: PanelProps) {
  const ids = useId();
  const [caseHash, setCaseHash] = useState(view.currentCase);
  const chosen = view.cases.find((c) => c.contentHash === caseHash) ?? view.cases[0];
  const [startId, setStartId] = useState(chosen?.starts[0]?.id ?? "");
  return (
      <section className="bl-desk__switcher" aria-labelledby={`${ids}-cases`}>
        <h2 id={`${ids}-cases`} className="bl-section">
          Case and variation
        </h2>
        <div className="bl-row">
          <label className="bl-label">
            Case
            <select
              value={chosen?.contentHash ?? ""}
              onChange={(e) => {
                setCaseHash(e.target.value);
                setStartId(view.cases.find((c) => c.contentHash === e.target.value)?.starts[0]?.id ?? "");
              }}
            >
              {view.cases.map((c) => (
                <option key={c.contentHash} value={c.contentHash}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="bl-label">
            Variation
            <select value={startId} onChange={(e) => setStartId(e.target.value)}>
              {(chosen?.starts ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="bl-button bl-button--quiet" disabled={chosen === undefined} onClick={() => handlers.onStartCase(chosen?.contentHash ?? "", startId)}>
            Start at 0:00
          </button>
        </div>
        <div className="bl-row">
          <button type="button" className="bl-button bl-button--quiet" disabled={chosen === undefined} onClick={() => handlers.onExportScenario(chosen?.contentHash ?? "")}>
            Export this scenario
          </button>
          <button type="button" className="bl-button bl-button--quiet" onClick={handlers.onExportPack}>
            Export every case as a pack
          </button>
        </div>
        {view.otherSeat === null ? null : (
          <p>
            <a href={view.otherSeat.href}>{view.otherSeat.label}</a>
          </p>
        )}
      </section>
  );
}
