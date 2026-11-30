/**
 * TalkTrack seat entry. With a live run it renders the S3 studio from the revisioned projection
 * mirror (04 §11) and routes every incident input through the run's one gateway: a reviewed
 * draft becomes one canonical dispatch (send, correction or liaison brief), an owner request one
 * assignment, a paid request one inspect. "Verify and finish" opens S4 in the same seat, where
 * diagnosis and finish are separate inputs. Without a run (static render) it lists the cases.
 */
import { draftLines, draftProblems, ownerRequest, sendInput, talkView } from "@branchlab/core/session/talk";
import { noteToDiagnose, verificationView } from "@branchlab/core/session/verify";
import { BranchesPanel, CasePanel, Disclosure, IncidentHUD, RunNotice, ScenarioPicker, SeatFrame, clock } from "@branchlab/core/ui";
import type { DraftView, SeatProps, SeatRun, TalkView } from "@branchlab/core/ui";
import { Verification } from "@branchlab/core/ui/screens";
import type { VerificationIntent } from "@branchlab/core/ui/screens";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Ref } from "react";
import { TalkTrackScreen } from "./screens/TalkTrack.tsx";
import type { TalkIntent } from "./screens/TalkTrack.tsx";

/** One coalesced, polite consequence per accepted input (06a §7 live announcements). */
function consequence(before: TalkView | null, after: TalkView): string | null {
  if (before === null) return null;
  const parts: string[] = [];
  const sent = after.delivered.slice(before.delivered.length);
  for (const d of sent) parts.push(`${d.recipients.length === 0 ? "Sent" : `Delivered to ${d.recipients.join(", ")}`} at ${clock(d.deliveredTick)}.`);
  const was = new Map((before.live?.promises ?? []).map((p) => [p.id, p.state]));
  for (const p of after.live?.promises ?? []) {
    const prior = was.get(p.id);
    if (prior !== undefined && prior !== p.state && p.state !== "pending") parts.push(`Promise to ${p.recipient} ${p.state} at ${clock(p.closedTick ?? after.header.clock.tick)}.`);
  }
  const arrivals = after.incoming.length - before.incoming.length;
  if (arrivals > 0) parts.push(`${String(arrivals)} new message${arrivals === 1 ? "" : "s"}.`);
  if (after.receipt !== null && before.receipt === null) parts.push(`${after.receipt.statement}.`);
  if (parts.length === 0 && after.header.clock.tick > before.header.clock.tick) parts.push(`Incident time ${clock(after.header.clock.tick)}.`);
  if (after.due.state === "due-now" && before.due.state !== "due-now") parts.push(`One contact due now at ${clock(after.due.dueTick)}.`);
  if (after.live?.verdict !== null && after.live?.verdict !== undefined && (before.live?.verdict ?? null) === null) parts.push(`${after.live.verdict}.`);
  return parts.length === 0 ? null : parts.join(" ");
}

