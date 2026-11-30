/**
 * Mitigation deck, deliberate arm → confirm and the consequence chain (06a S2 "Mitigation deck"
 * and "Consequence chain", 06b §4 "Deliberate arm → confirm"). Review builds a 0s preview tied
 * to the current branch and head; only the separate, stationary Apply button issues the change,
 * once per reviewed payload. A new head or an edit disarms the preview. Accepted, pending,
 * effective, draining and qualifying windows each carry their own dated label.
 */
import { ArmedPreview, CommitButton, RECEIPT_TICK, RuledList, RuledRow, StateLabel, Value, cancelMark, clock, costText, playOnce } from "@branchlab/core/ui";
import type { ChangeView, MitigationView, OpsView } from "@branchlab/core/ui";
import { useEffect, useId, useRef, useState } from "react";
import type { Ref } from "react";

function MitigationPreview({ m, view }: { readonly m: MitigationView; readonly view: OpsView }) {
  const from = view.header.clock.tick;
  return (
    <dl className="ops-preview">
      <dt>Change</dt>
      <dd>
        <span className="bl-mono">{m.command}</span> · {m.label}
      </dd>
      <dt>Target</dt>
      <dd>{m.target}</dd>
      <dt>Affected</dt>
      <dd>{m.affected}</dd>
      <dt>Authority</dt>
      <dd>{m.authority}</dd>
      <dt>Time</dt>
      <dd>
        <span className="bl-num">{costText(m.costTicks)}</span> · {clock(from)} → {clock(from + m.costTicks)}
      </dd>
      <dt>Earliest effect</dt>
      <dd className="bl-num">{clock(from + m.effectiveDelay)}</dd>
      <dt>Existing work</dt>
      <dd>{m.existingWork ?? "Unknown · no queue sample read yet"}</dd>
      <dt>Side effect</dt>
      <dd>{m.sideEffect ?? "None declared"}</dd>
      <dt>Branch</dt>
      <dd>
        {view.header.playing.name} · head <span className="bl-mono">{view.header.save.head}</span>
      </dd>
    </dl>
  );
}

export function Review({ m, view, head, onCancel, onApply, held, applyRef }: {
  readonly m: MitigationView;
  readonly view: OpsView;
  readonly head: string;
  readonly onCancel: () => void;
  readonly onApply: () => void;
  readonly held: string | null;
  readonly applyRef?: Ref<HTMLButtonElement>;
}) {
  const ids = useId();
  const verb = m.verb === "request" ? "Send" : "Apply";
  return (
    <ArmedPreview
      title={`${m.label} · ${m.target}`}
      onCancel={onCancel}
      commit={
        <>
          <CommitButton
            label={`${verb} ${m.command} to ${m.target} · ${costText(m.costTicks)}`}
            armKey={`${m.command}|${head}`}
            onCommit={onApply}
            disabled={held !== null || !m.available}
            {...(held === null ? {} : { describedBy: `${ids}-held` })}
            {...(applyRef === undefined ? {} : { buttonRef: applyRef })}
          />
          {held === null ? null : (
            <span className="bl-reason" id={`${ids}-held`}>
              {held}
            </span>
          )}
        </>
      }
    >
      <MitigationPreview m={m} view={view} />
    </ArmedPreview>
  );
}

const PAGE = 4;

export interface DeckProps {
  readonly view: OpsView;
  readonly head: string;
  readonly held: string | null;
  /** Command of the deck review that is open, or null. */
  readonly staged: string | null;
  readonly onStage: (command: string) => void;
  readonly onCancel: () => void;
  readonly onApply: (command: string) => void;
  readonly onWait: (ticks: number) => void;
  readonly stageRef: (command: string, el: HTMLButtonElement | null) => void;
}

