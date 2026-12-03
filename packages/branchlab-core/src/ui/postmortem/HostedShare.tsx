/**
 * S5 hosted share (06a S5 "Share and export", 03 §4). Publishing is separate from the local link
 * and file: it needs a configured share service, an explicit review that shows the expiry and
 * exactly what leaves the device, and a second confirm. Failures keep the file exit visible.
 */
import { ArmedPreview, CommitButton, StateLabel } from "../primitives.tsx";

export type HostedShareView =
  | { readonly kind: "unconfigured" }
  | { readonly kind: "ready" }
  | { readonly kind: "armed"; readonly what: string; readonly fields: readonly string[]; readonly expiresOn: string; readonly bytes: number }
  | { readonly kind: "pending" }
  | { readonly kind: "published"; readonly href: string; readonly expiresOn: string; readonly replayed: boolean }
  | { readonly kind: "unavailable"; readonly label: string; readonly retry: boolean }
  | { readonly kind: "limited"; readonly until: string }
  | { readonly kind: "refused"; readonly reason: string };

export interface HostedShareProps {
  readonly view: HostedShareView;
  /** Build the preview of exactly what would be published (no network). */
  readonly onReview: () => void;
  readonly onCancel: () => void;
  readonly onPublish: () => void;
  readonly onRetry: () => void;
  readonly onExportFile: () => void;
}

export function HostedShare({ view, onReview, onCancel, onPublish, onRetry, onExportFile }: HostedShareProps) {
  const fileExit = (
    <button type="button" className="bl-button bl-button--quiet" onClick={onExportFile}>
      Export the replay file instead
    </button>
  );
  switch (view.kind) {
    case "unconfigured":
      return (
        <p className="pm-hosted">
          <StateLabel state="save-service-unconfigured" word="Hosted sharing unconfigured">
            · this edition shares by inline link or replay file only
          </StateLabel>
        </p>
      );
    case "ready":
      return (
        <p className="pm-hosted">
          <button type="button" className="bl-button bl-button--quiet" onClick={onReview}>
            Review hosted link
          </button>
        </p>
      );
    case "armed":
      return (
        <div className="pm-hosted">
          <ArmedPreview
            title="hosted link"
            onCancel={onCancel}
            commit={<CommitButton label="Publish hosted link" armKey={`${view.what}|${String(view.bytes)}`} onCommit={onPublish} />}
          >
            <dl>
              <dt>Shares</dt>
              <dd>{view.what}</dd>
              <dt>Leaves this device</dt>
              <dd>
                <ul className="bl-list">
                  {view.fields.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </dd>
              <dt>Size</dt>
              <dd className="bl-num">{view.bytes.toLocaleString("en-US")} bytes</dd>
              <dt>Expires</dt>
              <dd>{view.expiresOn} · 30 days after publishing</dd>
              <dt>Never sent</dt>
              <dd>Private notes, unsent drafts, keys and later decisions</dd>
            </dl>
            <p className="bl-meta">Anyone with this link can forward it.</p>
          </ArmedPreview>
        </div>
      );
    case "pending":
      return (
        <p className="pm-hosted">
          <StateLabel state="save-pending" word="Publishing hosted link">
            · the replay file stays available
          </StateLabel>{" "}
          {fileExit}
        </p>
      );
    case "published":
      return (
        <p className="pm-hosted">
          <StateLabel state="save-published-with-expiry" word={view.replayed ? "Published · same link as before" : "Published"}>
            · expires {view.expiresOn} · <a href={view.href}>Open the hosted link</a>
          </StateLabel>
        </p>
      );
    case "unavailable":
      return (
        <div className="pm-hosted">
          <p>
            <StateLabel state="save-service-unavailable" word={view.label}>
              · nothing was published
            </StateLabel>
          </p>
          <p>
            {fileExit}{" "}
            {view.retry ? (
              <button type="button" className="bl-button bl-button--quiet" onClick={onRetry}>
                Retry publishing
              </button>
            ) : null}
          </p>
        </div>
      );
    case "limited":
      return (
        <div className="pm-hosted">
          <p>
            <StateLabel state="save-limit-reached" word="Limit reached">
              · next attempt after {view.until}
            </StateLabel>
          </p>
          <p>{fileExit}</p>
        </div>
      );
    case "refused":
      return (
        <div className="pm-hosted">
          <p>
            <StateLabel state="save-file-ready" word="Use the replay file">
              · {view.reason}
            </StateLabel>
          </p>
          <p>{fileExit}</p>
        </div>
      );
  }
}
