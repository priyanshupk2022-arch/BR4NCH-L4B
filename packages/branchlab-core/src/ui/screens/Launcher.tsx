/**
 * S1 · Zero-friction landing and connected-incident launcher (06a §5 S1, 06b §5).
 * Order: incident → two seat links → continue → practice/cases → files/offline/Maker.
 * Five top-level groups at most, one visible measure, no modal, login, tutorial or key.
 */
import { useEffect, useRef } from "react";
import type { Ref } from "react";
import { ENTRY_RULE, playOnce, settleMark } from "../motion.ts";
import { SaveStatus, StateLabel, StatusRegion } from "../primitives.tsx";
import type { EntryLinkView, LauncherView } from "../view.ts";

export interface LauncherProps {
  readonly view: LauncherView;
  readonly headingRef: Ref<HTMLHeadingElement>;
  readonly status: string;
  readonly onExport: () => void;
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

export function Launcher({ view, headingRef, status, onExport }: LauncherProps) {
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
          <p>
            {view.offline.state === "ready" ? (
              <StateLabel state="save-offline-ready" word="Ready offline">
                · {view.offline.edition}
              </StateLabel>
            ) : (
              <StateLabel state="save-offline-preparing" word="Preparing offline edition" />
            )}
          </p>
          <ul className="bl-entries">
            {view.files.map((item) => (
              <li key={item.href + item.label}>
                <a className="bl-entry" href={item.href}>
                  <span className="bl-entry__label">{item.label}</span>
                  <span className="bl-entry__detail">{item.detail}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <StatusRegion message={status} />
    </div>
  );
}
