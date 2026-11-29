/**
 * S1 · Zero-friction landing and connected-incident launcher (06a §5 S1, 06b §5).
 * Order: incident → two seat links → continue → practice/cases → files/offline/Maker.
 * Five top-level groups at most, one visible measure, no modal, login, tutorial or key.
 * The QA shell renders it from labelled fixtures; the release entry renders it from the
 * session store and passes the optional local-management handlers.
 */
import { useEffect, useRef, useState } from "react";
import type { Ref } from "react";
import type { ManagedRunView } from "../../browser/session/views.ts";
import { ENTRY_RULE, playOnce, settleMark } from "../motion.ts";
import { ArmedPreview, CommitButton, Disclosure, SaveStatus, StateLabel, StatusRegion } from "../primitives.tsx";
import type { EntryLinkView, LauncherView } from "../view.ts";

export interface LauncherLocal {
  readonly runs: readonly ManagedRunView[];
  readonly problems: readonly string[];
  readonly onExportRun: (runId: string) => void;
  readonly onDeleteRun: (runId: string) => void;
  readonly onRetry: () => void;
  readonly onFreeSpace: () => void;
  readonly onPrepareOffline: () => void;
  /** Relative link to the downloadable single-file edition, or null inside that file. */
  readonly portableHref: string | null;
}

export interface LauncherProps {
  readonly view: LauncherView;
  readonly headingRef: Ref<HTMLHeadingElement>;
  readonly status: string;
  readonly onExport: () => void;
  readonly local?: LauncherLocal;
}

