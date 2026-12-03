/**
 * S1 · Zero-friction landing and connected-incident launcher (06a §5 S1, 06b §5).
 * Order: incident and a three-step strip → two seat cards with Play above the fold at 1280×800 →
 * one tabbed tray (saved runs · Daily and practice · contributed cases · offline and files), one
 * panel open at a time. One visible measure, no modal, login, tutorial or key.
 * The QA shell renders it from labelled fixtures; the release entry renders it from the
 * session store and passes the optional local-management handlers.
 */
import { useEffect, useRef, useState } from "react";
import type { Ref } from "react";
import type { ManagedRunView } from "../../browser/session/views.ts";
import { ENTRY_RULE, playOnce, settleMark } from "../motion.ts";
import { ArmedPreview, CommitButton, Disclosure, SaveStatus, StateLabel, StatusRegion, Tabs } from "../primitives.tsx";
import type { TabItem } from "../primitives.tsx";
import type { EntryLinkView, LauncherView, SeatKey } from "../view.ts";

/** Role badge and mission icon for each seat. Presentation only; the seat data comes from the view. */
const SEAT_ROLE: Readonly<Record<SeatKey, string>> = {
  ops: "Incident responder",
  talk: "Comms lead",
};

/**
 * Mission artwork header for each seat card. Decorative only (aria-hidden): it pictures the seat's
 * board in token colours and never prints a number, so it cannot disagree with the engine.
 */
function SeatArt({ seat }: { readonly seat: SeatKey }) {
  return seat === "ops" ? (
    <svg className="bl-seat__svg" viewBox="0 0 360 112" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <path className="bl-art__wire" d="M58 56H122M178 56H222M262 56C280 56 282 30 300 30M262 56C280 56 282 82 300 82" />
      <path className="bl-art__pulse" d="M20 96h40l8-14 10 24 8-10h44l8-16 10 28 8-12h40l8-10 10 18 8-8h118" />
      <rect className="bl-art__node bl-art__node--ok" x="18" y="40" width="40" height="32" rx="9" />
      <rect className="bl-art__node bl-art__node--hot" x="122" y="34" width="56" height="44" rx="11" />
      <circle className="bl-art__ring" cx="150" cy="56" r="8" />
      <rect className="bl-art__node bl-art__node--warn" x="222" y="40" width="40" height="32" rx="9" />
      <rect className="bl-art__node bl-art__node--cool" x="300" y="16" width="40" height="28" rx="8" />
      <rect className="bl-art__node bl-art__node--ok" x="300" y="68" width="40" height="28" rx="8" />
    </svg>
  ) : (
    <svg className="bl-seat__svg" viewBox="0 0 360 112" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <path className="bl-art__wire" d="M66 36C120 36 120 70 170 70M66 84C120 84 120 70 170 70M250 70C276 70 280 38 304 38M250 70C276 70 280 92 304 92" />
      <circle className="bl-art__face bl-art__face--a" cx="44" cy="36" r="16" />
      <circle className="bl-art__face bl-art__face--b" cx="44" cy="84" r="16" />
      <path className="bl-art__bubble" d="M170 48a12 12 0 0 1 12-12h56a12 12 0 0 1 12 12v30a12 12 0 0 1-12 12h-36l-16 14v-14h-4a12 12 0 0 1-12-12Z" />
      <path className="bl-art__lines" d="M186 54h48M186 68h32" />
      <circle className="bl-art__face bl-art__face--c" cx="320" cy="38" r="14" />
      <circle className="bl-art__face bl-art__face--d" cx="320" cy="92" r="14" />
    </svg>
  );
}

/** One-glance flow as a slim strip of three steps. A real sequence, so it is numbered. */
const FLOW: readonly (readonly [string, string])[] = [
  ["Pick a seat", "fix the service or run the comms"],
  ["Stabilize", "reading is free, moves cost time"],
  ["Fork time", "replay any decision"],
];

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