/** One disclosed group at a time, at most four changes per page, grouped by target. */
export function MitigationDeck({ view, head, held, staged, onStage, onCancel, onApply, onWait, stageRef }: DeckProps) {
  const ids = useId();
  const groups = [...new Set(view.mitigations.map((m) => m.group))];
  const stagedGroup = staged === null ? undefined : view.mitigations.find((m) => m.command === staged)?.group;
  const firstAvailable = view.mitigations.find((m) => m.available)?.group ?? groups[0] ?? "";
  const [chosen, setChosen] = useState<string | null>(null);
  const group = chosen !== null && groups.includes(chosen) ? chosen : stagedGroup ?? firstAvailable;
  const members = view.mitigations.filter((m) => m.group === group);
  const ordered = [...members.filter((m) => m.available), ...members.filter((m) => !m.available)];
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(ordered.length / PAGE));
  const stagedAt = staged === null ? -1 : ordered.findIndex((m) => m.command === staged);
  const at = stagedAt >= 0 ? Math.floor(stagedAt / PAGE) : Math.min(page, pages - 1);
  const shown = ordered.slice(at * PAGE, at * PAGE + PAGE);
  const from = view.header.clock.tick;
  return (
    <div className="ops-deck">
      <div className="ops-deckswitch" role="group" aria-label="Change groups">
        {groups.map((g) => {
          const n = view.mitigations.filter((m) => m.group === g);
          return (
            <button
              key={g}
              type="button"
              className="bl-button bl-button--quiet"
              aria-pressed={g === group}
              onClick={() => {
                setChosen(g);
                setPage(0);
              }}
            >
              {g} · {String(n.filter((m) => m.available).length)} of {String(n.length)} available
            </button>
          );
        })}
      </div>
      <ul className="ops-mitigations" aria-label={`${group} changes, page ${String(at + 1)} of ${String(pages)}`}>
        {shown.map((m) => (
          <li
            key={m.command}
            className="ops-mitigation"
            data-command={m.command}
            onKeyDown={(event) => {
              if (event.key === "Escape" && staged === m.command && !event.defaultPrevented) {
                event.preventDefault();
                onCancel();
              }
            }}
          >
            <div className="ops-mitigation__text">
              <span className="bl-mono">{m.command}</span>
              <span>{m.label}</span>
              <span className="bl-meta">
                {m.group} · {costText(m.costTicks)} · earliest effect {clock(from + m.effectiveDelay)}
              </span>
            </div>
            <button
              type="button"
              className="bl-button bl-button--quiet"
              ref={(el) => stageRef(m.command, el)}
              disabled={!m.available}
              aria-describedby={m.missing === null && m.available ? undefined : `${ids}-why-${m.id}`}
              aria-expanded={staged === m.command}
              onClick={() => onStage(m.command)}
            >
              Review {m.command}
            </button>
            {m.missing !== null ? (
              <p className="bl-reason" id={`${ids}-why-${m.id}`}>
                {m.missing.reason} · run <span className="bl-mono">{m.missing.check}</span> first
              </p>
            ) : m.available ? null : (
              <p className="bl-reason" id={`${ids}-why-${m.id}`}>
                Not available at this boundary
              </p>
            )}
            {staged === m.command ? <Review m={m} view={view} head={head} onCancel={onCancel} onApply={() => onApply(m.command)} held={held} /> : null}
          </li>
        ))}
      </ul>
      {pages > 1 ? (
        <p className="ops-pager">
          <button type="button" className="bl-button bl-button--quiet" onClick={() => setPage((at + 1) % pages)}>
            More changes · page {at + 1} of {pages}
          </button>
        </p>
      ) : null}
      <WaitDeck view={view} held={held} onWait={onWait} />
    </div>
  );
}

export function WaitDeck({ view, held, onWait }: { readonly view: OpsView; readonly held: string | null; readonly onWait: (ticks: number) => void }) {
  const ids = useId();
  if (view.waits.length === 0) {
    return (
      <p className="bl-reason">
        {view.header.clock.mode === "ended" ? "Incident time has ended. Review, branch from an earlier decision or export." : "No wait is available at this boundary."}
      </p>
    );
  }
  return (
    <div className="ops-wait" role="group" aria-label="Wait" aria-describedby={held === null ? undefined : `${ids}-held`}>
      {view.waits.map((w) => (
        <button key={w.ticks} id={`wait-${String(w.ticks)}`} type="button" className="bl-button bl-button--quiet" disabled={held !== null} onClick={() => onWait(w.ticks)}>
          {w.label}
        </button>
      ))}
      {held === null ? null : (
        <span className="bl-reason" id={`${ids}-held`}>
          {held}
        </span>
      )}
    </div>
  );
}

export function ChangeChain({ change }: { readonly change: ChangeView }) {
  const passed = change.windows.filter((w) => w.pass).length;
  const tickRef = useRef<HTMLSpanElement>(null);
  const identity = change.effectiveTick === null ? `${change.command}@${String(change.acceptedTick)}@pending` : `${change.command}@${String(change.acceptedTick)}@effective`;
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
          <StateLabel state="shell-accepted" word={`Accepted at ${clock(change.acceptedTick)}`}>
            · <span className="bl-mono">{change.command}</span>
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
              · {change.revision}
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
              <StateLabel state="time-lost-current-proof" word="Window not certified">
                · {w.reason}
              </StateLabel>
            )}
          </RuledRow>
        ))}
      </RuledList>
      <p className="ops-change__count">
        <span className="bl-num">{passed}</span> of <span className="bl-num">{change.required}</span> qualifying windows
        {change.effectiveTick === null ? " · a receipt alone cannot certify recovery" : ""}
      </p>
    </section>
  );
}
