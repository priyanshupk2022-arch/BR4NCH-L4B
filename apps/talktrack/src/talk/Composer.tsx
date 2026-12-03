/**
 * Structured composer (06a S3 "Structured composer", 06b §4 "Composer", 04 §5 dispatch input).
 * Six independently editable fieldsets, one open at a time with summaries of the others. Up to 8
 * recipients, 8 clauses and 8 commitments; Remove, Move earlier and Move later are buttons.
 * Review dispatch shows the exact structured preview; any edit or a new head disarms it, and only
 * the named "Send to [recipients]" issues. The private note is outside every structured field.
 *
 * The same component renders the M4 fixture view and the wired studio. Fields that only exist on
 * the wired studio (several citations, commitment scope, framing, linked promises, correction and
 * liaison brief) render only when `view.live` is present.
 */
import { ArmedPreview, CommitButton, StateLabel, StatusRegion, clock } from "@branchlab/core/ui";
import type { Certainty, ClauseDraft, CommitmentDraft, DraftView, FramingChoice, OptionView, TalkView } from "@branchlab/core/ui";
import { useId, useRef, useState } from "react";

export const CERTAINTIES: readonly (readonly [Certainty, string])[] = [
  ["confirmed", "Confirmed"],
  ["reported", "Reported"],
  ["suspected", "Suspected"],
  ["unknown", "Unknown"],
];

const FRAMINGS: readonly (readonly [FramingChoice, string])[] = [
  ["neutral", "Neutral"],
  ["blameless", "Blameless"],
  ["blame", "Names a person to blame"],
];

export const GROUPS = [
  ["recipients", "Recipients and origin"],
  ["scope", "Impact and scope"],
  ["claims", "Claim, certainty and evidence"],
  ["status", "Status or workaround"],
  ["commitments", "Contact or outcome commitment"],
  ["accountability", "Accountability"],
] as const;
export type GroupId = (typeof GROUPS)[number][0];

export const MAX_ITEMS = 8;
const PAGE = 4;

export interface DraftIssue {
  readonly field: string;
  readonly message: string;
}

function labelOf(options: readonly OptionView[], id: string): string {
  return options.find((o) => o.id === id)?.label ?? id;
}

/** One or two letters for a stakeholder avatar badge, e.g. "Public status page" → "PS". Decorative. */
export function initials(label: string): string {
  const words = label.split(/[\s/·-]+/).filter((w) => /^[\p{L}\p{N}]/u.test(w));
  return words.slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join("") || "?";
}

export function citesOf(c: ClauseDraft): readonly string[] {
  return c.cites ?? (c.evidence === null ? [] : [c.evidence]);
}

function move<T>(list: readonly T[], i: number, delta: number): readonly T[] {
  const j = i + delta;
  if (j < 0 || j >= list.length) return list;
  const copy = [...list];
  const a = copy[i];
  const b = copy[j];
  if (a === undefined || b === undefined) return list;
  copy[i] = b;
  copy[j] = a;
  return copy;
}

/** M4 fixture preview: readable clauses, workaround, commitments and accountability. */
function fixturePreview(draft: DraftView, view: TalkView): readonly string[] {
  const o = view.options;
  const lines: string[] = [];
  for (const c of draft.clauses) {
    const certainty = CERTAINTIES.find(([k]) => k === c.certainty)?.[1] ?? c.certainty;
    const cites = citesOf(c);
    const source = cites.length === 0 ? "no citation" : `citing ${cites.map((e) => labelOf(o.evidence, e)).join(", ")}`;
    lines.push(`${certainty} · ${labelOf(o.claims, c.claim)} · ${labelOf(o.scopes, draft.scope)} · ${source}`);
  }
  if (draft.workaround !== "") lines.push(`Workaround · ${labelOf(o.workarounds, draft.workaround)}`);
  for (const k of draft.commitments) {
    lines.push(k.kind === "contact" ? `I’ll send an update to ${labelOf(o.recipients, k.recipient)} by ${clock(k.dueTick)}` : `Checkout will be restored by ${clock(k.dueTick)} · told to ${labelOf(o.recipients, k.recipient)} · no authorized estimate unless cited`);
  }
  lines.push(`Owner ${labelOf(o.owners, draft.owner)} · next action ${labelOf(o.nextActions, draft.nextAction)}`);
  return lines;
}

/** M4 fixture structural checks; the wired studio passes the engine-vocabulary checks instead. */
function fixtureProblems(draft: DraftView): readonly DraftIssue[] {
  const out: DraftIssue[] = [];
  if (draft.recipients.length === 0) out.push({ field: "recipients", message: "Choose at least one recipient." });
  if (draft.clauses.length === 0) out.push({ field: "claims", message: "Add at least one clause." });
  const seen = new Map<string, Certainty>();
  for (const c of draft.clauses) {
    const prior = seen.get(c.claim);
    if (prior !== undefined && prior !== c.certainty) out.push({ field: "claims", message: `Two clauses give “${c.claim}” different certainty at the same scope.` });
    seen.set(c.claim, c.certainty);
  }
  return out;
}