function EntryCards({ items }: { readonly items: readonly EntryLinkView[] }) {
  return (
    <ul className="bl-entries bl-entries--cards">
      {items.slice(0, 4).map((item) => (
        <li key={item.href + item.label}>
          <a className="bl-entry" href={item.href}>
            <span className="bl-entry__label">{item.label}</span>
            <span className="bl-entry__detail">{item.detail}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function SavedRuns({ view, onExport, local }: { readonly view: LauncherView; readonly onExport: () => void; readonly local: LauncherLocal | undefined }) {
  if (view.resume.length === 0 && view.save === null) {
    return (
      <section className="bl-launch__group" aria-labelledby="launch-history">
        <h2 id="launch-history" className="bl-visually-hidden">
          Saved runs
        </h2>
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
    );
  }
  return (
    <section className="bl-launch__group" aria-labelledby="launch-continue">
      <h2 id="launch-continue" className="bl-visually-hidden">
        Continue on this device
      </h2>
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
        <EntryCards items={view.resume} />
      )}
      {local === undefined ? null : <ManagedRuns local={local} />}
    </section>
  );
}

function OfflineFiles({ view, local }: { readonly view: LauncherView; readonly local: LauncherLocal | undefined }) {
  return (
    <section className="bl-launch__group" aria-labelledby="launch-files">
      <h2 id="launch-files" className="bl-visually-hidden">
        Files and offline
      </h2>
      <div className="bl-launch__offline">
        <Offline view={view} local={local} />
      </div>
      <ul className="bl-entries bl-entries--cards">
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
  );
}

function ListPanel({ label, items, id }: { readonly label: string; readonly items: readonly EntryLinkView[]; readonly id: string }) {
  return (
    <section className="bl-launch__group" aria-labelledby={id}>
      <h2 id={id} className="bl-visually-hidden">
        {label}
      </h2>
      <EntryCards items={items} />
    </section>
  );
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

  const saved = view.resume.length === 0 ? "Saved runs" : `Saved runs · ${String(view.resume.length)}`;
  const tray: TabItem[] = [
    { id: "saved", label: saved, panel: <SavedRuns view={view} onExport={onExport} local={local} /> },
    ...(view.practice.length === 0 ? [] : [{ id: "daily", label: "Daily & practice", panel: <ListPanel label="Practice and Daily" items={view.practice} id="launch-practice" /> }]),
    ...(view.cases.length === 0 ? [] : [{ id: "cases", label: "Contributed cases", panel: <ListPanel label="Contributed cases" items={view.cases} id="launch-cases" /> }]),
    { id: "files", label: "Offline & files", panel: <OfflineFiles view={view} local={local} /> },
  ];

  return (
    <div className="bl-screen bl-launch">
      <section className="bl-launch__incident" aria-labelledby="page-title">
        <div className="bl-launch__hook">
          <p className="bl-meta bl-launch__badge">East checkout incident</p>
          <h1 id="page-title" tabIndex={-1} ref={headingRef} className="bl-entry-title">
            {view.symptom}
          </h1>
          <span className="bl-launch__rule" ref={rule} aria-hidden="true" />
          <p className="bl-launch__premise">{view.premise}</p>
        </div>
        <ol className="bl-flow" aria-label="How a run works">
          {FLOW.map(([title, text], i) => (
            <li key={title} className="bl-flow__step" data-step={i + 1}>
              <span className="bl-flow__n" aria-hidden="true">
                {i + 1}
              </span>
              <span className="bl-flow__text">
                <span className="bl-flow__title">{title}</span>
                <span className="bl-flow__detail">{text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="bl-launch__seats" aria-label="Choose a seat" id="task">
        <ul className="bl-seats">
          {view.seats.map((seat) => (
            <li key={seat.seat}>
              <a className="bl-seat" href={seat.href} data-seat={seat.seat}>
                <span className="bl-seat__art" aria-hidden="true">
                  <SeatArt seat={seat.seat} />
                </span>
                <span className="bl-seat__body">
                  <span className="bl-seat__top">
                    <span className="bl-seat__role">{SEAT_ROLE[seat.seat]}</span>
                    <span className="bl-seat__title">{seat.title}</span>
                  </span>
                  <span className="bl-seat__verb">{seat.verb}</span>
                  <span className="bl-seat__sentence">{seat.sentence}</span>
                  <span className="bl-seat__play">
                    <svg className="bl-seat__play-icon" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
                      <path className="bl-mark__fill" d="M3 1.5v11l9.5-5.5Z" />
                    </svg>
                    Play
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <Tabs label="Runs, practice and files" items={tray} className="bl-launch__tray" />
      <StatusRegion message={status} />
    </div>
  );
}
