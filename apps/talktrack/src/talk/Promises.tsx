/**
 * Promises and due work (06b §4 "Promise", 06a S3 incoming and due work, 04 §5 promise machine).
 * The stationary due line reads kind → recipient → scope → owner → due time; promises carry a
 * shape and a word for pending, kept, missed and renegotiated, never color alone. People
 * consequences open each audience's dated reactions with the event that caused them.
 */
import { Disclosure, RuledList, RuledRow, StateLabel, clock, percent } from "@branchlab/core/ui";
import type { DueView, PeopleRowView, PromiseRowView } from "@branchlab/core/ui";

export function DueLine({ due }: { readonly due: DueView }) {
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

function promiseWord(p: PromiseRowView): string {
  const what = p.kind === "contact" ? "Update" : p.kind === "outcome" ? "Outcome promise" : "Owner acknowledgement";
  switch (p.state) {
    case "pending":
      return `${what} to ${p.recipient} due ${clock(p.dueTick)}`;
    case "kept":
      return `Kept · ${what.toLowerCase()} to ${p.recipient} by ${clock(p.dueTick)}`;
    case "missed":
      return `Missed · ${what.toLowerCase()} to ${p.recipient} at ${clock(p.dueTick)}`;
    case "renegotiated":
      return `Renegotiated · ${what.toLowerCase()} to ${p.recipient}`;
  }
}

const PROMISE_STATE = {
  pending: "people-due-later",
  kept: "people-kept-promise",
  missed: "people-broken-promise",
  renegotiated: "people-acknowledged-owner",
} as const;

export interface PromiseListProps {
  readonly promises: readonly PromiseRowView[];
  readonly headingId: string;
  /** Start a linked correction to a missed or still-open outcome promise (fills the draft only). */
  readonly onCorrect: ((promiseId: string) => void) | null;
}

export function PromiseList({ promises, headingId, onCorrect }: PromiseListProps) {
  return (
    <section className="talk-promises" aria-labelledby={headingId}>
      <h3 id={headingId}>Promises</h3>
      {promises.length === 0 ? (
        <p>
          <StateLabel state="shell-empty" word="No promise made yet" />
        </p>
      ) : (
        <ul className="talk-open">
          {promises.map((p) => (
            <li key={p.id} className="talk-promise" data-state={p.state}>
              <StateLabel state={PROMISE_STATE[p.state]} word={promiseWord(p)}>
                · {p.scope} · owner {p.owner} · sent {clock(p.sentTick)}
                {p.closedTick === null ? "" : ` · closed ${clock(p.closedTick)}`}
              </StateLabel>
              {onCorrect !== null && (p.state === "missed" || (p.state === "pending" && p.kind === "outcome")) ? (
                <button type="button" className="bl-button bl-button--quiet" onClick={() => onCorrect(p.id)}>
                  Link a correction to this promise · 0s
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function People({ people, headingId }: { readonly people: readonly PeopleRowView[]; readonly headingId: string }) {
  const touched = people.filter((p) => p.reactions.length > 0);
  return (
    <section className="talk-people" aria-labelledby={headingId}>
      <h3 id={headingId}>People</h3>
      <table className="talk-people__table">
        <caption className="bl-meta">Audience state at this boundary · trust, confidence, pressure and morale in percent, open tickets as a count</caption>
        <thead>
          <tr>
            <th scope="col">Audience</th>
            <th scope="col">Trust</th>
            <th scope="col">Pressure</th>
            <th scope="col">Tickets</th>
          </tr>
        </thead>
        <tbody>
          {people.map((p) => (
            <tr key={p.id}>
              <th scope="row">{p.label}</th>
              <td className="bl-num">
                {percent(p.trustBp)}
                <span className="talk-meter" data-tone={p.trustBp >= 6000 ? "high" : p.trustBp >= 3000 ? "mid" : "low"} aria-hidden="true">
                  <span className="talk-meter__fill" style={{ transform: `scaleX(${String(Math.min(1, Math.max(0, p.trustBp / 10000)))})` }} />
                </span>
              </td>
              <td className="bl-num">{percent(p.pressureBp)}</td>
              <td className="bl-num">{String(p.tickets)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {touched.map((p) => (
        <Disclosure key={p.id} summary={`What changed for ${p.label} (${String(p.reactions.length)})`}>
          <p className="bl-meta">
            Confidence {percent(p.confidenceBp)} · morale {percent(p.moraleBp)}
          </p>
          <RuledList label={`Reactions of ${p.label}, oldest first`}>
            {p.reactions.map((r) => (
              <RuledRow key={r.id} tick={r.tick}>
                <p className="room__line">
                  <StateLabel state="evidence-peer-report" word={r.what}>
                    · {r.change}
                  </StateLabel>
                </p>
                <p className="bl-meta">Caused by the {r.cause}</p>
              </RuledRow>
            ))}
          </RuledList>
        </Disclosure>
      ))}
    </section>
  );
}
