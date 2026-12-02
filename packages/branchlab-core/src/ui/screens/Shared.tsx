/**
 * S6 · Shared fork landing and retired-edition reader (06a §5 S6, 06b §4).
 * Phone order: sender's boundary summary → pending work and due → one primary action for the
 * actual state → chronology → sealed comparison → both local seat exits. A missing or
 * retired runner never invents results; it offers import and a clearly fresh start.
 */
import { useId, useState } from "react";
import type { Ref } from "react";
import { clock } from "../format.ts";
import { RuledList, RuledRow, StateLabel, StatusRegion } from "../primitives.tsx";
import type { SharedView } from "../view.ts";

export type SharedIntent =
  | { readonly kind: "play-copy" }
  | { readonly kind: "import" }
  | { readonly kind: "fresh-start" }
  | { readonly kind: "reveal" }
  | { readonly kind: "retry" };

export interface SharedProps {
  readonly view: SharedView;
  readonly onIntent: (intent: SharedIntent) => void;
  readonly headingRef: Ref<HTMLHeadingElement>;
  readonly status: string;
  readonly seatLinks: readonly { readonly href: string; readonly label: string }[];
}

export function Shared({ view, onIntent, headingRef, status, seatLinks }: SharedProps) {
  const ids = useId();
  const [revealing, setRevealing] = useState(false);
  return (
    <div className="bl-screen shared" data-state={view.state}>
      {view.state === "retired" ? (
        <p className="shared-banner">
          <StateLabel state="branch-retired-edition" word="Read-only postmortem · edition retired">
            · {view.reason ?? "the exact runner is not available"}
          </StateLabel>
        </p>
      ) : view.state === "expired-summary" ? (
        <p className="shared-banner">
          <StateLabel state="save-missing-or-expired" word="Link missing or expired">
            · {view.reason ?? "the hosted record is no longer available"}
          </StateLabel>
        </p>
      ) : view.state === "loading" ? (
        <p className="shared-banner">
          <StateLabel state="save-pending" word="Reading summary · checking share">
            · import and both local seats stay available
          </StateLabel>
        </p>
      ) : view.state === "service-unavailable" ? (
        <p className="shared-banner">
          <StateLabel state="save-service-unavailable" word={view.reason ?? "Share service unavailable"}>
            · the summary above came with the link
          </StateLabel>
        </p>
      ) : null}
      <section className="shared-summary" id="task" aria-labelledby="page-title" tabIndex={-1}>
        <p className="bl-meta">
          <StateLabel state="branch-read-only-summary" word="Sender’s summary">
            · {view.provenance}
          </StateLabel>
        </p>
        <h1 id="page-title" tabIndex={-1} ref={headingRef}>
          {view.heading}
        </h1>
        <p className="shared-identity">
          {view.seatTitle} · Seed <span className="bl-num">{view.seed}</span> · {view.edition}
          {view.expiresOn === null ? "" : ` · hosted record expires ${view.expiresOn}`}
        </p>
        <ul className="shared-known">
          {view.known.map((k) => (
            <li key={k}>{k}</li>
          ))}
        </ul>
      </section>

      <section className="shared-pending" aria-labelledby={`${ids}-pending`}>
        <h2 id={`${ids}-pending`}>Pending work at this boundary</h2>
        {view.pending.length === 0 ? (
          <p>No pending work recorded.</p>
        ) : (
          <ul className="shared-duties">
            {view.pending.map((d) => (
              <li key={d.id}>
                <StateLabel state={d.owner === null ? "people-unassigned" : "people-due-later"} word={d.what}>
                  · {d.owner ?? "Unassigned"} · next contact {d.contactTick === null ? "Unscheduled" : clock(d.contactTick)}
                </StateLabel>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="shared-action" aria-label="What you can do with this copy">
        {view.state === "verified" ? (
          <>
            <p>
              <StateLabel state="branch-ready-to-play" word="Verified">
                · exact edition, prefix and boundary replayed on this device
              </StateLabel>
            </p>
            <button type="button" className="bl-button shared-primary" onClick={() => onIntent({ kind: "play-copy" })}>
              {view.kind === "return" ? "Attach the returned fork" : "Play a copy"}
            </button>
            <p className="bl-meta">
              {view.kind === "return"
                ? "The return joins your original at the shared boundary once. Importing it again selects the same branch."
                : "Your copy gets its own branch. The sender’s original is never changed."}
            </p>
          </>
        ) : view.state === "expired-summary" || view.state === "loading" || view.state === "service-unavailable" ? (
          <>
            <button type="button" className="bl-button shared-primary" onClick={() => onIntent({ kind: "import" })}>
              Import replay
            </button>
            {view.state === "service-unavailable" ? (
              <button type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "retry" })}>
                Retry reading the hosted record
              </button>
            ) : null}
            <p className="bl-meta">The summary above came with the link. Play needs the shared record or the replay file.</p>
          </>
        ) : (
          <>
            <button type="button" className="bl-button shared-primary" onClick={() => onIntent({ kind: "import" })}>
              Import matching file or edition
            </button>
            <button type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "fresh-start" })}>
              Play on latest version (fresh start) · {view.seatTitle} · 0:00
            </button>
          </>
        )}
      </section>

      {view.chronology.length === 0 ? null : (
        <section className="shared-chronology" id="timeline" aria-labelledby={`${ids}-chronology`}>
          <h2 id={`${ids}-chronology`}>Decisions in this copy</h2>
          <RuledList label="Shared decisions">
            {view.chronology.map((c) => (
              <RuledRow key={`${String(c.tick)}-${c.label}`} tick={c.tick}>
                {c.label}
              </RuledRow>
            ))}
          </RuledList>
        </section>
      )}

      {view.sealed ? (
        <section className="shared-sealed" aria-labelledby={`${ids}-sealed`}>
          <h2 id={`${ids}-sealed`}>Sealed comparison</h2>
          <p>
            <StateLabel state="branch-sealed" word="Comparison sealed">
              · the sender included a later future
            </StateLabel>
          </p>
          {revealing ? (
            <div className="bl-armed">
              <p>Revealing shows events after this boundary. A standard Daily attempt on this start becomes practice, and that is recorded before anything is shown.</p>
              <div className="bl-armed__actions">
                <button type="button" className="bl-commit" onClick={() => onIntent({ kind: "reveal" })}>
                  <span className="bl-commit__plate">Reveal comparison</span>
                </button>
                <button type="button" className="bl-button bl-button--quiet" onClick={() => setRevealing(false)}>
                  Keep sealed
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="bl-button bl-button--quiet" onClick={() => setRevealing(true)}>
              Review what revealing changes
            </button>
          )}
        </section>
      ) : null}

      <nav className="shared-exits" aria-label="Local seats">
        <h2>Play locally instead</h2>
        <ul className="bl-entries">
          {seatLinks.map((l) => (
            <li key={l.href}>
              <a className="bl-entry" href={l.href}>
                <span className="bl-entry__label">{l.label}</span>
                <span className="bl-entry__detail">Fresh start at 0:00</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <StatusRegion message={status} />
    </div>
  );
}
