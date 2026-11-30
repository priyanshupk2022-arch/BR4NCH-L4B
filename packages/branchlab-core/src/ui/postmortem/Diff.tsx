/**
 * Aligned comparison (06b "Diff", 04 §8 Diff). Common prefix and first unequal decision, then the
 * earliest differing seat-visible signal, then A, B and signed B − A on the shared horizon with a
 * stable label column. Uncovered tails and full ends are named; detached histories get no delta.
 */
import { clock } from "../format.ts";
import { StateLabel } from "../primitives.tsx";
import type { CompareView } from "../view.ts";

export function Diff({ compare }: { readonly compare: CompareView }) {
  return (
    <>
      <ul className="pm-diff__facts">
        {compare.detached === true ? (
          <li>
            <StateLabel state="branch-detached-history" word="Detached history">
              · {compare.firstChange}
            </StateLabel>
          </li>
        ) : (
          <>
            <li>
              <StateLabel state="branch-common-prefix" word={compare.commonThrough} />
            </li>
            <li>
              <StateLabel state="branch-divergence" word="First changed decision">
                · {compare.firstChange}
              </StateLabel>
            </li>
            <li>
              <StateLabel state={compare.firstSignal === "No different signal yet" ? "branch-no-changed-signal" : "branch-divergence"} word="First changed signal">
                · {compare.firstSignal}
              </StateLabel>
            </li>
          </>
        )}
      </ul>
      <table className="bl-table pm-diff__table">
        <caption>
          Through {clock(compare.horizonTick)} · A {compare.a} · B {compare.b}
        </caption>
        <thead>
          <tr>
            <th scope="col">Measure</th>
            <th scope="col" className="bl-num">
              A · {compare.a}
            </th>
            <th scope="col" className="bl-num">
              B · {compare.b}
            </th>
            <th scope="col" className="bl-num">
              B minus A
            </th>
          </tr>
        </thead>
        <tbody>
          {compare.rows.map((r) => (
            <tr key={r.measure}>
              <th scope="row">
                {r.measure}
                <span className="bl-meta bl-block">{r.unit}</span>
              </th>
              <td className="bl-num" data-label={`A · ${compare.a}`}>
                {r.a}
              </td>
              <td className="bl-num" data-label={`B · ${compare.b}`}>
                {r.b}
              </td>
              <td className="bl-num" data-label="B minus A">
                {r.delta}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {compare.uncovered === null ? null : (
        <p>
          <StateLabel state="branch-uncovered-interval" word="Uncovered interval">
            · {compare.uncovered}
          </StateLabel>
        </p>
      )}
      {compare.ends === undefined ? null : <p className="bl-meta">{compare.ends}</p>}
    </>
  );
}
