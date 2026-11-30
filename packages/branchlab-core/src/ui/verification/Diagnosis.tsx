/**
 * S4 incident note (06a §5 S4, 06b §4 verification): path, trigger, mechanism, certainty, dated
 * citations and a discriminating next check. Review then the named "Submit diagnosis · 0s"; an
 * edit or a new head disarms the review. The recorded verdict is shown only after submission.
 * Shared by both seats and by the M4 QA shell.
 */
import { useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { clock } from "../format.ts";
import { ArmedPreview, CommitButton, StateLabel } from "../primitives.tsx";
import type { NoteDraft, OptionView, VerificationView } from "../view.ts";

const CERTAINTY: readonly (readonly [NoteDraft["certainty"], string])[] = [
  ["confirmed", "Confirmed"],
  ["suspected", "Suspected"],
  ["unknown", "Unknown"],
];

const PAGE = 4;

function Select({ label, value, options, onChange, none }: { readonly label: string; readonly value: string; readonly options: readonly OptionView[]; readonly onChange: (v: string) => void; readonly none?: string }) {
  return (
    <label className="bl-label">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {none === undefined ? null : <option value="">{none}</option>}
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export interface DiagnosisProps {
  readonly view: VerificationView;
  /** Head identity the note was reviewed against; a different head disarms the review. */
  readonly head: string;
  /** Why commits are held now (busy, refreshing, finished), or null. */
  readonly held?: string | null;
  readonly onSubmit: (note: NoteDraft) => void;
  readonly onObservation: (command: string) => void;
  /**
   * `screen`: two grid sections (note `#task`, evidence `#evidence`) of the S4 screen, with
   * `lead` and `tail` inside the note section. `inline`: one stacked block inside a seat.
   */
  readonly layout?: "screen" | "inline";
  readonly lead?: ReactNode;
  readonly tail?: ReactNode;
}

export function DiagnosisNote({ view, head, held = null, onSubmit, onObservation, layout = "screen", lead = null, tail = null }: DiagnosisProps) {
  const ids = useId();
  const [note, setNoteRaw] = useState<NoteDraft>(view.note);
  const [armedFor, setArmedFor] = useState<string | null>(null);
  // Any edit disarms, even one that later restores the reviewed values: review again to send.
  const setNote = (next: NoteDraft) => {
    setArmedFor(null);
    setNoteRaw(next);
  };
  const [page, setPage] = useState(0);
  const review = useRef<HTMLButtonElement>(null);
  const armKey = `${JSON.stringify(note)}|${head}`;
  const armed = armedFor === armKey;
  const setArmed = (on: boolean) => setArmedFor(on ? armKey : null);
  const toggleCite = (id: string) => setNote({ ...note, cites: note.cites.includes(id) ? note.cites.filter((c) => c !== id) : [...note.cites, id] });
  const shown = view.evidence.slice(page * PAGE, page * PAGE + PAGE);
  const pages = Math.max(1, Math.ceil(view.evidence.length / PAGE));
  const label = (options: readonly OptionView[], id: string) => (id === "" ? "Unknown" : (options.find((o) => o.id === id)?.label ?? id));
  const H = layout === "inline" ? "h3" : "h2";

  const noteBody = (
    <>
      <H className="verify-question">What evidence would let the next person check your explanation?</H>
      <fieldset className="bl-field verify-fields">
        <legend>Incident note</legend>
        <Select label="Affected path" value={note.path} options={view.options.paths} onChange={(v) => setNote({ ...note, path: v })} />
        <Select label="Trigger" value={note.trigger} options={view.options.triggers} none="Unknown" onChange={(v) => setNote({ ...note, trigger: v })} />
        <Select label="Mechanism" value={note.mechanism} options={view.options.mechanisms} none="Unknown" onChange={(v) => setNote({ ...note, mechanism: v })} />
        <fieldset className="bl-field">
          <legend>Certainty</legend>
          {CERTAINTY.map(([value, text]) => (
            <label key={value} className="bl-choice">
              <input type="radio" name={`${ids}-certainty`} checked={note.certainty === value} onChange={() => setNote({ ...note, certainty: value })} />
              <span>{text}</span>
            </label>
          ))}
        </fieldset>
        <Select label="Next check" value={note.nextCheck} options={view.options.nextChecks} none="No next check" onChange={(v) => setNote({ ...note, nextCheck: v })} />
      </fieldset>
    </>
  );

  const evidenceBody = (
    <>
        <H id={`${ids}-evidence`}>Evidence from this seat</H>
        {view.evidence.length === 0 ? (
          <p>
            <StateLabel state="shell-empty" word="No evidence read yet">
              · Unknown with a next check is still an answer
            </StateLabel>
          </p>
        ) : (
          <ul className="verify-refs">
            {shown.map((e) => (
              <li key={e.id} className="verify-ref">
                <p className="verify-ref__text">
                  <StateLabel state={note.cites.includes(e.id) ? "evidence-cited-at-decision" : "evidence-read"} word={note.cites.includes(e.id) ? "Cited" : "Read"}>
                    · {e.text}
                  </StateLabel>
                </p>
                <p className="bl-meta">
                  {e.source} · sampled {clock(e.tick)} · distinguishes {e.distinguishes}
                </p>
                <button type="button" className="bl-button bl-button--quiet" aria-pressed={note.cites.includes(e.id)} onClick={() => toggleCite(e.id)}>
                  {note.cites.includes(e.id) ? "Remove citation" : "Cite in note"}
                </button>
              </li>
            ))}
          </ul>
        )}
        {pages > 1 ? (
          <button type="button" className="bl-button bl-button--quiet" onClick={() => setPage((p) => (p + 1) % pages)}>
            More evidence · page {page + 1} of {pages}
          </button>
        ) : null}
        {view.getObservation === null ? null : (
          <p>
            <button
              type="button"
              className="bl-button bl-button--quiet"
              disabled={held !== null || !view.getObservation.available}
              aria-describedby={held !== null || !view.getObservation.available ? `${ids}-obs-reason` : undefined}
              onClick={() => onObservation(view.getObservation?.text ?? "")}
            >
              Get observation · {view.getObservation.text} · +{String(view.getObservation.costTicks * 30)}s
            </button>
            {held !== null || !view.getObservation.available ? (
              <span className="bl-reason" id={`${ids}-obs-reason`}>
                {held ?? view.getObservation.reason}
              </span>
            ) : null}
          </p>
        )}
    </>
  );

  const commit = (
    <>
      {armed ? (
        <ArmedPreview
          title="diagnosis"
          onCancel={() => {
            setArmed(false);
            review.current?.focus();
          }}
          commit={<CommitButton label="Submit diagnosis · 0s" armKey={armKey} disabled={held !== null} onCommit={() => onSubmit(note)} />}
        >
          <dl>
            <dt>Path</dt>
            <dd>{label(view.options.paths, note.path)}</dd>
            <dt>Trigger</dt>
            <dd>{label(view.options.triggers, note.trigger)}</dd>
            <dt>Mechanism</dt>
            <dd>{label(view.options.mechanisms, note.mechanism)}</dd>
            <dt>Certainty</dt>
            <dd>{CERTAINTY.find(([k]) => k === note.certainty)?.[1]}</dd>
            <dt>Cites</dt>
            <dd>{note.cites.length === 0 ? "None" : note.cites.map((c) => view.evidence.find((e) => e.id === c)?.text ?? c).join(" · ")}</dd>
            <dt>Next check</dt>
            <dd>{label(view.options.nextChecks, note.nextCheck)}</dd>
          </dl>
        </ArmedPreview>
      ) : (
        <p>
          <button type="button" ref={review} className="bl-button bl-button--quiet" onClick={() => setArmed(true)} disabled={held !== null} aria-describedby={held === null ? undefined : `${ids}-held`}>
            Review diagnosis
          </button>
          {held === null ? null : (
            <span className="bl-reason" id={`${ids}-held`}>
              {held}
            </span>
          )}
        </p>
      )}

      {view.verdict === null ? null : (
        <section className="verify-verdict" aria-labelledby={`${ids}-verdict`}>
          <H id={`${ids}-verdict`}>Submitted explanation</H>
          <p>
            {view.verdict.state === "supported" ? (
              <StateLabel state="grade-cause-confirmed" word="Supported">
                · {view.verdict.statement}
              </StateLabel>
            ) : view.verdict.state === "partial" ? (
              <StateLabel state="grade-partial-link" word="Only this link is supported">
                · {view.verdict.statement}
              </StateLabel>
            ) : view.verdict.state === "calibrated-unknown" ? (
              <StateLabel state="grade-cause-unknown" word="Cause still unknown">
                · {view.verdict.statement}
              </StateLabel>
            ) : (
              <StateLabel state="grade-missing-proof" word="Insufficient evidence">
                · {view.verdict.statement}
              </StateLabel>
            )}
          </p>
          {view.verdict.missing === null ? null : <p className="bl-meta">Missing · {view.verdict.missing}</p>}
        </section>
      )}
    </>
  );

  if (layout === "inline") {
    return (
      <div className="verify-inline">
        {noteBody}
        <section className="verify-inline__evidence" aria-labelledby={`${ids}-evidence`}>
          {evidenceBody}
        </section>
        {commit}
      </div>
    );
  }
  return (
    <>
      <section className="verify-note" id="task" aria-labelledby="page-title" tabIndex={-1}>
        {lead}
        {noteBody}
        {commit}
        {tail}
      </section>
      <section className="verify-evidence" id="evidence" aria-labelledby={`${ids}-evidence`} tabIndex={-1}>
        {evidenceBody}
      </section>
    </>
  );
}