export interface ComposerProps {
  readonly view: TalkView;
  readonly draft: DraftView;
  readonly setDraft: (next: DraftView) => void;
  readonly openGroup: GroupId;
  readonly setOpenGroup: (group: GroupId) => void;
  readonly head: string;
  readonly held: string | null;
  readonly note: string;
  readonly setNote: (text: string) => void;
  readonly status: string;
  readonly onSend: (draft: DraftView) => void;
  /** Wired studio: the exact outgoing lines and the structural problems from the engine vocabulary. */
  readonly previewLines?: (draft: DraftView) => readonly string[];
  readonly problems?: (draft: DraftView) => readonly DraftIssue[];
}

export function Composer({ view, draft, setDraft, openGroup, setOpenGroup, head, held, note, setNote, status, onSend, previewLines, problems }: ComposerProps) {
  const ids = useId();
  const live = view.live;
  const [armedFor, setArmedFor] = useState<string | null>(null);
  const [recipientPage, setRecipientPage] = useState(0);
  const reviewButton = useRef<HTMLButtonElement>(null);
  // Any edit disarms, even one that later restores the reviewed values: review again to send.
  const edit = (next: DraftView) => {
    setArmedFor(null);
    setDraft(next);
  };

  const updateClause = (i: number, patch: Partial<ClauseDraft>) => edit({ ...draft, clauses: draft.clauses.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  const setCites = (i: number, cites: readonly string[]) => updateClause(i, { cites, evidence: cites[0] ?? null });
  const updateCommitment = (i: number, patch: Partial<CommitmentDraft>) => edit({ ...draft, commitments: draft.commitments.map((c, j) => (j === i ? { ...c, ...patch } : c)) });

  const issues = (problems ?? fixtureProblems)(draft);
  const recipientsText = draft.recipients.map((r) => labelOf(view.options.recipients, r)).join(", ");
  const delegate = live === undefined || draft.delegate === undefined || draft.delegate === null ? undefined : live.assignable.find((a) => a.id === draft.delegate);
  const sendLabel = delegate === undefined ? `Send to ${recipientsText}` : `Send brief to ${delegate.toLabel} for ${recipientsText}`;
  const armKey = `${JSON.stringify(draft)}|${head}`;
  // Editing any structured field or a new head changes the key and disarms during render.
  const armed = armedFor === armKey;
  const setArmed = (on: boolean) => setArmedFor(on ? armKey : null);
  const pagedRecipients = view.options.recipients.slice(recipientPage * PAGE, recipientPage * PAGE + PAGE);
  const recipientPages = Math.max(1, Math.ceil(view.options.recipients.length / PAGE));
  const lines = (previewLines ?? ((d: DraftView) => fixturePreview(d, view)))(draft);
  const linkable = live?.promises.filter((p) => p.linkable && draft.recipients.includes(p.recipientId)) ?? [];
  const correctable = live?.promises.filter((p) => p.state === "missed" || (p.state === "pending" && p.kind === "outcome")) ?? [];
  const liaisons = live?.assignable.filter((a) => a.liaison) ?? [];
  const outcomeText = live?.outcomeText ?? "Checkout will be restored by …";

  const summary = (group: GroupId): string => {
    switch (group) {
      case "recipients":
        return draft.recipients.length === 0 ? "No recipients yet" : delegate === undefined ? recipientsText : `${recipientsText} · via ${delegate.toLabel}`;
      case "scope":
        return labelOf(view.options.scopes, draft.scope);
      case "claims":
        return `${String(draft.clauses.length)} of ${String(MAX_ITEMS)} clauses`;
      case "status":
        return draft.workaround === "" ? "No workaround" : labelOf(view.options.workarounds, draft.workaround);
      case "commitments":
        return `${String(draft.commitments.length)} of ${String(MAX_ITEMS)} commitments`;
      case "accountability":
        return `Owner ${labelOf(view.options.owners, draft.owner)}${draft.correction === undefined || draft.correction === null ? "" : " · correction linked"}`;
    }
  };

  return (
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
            <li key={id} className="talk-group" data-open={isOpen ? "true" : "false"}>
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
                    {pagedRecipients.map((r, i) => (
                      <label key={r.id} className="bl-choice talk-recipient" data-checked={draft.recipients.includes(r.id) ? "true" : "false"}>
                        <input
                          type="checkbox"
                          checked={draft.recipients.includes(r.id)}
                          onChange={(event) => {
                            if (event.target.checked && draft.recipients.length >= MAX_ITEMS) return;
                            edit({ ...draft, recipients: event.target.checked ? [...draft.recipients, r.id] : draft.recipients.filter((x) => x !== r.id) });
                          }}
                        />
                        <span className="talk-avatar" data-tone={String(i % 5)} data-initial={initials(r.label)} aria-hidden="true" />
                        <span>{r.label}</span>
                      </label>
                    ))}
                    {recipientPages > 1 ? (
                      <button type="button" className="bl-button bl-button--quiet" onClick={() => setRecipientPage((p) => (p + 1) % recipientPages)}>
                        More audiences · page {recipientPage + 1} of {recipientPages}
                      </button>
                    ) : null}
                    {liaisons.length === 0 ? null : (
                      <label className="bl-label">
                        Delivered by
                        <select value={draft.delegate ?? ""} onChange={(event) => edit({ ...draft, delegate: event.target.value === "" ? null : event.target.value })}>
                          <option value="">You, directly</option>
                          {liaisons.map((a) => (
                            <option key={a.id} value={a.id} disabled={a.state !== "unassigned"}>
                              {`${a.toLabel} as liaison for ${a.dutyLabel.toLowerCase()}${a.state === "unassigned" ? "" : " · already briefed"}`}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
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
                      {draft.clauses.map((c, i) => {
                        const cites = citesOf(c);
                        return (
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
                                  {CERTAINTIES.map(([k, text]) => (
                                    <option key={k} value={k}>
                                      {text}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              {(live === undefined ? [cites[0] ?? ""] : cites.length === 0 ? [""] : cites).map((cite, k) => (
                                <div key={`cite-${String(k)}`} className="talk-cite">
                                  <label className="bl-label">
                                    {k === 0 ? "Evidence" : `Evidence ${String(k + 1)}`}
                                    <select
                                      value={cite}
                                      onChange={(event) => {
                                        const next = [...cites];
                                        if (event.target.value === "") next.splice(k, 1);
                                        else next[k] = event.target.value;
                                        setCites(i, next);
                                      }}
                                    >
                                      <option value="">No citation</option>
                                      {view.options.evidence.map((o) => (
                                        <option key={o.id} value={o.id}>
                                          {o.label}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                </div>
                              ))}
                              <div className="talk-item__actions">
                                {live !== undefined && cites.length > 0 && cites.length < view.options.evidence.length ? (
                                  <button type="button" className="bl-button bl-button--quiet" onClick={() => setCites(i, [...cites, view.options.evidence.find((o) => !cites.includes(o.id))?.id ?? ""].filter((x) => x !== ""))}>
                                    Add citation to clause {i + 1}
                                  </button>
                                ) : null}
                                <button type="button" className="bl-button bl-button--quiet" onClick={() => edit({ ...draft, clauses: move(draft.clauses, i, -1) })} disabled={i === 0}>
                                  Move earlier
                                </button>
                                <button type="button" className="bl-button bl-button--quiet" onClick={() => edit({ ...draft, clauses: move(draft.clauses, i, 1) })} disabled={i === draft.clauses.length - 1}>
                                  Move later
                                </button>
                                <button
                                  type="button"
                                  className="bl-button bl-button--quiet"
                                  onClick={(event) => {
                                    const list = event.currentTarget.closest(".talk-items");
                                    edit({ ...draft, clauses: draft.clauses.filter((_, j) => j !== i) });
                                    // A removed clause that held focus hands it to the next clause or Add clause (06a §7).
                                    requestAnimationFrame(() => {
                                      const next = list?.querySelectorAll<HTMLElement>(".talk-item select")[0] ?? document.getElementById(`${ids}-add-clause`);
                                      next?.focus();
                                    });
                                  }}
                                >
                                  Remove clause {i + 1}
                                </button>
                              </div>
                            </fieldset>
                          </li>
                        );
                      })}
                    </ol>
                    <button
                      type="button"
                      id={`${ids}-add-clause`}
                      className="bl-button bl-button--quiet"
                      disabled={draft.clauses.length >= MAX_ITEMS}
                      onClick={() => edit({ ...draft, clauses: [...draft.clauses, { claim: view.options.claims[0]?.id ?? "", certainty: "unknown", evidence: null, ...(live === undefined ? {} : { cites: [] }) }] })}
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
                                <option value="outcome">{outcomeText}</option>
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
                                  {(view.options.dueTicks.includes(k.dueTick) ? view.options.dueTicks : [k.dueTick, ...view.options.dueTicks]).map((t) => (
                                    <option key={t} value={String(t)}>
                                      {clock(t)}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              {live === undefined ? null : (
                                <label className="bl-label">
                                  Commitment scope
                                  <select value={k.scope ?? draft.scope} onChange={(event) => updateCommitment(i, { scope: event.target.value })}>
                                    {view.options.scopes.map((o) => (
                                      <option key={o.id} value={o.id}>
                                        {o.label}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              )}
                            </div>
                            <p className="bl-reason">
                              {k.kind === "outcome"
                                ? live?.outcomeControl ?? "Engineering controls restoration; cite an authorized estimate or this promise is unsupported."
                                : live?.contactControl ?? "You control this contact."}
                            </p>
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
                      onClick={() => {
                        const used = new Set(draft.commitments.map((c) => c.recipient));
                        const recipient = draft.recipients.find((r) => !used.has(r)) ?? draft.recipients[0] ?? view.options.recipients[0]?.id ?? "";
                        edit({ ...draft, commitments: [...draft.commitments, { kind: "contact", recipient, dueTick: view.options.dueTicks[0] ?? view.due.dueTick }] });
                      }}
                    >
                      Add commitment
                    </button>
                  </>
                ) : null}
                {id === "accountability" ? (
                  <>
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
                      {live === undefined ? null : (
                        <label className="bl-label">
                          Framing
                          <select
                            value={draft.framing ?? "neutral"}
                            onChange={(event) => {
                              const next = FRAMINGS.find(([k]) => k === event.target.value);
                              if (next !== undefined) edit({ ...draft, framing: next[0] });
                            }}
                          >
                            {FRAMINGS.map(([k, text]) => (
                              <option key={k} value={k}>
                                {text}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>
                    {live === undefined ? null : (
                      <>
                        <fieldset className="bl-field">
                          <legend>Answers these open promises</legend>
                          {linkable.length === 0 ? (
                            <p className="bl-meta">No open promise to a chosen recipient.</p>
                          ) : (
                            linkable.map((p) => (
                              <label key={p.id} className="bl-choice">
                                <input
                                  type="checkbox"
                                  checked={(draft.replyTo ?? []).includes(p.id)}
                                  onChange={(event) => {
                                    const now = draft.replyTo ?? [];
                                    edit({ ...draft, replyTo: event.target.checked ? [...now, p.id] : now.filter((x) => x !== p.id) });
                                  }}
                                />
                                <span>{`Update to ${p.recipient} due ${clock(p.dueTick)} · sent ${clock(p.sentTick)}`}</span>
                              </label>
                            ))
                          )}
                        </fieldset>
                        <label className="bl-label">
                          Correction of
                          <select value={draft.correction ?? ""} onChange={(event) => edit({ ...draft, correction: event.target.value === "" ? null : event.target.value })}>
                            <option value="">Not a correction</option>
                            {correctable.map((p) => (
                              <option key={p.id} value={p.id}>
                                {`${p.kind === "outcome" ? "Outcome promise" : "Update promise"} to ${p.recipient} due ${clock(p.dueTick)} · ${p.state === "missed" ? "missed" : "open"}`}
                              </option>
                            ))}
                          </select>
                        </label>
                      </>
                    )}
                  </>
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
              label={sendLabel}
              armKey={armKey}
              disabled={issues.length > 0 || held !== null}
              {...(issues.length > 0 || held !== null ? { describedBy: `${ids}-issues` } : {})}
              onCommit={() => onSend(draft)}
            />
          }
        >
          <p className="bl-meta">
            To {recipientsText} · from {delegate === undefined ? "incident lead" : `${delegate.toLabel} under your approved brief`} · costs 0s · delivery recorded separately from send
          </p>
          <ol className="talk-preview">
            {lines.map((line, i) => (
              <li key={`${String(i)}-${line}`}>{line}</li>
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
      {issues.length === 0 && held === null ? null : (
        <div className="bl-reason talk-issues" id={`${ids}-issues`}>
          <p>Send needs: {[...issues.map((x) => x.message), ...(held === null ? [] : [held])].join(" ")}</p>
          {issues[0] === undefined || !armed ? null : (
            <button
              type="button"
              className="bl-button bl-button--quiet"
              onClick={() => {
                const field = issues[0]?.field;
                const group = GROUPS.find(([g]) => g === field || (field === "clauses" && g === "claims"))?.[0] ?? "recipients";
                setOpenGroup(group);
                requestAnimationFrame(() => document.querySelector<HTMLElement>(`#${CSS.escape(`${ids}-${group}`)} input, #${CSS.escape(`${ids}-${group}`)} select, #${CSS.escape(`${ids}-${group}`)} button`)?.focus());
              }}
            >
              Go to the first field to correct
            </button>
          )}
        </div>
      )}
      <StatusRegion message={status} />
    </section>
  );
}
