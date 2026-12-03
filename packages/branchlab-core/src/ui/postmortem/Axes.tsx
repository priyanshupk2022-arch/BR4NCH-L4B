/**
 * Four independent axes (04 §6, 06a S5 scorecard, 06b "Verification and four-axis postmortem").
 * One ruled table, no total. Each row opens its criteria: earned/possible, scored actor and time,
 * reason, the seat-visible facts it rests on with their own times, and the decision behind it,
 * which inspects the moment just before that decision in the tree.
 */
import { clock, percent } from "../format.ts";
import { Disclosure, StateLabel } from "../primitives.tsx";
import type { AxisView, PostmortemLive, Ticks } from "../view.ts";

const RESULT_WORD: Readonly<Record<AxisView["result"], string>> = {
  met: "Met",
  "partly-met": "Partly met",
  unmet: "Unmet",
  "not-assessed": "Not assessed",
};

export interface AxesProps {
  readonly axes: readonly AxisView[];
  readonly horizonTick: Ticks;
  readonly live?: PostmortemLive | undefined;
  readonly onInspect: (nodeId: string) => void;
}

function AxisRow({ axis, live, onInspect }: { readonly axis: AxisView; readonly live: PostmortemLive | undefined; readonly onInspect: (nodeId: string) => void }) {
  const state = axis.result === "met" ? "grade-met" : axis.result === "partly-met" ? "grade-partly-met" : axis.result === "unmet" ? "grade-unmet" : "grade-not-assessed";
  const details = live?.criteria[axis.id] ?? [];
  return (
    <tr className="pm-axis" data-result={axis.result}>
      <th scope="row" className="pm-axis__name">
        {axis.name}
      </th>
      <td className="pm-axis__result">
        <StateLabel state={state} word={RESULT_WORD[axis.result]} />
      </td>
      <td className="bl-num pm-axis__score">
        {axis.scoreBp === null ? "—" : percent(axis.scoreBp)}
        {axis.scoreBp === null ? null : (
          <span className="pm-meter" aria-hidden="true">
            <span className="pm-meter__fill" style={{ transform: `scaleX(${String(Math.min(1, Math.max(0, axis.scoreBp / 10000)))})` }} />
          </span>
        )}
      </td>
      <td className="pm-axis__basis">{axis.basis}</td>
      <td className="pm-axis__reason">
        <Disclosure summary={`Reason · ${axis.name}`}>
          <p>{axis.reason}</p>
          {axis.criteria.length === 0 ? null : (
            <ul className="pm-criteria">
              {axis.criteria.map((c, i) => {
                const more = details[i];
                return (
                  <li key={c.criterion}>
                    <span className="pm-criteria__name">{c.criterion}</span> <span className="bl-num">{`${String(c.numerator)}/${String(c.denominator)}`}</span> · {c.reason} · {c.actor} at {clock(c.tick)}
                    {more === undefined || (more.facts.length === 0 && more.decisions.length === 0) ? null : (
                      <ul className="pm-facts">
                        {more.facts.map((f) => (
                          <li key={`${f.label}-${String(f.tick)}`}>
                            <StateLabel state="evidence-cited-at-decision" word={f.label}>
                              · {clock(f.tick)}
                              {f.received === null ? "" : ` · received ${clock(f.received)}`}
                              {f.detail === null ? "" : ` · ${f.detail}`}
                            </StateLabel>
                          </li>
                        ))}
                        {more.decisions.map((d) => (
                          <li key={d.label}>
                            {d.nodeId === null ? (
                              d.label
                            ) : (
                              <button type="button" className="bl-button bl-button--quiet pm-facts__inspect" onClick={() => onInspect(d.nodeId ?? "")}>
                                Inspect before · {d.label}
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Disclosure>
      </td>
    </tr>
  );
}

export function Axes({ axes, horizonTick, live, onInspect }: AxesProps) {
  return (
    <table className="bl-table pm-axes">
      <caption>Four independent axes at {clock(horizonTick)}</caption>
      <thead>
        <tr>
          <th scope="col">Axis</th>
          <th scope="col">Result</th>
          <th scope="col" className="bl-num">
            Score
          </th>
          <th scope="col">Earned against possible</th>
          <th scope="col">Reason</th>
        </tr>
      </thead>
      <tbody>
        {axes.map((a) => (
          <AxisRow key={a.id} axis={a} live={live} onInspect={onInspect} />
        ))}
      </tbody>
    </table>
  );
}
