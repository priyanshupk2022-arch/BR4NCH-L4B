import { useId, useState } from "react";
import type { CatalogueItem, SeatCatalogue } from "../browser/catalogue.ts";
import type { TraceName, WitnessReplay } from "../engine/validateSolvability.ts";

const TRACE_LABELS: readonly (readonly [TraceName, string])[] = [
  ["policyA", "Reference play A"],
  ["policyB", "Reference play B"],
  ["baseline", "Inaction to the horizon"],
  ["trap", "Wrong turn"],
  ["repair", "Wrong turn, then repair"],
  ["stale", "Stale closure control"],
  ["falseClose", "False close control"],
];

const AXIS_LABELS: Readonly<Record<string, string>> = {
  service: "Service recovery",
  evidence: "Evidence & diagnosis",
  collateral: "Collateral damage",
  comms: "Communication & promises",
};

/** Simulation ticks of 30 s as m:ss. */
function clock(ticks: number): string {
  const seconds = ticks * 30;
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes)}:${String(seconds - minutes * 60).padStart(2, "0")}`;
}

function short(hash: string): string {
  return hash.slice(0, 12);
}

export interface ScenarioPickerProps {
  readonly catalogue: SeatCatalogue;
  /** Called, and awaited, before a reference play is shown: it records known exposure. */
  readonly onReveal?: (item: CatalogueItem, startId: string) => Promise<void>;
}

/**
 * Generic catalogue picker: every admitted `scenarios/*.scenario.json` for this seat appears
 * here with no per-file code. Running a witness replays the authored trace from zero through
 * the engine and asserts its in-file checks; nothing on this panel is precomputed.
 */
