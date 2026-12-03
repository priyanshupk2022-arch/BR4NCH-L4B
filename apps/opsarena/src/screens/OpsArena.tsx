/**
 * S2 · OpsArena interactive war room (06a §5 S2, 06b §§3–5). Consumes only `OpsView`.
 * Reading order: HUD → paired alert → task (target, chips or changes, terminal, receipts,
 * finish) → current samples and path → room. Reading, typing and inspecting cost 0s; only a paid
 * probe, an applied change, an explicit wait or a confirmed finish reaches `onIntent`.
 */
import { ArmedPreview, CommitButton, IncidentHUD, RoleLabel, SkipLinks, StateLabel, StatusRegion, clock, costText } from "@branchlab/core/ui";
import type { CommandView, OpsView, Severity } from "@branchlab/core/ui";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";
import { Receipts, Room } from "../ops/IncidentFeed.tsx";
import { ChangeChain, MitigationDeck, Review } from "../ops/Mitigations.tsx";
import { Telemetry } from "../ops/Telemetry.tsx";
import { CommandCatalogue, ProbeChips, Terminal } from "../ops/Terminal.tsx";
import { Topology } from "../ops/Topology.tsx";

export type FinishIntent = "close" | "handoff" | "unresolved";

export type OpsIntent =
  | { readonly kind: "probe"; readonly command: string }
  | { readonly kind: "apply"; readonly command: string }
  | { readonly kind: "wait"; readonly ticks: number }
  | { readonly kind: "read"; readonly ref: readonly [number, number, number, number] }
  | { readonly kind: "finish"; readonly intent: FinishIntent }
  | { readonly kind: "export-replay" };

export interface OpsArenaScreenProps {
  readonly view: OpsView;
  readonly onIntent: (intent: OpsIntent) => void;
  readonly headingRef: Ref<HTMLHeadingElement>;
  readonly status: string;
  /** Why commits are held right now (projection refreshing, busy interval), or null. */
  readonly held?: string | null;
  /** Head identity the view was built from; a different head disarms every review. */
  readonly head?: string;
  /** Persistent durability notice rendered under the HUD. */
  readonly notice?: ReactNode;
  readonly feed?: "ready" | "refreshing" | "preparing";
  /** Branches of the run, export and fork controls, shown under the room. */
  readonly history?: ReactNode;
  /** S4 incident note (shared verification part), shown before the finish review. */
  readonly verify?: ReactNode;
}

interface Staged {
  readonly command: string;
  readonly origin: "deck" | "terminal";
  readonly head: string;
}

const FINISH: readonly (readonly [FinishIntent, string])[] = [
  ["close", "Close the incident"],
  ["handoff", "Hand off with open work"],
  ["unresolved", "End unresolved"],
];

const HEALTH_WORD: Readonly<Record<Severity, string>> = { nominal: "Healthy", degraded: "Degraded", critical: "Critical" };
const HEALTH_LIT: Readonly<Record<Severity, number>> = { nominal: 3, degraded: 2, critical: 1 };

/** Segmented meter: lit segments are drawn, the rest stay as empty slots. Decorative beside its words. */
function Segments({ lit, of, tone }: { readonly lit: number; readonly of: number; readonly tone: string }) {
  return (
    <span className="ops-gauge__segments" data-tone={tone} aria-hidden="true">
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className={i < lit ? "ops-gauge__seg ops-gauge__seg--lit" : "ops-gauge__seg"} />
      ))}
    </span>
  );
}

/**
 * Live game meters read straight from the engine projection: incident clock against the scenario
 * horizon, service health from the measured harm severity, and recovery proof from the accepted
 * change's qualifying windows. Every meter states its value in words; the bars repeat it.
 */