function Studio({ run, headingRef }: { readonly run: SeatRun; readonly headingRef: Ref<HTMLHeadingElement> }) {
  const { mirror, desk, handlers, item } = run;
  const c = item.compiled;
  const feed = mirror.state;
  const view = useMemo(() => (feed === null ? null : talkView({ compiled: c, feed, header: desk.header })), [feed, c, desk.header]);
  const [mode, setMode] = useState<"studio" | "verify">("studio");
  // S4 is built only while it is shown; studio updates pay nothing for it.
  const verify = useMemo(() => (feed === null || mode !== "verify" ? null : verificationView({ compiled: c, feed, header: desk.header })), [feed, c, desk.header, mode]);
  const previous = useRef<TalkView | null>(null);
  const [status, setStatus] = useState("");
  const lastAnnounce = useRef(run.announce.id);
  const focusHeading = useRef(false);

  useEffect(() => {
    if (view === null) return;
    const text = consequence(previous.current, view);
    previous.current = view;
    if (text !== null) setStatus(text);
  }, [view]);
  useEffect(() => {
    if (run.announce.id === lastAnnounce.current) return;
    lastAnnounce.current = run.announce.id;
    if (run.announce.text !== "") setStatus(run.announce.text);
  }, [run.announce]);
  // After a navigation, focus the new heading; after an explicit fork, the first usable control.
  const settledFocus = useRef(false);
  const ready = view !== null;
  useEffect(() => {
    if (!ready || settledFocus.current) return;
    settledFocus.current = true;
    const want = run.takeFocus();
    if (want === "heading") document.getElementById("page-title")?.focus();
    else if (want === "task") (document.querySelector<HTMLElement>(".talk-incoming button") ?? document.getElementById("composer"))?.focus();
  }, [ready, run]);
  useEffect(() => {
    if (!focusHeading.current) return;
    focusHeading.current = false;
    document.getElementById("page-title")?.focus();
  }, [mode]);
  const switchMode = useCallback((next: "studio" | "verify") => {
    focusHeading.current = true;
    setMode(next);
  }, []);

  if (view === null || feed === null || (mode === "verify" && verify === null)) {
    return (
      <SeatFrame title="TalkTrack" role="Crisis communications and stakeholder studio" headingRef={headingRef}>
        <p>{mirror.status === "ended" ? mirror.ended ?? "This branch is not open in this tab." : "Loading studio · reading the seat projection"}</p>
      </SeatFrame>
    );
  }

  const issue = (verb: string, args: Parameters<SeatRun["issue"]>[1]) => {
    if (run.issue(verb, args) === null) setStatus("The seat view is refreshing · nothing was sent. Try again when it is ready.");
  };
  const clk = view.header.clock;
  const held = mirror.status !== "ready"
    ? "Refreshing the seat view · actions are held until the full projection arrives"
    : clk.mode === "compulsory-busy" ? `Busy · ${clk.busyLabel ?? "request"} until ${clk.busyUntil === null ? "—" : clock(clk.busyUntil)}`
      : clk.mode === "ended" ? "Incident time has ended for this branch" : null;
  const head = mirror.head ?? desk.headDigest;
  const hud = <IncidentHUD header={view.header} onExport={() => handlers.onExport()} notice={<RunNotice view={desk} handlers={handlers} />} feed={mirror.status === "ready" ? "ready" : mirror.status === "refreshing" ? "refreshing" : "preparing"} />;

  const onIntent = (intent: TalkIntent) => {
    switch (intent.kind) {
      case "send": {
        const input = sendInput(c, feed, view, intent.draft);
        if (input === null) setStatus("This seat has no action that can deliver that dispatch. Nothing was sent.");
        else issue(input.verb, input.args);
        return;
      }
      case "request":
        issue(intent.command, {});
        return;
      case "assign": {
        const input = ownerRequest(c, view, intent.id);
        if (input !== null) issue(input.verb, input.args);
        return;
      }
      case "read":
        issue("read", { ref: [...intent.ref] });
        return;
      case "wait":
        issue("wait", { ticks: intent.ticks });
        return;
      case "finish":
        switchMode("verify");
        return;
      case "export-replay":
        handlers.onExport();
        return;
    }
  };

  const onVerify = (intent: VerificationIntent) => {
    switch (intent.kind) {
      case "submit":
        if (verify !== null) issue("diagnose", noteToDiagnose(verify, intent.note));
        return;
      case "get-observation": {
        const action = verify?.getObservation ?? null;
        if (action !== null) issue(action.id, {});
        return;
      }
      case "finish":
        issue("finish", { intent: intent.intent ?? "handoff" });
        return;
      case "export-replay":
        handlers.onExport();
        return;
      case "back":
        switchMode("studio");
        return;
    }
  };

  if (mode === "verify" && verify !== null) {
    return <Verification view={verify} onIntent={onVerify} headingRef={headingRef} status={status} held={held} head={head} hud={hud} backLabel="Back to the studio" />;
  }
  return (
    <TalkTrackScreen
      view={view}
      onIntent={onIntent}
      headingRef={headingRef}
      status={status}
      held={held}
      head={head}
      hud={hud}
      history={<BranchesPanel view={desk} handlers={handlers} sectionId={null} />}
      previewLines={(draft: DraftView) => draftLines(c, feed, view, draft)}
      problems={(draft: DraftView) => draftProblems(view, draft)}
    />
  );
}

export function TalkTrackSeat({ headingRef, buildId, catalogue, desk, run, onReveal }: SeatProps) {
  const library = (
    <Disclosure summary="Reference plays · reveals a solution" open={desk === undefined && run === undefined}>
      <p>
        Every admitted communications case in this build or imported on this device is listed here. Running a reference play
        replays an authored witness from zero through the engine. It shows a solution, so this device records the case
        and seed as seen before it is shown.
      </p>
      <ScenarioPicker catalogue={catalogue} {...(onReveal === undefined ? {} : { onReveal })} />
    </Disclosure>
  );
  if (run !== undefined) {
    return (
      <div className="bl-desk talk-run" data-head={run.mirror.head ?? run.desk.headDigest} data-index={run.desk.index} data-feed={run.mirror.status} data-revision={run.mirror.revision ?? -1}>
        <Studio run={run} headingRef={headingRef} />
        <CasePanel view={run.desk} handlers={run.handlers} />
        {library}
        <p className="bl-meta">
          Build ID <code className="bl-mono">{buildId}</code>
        </p>
      </div>
    );
  }
  return (
    <SeatFrame title="TalkTrack" role="Crisis communications and stakeholder studio" headingRef={headingRef}>
      {desk}
      {library}
      <p className="bl-meta">
        Build ID <code className="bl-mono">{buildId}</code>
      </p>
    </SeatFrame>
  );
}
