/**
 * S3 · TalkTrack crisis-comms studio (06a §5 S3, 06b §4–5). Consumes only `TalkView`.
 * Reading order: due row → incoming and pin → Frontier → one open editor group → preview →
 * Send → delivered and open work. Reading, pinning and drafting cost 0s and never reach the
 * engine; only a reviewed Send or a paid request reaches `onIntent`. Arrivals never take focus.
 */
import {
  ArmedPreview,
  CommitButton,
  Disclosure,
  Elapsed,
  RECEIPT_TICK,
  RuledList,
  RuledRow,
  RunHeader,
  SkipLinks,
  StateLabel,
  StatusRegion,
  cancelMark,
  clock,
  playOnce,
} from "@branchlab/core/ui";
import type { Certainty, ClauseDraft, CommitmentDraft, DeliveryView, DraftView, DueView, FrontierRowView, MessageView, OptionView, TalkView } from "@branchlab/core/ui";
import { useEffect, useId, useRef, useState } from "react";
import type { Ref } from "react";

export type TalkIntent =
  | { readonly kind: "send"; readonly draft: DraftView }
  | { readonly kind: "request"; readonly command: string }
  | { readonly kind: "wait"; readonly ticks: number }
  | { readonly kind: "finish" }
  | { readonly kind: "export-replay" };

export interface TalkTrackScreenProps {
  readonly view: TalkView;
  readonly onIntent: (intent: TalkIntent) => void;
  readonly headingRef: Ref<HTMLHeadingElement>;
  readonly status: string;
}

const CERTAINTIES: readonly (readonly [Certainty, string])[] = [
  ["confirmed", "Confirmed"],
  ["reported", "Reported"],
  ["suspected", "Suspected"],
  ["unknown", "Unknown"],
];

const GROUPS = [
  ["recipients", "Recipients and origin"],
  ["scope", "Impact and scope"],
  ["claims", "Claim, certainty and evidence"],
  ["status", "Status or workaround"],
  ["commitments", "Contact or outcome commitment"],
  ["accountability", "Accountability"],
] as const;
type GroupId = (typeof GROUPS)[number][0];

const MAX_ITEMS = 8;
const PAGE = 4;

function labelOf(options: readonly OptionView[], id: string): string {
  return options.find((o) => o.id === id)?.label ?? id;
}

function DueLine({ due }: { readonly due: DueView }) {
  const time = clock(due.dueTick);
  switch (due.state) {
    case "due-now":
      return (
        <p className="talk-due">
          <StateLabel state="people-due-now-inclusive" word="Due now · you can still send">
            at {time} · {due.kind === "promise" ? "update" : "contact"} to {due.recipient} · {due.scope} · owner {due.owner}
          </StateLabel>
        </p>
      );
    case "overdue":
    case "broken":
      return (
        <p className="talk-due">
          <StateLabel state={due.state === "overdue" ? "people-overdue" : "people-broken-promise"} word={`Missed ${due.recipient} at ${time}`}>
            · {due.scope} · owner {due.owner} · link a correction
          </StateLabel>
        </p>
      );
    case "kept":
      return (
        <p className="talk-due">
          <StateLabel state="people-kept-promise" word={`Kept · ${due.recipient} by ${time}`} />
        </p>
      );
    case "due-later":
      return (
        <p className="talk-due">
          <StateLabel state="people-due-later" word={due.kind === "promise" ? `Next update to ${due.recipient} due at ${time}` : `Next contact to ${due.recipient} due at ${time}`}>
            · {due.scope} · owner {due.owner}
            {due.kind === "contact-cycle" ? " · required contact cycle, no promise made yet" : ""}
          </StateLabel>
        </p>
      );
  }
}

