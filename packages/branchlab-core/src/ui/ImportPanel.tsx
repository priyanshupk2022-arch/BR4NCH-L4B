/**
 * Local import surface (06a §4 `#/import`, §6 "Corrupt/unknown replay or messy paste"). A file or
 * pasted text is previewed by kind and identity before anything is staged; Import then verifies
 * by replay or admission and attaches in one transaction. Failure names the check and leaves
 * every local history untouched.
 */
import { useId, useState } from "react";
import type { ImportOutcome, ImportPreview } from "../browser/session/store.ts";
import { clock } from "./format.ts";
import { StateLabel, StatusRegion } from "./primitives.tsx";

export interface ImportPanelProps {
  readonly preview: (bytes: Uint8Array) => ImportPreview | { readonly error: string };
  readonly importBytes: (bytes: Uint8Array, onProgress: (text: string) => void) => Promise<ImportOutcome>;
  readonly runHref: (branchId: string, index: number) => string;
}

function describe(p: ImportPreview): string {
  if (p.kind === "tree") {
    const t = p.tree;
    const longest = t.branches.reduce((n, b) => Math.max(n, b.boundary.tick), 0);
    return `Replay tree · ${p.scenario} · ${t.start[9] === "ops" ? "OpsArena" : "TalkTrack"} · Seed ${t.start[8]} · ${String(t.branches.length)} branch${t.branches.length === 1 ? "" : "es"} · latest ${clock(longest)}${p.needsScenario ? " · needs its scenario file first" : ""}`;
  }
  if (p.kind === "moment") {
    const m = p.moment;
    const what = m.kind === "return" ? `Returned fork · from the shared boundary at ${clock(m.ancestor?.tick ?? 0)}` : "Shared moment";
    return `${what} · ${p.scenario} · ${m.start[9] === "ops" ? "OpsArena" : "TalkTrack"} · Seed ${m.start[8]} · decision ${String(m.boundary.index)} at ${clock(m.boundary.tick)}${p.needsScenario ? " · needs its scenario file first" : ""}`;
  }
  return p.items.map((i) => `Scenario ${i.scenarioId} revision ${i.scenarioVersion} · ${i.seat === "ops" ? "OpsArena" : "TalkTrack"} · content ${i.contentHash.slice(0, 12)}`).join("; ");
}

export function ImportPanel({ preview, importBytes, runHref }: ImportPanelProps) {
  const ids = useId();
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [name, setName] = useState<string>("");
  const [paste, setPaste] = useState("");
  const [checked, setChecked] = useState<ImportPreview | { readonly error: string } | null>(null);
  const [progress, setProgress] = useState("");
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<ImportOutcome | null>(null);

  const check = (next: Uint8Array, label: string) => {
    setBytes(next);
    setName(label);
    setOutcome(null);
    setChecked(preview(next));
  };

  return (
    <div className="bl-import">
      <section aria-labelledby={`${ids}-file`}>
        <h2 id={`${ids}-file`} className="bl-section">
          Choose a file or paste its text
        </h2>
        <div className="bl-row">
          <label className="bl-label">
            Replay, pack or scenario file
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file === undefined) return;
                void file.arrayBuffer().then((buffer) => check(new Uint8Array(buffer), file.name), (error: unknown) => setChecked({ error: `The file could not be read: ${error instanceof Error ? error.message : String(error)}` }));
              }}
            />
          </label>
        </div>
        <div className="bl-row">
          <label className="bl-label bl-grow">
            Or paste the file’s text
            <textarea rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} spellCheck={false} />
          </label>
          <button type="button" className="bl-button bl-button--quiet" disabled={paste.trim().length === 0} onClick={() => check(new TextEncoder().encode(paste), "pasted text")}>
            Check pasted text
          </button>
        </div>
      </section>

      {checked === null ? null : (
        <section aria-labelledby={`${ids}-preview`}>
          <h2 id={`${ids}-preview`} className="bl-section">
            Before anything changes on this device
          </h2>
          {"error" in checked ? (
            <p className="bl-alert" role="alert">
              {checked.error} Local runs were not changed.
            </p>
          ) : (
            <>
              <p>
                <StateLabel state="shell-preview" word="Found">
                  {describe(checked)} · from {name}
                </StateLabel>
              </p>
              <button
                type="button"
                className="bl-button"
                disabled={busy || bytes === null}
                onClick={() => {
                  if (bytes === null) return;
                  setBusy(true);
                  setProgress("Verifying");
                  importBytes(bytes, setProgress).then(
                    (result) => {
                      setOutcome(result);
                      setBusy(false);
                      setProgress("");
                    },
                    (error: unknown) => {
                      setOutcome({ ok: false, reason: `Import stopped: ${error instanceof Error ? error.message : String(error)}` });
                      setBusy(false);
                      setProgress("");
                    },
                  );
                }}
              >
                Import
              </button>
            </>
          )}
        </section>
      )}
      {progress === "" ? null : <p className="bl-meta">{progress}</p>}
      {outcome === null ? null : outcome.ok ? (
        <section aria-labelledby={`${ids}-done`}>
          <h2 id={`${ids}-done`} className="bl-section">
            {outcome.kind === "tree" ? (outcome.duplicate ? "Already on this device" : "Imported and verified") : "Scenarios checked"}
          </h2>
          {outcome.kind === "tree" ? (
            <p>
              <a href={runHref(outcome.branchId, outcome.index)}>Open the imported run</a> · {outcome.saved ? "saved on device" : "session only · export before closing"}
            </p>
          ) : (
            <ul className="bl-list">
              {outcome.added.map((a) => (
                <li key={a}>Admitted {a} · {outcome.saved ? "saved on device" : "session only"}</li>
              ))}
              {outcome.installed.map((a) => (
                <li key={a}>Already installed: {a}</li>
              ))}
              {outcome.conflicts.map((a) => (
                <li key={a} className="bl-alert">
                  {a}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <p className="bl-alert" role="alert">
          {outcome.reason} Local runs were not changed.
        </p>
      )}
      <StatusRegion message={busy ? progress : ""} />
    </div>
  );
}
