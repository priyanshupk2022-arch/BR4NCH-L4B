/**
 * S7 · BYOK Scenario Maker and solvability gate (06a §5 S7, 06b §4).
 * The single destination and what leaves the browser are visible before key entry. The key is
 * read from a masked input once, handed to the caller's direct adapter (which holds it in its
 * memory closure) and the input is cleared; this component never keeps it. This screen performs
 * no network request: Generate is an intent the caller owns. The provider stage and the four
 * local proof rows are separate; a row completes only on reported evidence.
 */
import { useId, useRef, useState } from "react";
import type { Ref } from "react";
import { ArmedPreview, CommitButton, Mark, StateLabel, StatusRegion } from "../primitives.tsx";
import type { MakerStepView, MakerView } from "../view.ts";

export type MakerIntent =
  | { readonly kind: "use-key"; readonly key: string }
  | { readonly kind: "clear-key" }
  | { readonly kind: "generate"; readonly topic: string; readonly model: string }
  | { readonly kind: "cancel" }
  | { readonly kind: "play" }
  | { readonly kind: "built-in" }
  | { readonly kind: "export" };

export interface MakerProps {
  readonly view: MakerView;
  readonly onIntent: (intent: MakerIntent) => void;
  readonly headingRef: Ref<HTMLHeadingElement>;
  readonly status: string;
}

function Step({ step }: { readonly step: MakerStepView }) {
  const state = step.state === "passed" ? "maker-admitted-exact-instance" : step.state === "failed" ? "maker-failed-condition" : step.state === "current" ? "maker-checking-local-stage" : "shell-empty";
  const word = step.state === "passed" ? "Passed" : step.state === "failed" ? "Failed" : step.state === "current" ? "Checking" : "Not started";
  return (
    <li className="maker-step">
      <span className="maker-step__n bl-num">{step.n}</span>
      <div className="maker-step__body">
        <h3>{step.title}</h3>
        <StateLabel state={state} word={word}>
          {step.condition === null ? null : `· ${step.condition}`}
        </StateLabel>
      </div>
    </li>
  );
}

