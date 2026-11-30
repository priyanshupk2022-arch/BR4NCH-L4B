/**
 * Delivered, acknowledged and open work (06a S3 region 6, 06b §4 receipts). Send and delivery
 * are separate records even at the same minute; a liaison delivery names its actual speaker.
 * Open work shows acknowledged owner, next check and next contact or "Unassigned" /
 * "Unscheduled". Waits name the boundary they reach; verification is a separate step.
 */
import { OpenWorkList, RECEIPT_TICK, RuledList, RuledRow, StateLabel, cancelMark, clock, playOnce } from "@branchlab/core/ui";
import type { DeliveryView, TalkView } from "@branchlab/core/ui";
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

function Delivered({ d }: { readonly d: DeliveryView }) {
  const tick = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    playOnce(`delivery-${d.id}`, `delivery-${d.id}`, tick.current, RECEIPT_TICK);
    return () => cancelMark(`delivery-${d.id}`);
  }, [d.id]);
  const to = d.recipients.length === 0 ? "No recipient yet" : `Delivered to ${d.recipients.join(", ")}`;
  return (
    <RuledRow tick={d.deliveredTick}>
      <span className="bl-receipt-tick" ref={tick} aria-hidden="true" />
      <p className="talk-delivered__head">
        <StateLabel state="people-delivered-to-recipient" word={to}>
          · sent {clock(d.sentTick)} · delivered {clock(d.deliveredTick)}
          {d.speaker === undefined ? "" : ` · by ${d.speaker}`}
        </StateLabel>
      </p>
      {d.lines === undefined ? (
        <p className="room__text">{d.summary}</p>
      ) : (
        <ol className="talk-preview talk-preview--sent">
          {d.lines.map((line, i) => (
            <li key={`${String(i)}-${line}`}>{line}</li>
          ))}
        </ol>
      )}
      {d.pending === undefined || d.pending.length === 0 ? null : <p className="bl-meta">Not yet delivered to {d.pending.join(", ")}</p>}
    </RuledRow>
  );
}

export interface DeliveryHistoryProps {
  readonly view: TalkView;
  readonly headingId: string;
  readonly held: string | null;
  readonly onWait: (ticks: number) => void;
  readonly onFinish: () => void;
  /** Promises, people and the branch history panel, rendered under the open work. */
  readonly children?: ReactNode;
}

export function DeliveryHistory({ view, headingId, held, onWait, onFinish, children }: DeliveryHistoryProps) {
  const ended = view.live?.ended === true;
  return (
    <section className="talk-delivered" id="timeline" aria-labelledby={headingId} tabIndex={-1}>
      <h2 id={headingId}>Delivered and open work</h2>
      {view.live?.verdict === null || view.live === undefined ? null : (
        <p className="talk-verdict">
          <StateLabel state="time-handoff" word={view.live.verdict} />
        </p>
      )}
      {view.delivered.length === 0 ? (
        <p>
          <StateLabel state="grade-no-delivered-update" word="No delivered update yet" />
        </p>
      ) : (
        <RuledList label="Delivered updates">
          {view.delivered.map((d) => (
            <Delivered key={d.id} d={d} />
          ))}
        </RuledList>
      )}
      <h3>Open work</h3>
      <OpenWorkList work={view.openWork} className="talk-open" />
      {view.waits.length === 0 ? null : (
        <div className="talk-wait" role="group" aria-label="Wait">
          {view.waits.map((w) => (
            <button key={w.ticks} type="button" id={`wait-${String(w.ticks)}`} className="bl-button bl-button--quiet" disabled={held !== null} onClick={() => onWait(w.ticks)}>
              {w.label}
            </button>
          ))}
        </div>
      )}
      <p>
        <button type="button" className="bl-button bl-button--quiet" onClick={onFinish}>
          {view.live === undefined ? "Review and finish" : ended ? "Open verification and handoff" : "Verify and finish"}
        </button>
      </p>
      {children}
    </section>
  );
}
