/**
 * S4 · Post-incident root-cause and accountability verification (06a §5 S4, 06b §4).
 * One evidence note for the next operator: path, trigger, mechanism, certainty, dated
 * citations and a discriminating next check. Submit diagnosis (0s) and Finish are separate
 * inputs. An honest Unknown with a next check is a first-class answer.
 */
import { useId, useRef, useState } from "react";
import type { Ref } from "react";
import { clock } from "../format.ts";
import { ArmedPreview, CommitButton, RunHeader, SkipLinks, StateLabel, StatusRegion } from "../primitives.tsx";
import type { NoteDraft, OptionView, VerificationView } from "../view.ts";

export type VerificationIntent =
  | { readonly kind: "submit"; readonly note: NoteDraft }
  | { readonly kind: "get-observation"; readonly command: string }
  | { readonly kind: "finish" }
  | { readonly kind: "export-replay" };

export interface VerificationProps {
  readonly view: VerificationView;
  readonly onIntent: (intent: VerificationIntent) => void;
  readonly headingRef: Ref<HTMLHeadingElement>;
  readonly status: string;
}

const CERTAINTY: readonly (readonly [NoteDraft["certainty"], string])[] = [
  ["confirmed", "Confirmed"],
  ["suspected", "Suspected"],
  ["unknown", "Unknown"],
];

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

export function Verification({ view, onIntent, headingRef, status }: VerificationProps) {
  const ids = useId();
  const [note, setNote] = useState<NoteDraft>(view.note);
  const [armedFor, setArmedFor] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const review = useRef<HTMLButtonElement>(null);
  const head = view.header.save.head;
  const armKey = `${JSON.stringify(note)}|${head}`;
  // Editing the note or a new head changes the key and disarms the review during render.
  const armed = armedFor === armKey;
  const setArmed = (on: boolean) => setArmedFor(on ? armKey : null);
  const edit = (next: NoteDraft) => setNote(next);
  const toggleCite = (id: string) => edit({ ...note, cites: note.cites.includes(id) ? note.cites.filter((c) => c !== id) : [...note.cites, id] });
  const shown = view.evidence.slice(page * 4, page * 4 + 4);
  const pages = Math.max(1, Math.ceil(view.evidence.length / 4));
  const label = (options: readonly OptionView[], id: string) => (id === "" ? "Unknown" : (options.find((o) => o.id === id)?.label ?? id));

  return (
    <div className="bl-screen verify">
      <SkipLinks
        links={[
          { href: "#task", label: "Skip to incident note" },
          { href: "#evidence", label: "Skip to evidence" },
        ]}
      />
      <RunHeader header={view.header} onExport={() => onIntent({ kind: "export-replay" })} />
      <div className="verify-grid">
        <section className="verify-note" id="task" aria-labelledby="page-title" tabIndex={-1}>
          <h1 id="page-title" tabIndex={-1} ref={headingRef}>
            {view.outcome}
          </h1>
          <p className="verify-physical">{view.physical}</p>
          <ul className="verify-open">
            {view.openWork.map((d) => (
              <li key={d.id}>
                <StateLabel state={d.owner === null ? "people-unassigned" : "time-handoff"} word={d.what}>
                  · {d.owner ?? "Unassigned"} · {d.check ?? "no check named"} · next contact {d.contactTick === null ? "Unscheduled" : clock(d.contactTick)}
                </StateLabel>
              </li>
            ))}
          </ul>
          <h2 className="verify-question">What evidence would let the next person check your explanation?</h2>
          <fieldset className="bl-field verify-fields">
            <legend>Incident note</legend>
            <Select label="Affected path" value={note.path} options={view.options.paths} onChange={(v) => edit({ ...note, path: v })} />
            <Select label="Trigger" value={note.trigger} options={view.options.triggers} none="Unknown" onChange={(v) => edit({ ...note, trigger: v })} />
            <Select label="Mechanism" value={note.mechanism} options={view.options.mechanisms} none="Unknown" onChange={(v) => edit({ ...note, mechanism: v })} />
            <fieldset className="bl-field">
              <legend>Certainty</legend>
              {CERTAINTY.map(([value, text]) => (
                <label key={value} className="bl-choice">
                  <input type="radio" name={`${ids}-certainty`} checked={note.certainty === value} onChange={() => edit({ ...note, certainty: value })} />
                  <span>{text}</span>
                </label>
              ))}
            </fieldset>
            <Select label="Next check" value={note.nextCheck} options={view.options.nextChecks} none="No next check" onChange={(v) => edit({ ...note, nextCheck: v })} />
          </fieldset>

          {armed ? (
            <ArmedPreview
              title="diagnosis"
              onCancel={() => {
                setArmed(false);
                review.current?.focus();
              }}
              commit={<CommitButton label="Submit diagnosis · 0s" armKey={armKey} onCommit={() => onIntent({ kind: "submit", note })} />}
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
              <button type="button" ref={review} className="bl-button bl-button--quiet" onClick={() => setArmed(true)}>
                Review diagnosis
              </button>
            </p>
          )}

          {view.verdict === null ? null : (
            <section className="verify-verdict" aria-labelledby={`${ids}-verdict`}>
              <h2 id={`${ids}-verdict`}>Submitted explanation</h2>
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
          <p className="verify-finish">
            <button type="button" className="bl-button" onClick={() => onIntent({ kind: "finish" })}>
              Finish and open the postmortem
            </button>
          </p>
          <StatusRegion message={status} />
        </section>

        <section className="verify-evidence" id="evidence" aria-labelledby={`${ids}-evidence`} tabIndex={-1}>
          <h2 id={`${ids}-evidence`}>Evidence from this seat</h2>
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
          {pages > 1 ? (
            <button type="button" className="bl-button bl-button--quiet" onClick={() => setPage((p) => (p + 1) % pages)}>
              More evidence · page {page + 1} of {pages}
            </button>
          ) : null}
          {view.getObservation === null ? null : (
            <p>
              <button type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "get-observation", command: view.getObservation?.text ?? "" })}>
                Get observation · {view.getObservation.text} · +{String(view.getObservation.costTicks * 30)}s
              </button>
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
