/**
 * Current samples (06b §4 chart anatomy, 06a S2 "What the readings mean"). Each measure names
 * its source, scope, unit or denominator, window and last sample time, and carries a dated
 * "View data" table. Unknown is a gap plus words, stale is dated with its refresh cost. D3 only
 * supplies scales and path geometry inside the shared plot primitives; React renders the SVG.
 */
import { Disclosure, Sparkline, StateLabel, TrendPlot, Value, clock, costText, formatValue, useWidth } from "@branchlab/core/ui";
import type { MeasureView } from "@branchlab/core/ui";

function MeasureState({ m }: { readonly m: MeasureView }) {
  switch (m.latest.state) {
    case "fresh":
      return (
        <StateLabel state="evidence-fresh" word={`Sampled ${clock(m.latest.tick)}`}>
          {m.severity === null ? null : `· ${m.severity}`}
        </StateLabel>
      );
    case "stale":
      return (
        <StateLabel state="evidence-stale" word={`Stale · sampled ${clock(m.latest.tick)}`}>
          {m.refresh === null ? null : `· ${m.refresh.command} for a current reading · ${costText(m.refresh.costTicks)}`}
        </StateLabel>
      );
    case "historical":
      return <StateLabel state="evidence-historical" word={`Historical · ${clock(m.latest.tick)}`} />;
    case "no-sample":
      return (
        <StateLabel state="evidence-no-sample" word="Unknown · no sample for this window">
          {m.refresh === null ? null : `· ${m.refresh.command} · ${costText(m.refresh.costTicks)}`}
        </StateLabel>
      );
  }
}

function Detail({ m, horizon, threshold }: { readonly m: MeasureView; readonly horizon: number; readonly threshold: { readonly value: number; readonly label: string } | null }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  return (
    <div ref={ref} className="ops-plot">
      {width === 0 ? null : <TrendPlot points={m.points} horizon={horizon} domainMax={m.domainMax} width={width} threshold={threshold} format={m.format} />}
      <p className="bl-meta">
        Plot · {m.label} · {m.unit === "" ? m.denominator ?? "" : m.unit} · elapsed incident time 0:00 → {clock(horizon)} · {String(m.points.length)} sample{m.points.length === 1 ? "" : "s"}
      </p>
    </div>
  );
}

export function MeasureRow({ m, horizon }: { readonly m: MeasureView; readonly horizon: number }) {
  const threshold = m.threshold ?? null;
  return (
    <li className="ops-measure" data-measure={m.id} data-sample={m.latest.state}>
      <div className="ops-measure__head">
        <h3 className="ops-measure__label">{m.label}</h3>
        <p className="bl-meta">
          {m.scope} · {m.source}
          {m.window === null ? " · closing reading" : ` · ${m.window} window`}
          {m.denominator === null ? "" : ` · ${m.denominator}`}
        </p>
      </div>
      <div className="ops-measure__reading">
        <span className="ops-measure__value">
          <Value value={m.latest.value} format={m.format} unit={m.unit} />
        </span>
        <span className="ops-measure__spark">
          <Sparkline points={m.points} horizon={horizon} domainMax={m.domainMax} />
        </span>
      </div>
      <p className="ops-measure__state">
        <MeasureState m={m} />
      </p>
      <Disclosure summary={`View data · ${m.label}`}>
        <Detail m={m} horizon={horizon} threshold={threshold} />
        <table className="bl-table">
          <caption>
            {m.label} · {m.unit === "" ? m.denominator ?? "" : m.unit} · {m.scope} · {m.source}
          </caption>
          <thead>
            <tr>
              <th scope="col">Sample end</th>
              <th scope="col" className="bl-num">
                Value
              </th>
            </tr>
          </thead>
          <tbody>
            {m.points.map((p) => (
              <tr key={p.tick}>
                <th scope="row" className="bl-num">
                  {clock(p.tick)}
                </th>
                <td className="bl-num">{p.value === null ? "— Unknown" : formatValue(p.value, m.format)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Disclosure>
    </li>
  );
}

export interface TelemetryProps {
  readonly measures: readonly MeasureView[];
  readonly horizon: number;
  readonly firstProbe: { readonly command: string; readonly costTicks: number } | null;
}

/** At most four active measures; every reading keeps its full dated table. */
export function Telemetry({ measures, horizon, firstProbe }: TelemetryProps) {
  if (measures.length === 0) {
    return (
      <p>
        <StateLabel state="evidence-no-sample" word="Unknown · no sample yet">
          {firstProbe === null ? "· run a probe to read the service" : `· ${firstProbe.command} reads the service · ${costText(firstProbe.costTicks)}`}
        </StateLabel>
      </p>
    );
  }
  return (
    <ul className="ops-measures">
      {measures.slice(0, 4).map((m) => (
        <MeasureRow key={m.id} m={m} horizon={horizon} />
      ))}
    </ul>
  );
}
