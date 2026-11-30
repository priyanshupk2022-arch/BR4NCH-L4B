/**
 * Incident feed (06a S2 "Room", 06b §4): dated probe receipts with whole log lines, and the room
 * of attributed reports and measured alerts. Two newest room messages show; older ones stay in a
 * disclosure with their count. New arrivals never move focus or the reader's anchor.
 */
import { Disclosure, RuledList, RuledRow, StateLabel, Value, clock } from "@branchlab/core/ui";
import type { MessageView, ReceiptView } from "@branchlab/core/ui";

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
      <p className="bl-meta">
        Source · {receipt.source} · request <span className="bl-mono">{receipt.requestId}</span>
      </p>
    </RuledRow>
  );
}

export function Receipts({ receipts, headingId }: { readonly receipts: readonly ReceiptView[]; readonly headingId: string }) {
  return (
    <section className="ops-receipts" aria-labelledby={headingId}>
      <h2 id={headingId}>Receipts</h2>
      {receipts.length === 0 ? (
        <p>
          <StateLabel state="shell-empty" word="No receipts yet.">
            Each probe uses its shown cost; reading uses 0s.
          </StateLabel>
        </p>
      ) : (
        <RuledList label="Receipts, newest first">
          {[...receipts].reverse().map((r) => (
            <ReceiptRow key={r.id} receipt={r} />
          ))}
        </RuledList>
      )}
    </section>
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
            {m.audience === null ? "" : ` to ${m.audience}`}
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

export function Room({ room, headingId, unread, onRead, held }: {
  readonly room: readonly MessageView[];
  readonly headingId: string;
  readonly unread: readonly { readonly id: string; readonly label: string; readonly ref: readonly [number, number, number, number] }[];
  readonly onRead: (ref: readonly [number, number, number, number]) => void;
  readonly held: string | null;
}) {
  return (
    <>
      <h2 id={headingId}>Room</h2>
      {unread.length === 0 ? null : (
        <ul className="bl-list" aria-label={`Unread arrivals (${String(unread.length)})`}>
          {unread.map((u) => (
            <li key={u.id}>
              {u.label}{" "}
              <button type="button" className="bl-button bl-button--quiet" disabled={held !== null} onClick={() => onRead(u.ref)}>
                Read · <span className="bl-num">0s</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {room.length === 0 ? (
        <p>
          <StateLabel state="shell-empty" word="No room messages yet." />
        </p>
      ) : (
        <RuledList label="Two newest messages">
          {room.slice(-2).map((m) => (
            <Message key={m.id} m={m} />
          ))}
        </RuledList>
      )}
      {room.length > 2 ? (
        <Disclosure summary={`Earlier messages (${String(room.length - 2)})`}>
          <RuledList label="Earlier messages, oldest first">
            {room.slice(0, -2).map((m) => (
              <Message key={m.id} m={m} />
            ))}
          </RuledList>
        </Disclosure>
      ) : null}
    </>
  );
}