function Gauges({ view }: { readonly view: OpsView }) {
  const c = view.header.clock;
  const horizon = Math.max(1, c.horizon);
  const used = Math.min(1, Math.max(0, c.tick / horizon));
  const urgency = used >= 0.75 ? "critical" : used >= 0.5 ? "degraded" : "nominal";
  const severity = view.alert.harm.severity;
  const change = view.change;
  const passed = change === null ? 0 : change.windows.filter((w) => w.pass).length;
  return (
    <ul className="ops-gauges" aria-label="Live meters">
      <li className="ops-gauge" data-tone={urgency}>
        <span className="ops-gauge__label">Incident clock</span>
        <span className="ops-gauge__value bl-num">
          {clock(c.tick)} of {clock(c.horizon)}
        </span>
        <span className="ops-gauge__track" role="meter" aria-label="Incident clock" aria-valuemin={0} aria-valuemax={c.horizon} aria-valuenow={Math.min(c.tick, c.horizon)} aria-valuetext={`${clock(c.tick)} of ${clock(c.horizon)}`}>
          <span className="ops-gauge__fill" style={{ transform: `scaleX(${String(used)})` }} />
        </span>
      </li>
      <li className="ops-gauge" data-tone={severity}>
        <span className="ops-gauge__label">Service health</span>
        <span className="ops-gauge__value">{HEALTH_WORD[severity]}</span>
        <span className="ops-gauge__track ops-gauge__track--segments" role="meter" aria-label="Service health" aria-valuemin={0} aria-valuemax={3} aria-valuenow={HEALTH_LIT[severity]} aria-valuetext={HEALTH_WORD[severity]}>
          <Segments lit={HEALTH_LIT[severity]} of={3} tone={severity} />
        </span>
      </li>
      <li className="ops-gauge" data-tone={change === null ? "idle" : passed >= change.required ? "nominal" : "proof"}>
        <span className="ops-gauge__label">Recovery proof</span>
        {change === null ? (
          <>
            <span className="ops-gauge__value">No change applied yet</span>
            <span className="ops-gauge__track ops-gauge__track--segments" aria-hidden="true">
              <Segments lit={0} of={2} tone="idle" />
            </span>
          </>
        ) : (
          <>
            <span className="ops-gauge__value bl-num">
              {passed}/{change.required} windows
            </span>
            <span className="ops-gauge__track ops-gauge__track--segments" role="meter" aria-label="Recovery proof" aria-valuemin={0} aria-valuemax={change.required} aria-valuenow={Math.min(passed, change.required)} aria-valuetext={`${String(passed)} of ${String(change.required)} qualifying windows`}>
              <Segments lit={Math.min(passed, change.required)} of={Math.max(1, change.required)} tone={passed >= change.required ? "nominal" : "proof"} />
            </span>
          </>
        )}
      </li>
    </ul>
  );
}

function AlertPair({ view, headingRef }: { readonly view: OpsView; readonly headingRef: Ref<HTMLHeadingElement> }) {
  const { harm, endpoint } = view.alert;
  return (
    <section className="ops-alert" aria-labelledby="page-title" id="evidence-alert" data-severity={harm.severity}>
      <h1 id="page-title" tabIndex={-1} ref={headingRef} className="ops-alert__title">
        {view.target.name} paged
      </h1>
      <div className="ops-alert__cells">
        <div className="ops-alert__cell">
          <h2 className="ops-alert__scope">{harm.heading}</h2>
          <p className="ops-alert__statement">
            <RoleLabel role={harm.severity} word={harm.statement} size={20} />
          </p>
          <p className="bl-meta">{view.alert.sample}</p>
        </div>
        <div className="ops-alert__cell">
          <h2 className="ops-alert__scope">{endpoint.heading}</h2>
          <p className="ops-alert__statement ops-alert__statement--brief">
            <RoleLabel role={endpoint.severity} word={endpoint.statement} size={20} />
          </p>
          <p className="bl-meta">{endpoint.scope}</p>
        </div>
      </div>
      <p className="ops-alert__lead">
        <StateLabel state={view.lead.kind === "report" ? "time-reported-alert" : "time-measured-alert"} word={view.lead.speaker}>
          · {view.lead.role} · {clock(view.lead.tick)} · {view.lead.text}
        </StateLabel>
      </p>
      <p className="ops-alert__objective">{view.hook}</p>
      <Gauges view={view} />
    </section>
  );
}

