/**
 * Incoming stream and Information Frontier (06a S3, 06b §4 "Information Frontier" and
 * "Interrupt stream", G03, G09). Only delivered records render. Arrivals add to a
 * "New messages (n)" count and never take focus; the reader moves to them on request.
 * Pinning reuses an already read reference in the local draft at 0s. Paid requests and owner
 * requests are separate, named controls; an owner request is reviewed before it is issued.
 */
import { ArmedPreview, CommitButton, Disclosure, Elapsed, RuledList, RuledRow, StateLabel, clock } from "@branchlab/core/ui";
import type { AssignableView, CommandView, FrontierRowView, MessageView, TalkView } from "@branchlab/core/ui";
import { useRef, useState } from "react";
import type { ReactNode } from "react";

function Incoming({ m, fresh }: { readonly m: MessageView; readonly fresh: boolean }) {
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
        {fresh ? <span className="bl-meta"> · new</span> : null}
      </p>
      <p className="room__text">{m.text}</p>
    </RuledRow>
  );
}

export interface IncomingPanelProps {
  readonly view: TalkView;
  readonly headingId: string;
  /** Messages the reader has not moved to yet (live studio), else the view's unread count. */
  readonly unseen: number;
  readonly onSeen: () => void;
  readonly pinned: boolean;
  readonly onPin: () => void;
  readonly held: string | null;
  readonly onRead: (ref: readonly [number, number, number, number]) => void;
}

export function IncomingPanel({ view, headingId, unseen, onSeen, pinned, onPin, held, onRead }: IncomingPanelProps) {
  const firstUnseen = unseen > 0 ? view.incoming[view.incoming.length - unseen] : undefined;
  const pinnable = view.pin;
  const unread = view.live?.unread ?? [];
  return (
    <section className="talk-incoming" aria-labelledby={headingId}>
      <h2 id={headingId}>Incoming</h2>
      <RuledList label="Two newest messages">
        {view.incoming.slice(-2).map((m, i, list) => (
          <Incoming key={m.id} m={m} fresh={unseen > 0 && i >= list.length - Math.min(unseen, list.length)} />
        ))}
      </RuledList>
      {pinnable === null ? null : pinned ? (
        <p>
          <StateLabel state="evidence-pinned-in-draft" word="Pinned to draft">
            · {pinnable.label}
          </StateLabel>
        </p>
      ) : (
        <p>
          <button type="button" className="bl-button" onClick={onPin}>
            {pinnable.label} · 0s
          </button>
        </p>
      )}
      {firstUnseen !== undefined ? (
        <p>
          <button
            type="button"
            className="bl-button bl-button--quiet"
            onClick={() => {
              const el = document.getElementById(`msg-${firstUnseen.id}`);
              onSeen();
              if (el !== null) {
                el.setAttribute("tabindex", "-1");
                el.focus();
              }
            }}
          >
            New messages ({unseen})
          </button>
        </p>
      ) : null}
      {unread.length === 0 ? null : (
        <ul className="talk-open" aria-label="Delivered, not yet read">
          {unread.map((u) => (
            <li key={u.id}>
              <button type="button" className="bl-button bl-button--quiet" disabled={held !== null} onClick={() => onRead(u.ref)}>
                Read {u.label} · 0s
              </button>
            </li>
          ))}
        </ul>
      )}
      {view.incoming.length > 2 ? (
        <Disclosure summary={`Earlier messages (${String(view.incoming.length - 2)})`} {...(firstUnseen !== undefined && unseen > 2 ? { open: true } : {})}>
          <RuledList label="Earlier messages, oldest first">
            {view.incoming.slice(0, -2).map((m, i) => (
              <Incoming key={m.id} m={m} fresh={unseen > 2 && i >= view.incoming.length - unseen} />
            ))}
          </RuledList>
        </Disclosure>
      ) : null}
    </section>
  );
}