export function ScenarioPicker({ catalogue, onReveal }: ScenarioPickerProps) {
  const ids = useId();
  const [path, setPath] = useState<string | null>(catalogue.items[0]?.path ?? null);
  const item: CatalogueItem | undefined = catalogue.items.find((x) => x.path === path) ?? catalogue.items[0];
  const [startId, setStartId] = useState<string>(item?.starts[0]?.id ?? "");
  const [trace, setTrace] = useState<TraceName>("policyA");
  const [result, setResult] = useState<WitnessReplay | null>(null);
  const [revealError, setRevealError] = useState<string | null>(null);
  const start = item?.starts.find((s) => s.id === startId) ?? item?.starts[0];
  const startReceipt = item?.receipt.starts.find((s) => s.id === start?.id);

  const choose = (next: CatalogueItem): void => {
    setPath(next.path);
    setStartId(next.starts[0]?.id ?? "");
    setResult(null);
  };

  return (
    <div className="bl-picker">
      <h2 className="bl-section">Admitted cases</h2>
      {catalogue.items.length === 0 ? (
        <p>No admitted case for this seat. Add a valid scenarios/&lt;slug&gt;.scenario.json file and rebuild.</p>
      ) : (
        <>
          <fieldset className="bl-field">
            <legend>Case</legend>
            {catalogue.items.map((x) => (
              <label key={x.path} className="bl-choice">
                <input type="radio" name={`${ids}-case`} checked={x.path === item?.path} onChange={() => choose(x)} />
                <span>
                  <span className="bl-mono">{x.scenarioId}</span> · revision {x.scenarioVersion}
                  <span className="bl-meta bl-block">{x.objective}</span>
                  <span className="bl-meta bl-block">
                    {x.path} · content <span className="bl-mono">{short(x.contentHash)}</span> ·{" "}
                    {x.receipt.review === "reviewed" ? "Practitioner reviewed" : "Unreviewed · local rehearsal only"}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
          {item === undefined ? null : (
            <div className="bl-row">
              <label className="bl-label">
                Start
                <select
                  value={start?.id ?? ""}
                  onChange={(e) => {
                    setStartId(e.target.value);
                    setResult(null);
                  }}
                >
                  {item.starts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.id} · seed {s.seed} · {s.family} · {s.billing} billing
                    </option>
                  ))}
                </select>
              </label>
              <label className="bl-label">
                Witness
                <select
                  value={trace}
                  onChange={(e) => {
                    const next = TRACE_LABELS.find(([name]) => name === e.target.value);
                    if (next !== undefined) setTrace(next[0]);
                    setResult(null);
                  }}
                >
                  {TRACE_LABELS.map(([name, label]) => (
                    <option key={name} value={name}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="bl-button"
                onClick={() => {
                  const startId = start?.id ?? "";
                  const reveal = onReveal === undefined ? Promise.resolve() : onReveal(item, startId);
                  reveal.then(
                    () => {
                      setRevealError(null);
                      setResult(catalogue.runWitness(item, startId, trace));
                    },
                    (error: unknown) => setRevealError(`Exposure could not be recorded, so the reference play stays hidden: ${error instanceof Error ? error.message : String(error)}`),
                  );
                }}
              >
                Run checked witness
              </button>
            </div>
          )}
          {revealError === null ? null : <p className="bl-alert">{revealError}</p>}
          <div aria-live="polite">
            {result === null ? null : result.status === "fail" ? (
              <p className="bl-alert">
                Witness failed at {result.start}/{result.trace}: {result.condition}
              </p>
            ) : (
              <table className="bl-table">
                <caption>
                  {result.start} · {TRACE_LABELS.find(([n]) => n === result.trace)?.[1]} · replayed from zero
                </caption>
                <tbody>
                  <tr><th scope="row">Outcome</th><td>{result.outcome}</td></tr>
                  <tr><th scope="row">Time to restore</th><td className="bl-mono">{result.ttrTicks === null ? "— Unknown" : `${clock(result.ttrTicks)} (${String(result.ttrTicks)} ticks)`}</td></tr>
                  <tr><th scope="row">Ended at</th><td className="bl-mono">{clock(result.endTick)}</td></tr>
                  <tr><th scope="row">Verified cause</th><td>{result.verifiedCause ? "Yes" : "No"}</td></tr>
                  {result.axes.map((a) => (
                    <tr key={a.axis}>
                      <th scope="row">{AXIS_LABELS[a.axis] ?? a.axis}</th>
                      <td className="bl-mono">{a.score === null ? "Not assessed" : `${String(a.score)} bp · ${a.label}`}</td>
                    </tr>
                  ))}
                  <tr><th scope="row">In-file checks</th><td className="bl-mono">{String(result.checks)} of {String(result.checks)} held</td></tr>
                  <tr><th scope="row">Replay digest</th><td className="bl-mono">{short(result.replay)}</td></tr>
                </tbody>
              </table>
            )}
          </div>
          {item === undefined || startReceipt === undefined ? null : (
            <details className="bl-details">
              <summary>Admission receipt for {startReceipt.id}</summary>
              <ul className="bl-list">
                <li>Gate {item.receipt.gateVersion} admitted content <span className="bl-mono">{short(item.contentHash)}</span></li>
                <li>{String(startReceipt.checks)} dated checks across seven traces, each replayed twice from zero</li>
                <li>Route ablations: {startReceipt.ablations.map((a) => `${a.policy} ${a.lost ? "loses its outcome" : "keeps its outcome"} at ${clock(a.horizon)}`).join("; ")}</li>
                <li>Wrong turn worsens: {startReceipt.worsening.replace("→", " to ")}</li>
                <li>Refused controls: {startReceipt.negativeControls.join(", ")}</li>
                <li className="bl-mono">events {String(startReceipt.events)} · fuel {String(startReceipt.fuel)}</li>
              </ul>
            </details>
          )}
        </>
      )}
      {catalogue.problems.length === 0 ? null : (
        <section aria-labelledby={`${ids}-blocked`}>
          <h2 id={`${ids}-blocked`} className="bl-section">Blocked files</h2>
          <ul className="bl-list">
            {catalogue.problems.map((p) => (
              <li key={`${p.path}:${p.stage}:${p.where}`}>
                <span className="bl-mono">{p.path}</span>: {p.stage} at <span className="bl-mono">{p.where}</span>: {p.reason}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
