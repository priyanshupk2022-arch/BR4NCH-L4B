/**
 * Practice and rank (06a S5 "Practice and Daily", 04 §6 typed measures, AC-26). Single-run
 * measure, the named local population and its mean (never a zero for an unresolved run), the
 * two private seat milestones with what earned them or what remains, and other-seat practice.
 */
import { useId } from "react";
import { StateLabel } from "../primitives.tsx";
import type { PracticeView } from "../view.ts";

export function Practice({ view }: { readonly view: PracticeView }) {
  const ids = useId();
  return (
    <section className="pm-practice" aria-labelledby={`${ids}-practice`}>
      <h2 id={`${ids}-practice`}>Practice on this device</h2>
      <p className="pm-practice__single">{view.single}</p>
      <p>
        <StateLabel state="practice-practice-only" word={view.mean} />
      </p>
      <p className="bl-meta">{view.population}</p>
      {view.runs.length === 0 ? null : (
        <table className="bl-table pm-practice__runs">
          <caption>Finished runs in this population</caption>
          <thead>
            <tr>
              <th scope="col">Run</th>
              <th scope="col" className="bl-num">
                Measure
              </th>
            </tr>
          </thead>
          <tbody>
            {view.runs.map((r) => (
              <tr key={r.label}>
                <th scope="row">{r.label}</th>
                <td className="bl-num">{r.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <ul className="bl-list">
        <li>{view.responder}</li>
        <li>{view.investigator}</li>
      </ul>
      {view.otherSeat === null ? null : (
        <p>
          <a href={view.otherSeat.href}>{view.otherSeat.label}</a>
        </p>
      )}
    </section>
  );
}