function FrontierRow({
  row,
  pinned,
  onPin,
  group,
  owner,
}: {
  readonly row: FrontierRowView;
  readonly pinned: boolean;
  readonly onPin: (() => void) | null;
  readonly group: "confirmed" | "leads" | "unknowns";
  readonly owner: ReactNode;
}) {
  const state = group === "confirmed" ? "evidence-confirmed-evidence" : group === "leads" ? "evidence-unverified-lead" : "evidence-open-unknown";
  const word = group === "confirmed" ? "Confirmed" : group === "leads" ? "Reported" : "Open";
  return (
    <li className="talk-frontier__row" data-row={row.id}>
      <p className="talk-frontier__claim">
        <StateLabel state={state} word={word}>
          · {row.claim}
        </StateLabel>
      </p>
      <p className="bl-meta">
        {row.source} · {row.authority} · {row.scope}
        {row.observedTick === null ? "" : ` · observed ${clock(row.observedTick)}`}
        {row.receivedTick === null ? "" : ` · received ${clock(row.receivedTick)}`}
        {row.freshness === "fresh" ? "" : ` · ${row.freshness}`}
        {row.state === "cited" ? " · cited in a sent update" : ""}
      </p>
      {group === "unknowns" ? (
        <p className="bl-meta">
          Owner {row.owner ?? "Unassigned"} · next check {row.nextCheck ?? "Unscheduled"} · next contact {row.contactTick === null ? "Unscheduled" : clock(row.contactTick)}
        </p>
      ) : null}
      {owner}
      {pinned ? (
        <p className="talk-frontier__pinned">
          <StateLabel state="evidence-pinned-in-draft" word="Pinned to draft" />
        </p>
      ) : onPin === null ? null : (
        <button type="button" className="bl-button bl-button--quiet" onClick={onPin}>
          Pin to draft · 0s
        </button>
      )}
    </li>
  );
}

/** Review-then-confirm owner request for one open duty (an assignment is a commitment). */
function OwnerRequest({ a, head, held, onAssign }: { readonly a: AssignableView; readonly head: string; readonly held: string | null; readonly onAssign: (id: string) => void }) {
  const [armedAt, setArmedAt] = useState<string | null>(null);
  const origin = useRef<HTMLButtonElement>(null);
  if (a.state !== "unassigned") return null;
  const armKey = `${head}:${a.id}`;
  if (armedAt === armKey) {
    return (
      <ArmedPreview
        title={`owner request · ${a.dutyLabel}`}
        onCancel={() => {
          setArmedAt(null);
          origin.current?.focus();
        }}
        commit={<CommitButton label={`Request ${a.toLabel} as owner · 0s`} armKey={armKey} disabled={held !== null || !a.available} onCommit={() => onAssign(a.id)} />}
      >
        <p>
          {a.toLabel} receives the {a.dutyLabel.toLowerCase()} with its next check. The assignment stays pending until {a.toLabel} acknowledges it.
        </p>
      </ArmedPreview>
    );
  }
  return (
    <p>
      <button type="button" ref={origin} className="bl-button bl-button--quiet" disabled={!a.available || held !== null} aria-describedby={a.available ? undefined : `why-${a.id}`} onClick={() => setArmedAt(armKey)}>
        Review owner request · {a.toLabel}
      </button>
      {a.available ? null : (
        <span className="bl-reason" id={`why-${a.id}`}>
          {a.reason}
        </span>
      )}
    </p>
  );
}

export interface FrontierPanelProps {
  readonly view: TalkView;
  readonly headingId: string;
  readonly pinned: ReadonlySet<string>;
  readonly onPin: (row: FrontierRowView) => void;
  readonly held: string | null;
  readonly head: string;
  readonly onRequest: (command: CommandView | null) => void;
  readonly onAssign: (id: string) => void;
}

