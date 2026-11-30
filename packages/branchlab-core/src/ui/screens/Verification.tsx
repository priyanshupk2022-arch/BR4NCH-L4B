/**
 * S4 · Post-incident root-cause and accountability verification (06a §5 S4, 06b §4).
 * One evidence note for the next operator: path, trigger, mechanism, certainty, dated
 * citations and a discriminating next check. Submit diagnosis (0s) and Finish are separate
 * inputs. An honest Unknown with a next check is a first-class answer. Composed from the shared
 * `verification/Diagnosis` and `verification/Accountability` parts that both seats use.
 */
import type { ReactNode, Ref } from "react";
import { RunHeader, SkipLinks, StatusRegion } from "../primitives.tsx";
import { DiagnosisNote } from "../verification/Diagnosis.tsx";
import { FinishControl, OpenWorkList } from "../verification/Accountability.tsx";
import type { NoteDraft, VerificationView } from "../view.ts";

export type VerificationIntent =
  | { readonly kind: "submit"; readonly note: NoteDraft }
  | { readonly kind: "get-observation"; readonly command: string }
  | { readonly kind: "finish"; readonly intent?: string }
  | { readonly kind: "export-replay" }
  | { readonly kind: "back" };

export interface VerificationProps {
  readonly view: VerificationView;
  readonly onIntent: (intent: VerificationIntent) => void;
  readonly headingRef: Ref<HTMLHeadingElement>;
  readonly status: string;
  /** Why commits are held now, or null. */
  readonly held?: string | null;
  /** Head identity the note is reviewed against. Defaults to the header's save head. */
  readonly head?: string;
  /** Replaces the plain header on a wired seat (HUD with durability notice). */
  readonly hud?: ReactNode;
  /** Label of the way back to the seat workspace, when S4 is opened from one. */
  readonly backLabel?: string;
}

export function Verification({ view, onIntent, headingRef, status, held = null, head, hud, backLabel }: VerificationProps) {
  const live = view.live;
  const reviewHead = head ?? view.header.save.head;
  return (
    <div className="bl-screen verify">
      <SkipLinks
        links={[
          { href: "#task", label: "Skip to incident note" },
          { href: "#evidence", label: "Skip to evidence" },
        ]}
      />
      {hud ?? <RunHeader header={view.header} onExport={() => onIntent({ kind: "export-replay" })} />}
      <div className="verify-grid">
        <DiagnosisNote
          view={view}
          head={reviewHead}
          held={held ?? (live?.ended === true ? "Incident time has ended for this branch" : null)}
          onSubmit={(note) => onIntent({ kind: "submit", note })}
          onObservation={(command) => onIntent({ kind: "get-observation", command })}
          lead={
            <>
              <h1 id="page-title" tabIndex={-1} ref={headingRef}>
                {view.outcome}
              </h1>
              <p className="verify-physical">{view.physical}</p>
              <OpenWorkList work={view.openWork} />
              {backLabel === undefined ? null : (
                <p>
                  <button type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "back" })}>
                    {backLabel}
                  </button>
                </p>
              )}
            </>
          }
          tail={
            <>
              {live === undefined ? (
                <p className="verify-finish">
                  <button type="button" className="bl-button" onClick={() => onIntent({ kind: "finish" })}>
                    Finish and open the postmortem
                  </button>
                </p>
              ) : live.ended ? null : (
                <FinishControl
                  finishes={live.finishes}
                  head={reviewHead}
                  tick={view.header.clock.tick}
                  held={held}
                  openCount={view.openWork.length}
                  onFinish={(intent) => onIntent({ kind: "finish", intent })}
                />
              )}
              <StatusRegion message={status} />
            </>
          }
        />
      </div>
    </div>
  );
}