function FinishReview({ view, head, held, onFinish }: { readonly view: OpsView; readonly head: string; readonly held: string | null; readonly onFinish: (intent: FinishIntent) => void }) {
  const ids = useId();
  const [intent, setIntent] = useState<FinishIntent>("close");
  const [armedAt, setArmedAt] = useState<string | null>(null);
  const reviewRef = useRef<HTMLButtonElement>(null);
  const armKey = `${head}:${intent}`;
  const armed = armedAt === armKey;
  if (view.header.clock.mode === "ended" && view.verdict !== null) return null;
  const change = view.change;
  const proof = change === null ? "No change accepted on this branch." : `${String(change.windows.filter((w) => w.pass).length)} of ${String(change.required)} qualifying windows after ${change.command}.`;
  return (
    <section className="ops-finish" aria-labelledby={`${ids}-finish`}>
      <h2 id={`${ids}-finish`}>Finish</h2>
      <fieldset className="ops-finish__intents">
        <legend>How this run ends</legend>
        {FINISH.map(([key, label]) => (
          <label key={key} className="bl-choice">
            <input
              type="radio"
              name={`${ids}-intent`}
              value={key}
              checked={intent === key}
              onChange={() => {
                setIntent(key);
                setArmedAt(null);
              }}
            />{" "}
            {label}
          </label>
        ))}
      </fieldset>
      {armed ? (
        <ArmedPreview
          title={`Finish · ${FINISH.find(([k]) => k === intent)?.[1] ?? intent}`}
          onCancel={() => {
            setArmedAt(null);
            reviewRef.current?.focus();
          }}
          commit={<CommitButton label={`Finish run · ${FINISH.find(([k]) => k === intent)?.[1] ?? intent}`} armKey={armKey} onCommit={() => onFinish(intent)} disabled={held !== null} sfx={intent === "close" ? "victory" : "click"} />}
        >
          <p>Finishing ends incident time at {clock(view.header.clock.tick)}. Ending a run alone cannot certify recovery.</p>
          <p>Current proof · {proof}</p>
          {view.verdict === null && view.measures.length === 0 ? <p>No current sample has been read on this branch.</p> : null}
        </ArmedPreview>
      ) : (
        <button type="button" className="bl-button bl-button--quiet" ref={reviewRef} onClick={() => setArmedAt(armKey)}>
          Review and finish
        </button>
      )}
    </section>
  );
}

