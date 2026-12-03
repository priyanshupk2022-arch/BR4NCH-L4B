/**
 * S5 Daily community comparison (06a S5 "Practice and Daily", 03 §5, AC-33/34). Local results
 * come first. Submission previews the exact structured replay and cohort and needs a separate
 * confirm; nothing is uploaded before it. Aggregates only; a disconnect removes stale numbers
 * and keeps the local comparison exits.
 */
import { useId } from "react";
import { ArmedPreview, CommitButton, StateLabel } from "../primitives.tsx";

export type CommunityView =
  | { readonly kind: "not-daily" }
  | { readonly kind: "unconfigured" }
  | { readonly kind: "ineligible"; readonly reason: string }
  | { readonly kind: "ready"; readonly canRead: boolean }
  | { readonly kind: "armed"; readonly cohort: readonly string[]; readonly replay: string; readonly bytes: number }
  | { readonly kind: "verifying" }
  | { readonly kind: "result"; readonly receipt: string | null; readonly heading: string; readonly lines: readonly string[]; readonly sufficient: boolean }
  | { readonly kind: "unavailable"; readonly label: string; readonly retry: boolean }
  | { readonly kind: "limited"; readonly until: string }
  | { readonly kind: "rejected"; readonly reason: string };

export interface CommunityProps {
  readonly view: CommunityView;
  /** Build the exact submission preview on this device (no network). */
  readonly onPreview: () => void;
  readonly onCancel: () => void;
  readonly onSubmit: () => void;
  /** Read aggregates only, without submitting. */
  readonly onRead: () => void;
  readonly onRetry: () => void;
  readonly hasSibling: boolean;
}

function LocalExits({ hasSibling }: { readonly hasSibling: boolean }) {
  return (
    <p>
      <a href={hasSibling ? "#evidence" : "#timeline"}>{hasSibling ? "Compare my branches" : "Make a comparison branch"}</a>
    </p>
  );
}

export function Community({ view, onPreview, onCancel, onSubmit, onRead, onRetry, hasSibling }: CommunityProps) {
  const ids = useId();
  if (view.kind === "not-daily") return null;
  const body = (() => {
    switch (view.kind) {
      case "unconfigured":
        return (
          <p>
            <StateLabel state="practice-community-unavailable" word="Community comparison unconfigured">
              · this edition compares your own branches only
            </StateLabel>
          </p>
        );
      case "ineligible":
        return (
          <p>
            <StateLabel state="practice-ineligible" word="Not eligible for the community comparison">
              · {view.reason}
            </StateLabel>
          </p>
        );
      case "ready":
        return (
          <p>
            <button type="button" className="bl-button bl-button--quiet" onClick={onPreview}>
              Preview anonymous submission
            </button>{" "}
            {view.canRead ? (
              <button type="button" className="bl-button bl-button--quiet" onClick={onRead}>
                Show community comparison
              </button>
            ) : null}
          </p>
        );
      case "armed":
        return (
          <ArmedPreview
            title="anonymous verified submission"
            onCancel={onCancel}
            commit={<CommitButton label="Submit for verification" armKey={view.replay} onCommit={onSubmit} />}
          >
            <p>
              <StateLabel state="practice-submission-preview" word="Exactly this leaves the device" />
            </p>
            <dl>
              <dt>Cohort</dt>
              <dd className="bl-mono pm-community__cohort">{view.cohort.join(" · ")}</dd>
              <dt>Size</dt>
              <dd className="bl-num">{view.bytes.toLocaleString("en-US")} bytes</dd>
            </dl>
            <pre className="bl-mono pm-community__replay" tabIndex={0} aria-label="Structured replay to submit">{view.replay}</pre>
            <p className="bl-meta">The service replays these decisions from 0:00 and keeps only the recomputed measures. Your raw log is discarded. No sign-in.</p>
          </ArmedPreview>
        );
      case "verifying":
        return (
          <p>
            <StateLabel state="practice-verifying" word="Checking community comparison">
              · replaying your decisions on the service
            </StateLabel>
          </p>
        );
      case "result":
        return (
          <>
            {view.receipt === null ? null : (
              <p>
                <StateLabel state="practice-verified" word="Verified attempt">
                  · {view.receipt}
                </StateLabel>
              </p>
            )}
            <p>
              <StateLabel state={view.sufficient ? "practice-comparable" : "practice-insufficient-metric-sample"} word={view.heading} />
            </p>
            <ul className="bl-list">
              {view.lines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </>
        );
      case "unavailable":
        return (
          <p>
            <StateLabel state="practice-community-unavailable" word={view.label}>
              · your local results stay as shown
            </StateLabel>{" "}
            {view.retry ? (
              <button type="button" className="bl-button bl-button--quiet" onClick={onRetry}>
                Retry
              </button>
            ) : null}
          </p>
        );
      case "limited":
        return (
          <p>
            <StateLabel state="save-limit-reached" word="Limit reached">
              · next attempt after {view.until}
            </StateLabel>
          </p>
        );
      case "rejected":
        return (
          <p>
            <StateLabel state="practice-ineligible" word="Not counted">
              · {view.reason}
            </StateLabel>
          </p>
        );
    }
  })();
  return (
    <section className="pm-community" aria-labelledby={`${ids}-community`}>
      <h2 id={`${ids}-community`}>Daily community comparison</h2>
      {body}
      <LocalExits hasSibling={hasSibling} />
    </section>
  );
}