function EntryList({ label, items, id }: { readonly label: string; readonly items: readonly EntryLinkView[]; readonly id: string }) {
  if (items.length === 0) return null;
  return (
    <section className="bl-launch__group" aria-labelledby={id}>
      <h2 id={id}>{label}</h2>
      <ul className="bl-entries">
        {items.slice(0, 4).map((item) => (
          <li key={item.href + item.label}>
            <a className="bl-entry" href={item.href}>
              <span className="bl-entry__label">{item.label}</span>
              <span className="bl-entry__detail">{item.detail}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ManagedRuns({ local }: { readonly local: LauncherLocal }) {
  const [arming, setArming] = useState<string | null>(null);
  if (local.runs.length === 0) return null;
  return (
    <Disclosure summary={`Runs on this device (${String(local.runs.length)}) · export or delete`}>
      <ul className="bl-entries">
        {local.runs.map((r) => (
          <li key={r.runId} className="bl-managed">
            <a className="bl-entry" href={r.href}>
              <span className="bl-entry__label">{r.label}</span>
              <span className="bl-entry__detail">{r.detail}</span>
            </a>
            <div className="bl-row">
              <button type="button" className="bl-button bl-button--quiet" onClick={() => local.onExportRun(r.runId)}>
                Export replay
              </button>
              {arming === r.runId ? (
                <ArmedPreview
                  title="Delete this run from the device"
                  onCancel={() => setArming(null)}
                  commit={<CommitButton label="Delete run" armKey={r.runId} onCommit={() => local.onDeleteRun(r.runId)} />}
                >
                  <p>Export the replay first if you may want it again. Deleting removes every branch of this run from this browser.</p>
                </ArmedPreview>
              ) : (
                <button type="button" className="bl-button bl-button--quiet" onClick={() => setArming(r.runId)}>
                  Delete from device…
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Disclosure>
  );
}

function Offline({ view, local }: { readonly view: LauncherView; readonly local: LauncherLocal | undefined }) {
  const o = view.offline;
  switch (o.state) {
    case "ready":
      return (
        <p>
          <StateLabel state="save-offline-ready" word="Ready offline">
            · {o.edition}
          </StateLabel>
        </p>
      );
    case "preparing":
      return (
        <p>
          <StateLabel state="save-offline-preparing" word="Preparing offline edition">
            {o.detail === undefined ? null : `· ${o.detail}`}
          </StateLabel>
        </p>
      );
    case "portable":
      return (
        <p>
          <StateLabel state="save-offline-ready" word="Portable edition">
            · {o.edition} · runs from this file with no connection
          </StateLabel>
        </p>
      );
    case "failed":
      return (
        <>
          <p>
            <StateLabel state="save-interrupted" word="Offline preparation stopped">
              {o.detail === undefined ? null : `· ${o.detail}`}
            </StateLabel>
          </p>
          {local === undefined ? null : (
            <button type="button" className="bl-button bl-button--quiet" onClick={local.onPrepareOffline}>
              Retry offline preparation
            </button>
          )}
        </>
      );
    case "unsupported":
      return (
        <p>
          <StateLabel state="save-service-unavailable" word="Offline copy unavailable here">
            {o.detail === undefined ? null : `· ${o.detail}`}
          </StateLabel>
        </p>
      );
    case "available":
      return local === undefined ? null : (
        <button type="button" className="bl-button bl-button--quiet" onClick={local.onPrepareOffline}>
          Make available offline
        </button>
      );
  }
}

export function Launcher({ view, headingRef, status, onExport, local }: LauncherProps) {
  const rule = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    playOnce("landing-entry", "landing-rule", rule.current, ENTRY_RULE);
    const settle = () => settleMark("landing-rule");
    document.addEventListener("pointerdown", settle, { once: true });
    document.addEventListener("keydown", settle, { once: true });
    return () => {
      document.removeEventListener("pointerdown", settle);
      document.removeEventListener("keydown", settle);
      settleMark("landing-rule");
    };
  }, []);

  return (
    <div className="bl-screen bl-launch">
      <section className="bl-launch__incident" aria-labelledby="page-title">
        <p className="bl-meta">East checkout incident</p>
        <div className="bl-launch__hook">
          <span className="bl-launch__rule" ref={rule} aria-hidden="true" />
          <h1 id="page-title" tabIndex={-1} ref={headingRef} className="bl-entry-title">
            {view.symptom}
          </h1>
        </div>
        <p className="bl-launch__premise">{view.premise}</p>
      </section>

      <section className="bl-launch__seats" aria-label="Choose a seat" id="task">
        <ul className="bl-seats">
          {view.seats.map((seat) => (
            <li key={seat.seat}>
              <a className="bl-seat" href={seat.href}>
                <span className="bl-seat__verb">{seat.verb}</span>
                <span className="bl-seat__title">{seat.title}</span>
                <span className="bl-seat__sentence">{seat.sentence}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <div className="bl-launch__rest">
        {view.resume.length > 0 || view.save !== null ? (
          <section className="bl-launch__group" aria-labelledby="launch-continue">
            <h2 id="launch-continue">Continue on this device</h2>
            {view.save === null ? null : (
              <p className="bl-launch__save">
                <SaveStatus save={view.save} onExport={onExport} />
              </p>
            )}
            {view.save !== null && view.save.state === "session-only" && local !== undefined ? (
              <button type="button" className="bl-button bl-button--quiet" onClick={local.onRetry}>
                Retry saving
              </button>
            ) : null}
            {view.save !== null && view.save.state === "space-warning" && local !== undefined ? (
              <button type="button" className="bl-button bl-button--quiet" onClick={local.onFreeSpace}>
                Remove regenerable checkpoints
              </button>
            ) : null}
            {view.resume.length === 0 && view.history.state !== "loading" ? (
              <p>
                <StateLabel state="shell-empty" word="No runs saved on this device.">
                  Start either seat or import a replay.
                </StateLabel>
              </p>
            ) : (
              <ul className="bl-entries">
                {view.resume.map((item) => (
                  <li key={item.href + item.label}>
                    <a className="bl-entry" href={item.href}>
                      <span className="bl-entry__label">{item.label}</span>
                      <span className="bl-entry__detail">{item.detail}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {local === undefined ? null : <ManagedRuns local={local} />}
          </section>
        ) : (
          <section className="bl-launch__group" aria-labelledby="launch-history">
            <h2 id="launch-history">Saved runs</h2>
            {view.history.state === "loading" ? (
              <p>
                <StateLabel state="shell-loading" word="Reading saved runs" />
              </p>
            ) : (
              <p>
                <StateLabel state="shell-empty" word="No runs saved on this device.">
                  Start either seat or import a replay.
                </StateLabel>
              </p>
            )}
          </section>
        )}
        <EntryList label="Practice and Daily" items={view.practice} id="launch-practice" />
        <EntryList label="Contributed cases" items={view.cases} id="launch-cases" />
        <section className="bl-launch__group" aria-labelledby="launch-files">
          <h2 id="launch-files">Files and offline</h2>
          <Offline view={view} local={local} />
          <ul className="bl-entries">
            {view.files.map((item) => (
              <li key={item.href + item.label}>
                <a className="bl-entry" href={item.href}>
                  <span className="bl-entry__label">{item.label}</span>
                  <span className="bl-entry__detail">{item.detail}</span>
                </a>
              </li>
            ))}
            {local === undefined || local.portableHref === null ? null : (
              <li>
                <a className="bl-entry" href={local.portableHref} download="branchlab.html">
                  <span className="bl-entry__label">Download the offline edition</span>
                  <span className="bl-entry__detail">One HTML file with both seats · opens with no connection</span>
                </a>
              </li>
            )}
          </ul>
          {local === undefined || local.problems.length === 0 ? null : (
            <Disclosure summary={`Unreadable local records (${String(local.problems.length)})`}>
              <ul className="bl-list">
                {local.problems.map((p) => (
                  <li key={p} className="bl-mono">
                    {p}
                  </li>
                ))}
              </ul>
            </Disclosure>
          )}
        </section>
      </div>
      <StatusRegion message={status} />
    </div>
  );
}