export function Maker({ view, onIntent, headingRef, status }: MakerProps) {
  const ids = useId();
  const keyHeld = view.keyHeld;
  const [keyInput, setKeyInput] = useState("");
  const [topic, setTopic] = useState(view.topic);
  const [model, setModel] = useState(view.destination.model);
  const [armed, setArmed] = useState(false);
  const [authorship, setAuthorship] = useState(false);
  const review = useRef<HTMLButtonElement>(null);

  const capture = () => {
    if (keyInput.trim() === "") return;
    const value = keyInput;
    setKeyInput("");
    setArmed(false);
    onIntent({ kind: "use-key", key: value });
  };
  const clear = () => {
    setArmed(false);
    onIntent({ kind: "clear-key" });
  };
  const busy = view.stage === "generating" || view.stage === "checking";
  const missing = [keyHeld ? null : "a key", topic.trim() === "" ? "a fictional topic" : null].filter((x): x is string => x !== null);

  return (
    <div className="bl-screen maker">
      <section className="maker-destination" aria-labelledby="page-title">
        <h1 id="page-title" tabIndex={-1} ref={headingRef}>
          Scenario Maker
        </h1>
        <p className="maker-disclosure">
          <span className="bl-state">
            <span className="bl-state__mark" style={{ color: "var(--maker-no-key)" }}>
              <Mark kind="key" size={20} />
            </span>
            <span className="bl-state__text">Your browser sends this topic and key directly to {view.destination.provider}.</span>
          </span>
        </p>
        <dl className="maker-facts">
          <dt>Destination</dt>
          <dd className="bl-mono">{view.destination.origin}</dd>
          <dt>Model</dt>
          <dd className="bl-mono">{model}</dd>
          <dt>Request</dt>
          <dd>Your fictional topic and the BranchLab scenario format, nothing else</dd>
          <dt>Allowance</dt>
          <dd>{view.destination.allowance}</dd>
          <dt>Key lifetime</dt>
          <dd>Memory only, until you clear it, leave the Maker or close the page</dd>
        </dl>
        <p className="maker-badge">Direct to provider</p>
      </section>

      <section className="maker-request" id="task" aria-labelledby={`${ids}-request`} tabIndex={-1}>
        <h2 id={`${ids}-request`}>Request</h2>
        <div className="maker-key">
          <label className="bl-label" htmlFor={`${ids}-key`}>
            API key · masked, never saved
          </label>
          <div className="maker-key__row">
            <input
              id={`${ids}-key`}
              className="bl-input"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={keyInput}
              disabled={keyHeld}
              onChange={(event) => setKeyInput(event.target.value)}
            />
            {keyHeld ? (
              <button type="button" className="bl-button bl-button--quiet" onClick={clear}>
                Clear key
              </button>
            ) : (
              <button type="button" className="bl-button bl-button--quiet" onClick={capture}>
                Use key
              </button>
            )}
          </div>
          <p className="bl-reason">{keyHeld ? "Key held in memory for this visit." : "No key held."}</p>
        </div>
        <label className="bl-label">
          Fictional topic
          <textarea
            rows={3}
            value={topic}
            onChange={(event) => {
              setTopic(event.target.value);
              setArmed(false);
            }}
          />
        </label>
        <label className="bl-label">
          Model
          <select
            value={model}
            onChange={(event) => {
              setModel(event.target.value);
              setArmed(false);
            }}
          >
            {view.destination.models.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        {armed ? (
          <ArmedPreview
            title={`request to ${view.destination.origin}`}
            onCancel={() => {
              setArmed(false);
              review.current?.focus();
            }}
            commit={<CommitButton label={`Generate with ${model}`} armKey={`${topic}|${model}|${String(keyHeld)}`} disabled={busy} onCommit={() => {
                  setArmed(false);
                  onIntent({ kind: "generate", topic, model });
                }} />}
          >
            <dl>
              <dt>Destination</dt>
              <dd className="bl-mono">{view.destination.origin}</dd>
              <dt>Model</dt>
              <dd className="bl-mono">{model}</dd>
              <dt>Topic</dt>
              <dd>{topic}</dd>
              <dt>Format</dt>
              <dd>BranchLab scenario format 1</dd>
              <dt>Not sent</dt>
              <dd>Incidents, drafts, notes and saved runs</dd>
            </dl>
          </ArmedPreview>
        ) : (
          <p>
            <button
              type="button"
              ref={review}
              className="bl-button bl-button--quiet"
              disabled={missing.length > 0 || busy}
              aria-describedby={`${ids}-missing`}
              onClick={() => setArmed(true)}
            >
              Review request
            </button>
          </p>
        )}
        <p className="bl-reason" id={`${ids}-missing`}>
          {missing.length > 0 ? `Review needs ${missing.join(" and ")}.` : busy ? "A request is in progress." : "Opening the Maker, typing and choosing a model send nothing."}
        </p>
        {view.stage === "generating" ? (
          <div className="maker-provider">
            <StateLabel state="maker-generating" word={`Generating with ${view.destination.provider}`} />
            <button type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "cancel" })}>
              Cancel
            </button>
          </div>
        ) : null}
        {view.stage === "provider-error" && view.providerError !== null ? (
          <div className="maker-provider">
            <StateLabel state="maker-provider-blocked-or-unreachable" word={view.providerError} />
          </div>
        ) : null}
      </section>

      <section className="maker-local" id="evidence" aria-labelledby={`${ids}-local`} tabIndex={-1}>
        <h2 id={`${ids}-local`}>Checking playability on this device</h2>
        <ol className="maker-steps">
          {view.steps.map((s) => (
            <Step key={s.n} step={s} />
          ))}
        </ol>
        {view.result === null ? null : view.stage === "admitted" ? (
          <div className="maker-result">
            <p>
              <StateLabel state="maker-admitted-exact-instance" word={view.result.statement} />
            </p>
            <p>
              <StateLabel state="maker-private-unranked" word="Private · unranked" />
            </p>
            <button type="button" className="bl-button" onClick={() => onIntent({ kind: "play" })}>
              Play locally
            </button>
            <label className="bl-choice">
              <input type="checkbox" checked={authorship} onChange={(event) => setAuthorship(event.target.checked)} />
              <span>I wrote this fictional topic and release the exported scenario under the MIT notice.</span>
            </label>
            <button type="button" className="bl-button bl-button--quiet" disabled={!authorship} aria-describedby={`${ids}-export`} onClick={() => onIntent({ kind: "export" })}>
              Export scenario
            </button>
            <p className="bl-reason" id={`${ids}-export`}>
              {authorship ? "Exports the exact admitted revision with its notices and reference plays." : "Confirm authorship to export."}
            </p>
          </div>
        ) : (
          <div className="maker-result">
            <p>
              <StateLabel state={view.stage === "inconclusive" ? "maker-budget-inconclusive" : "maker-failed-condition"} word={view.result.statement} />
            </p>
            <p>Edit the topic and generate again, or play a built-in case.</p>
          </div>
        )}
        <p>
          <button type="button" className="bl-button bl-button--quiet" onClick={() => onIntent({ kind: "built-in" })}>
            Play a built-in seed
          </button>
        </p>
        <StatusRegion message={status} />
      </section>
    </div>
  );
}