function Verdict({ view, ids }: { readonly view: OpsView; readonly ids: string }) {
  if (view.verdict === null) return null;
  const v = view.verdict;
  return (
    <section className="ops-verdict" aria-labelledby={`${ids}-verdict`} data-outcome={v.state === "restored" ? "restored" : "not-restored"}>
      <h2 id={`${ids}-verdict`}>{v.statement}</h2>
      {v.state === "restored" ? (
        <StateLabel state="grade-restored-with-ttr" word="Restored">
          · time to restore {v.ttrTicks === null ? "— Unknown" : clock(v.ttrTicks)}
        </StateLabel>
      ) : (
        <StateLabel state="grade-not-restored" word="Not restored">
          · no time to restore
        </StateLabel>
      )}
      {v.open.length === 0 ? (
        <p>
          <StateLabel state="shell-empty" word="No open duty for this seat." />
        </p>
      ) : (
        <ul className="ops-open">
          {v.open.map((d) => (
            <li key={d.id}>
              <StateLabel state={d.owner === null ? "people-unassigned" : "time-handoff"} word={d.what}>
                · {d.owner ?? "Unassigned"} · {d.check ?? "no check named"} · next contact {d.contactTick === null ? "Unscheduled" : clock(d.contactTick)}
              </StateLabel>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function OpsArenaScreen({ view, onIntent, headingRef, status, held = null, head: headProp, notice, feed = "ready", history, verify }: OpsArenaScreenProps) {
  const ids = useId();
  const [deck, setDeck] = useState<"investigate" | "change">("investigate");
  const [stagedRaw, setStagedRaw] = useState<Staged | null>(null);
  const [input, setInput] = useState("");
  const terminalRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const stageButtons = useRef(new Map<string, HTMLButtonElement | null>());
  const lastFocus = useRef<{ readonly id: string | null; readonly name: string | null; readonly command: string | null } | null>(null);
  const restoreTo = useRef<Staged | null>(null);

  const head = headProp ?? view.header.save.head;
  // A new accepted head invalidates any armed preview synchronously (06b §4 arm → confirm).
  const staged = stagedRaw !== null && stagedRaw.head === head ? stagedRaw : null;
  const stage = (command: string, origin: Staged["origin"]) => setStagedRaw({ command, origin, head });
  const stagedMitigation = staged === null ? undefined : view.mitigations.find((m) => m.command === staged.command);

  const focusOrigin = (s: Staged | null) => {
    if (s === null) return;
    if (s.origin === "terminal") terminalRef.current?.focus();
    else stageButtons.current.get(s.command)?.focus();
  };
  const cancelStage = () => {
    const prior = staged;
    setStagedRaw(null);
    focusOrigin(prior);
  };

  // Preserve focus across interrupts: when the focused control left the DOM in an update, return
  // to the same control by identity, else to the origin of an applied change, else the terminal.
  useLayoutEffect(() => {
    const active = document.activeElement;
    if (active !== null && active !== document.body && rootRef.current?.contains(active) === true) return;
    if (active !== null && active !== document.body) return;
    const pending = restoreTo.current;
    restoreTo.current = null;
    if (pending !== null) {
      if (pending.origin === "deck" && stageButtons.current.get(pending.command)?.isConnected === true) {
        stageButtons.current.get(pending.command)?.focus();
        return;
      }
      terminalRef.current?.focus();
      return;
    }
    const last = lastFocus.current;
    if (last === null || rootRef.current === null) return;
    const byId = last.id === null ? null : rootRef.current.querySelector<HTMLElement>(`#${CSS.escape(last.id)}`);
    const byName = last.name === null ? null : rootRef.current.querySelector<HTMLElement>(`[aria-label="${CSS.escape(last.name)}"]`);
    const byCommand = last.command === null ? null : stageButtons.current.get(last.command) ?? null;
    const target = byId ?? byName ?? byCommand ?? rootRef.current.querySelector<HTMLElement>('[role="toolbar"] button[tabindex="0"]') ?? terminalRef.current;
    target?.focus();
  }, [view]);

  useEffect(() => {
    if (staged === null && stagedRaw !== null && stagedRaw.head !== head) setStagedRaw(null);
  }, [head, staged, stagedRaw]);

  const probe = (c: CommandView) => onIntent({ kind: "probe", command: c.text });
  const apply = (command: string) => {
    restoreTo.current = staged;
    onIntent({ kind: "apply", command });
  };
  const firstChip = view.chips[0];
  const nextSample = firstChip === undefined || view.header.clock.mode !== "holding" ? null : { label: `Acquire next sample · ${firstChip.text}`, from: view.header.clock.tick, to: view.header.clock.tick + firstChip.costTicks };
  const busy = view.header.clock.mode === "compulsory-busy" ? `Busy · ${view.header.clock.busyLabel ?? "acquisition"} until ${view.header.clock.busyUntil === null ? "—" : clock(view.header.clock.busyUntil)}` : null;
  const ended = view.header.clock.mode === "ended" ? "Incident time has ended for this branch" : null;
  const holding = held ?? busy ?? ended;
  return (
    <div
      className="bl-screen ops"
      ref={rootRef}
      onFocusCapture={(event) => {
        const el: EventTarget = event.target;
        if (!(el instanceof HTMLElement)) return;
        const command = [...stageButtons.current].find(([, b]) => b !== null && b.isSameNode(el))?.[0] ?? null;
        lastFocus.current = { id: el.id === "" ? null : el.id, name: el.getAttribute("aria-label"), command };
      }}
    >
      <SkipLinks
        links={[
          { href: "#task", label: "Skip to current task" },
          { href: "#terminal", label: "Skip to terminal" },
          { href: "#evidence", label: "Skip to evidence" },
          { href: "#timeline", label: "Skip to room and history" },
        ]}
      />
      <IncidentHUD header={view.header} onExport={() => onIntent({ kind: "export-replay" })} notice={notice} feed={feed} nextSample={nextSample} />
      <div className="ops-grid">
        <AlertPair view={view} headingRef={headingRef} />

        <section className="ops-task" id="task" aria-labelledby={`${ids}-task`} tabIndex={-1}>
          <h2 id={`${ids}-task`}>{deck === "investigate" ? "Investigate" : "Change the service"}</h2>
          <p className="bl-meta">
            Target · {view.target.name} · <span className="bl-mono">{view.target.id}</span>
          </p>
          <div className="ops-deckswitch" role="group" aria-label="Active deck">
            <button type="button" className="bl-button bl-button--quiet" aria-pressed={deck === "investigate"} onClick={() => setDeck("investigate")}>
              Investigate
            </button>
            <button type="button" className="bl-button bl-button--quiet" aria-pressed={deck === "change"} onClick={() => setDeck("change")}>
              Change the service
            </button>
          </div>

          <p className="ops-hint">
            {deck === "investigate" ? "Tap an action card to read the service, or type a command below. Reading the board is free." : "Pick a fix, review it, then apply. Nothing changes until you confirm."}
          </p>
          {deck === "investigate" ? (
            <ProbeChips view={view} held={holding} onProbe={probe} />
          ) : (
            <MitigationDeck
              view={view}
              head={head}
              held={holding}
              staged={staged?.origin === "deck" ? staged.command : null}
              onStage={(command) => stage(command, "deck")}
              onCancel={cancelStage}
              onApply={apply}
              onWait={(ticks) => onIntent({ kind: "wait", ticks })}
              stageRef={(command, el) => {
                stageButtons.current.set(command, el);
              }}
            />
          )}

          <Terminal
            view={view}
            inputRef={terminalRef}
            held={holding}
            input={input}
            setInput={setInput}
            onProbe={probe}
            onStage={(c) => {
              setDeck("change");
              stage(c.text, "terminal");
            }}
            onEdit={() => {
              if (staged?.origin === "terminal") setStagedRaw(null);
            }}
          />
          {staged?.origin === "terminal" && stagedMitigation !== undefined ? (
            <Review m={stagedMitigation} view={view} head={head} held={holding} onCancel={cancelStage} onApply={() => apply(stagedMitigation.command)} />
          ) : null}
          <CommandCatalogue
            view={view}
            filter={input}
            onFill={(c) => {
              setInput(c.text);
              terminalRef.current?.focus();
            }}
          />

          {view.change === null ? null : <ChangeChain change={view.change} />}

          <Receipts receipts={view.receipts} headingId={`${ids}-receipts`} />

          <Verdict view={view} ids={ids} />
          {verify}
          <FinishReview view={view} head={head} held={held} onFinish={(intent) => onIntent({ kind: "finish", intent })} />
          <StatusRegion message={status} />
        </section>

        <section className="ops-evidence" id="evidence" aria-labelledby={`${ids}-evidence`} tabIndex={-1}>
          <h2 id={`${ids}-evidence`}>Current samples</h2>
          <Telemetry measures={view.measures} horizon={Math.max(2, view.header.clock.tick)} firstProbe={firstChip === undefined ? null : { command: firstChip.text, costTicks: firstChip.costTicks }} />
          <Topology nodes={view.nodes} edges={view.edges} headingId={`${ids}-path`} />
        </section>

        <section className="ops-room" id="timeline" aria-labelledby={`${ids}-room`} tabIndex={-1}>
          <Room room={view.room} headingId={`${ids}-room`} unread={view.unread ?? []} held={holding} onRead={(ref) => onIntent({ kind: "read", ref })} />
          <p className="bl-meta">
            Clock · incident time holds between inputs · next paid sample costs {firstChip === undefined ? "—" : costText(firstChip.costTicks)}
          </p>
          {history}
        </section>
      </div>
    </div>
  );
}