export function FrontierPanel({ view, headingId, pinned, onPin, held, head, onRequest, onAssign }: FrontierPanelProps) {
  const live = view.live;
  const pinId = view.pin?.evidenceId;
  const awaitingRequest = live?.awaitingRequest ?? null;
  const others = (live?.requests ?? []).filter((r) => r.id !== awaitingRequest?.id);
  return (
    <section className="talk-frontier" id="evidence" aria-labelledby={headingId} tabIndex={-1}>
      <h2 id={headingId}>Information Frontier</h2>
      {view.receipt === null ? null : (
        <div className="talk-receipt">
          <p className="talk-receipt__statement">
            <StateLabel state="time-verified-recovery" word={view.receipt.statement} />
          </p>
          <dl className="talk-receipt__times">
            <div>
              <dt>Verified by {view.receipt.verifiedBy}</dt>
              <dd>
                <Elapsed ticks={view.receipt.verifiedTick} />
              </dd>
            </div>
            <div>
              <dt>Received in TalkTrack</dt>
              <dd>
                <Elapsed ticks={view.receipt.receivedTick} />
              </dd>
            </div>
          </dl>
          <p className="bl-meta">{view.receipt.scope}</p>
        </div>
      )}
      {(
        [
          ["confirmed", "Confirmed", view.frontier.confirmed],
          ["leads", "Unconfirmed leads", view.frontier.leads],
          ["unknowns", "Open unknowns", view.frontier.unknowns],
        ] as const
      ).map(([group, title, rows]) => (
        <section key={group} className="talk-frontier__group" aria-label={title}>
          <h3>{title}</h3>
          {group === "unknowns" && view.awaiting !== null ? (
            <div className="talk-awaiting">
              <p>
                <StateLabel state="time-pending" word={view.awaiting} />
              </p>
              {live === undefined ? (
                <button type="button" className="bl-button bl-button--quiet" onClick={() => onRequest(null)}>
                  Request engineering confirmation · +30s
                </button>
              ) : awaitingRequest === null ? null : (
                <p>
                  <button type="button" className="bl-button bl-button--quiet" disabled={held !== null || !awaitingRequest.available} onClick={() => onRequest(awaitingRequest)}>
                    {awaitingRequest.label} · +{String(awaitingRequest.costTicks * 30)}s
                  </button>
                  {held === null && awaitingRequest.available ? null : <span className="bl-reason">{held ?? awaitingRequest.reason}</span>}
                </p>
              )}
            </div>
          ) : null}
          {rows.length === 0 ? (
            <p className="bl-meta">None at this boundary.</p>
          ) : (
            <ul className="talk-frontier__rows">
              {rows.map((row) => {
                const duty = row.id.startsWith("duty-") ? row.id.slice(5) : null;
                const assign = duty === null ? undefined : live?.assignable.find((a) => a.duty === duty && !a.liaison);
                return (
                  <FrontierRow
                    key={row.id}
                    row={row}
                    group={group}
                    pinned={pinned.has(row.id) || row.state === "pinned"}
                    onPin={group === "unknowns" || row.id === pinId || (row.state !== "read" && row.state !== "available" && row.state !== "cited") ? null : () => onPin(row)}
                    owner={assign === undefined ? null : <OwnerRequest a={assign} head={head} held={held} onAssign={onAssign} />}
                  />
                );
              })}
            </ul>
          )}
        </section>
      ))}
      {others.length === 0 ? null : (
        <section className="talk-frontier__group" aria-label="Requests">
          <h3>Ask for evidence</h3>
          <ul className="talk-open">
            {others.map((r) => (
              <li key={r.id}>
                <button type="button" className="bl-button bl-button--quiet" disabled={held !== null || !r.available} aria-describedby={r.available && held === null ? undefined : `req-${r.id}`} onClick={() => onRequest(r)}>
                  {r.label} · {r.costTicks === 0 ? "0s" : `+${String(r.costTicks * 30)}s`}
                </button>
                {r.available && held === null ? null : (
                  <span className="bl-reason" id={`req-${r.id}`}>
                    {held ?? r.reason}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
