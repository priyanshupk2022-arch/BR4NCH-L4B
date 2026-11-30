/**
 * OpsArena seat entry. With a live run it renders the S2 war room from the revisioned projection
 * mirror (04 §11) and routes every incident command through the run's one gateway: chips and
 * typed commands resolve to the same catalogue action, changes only after their separate Apply,
 * waits and finish as named inputs. Without a run (static render) it lists the admitted cases.
 */
import { actionForCommand, opsView } from "@branchlab/core/session/ops";
import { noteToDiagnose, verificationView } from "@branchlab/core/session/verify";
import { BranchesPanel, CasePanel, DiagnosisNote, Disclosure, Mark, RunNotice, ScenarioPicker, SeatFrame, clock } from "@branchlab/core/ui";
import type { OpsView, SeatProps, SeatRun } from "@branchlab/core/ui";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Ref } from "react";
import { OpsArenaScreen } from "./screens/OpsArena.tsx";
import type { OpsIntent } from "./screens/OpsArena.tsx";

/** One coalesced, polite consequence per accepted input (06a §7 live announcements). */
function consequence(before: OpsView | null, after: OpsView): string | null {
  if (before === null) return null;
  const was = before.receipts.length;
  const arrivals = after.room.length - before.room.length;
  const parts: string[] = [];
  const receipt = after.receipts[after.receipts.length - 1];
  if (after.receipts.length > was && receipt !== undefined) parts.push(`Sample received at ${clock(receipt.sampleTo)} · ${receipt.command} · ${receipt.target}.`);
  const change = after.change;
  if (change !== null && (before.change === null || before.change.acceptedTick !== change.acceptedTick || before.change.command !== change.command)) {
    parts.push(`${change.command} accepted at ${clock(change.acceptedTick)}. First stage effective at ${clock(change.earliestEffect)}.`);
  } else if (change !== null && before.change?.effectiveTick === null && change.effectiveTick !== null) {
    parts.push(`${change.command} effective at ${clock(change.effectiveTick)}.`);
  }
  if (parts.length === 0 && after.header.clock.tick > before.header.clock.tick) parts.push(`Incident time ${clock(after.header.clock.tick)}.`);
  if (arrivals > 0) parts.push(`${String(arrivals)} new room message${arrivals === 1 ? "" : "s"}.`);
  if (after.verdict !== null && before.verdict === null) parts.push(`${after.verdict.statement}.`);
  return parts.length === 0 ? null : parts.join(" ");
}

/**
 * The shared S4 incident note inside the war room. Its view is built and rendered only while the
 * disclosure is open, so ordinary war-room updates pay nothing for it.
 */
function OpsVerify({ run, held, submitted }: { readonly run: SeatRun; readonly held: string | null; readonly submitted: boolean }) {
  const [open, setOpen] = useState(false);
  const { mirror, desk, item } = run;
  const verify = useMemo(
    () => (!open || mirror.state === null ? null : verificationView({ compiled: item.compiled, feed: mirror.state, header: desk.header })),
    [open, mirror.state, item.compiled, desk.header],
  );
  return (
    <details className="bl-details ops-verify" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        <span className="bl-details__chev bl-details__chev--closed" aria-hidden="true">
          <Mark kind="chevron-right" />
        </span>
        <span className="bl-details__chev bl-details__chev--open" aria-hidden="true">
          <Mark kind="chevron-down" />
        </span>
        <span>{submitted ? "Incident note · submitted" : "Diagnose the cause · incident note for the next operator"}</span>
      </summary>
      <div className="bl-details__body">
        {verify === null ? null : (
          <DiagnosisNote
            view={verify}
            layout="inline"
            head={mirror.head ?? desk.headDigest}
            held={held ?? (verify.live?.ended === true ? "Incident time has ended for this branch" : null)}
            onSubmit={(note) => run.issue("diagnose", noteToDiagnose(verify, note))}
            onObservation={() => {
              if (verify.getObservation !== null) run.issue(verify.getObservation.id, {});
            }}
          />
        )}
      </div>
    </details>
  );
}