function Incoming({ m }: { readonly m: MessageView }) {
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

function FrontierRow({
  row,
  pinned,
  onPin,
  group,
}: {
  readonly row: FrontierRowView;
  readonly pinned: boolean;
  readonly onPin: (() => void) | null;
  readonly group: "confirmed" | "leads" | "unknowns";
}) {
  const state = group === "confirmed" ? "evidence-confirmed-evidence" : group === "leads" ? "evidence-unverified-lead" : "evidence-open-unknown";
  const word = group === "confirmed" ? "Confirmed" : group === "leads" ? "Reported" : "Open";
  return (
    <li className="talk-frontier__row">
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
      </p>
      {group === "unknowns" ? (
        <p className="bl-meta">
          Owner {row.owner ?? "Unassigned"} · next check {row.nextCheck ?? "Unscheduled"} · next contact {row.contactTick === null ? "Unscheduled" : clock(row.contactTick)}
        </p>
      ) : null}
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

function Delivered({ d }: { readonly d: DeliveryView }) {
  const tick = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    playOnce(`delivery-${d.id}`, `delivery-${d.id}`, tick.current, RECEIPT_TICK);
    return () => cancelMark(`delivery-${d.id}`);
  }, [d.id]);
  return (
    <RuledRow tick={d.deliveredTick}>
      <span className="bl-receipt-tick" ref={tick} aria-hidden="true" />
      <p className="talk-delivered__head">
        <StateLabel state="people-delivered-to-recipient" word={`Delivered to ${d.recipients.join(", ")}`}>
          · sent {clock(d.sentTick)} · delivered {clock(d.deliveredTick)}
        </StateLabel>
      </p>
      <p className="room__text">{d.summary}</p>
    </RuledRow>
  );
}

function preview(draft: DraftView, view: TalkView): readonly string[] {
  const o = view.options;
  const lines: string[] = [];
  for (const c of draft.clauses) {
    const certainty = CERTAINTIES.find(([k]) => k === c.certainty)?.[1] ?? c.certainty;
    const source = c.evidence === null ? "no citation" : `citing ${labelOf(o.evidence, c.evidence)}`;
    lines.push(`${certainty} · ${labelOf(o.claims, c.claim)} · ${labelOf(o.scopes, draft.scope)} · ${source}`);
  }
  if (draft.workaround !== "") lines.push(`Workaround · ${labelOf(o.workarounds, draft.workaround)}`);
  for (const k of draft.commitments) {
    lines.push(k.kind === "contact" ? `I’ll send an update to ${labelOf(o.recipients, k.recipient)} by ${clock(k.dueTick)}` : `Checkout will be restored by ${clock(k.dueTick)} · told to ${labelOf(o.recipients, k.recipient)} · no authorized estimate unless cited`);
  }
  lines.push(`Owner ${labelOf(o.owners, draft.owner)} · next action ${labelOf(o.nextActions, draft.nextAction)}`);
  return lines;
}

function problems(draft: DraftView): readonly string[] {
  const out: string[] = [];
  if (draft.recipients.length === 0) out.push("Choose at least one recipient.");
  if (draft.clauses.length === 0) out.push("Add at least one clause.");
  const seen = new Map<string, Certainty>();
  for (const c of draft.clauses) {
    const prior = seen.get(c.claim);
    if (prior !== undefined && prior !== c.certainty) out.push(`Two clauses give “${c.claim}” different certainty at the same scope.`);
    seen.set(c.claim, c.certainty);
  }
  return out;
}

export function TalkTrackScreen({ view, onIntent, headingRef, status }: TalkTrackScreenProps) {
  const ids = useId();
  const [draft, setDraft] = useState<DraftView>(view.draft);
  const [openGroup, setOpenGroup] = useState<GroupId>("recipients");
  const [armedFor, setArmedFor] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [recipientPage, setRecipientPage] = useState(0);
  const [pinned, setPinned] = useState<ReadonlySet<string>>(new Set());
  const [sentAt, setSentAt] = useState<string | null>(null);
  const reviewButton = useRef<HTMLButtonElement>(null);
  const head = view.header.save.head;
  const lastHead = useRef(head);

  useEffect(() => {
    if (lastHead.current === head) return;
    lastHead.current = head;
    // A head produced by our own Send consumes the draft. Arming is keyed to draft + head below.
    if (sentAt !== null && sentAt !== head) {
      setDraft(view.draft);
      setSentAt(null);
      setPinned(new Set());
    }
  }, [head, sentAt, view.draft]);

  const edit = (next: DraftView) => setDraft(next);
  const updateClause = (i: number, patch: Partial<ClauseDraft>) => edit({ ...draft, clauses: draft.clauses.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  const updateCommitment = (i: number, patch: Partial<CommitmentDraft>) => edit({ ...draft, commitments: draft.commitments.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  const move = <T,>(list: readonly T[], i: number, delta: number): readonly T[] => {
    const j = i + delta;
    if (j < 0 || j >= list.length) return list;
    const copy = [...list];
    const a = copy[i];
    const b = copy[j];
    if (a === undefined || b === undefined) return list;
    copy[i] = b;
    copy[j] = a;
    return copy;
  };

  const pin = (row: FrontierRowView) => {
    setPinned((p) => new Set([...p, row.id]));
    const evidence = view.options.evidence.find((e) => e.id === row.id)?.id ?? null;
    if (draft.clauses.length < MAX_ITEMS) {
      edit({ ...draft, clauses: [...draft.clauses, { claim: view.options.claims[0]?.id ?? "", certainty: "confirmed", evidence }] });
    }
    setOpenGroup("claims");
  };

  const pinnable = view.pin;
  const allRows = [...view.frontier.confirmed, ...view.frontier.leads, ...view.frontier.unknowns];
  const issues = problems(draft);
  const recipientsText = draft.recipients.map((r) => labelOf(view.options.recipients, r)).join(", ");
  const armKey = `${JSON.stringify(draft)}|${head}`;
  // Editing any structured field or a new head changes the key and disarms during render.
  const armed = armedFor === armKey;
  const setArmed = (on: boolean) => setArmedFor(on ? armKey : null);
  const pagedRecipients = view.options.recipients.slice(recipientPage * PAGE, recipientPage * PAGE + PAGE);
  const recipientPages = Math.max(1, Math.ceil(view.options.recipients.length / PAGE));

  const summary = (group: GroupId): string => {
    switch (group) {
      case "recipients":
        return draft.recipients.length === 0 ? "No recipients yet" : recipientsText;
      case "scope":
        return labelOf(view.options.scopes, draft.scope);
      case "claims":
        return `${String(draft.clauses.length)} of ${String(MAX_ITEMS)} clauses`;
      case "status":
        return draft.workaround === "" ? "No workaround" : labelOf(view.options.workarounds, draft.workaround);
      case "commitments":
        return `${String(draft.commitments.length)} of ${String(MAX_ITEMS)} commitments`;
      case "accountability":
        return `Owner ${labelOf(view.options.owners, draft.owner)}`;
    }
  };

  const unreadFirst = view.incoming[view.incoming.length - view.unread];

  return (
    <div className="bl-screen talk">
      <SkipLinks
        links={[
          { href: "#task", label: "Skip to current task" },
          { href: "#composer", label: "Skip to composer" },
          { href: "#evidence", label: "Skip to evidence" },
          { href: "#timeline", label: "Skip to delivered and open work" },
        ]}
      />
      <RunHeader header={view.header} onExport={() => onIntent({ kind: "export-replay" })} extra={<DueLine due={view.due} />} />
      <div className="talk-grid">
        <section className="talk-brief" id="task" aria-labelledby="page-title" tabIndex={-1}>
          <h1 id="page-title" tabIndex={-1} ref={headingRef} className="talk-brief__title">
            {view.brief[0] ?? ""}
          </h1>
          {view.brief.slice(1).map((line) => (
            <p key={line} className="talk-brief__line">
              {line}
            </p>
          ))}
        </section>

        <div className="talk-rail">
        <section className="talk-incoming" aria-labelledby={`${ids}-incoming`}>
          <h2 id={`${ids}-incoming`}>Incoming</h2>
          <RuledList label="Two newest messages">
            {view.incoming.slice(-2).map((m) => (
              <Incoming key={m.id} m={m} />
            ))}
          </RuledList>
          {pinnable === null ? null : pinned.has(pinnable.evidenceId) ? (
            <p>
              <StateLabel state="evidence-pinned-in-draft" word="Pinned to draft">
                · {pinnable.label}
              </StateLabel>
            </p>
          ) : (
            <p>
              <button
                type="button"
                className="bl-button"
                onClick={() => {
                  const row = allRows.find((r) => r.id === pinnable.evidenceId);
                  if (row !== undefined) pin(row);
                }}
              >
                {pinnable.label} · 0s
              </button>
            </p>
          )}
          {view.unread > 0 && unreadFirst !== undefined ? (
            <p>
              <button
                type="button"
                className="bl-button bl-button--quiet"
                onClick={() => {
                  const el = document.getElementById(`msg-${unreadFirst.id}`);
                  if (el !== null) {
                    el.setAttribute("tabindex", "-1");
                    el.focus();
                  }
                }}
              >
                New messages ({view.unread})
              </button>
            </p>
          ) : null}
          {view.incoming.length > 2 ? (
            <Disclosure summary={`Earlier messages (${String(view.incoming.length - 2)})`}>
              <RuledList label="Earlier messages, oldest first">
                {view.incoming.slice(0, -2).map((m) => (
                  <Incoming key={m.id} m={m} />
                ))}
              </RuledList>
            </Disclosure>
          ) : null}
        </section>

        <section className="talk-frontier" id="evidence" aria-labelledby={`${ids}-frontier`} tabIndex={-1}>
          <h2 id={`${ids}-frontier`}>Information Frontier</h2>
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
                  <button type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "request", command: "get-window" })}>
                    Request engineering confirmation · +30s
                  </button>
                </div>
              ) : null}
              {rows.length === 0 ? (
                <p className="bl-meta">None at this boundary.</p>
              ) : (
                <ul className="talk-frontier__rows">
                  {rows.map((row) => (
                    <FrontierRow
                      key={row.id}
                      row={row}
                      group={group}
                      pinned={pinned.has(row.id) || row.state === "pinned"}
                      onPin={group === "unknowns" || row.id === pinnable?.evidenceId || (row.state !== "read" && row.state !== "available") ? null : () => pin(row)}
                    />
                  ))}
                </ul>
              )}
            </section>
          ))}
        </section>
        </div>

        <section className="talk-compose" id="composer" aria-labelledby={`${ids}-compose`} tabIndex={-1}>
          <h2 id={`${ids}-compose`}>Compose the next update</h2>
          <p className="bl-meta">
            <StateLabel state="people-private-draft" word="Private draft">
              · drafting holds incident time
            </StateLabel>
          </p>
          <ol className="talk-groups">
            {GROUPS.map(([id, title]) => {
              const isOpen = openGroup === id;
              return (
                <li key={id} className="talk-group">
                  <h3 className="talk-group__head">
                    <button type="button" className="talk-group__toggle" aria-expanded={isOpen} aria-controls={`${ids}-${id}`} onClick={() => setOpenGroup(id)}>
                      <span className="talk-group__title">{title}</span>
                      <span className="talk-group__summary">{summary(id)}</span>
                    </button>
                  </h3>
                  <div id={`${ids}-${id}`} hidden={!isOpen} className="talk-group__body">
                    {id === "recipients" ? (
                      <fieldset className="bl-field">
                        <legend>Send from incident lead (you) to</legend>
                        {pagedRecipients.map((r) => (
                          <label key={r.id} className="bl-choice">
                            <input
                              type="checkbox"
                              checked={draft.recipients.includes(r.id)}
                              onChange={(event) => {
                                if (event.target.checked && draft.recipients.length >= MAX_ITEMS) return;
                                edit({ ...draft, recipients: event.target.checked ? [...draft.recipients, r.id] : draft.recipients.filter((x) => x !== r.id) });
                              }}
                            />
                            <span>{r.label}</span>
                          </label>
                        ))}
                        {recipientPages > 1 ? (
                          <button type="button" className="bl-button bl-button--quiet" onClick={() => setRecipientPage((p) => (p + 1) % recipientPages)}>
                            More audiences · page {recipientPage + 1} of {recipientPages}
                          </button>
                        ) : null}
                      </fieldset>
                    ) : null}
                    {id === "scope" ? (
                      <label className="bl-label">
                        Affected population
                        <select value={draft.scope} onChange={(event) => edit({ ...draft, scope: event.target.value })}>
                          {view.options.scopes.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : null}
                    {id === "claims" ? (
                      <>
                        <ol className="talk-items">
                          {draft.clauses.map((c, i) => (
                            <li key={`clause-${String(i)}`} className="talk-item">
                              <fieldset className="bl-field">
                                <legend>Clause {i + 1}</legend>
                                <label className="bl-label">
                                  Claim
                                  <select value={c.claim} onChange={(event) => updateClause(i, { claim: event.target.value })}>
                                    {view.options.claims.map((o) => (
                                      <option key={o.id} value={o.id}>
                                        {o.label}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <label className="bl-label">
                                  Certainty
                                  <select
                                    value={c.certainty}
                                    onChange={(event) => {
                                      const next = CERTAINTIES.find(([k]) => k === event.target.value);
                                      if (next !== undefined) updateClause(i, { certainty: next[0] });
                                    }}
                                  >
                                    {CERTAINTIES.map(([k, label]) => (
                                      <option key={k} value={k}>
                                        {label}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <label className="bl-label">
                                  Evidence
                                  <select value={c.evidence ?? ""} onChange={(event) => updateClause(i, { evidence: event.target.value === "" ? null : event.target.value })}>
                                    <option value="">No citation</option>
                                    {view.options.evidence.map((o) => (
                                      <option key={o.id} value={o.id}>
                                        {o.label}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <div className="talk-item__actions">
                                  <button type="button" className="bl-button bl-button--quiet" onClick={() => edit({ ...draft, clauses: move(draft.clauses, i, -1) })} disabled={i === 0}>
                                    Move earlier
                                  </button>
                                  <button type="button" className="bl-button bl-button--quiet" onClick={() => edit({ ...draft, clauses: move(draft.clauses, i, 1) })} disabled={i === draft.clauses.length - 1}>
                                    Move later
                                  </button>
                                  <button type="button" className="bl-button bl-button--quiet" onClick={() => edit({ ...draft, clauses: draft.clauses.filter((_, j) => j !== i) })}>
                                    Remove clause {i + 1}
                                  </button>
                                </div>
                              </fieldset>
                            </li>
                          ))}
                        </ol>
                        <button
                          type="button"
                          className="bl-button bl-button--quiet"
                          disabled={draft.clauses.length >= MAX_ITEMS}
                          onClick={() => edit({ ...draft, clauses: [...draft.clauses, { claim: view.options.claims[0]?.id ?? "", certainty: "unknown", evidence: null }] })}
                        >
                          Add clause
                        </button>
                      </>
                    ) : null}
                    {id === "status" ? (
                      <label className="bl-label">
                        Workaround for the recipients
                        <select value={draft.workaround} onChange={(event) => edit({ ...draft, workaround: event.target.value })}>
                          <option value="">No workaround</option>
                          {view.options.workarounds.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : null}
                    {id === "commitments" ? (
                      <>
                        <ol className="talk-items">
                          {draft.commitments.map((k, i) => (
                            <li key={`commit-${String(i)}`} className="talk-item">
                              <fieldset className="bl-field">
                                <legend>Commitment {i + 1}</legend>
                                <label className="bl-label">
                                  Kind
                                  <select value={k.kind} onChange={(event) => updateCommitment(i, { kind: event.target.value === "outcome" ? "outcome" : "contact" })}>
                                    <option value="contact">I’ll send an update by …</option>
                                    <option value="outcome">Checkout will be restored by …</option>
                                  </select>
                                </label>
                                <div className="talk-pair">
                                  <label className="bl-label">
                                    Recipient
                                    <select value={k.recipient} onChange={(event) => updateCommitment(i, { recipient: event.target.value })}>
                                      {view.options.recipients.map((o) => (
                                        <option key={o.id} value={o.id}>
                                          {o.label}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                  <label className="bl-label">
                                    Due (inclusive)
                                    <select value={String(k.dueTick)} onChange={(event) => updateCommitment(i, { dueTick: Number(event.target.value) })}>
                                      {view.options.dueTicks.map((t) => (
                                        <option key={t} value={String(t)}>
                                          {clock(t)}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                </div>
                                <p className="bl-reason">{k.kind === "outcome" ? "Engineering controls restoration; cite an authorized estimate or this promise is unsupported." : "You control this contact."}</p>
                                <button type="button" className="bl-button bl-button--quiet" onClick={() => edit({ ...draft, commitments: draft.commitments.filter((_, j) => j !== i) })}>
                                  Remove commitment {i + 1}
                                </button>
                              </fieldset>
                            </li>
                          ))}
                        </ol>
                        <button
                          type="button"
                          className="bl-button bl-button--quiet"
                          disabled={draft.commitments.length >= MAX_ITEMS}
                          onClick={() => edit({ ...draft, commitments: [...draft.commitments, { kind: "contact", recipient: view.options.recipients[0]?.id ?? "", dueTick: view.options.dueTicks[0] ?? view.due.dueTick }] })}
                        >
                          Add commitment
                        </button>
                      </>
                    ) : null}
                    {id === "accountability" ? (
                      <div className="talk-pair">
                        <label className="bl-label">
                          Owner
                          <select value={draft.owner} onChange={(event) => edit({ ...draft, owner: event.target.value })}>
                            {view.options.owners.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="bl-label">
                          Next action
                          <select value={draft.nextAction} onChange={(event) => edit({ ...draft, nextAction: event.target.value })}>
                            {view.options.nextActions.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
          <label className="bl-label talk-note">
            Private note · stays on this device, never sent, graded or exported
            <textarea id="private-note" rows={3} value={note} onChange={(event) => setNote(event.target.value)} />
          </label>

          {armed ? (
            <ArmedPreview
              title={`dispatch to ${recipientsText}`}
              onCancel={() => {
                setArmed(false);
                reviewButton.current?.focus();
              }}
              commit={
                <CommitButton
                  label={`Send to ${recipientsText}`}
                  armKey={armKey}
                  disabled={issues.length > 0}
                  onCommit={() => {
                    setSentAt(head);
                    onIntent({ kind: "send", draft });
                  }}
                />
              }
            >
              <p className="bl-meta">To {recipientsText} · from incident lead · costs 0s · delivery recorded separately from send</p>
              <ol className="talk-preview">
                {preview(draft, view).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ol>
            </ArmedPreview>
          ) : (
            <p>
              <button
                type="button"
                ref={reviewButton}
                className="bl-button bl-button--quiet"
                aria-describedby={issues.length > 0 ? `${ids}-issues` : undefined}
                onClick={() => setArmed(true)}
              >
                Review dispatch
              </button>
            </p>
          )}
          {issues.length === 0 ? null : (
            <p className="bl-reason" id={`${ids}-issues`}>
              Send needs: {issues.join(" ")}
            </p>
          )}
          <StatusRegion message={status} />
        </section>

        <section className="talk-delivered" id="timeline" aria-labelledby={`${ids}-delivered`} tabIndex={-1}>
          <h2 id={`${ids}-delivered`}>Delivered and open work</h2>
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
          <ul className="talk-open">
            {view.openWork.map((d) => (
              <li key={d.id}>
                <StateLabel state={d.owner === null ? "people-unassigned" : d.acknowledged ? "people-acknowledged-owner" : "people-pending-acknowledgement"} word={d.what}>
                  · {d.owner === null ? "Unassigned" : d.acknowledged ? `owner ${d.owner}` : `awaiting ${d.owner}`} · {d.check ?? "no check named"} · next contact{" "}
                  {d.contactTick === null ? "Unscheduled" : clock(d.contactTick)}
                </StateLabel>
              </li>
            ))}
          </ul>
          <div className="talk-wait" role="group" aria-label="Wait">
            {view.waits.map((w) => (
              <button key={w.ticks} type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "wait", ticks: w.ticks })}>
                {w.label}
              </button>
            ))}
          </div>
          <p>
            <button type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "finish" })}>
              Review and finish
            </button>
          </p>
        </section>
      </div>
    </div>
  );
}
