/**
 * S4 accountability (06a §5 S4): the actual outcome, the observed physical condition and every
 * open item with its acknowledged owner, next check and next contact, or "Unassigned" /
 * "Unscheduled". Finish is a separate input from diagnosis and, on a wired seat, needs its own
 * review and named confirm. Shared by both seats.
 */
import { useId, useRef, useState } from "react";
import { clock } from "../format.ts";
import { ArmedPreview, CommitButton, StateLabel } from "../primitives.tsx";
import type { DutyView, OptionView } from "../view.ts";

export function OpenWorkList({ work, className = "verify-open" }: { readonly work: readonly DutyView[]; readonly className?: string }) {
  if (work.length === 0) {
    return (
      <p>
        <StateLabel state="shell-empty" word="No open duty for this seat." />
      </p>
    );
  }
  return (
    <ul className={className}>
      {work.map((d) => (
        <li key={d.id}>
          <StateLabel state={d.owner === null ? "people-unassigned" : d.acknowledged ? "time-handoff" : "people-pending-acknowledgement"} word={d.what}>
            · {d.owner === null ? "Unassigned" : d.acknowledged ? `owner ${d.owner}` : `awaiting ${d.owner}`} · {d.check === null || d.check === "" ? "no check named" : d.check} · next contact{" "}
            {d.contactTick === null ? "Unscheduled" : clock(d.contactTick)}
          </StateLabel>
        </li>
      ))}
    </ul>
  );
}

export interface FinishControlProps {
  readonly finishes: readonly OptionView[];
  readonly head: string;
  readonly tick: number;
  readonly held: string | null;
  readonly openCount: number;
  readonly onFinish: (intent: string) => void;
}

/** Choose how the run ends, review it, then the named "Finish run · …" commits once. */
export function FinishControl({ finishes, head, tick, held, openCount, onFinish }: FinishControlProps) {
  const ids = useId();
  const [intent, setIntent] = useState(finishes[1]?.id ?? finishes[0]?.id ?? "");
  const [armedAt, setArmedAt] = useState<string | null>(null);
  const reviewRef = useRef<HTMLButtonElement>(null);
  const armKey = `${head}:${intent}`;
  const armed = armedAt === armKey;
  const chosen = finishes.find((f) => f.id === intent)?.label ?? intent;
  return (
    <section className="verify-finish" aria-labelledby={`${ids}-finish`}>
      <h3 id={`${ids}-finish`}>Finish</h3>
      <fieldset className="bl-field">
        <legend>How this run ends</legend>
        {finishes.map((f) => (
          <label key={f.id} className="bl-choice">
            <input
              type="radio"
              name={`${ids}-intent`}
              checked={intent === f.id}
              onChange={() => {
                setIntent(f.id);
                setArmedAt(null);
              }}
            />{" "}
            {f.label}
          </label>
        ))}
      </fieldset>
      {armed ? (
        <ArmedPreview
          title={`Finish · ${chosen}`}
          onCancel={() => {
            setArmedAt(null);
            reviewRef.current?.focus();
          }}
          commit={<CommitButton label={`Finish run · ${chosen}`} armKey={armKey} disabled={held !== null} onCommit={() => onFinish(intent)} />}
        >
          <p>Finishing ends incident time at {clock(tick)} and closes items due then. Diagnosis and finish stay separate records.</p>
          <p>{openCount === 0 ? "No open item remains." : `${String(openCount)} open item${openCount === 1 ? "" : "s"} will be handed over as listed.`}</p>
        </ArmedPreview>
      ) : (
        <p>
          <button type="button" className="bl-button bl-button--quiet" ref={reviewRef} disabled={held !== null} aria-describedby={held === null ? undefined : `${ids}-held`} onClick={() => setArmedAt(armKey)}>
            Review and finish
          </button>
          {held === null ? null : (
            <span className="bl-reason" id={`${ids}-held`}>
              {held}
            </span>
          )}
        </p>
      )}
    </section>
  );
}