function WarRoom({ run, headingRef }: { readonly run: SeatRun; readonly headingRef: Ref<HTMLHeadingElement> }) {
  const { mirror, desk, handlers, item } = run;
  const view = useMemo(
    () => (mirror.state === null ? null : opsView({ compiled: item.compiled, startId: run.startId, feed: mirror.state, header: desk.header })),
    [mirror.state, item.compiled, run.startId, desk.header],
  );
  const previous = useRef<OpsView | null>(null);
  const [status, setStatus] = useState("");
  const lastAnnounce = useRef(run.announce.id);

  useEffect(() => {
    if (view === null) return;
    const text = consequence(previous.current, view);
    previous.current = view;
    if (text !== null) setStatus(text);
  }, [view]);
  // After a navigation, focus the new heading; after an explicit fork, the first usable control.
  const settledFocus = useRef(false);
  const ready = view !== null;
  useEffect(() => {
    if (!ready || settledFocus.current) return;
    settledFocus.current = true;
    const want = run.takeFocus();
    if (want === "heading") document.getElementById("page-title")?.focus();
    else if (want === "task") (document.querySelector<HTMLElement>('#task [role="toolbar"] button[tabindex="0"]') ?? document.getElementById("terminal"))?.focus();
  }, [ready, run]);
  useEffect(() => {
    if (run.announce.id === lastAnnounce.current) return;
    lastAnnounce.current = run.announce.id;
    if (run.announce.text !== "") setStatus(run.announce.text);
  }, [run.announce]);

  if (view === null) {
    return (
      <SeatFrame title="OpsArena" role="Technical SRE incident war room" headingRef={headingRef}>
        <p>{mirror.status === "ended" ? mirror.ended ?? "This branch is not open in this tab." : "Loading war room · reading the seat projection"}</p>
      </SeatFrame>
    );
  }

  const onIntent = (intent: OpsIntent) => {
    switch (intent.kind) {
      case "probe":
      case "apply": {
        const action = actionForCommand(item.compiled, intent.command);
        if (action === undefined) {
          setStatus(`“${intent.command}” is not a command of this case. Time used 0s.`);
          return;
        }
        run.issue(action.id, {});
        return;
      }
      case "wait":
        run.issue("wait", { ticks: intent.ticks });
        return;
      case "read":
        run.issue("read", { ref: [...intent.ref] });
        return;
      case "finish":
        run.issue("finish", { intent: intent.intent });
        return;
      case "export-replay":
        handlers.onExport();
        return;
    }
  };

  const held = mirror.status === "ready" ? null : "Refreshing the seat view · actions are held until the full projection arrives";
  return (
    <OpsArenaScreen
      view={view}
      onIntent={onIntent}
      headingRef={headingRef}
      status={status}
      held={held}
      head={mirror.head ?? desk.headDigest}
      feed={mirror.status === "ready" ? "ready" : mirror.status === "refreshing" ? "refreshing" : "preparing"}
      notice={<RunNotice view={desk} handlers={handlers} />}
      history={<BranchesPanel view={desk} handlers={handlers} sectionId={null} />}
      verify={<OpsVerify run={run} held={held} submitted={(mirror.state?.diagnoses.length ?? 0) > 0} />}
    />
  );
}

export function OpsArenaSeat({ headingRef, buildId, catalogue, desk, run, onReveal }: SeatProps) {
  const library = (
    <Disclosure summary="Reference plays · reveals a solution" open={desk === undefined && run === undefined}>
      <p>
        Every admitted responder case in this build or imported on this device is listed here. Running a reference play
        replays an authored witness from zero through the engine. It shows a solution, so this device records the case
        and seed as seen before it is shown.
      </p>
      <ScenarioPicker catalogue={catalogue} {...(onReveal === undefined ? {} : { onReveal })} />
    </Disclosure>
  );
  if (run !== undefined) {
    return (
      <div className="bl-desk ops-run" data-head={run.mirror.head ?? run.desk.headDigest} data-index={run.desk.index} data-feed={run.mirror.status} data-revision={run.mirror.revision ?? -1}>
        <WarRoom run={run} headingRef={headingRef} />
        <CasePanel view={run.desk} handlers={run.handlers} />
        {library}
        <p className="bl-meta">
          Build ID <code className="bl-mono">{buildId}</code>
        </p>
      </div>
    );
  }
  return (
    <SeatFrame title="OpsArena" role="Technical SRE incident war room" headingRef={headingRef}>
      {desk}
      {library}
      <p className="bl-meta">
        Build ID <code className="bl-mono">{buildId}</code>
      </p>
    </SeatFrame>
  );
}
