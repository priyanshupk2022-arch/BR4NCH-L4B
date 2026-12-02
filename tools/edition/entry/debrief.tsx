/**
 * Lazily loaded S5 and S6 routes (07 M8). The debrief reads the engine host through the store
 * (`debriefOf`), maps it with `postmortemView` and routes every intent through the one gateway
 * or a local export. The shared reader decodes a `#/r/` moment or a `#/p/` capsule, verifies by
 * replay before offering Play a copy, and always keeps import and both local seats in reach.
 * Exports are Blob downloads written on this device. The only network requests are the opt-in
 * hosted share and Daily comparison (07 M9), each behind an explicit review and confirm, and a
 * hosted link a person opened; with no service configured nothing here touches the network.
 */
import { capsuleBytes, decodeMoment, fromBase64url, momentFromLink, momentLink, readCapsule, CapsuleError, PortableError } from "@branchlab/core/local";
import type { Capsule } from "@branchlab/core/local";
import { debriefOf } from "@branchlab/core/session/debrief";
import { cardView, postmortemView, reportDoc, sharedView } from "@branchlab/core/session/postmortem";
import type { SessionStore, StoreSnapshot } from "@branchlab/core/session";
import { download } from "@branchlab/core/session/files";
import type { RunDeskView } from "@branchlab/core/session/views";
import { debriefHref, runHref } from "@branchlab/core/session/views";
import { Postmortem, Shared } from "@branchlab/core/ui/screens";
import type { PostmortemIntent, SharedIntent } from "@branchlab/core/ui/screens";
import { ForkBar } from "@branchlab/core/ui";
import type { ForkBarView, PostmortemLive, RunHeaderView } from "@branchlab/core/ui";
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type { Ref } from "react";
import { useHostedPanels } from "./hosted.tsx";
import { parseHostedPayload } from "@branchlab/core/adapters";
import { hostedParents, shares, untilOf } from "./services.ts";

export interface DebriefRouteProps {
  readonly store: SessionStore;
  readonly snapshot: StoreSnapshot;
  readonly desk: RunDeskView;
  readonly headingRef: Ref<HTMLHeadingElement>;
  /** Page URL without its fragment, for compact links. */
  readonly pageUrl: string;
  readonly newId: () => string;
  readonly navigate: (hash: string, focus: "task" | "heading") => void;
  /** Run header of any open branch (the debrief re-assesses a forked branch in place). */
  readonly headerOf: (branchId: string) => RunHeaderView | null;
}

const NO_LINK: PostmortemLive["link"] = { state: "none", href: null, detail: null };
const StablePostmortem = memo(Postmortem);

function htmlFile(name: string, html: string) {
  return { name, bytes: new TextEncoder().encode(html), type: "text/html;charset=utf-8" };
}

/** The new branch's identity and first lawful input, from its indexed head only (cheap, urgent). */
function forkBarView(snapshot: StoreSnapshot, runId: string, branchId: string, seatTitle: string): ForkBarView | null {
  const run = snapshot.runs.get(runId);
  const b = run?.branches.find((x) => x.branchId === branchId);
  if (run === undefined || b === undefined) return null;
  const p = b.projection;
  const busy = p.busy;
  const input = p.terminal
    ? { label: "Wait 30s · +30s", available: false, reason: "This branch has finished: inspect it or fork it again." }
    : p.tick >= p.horizon
      ? { label: "Wait 30s · +30s", available: false, reason: "Incident time has reached the horizon on this branch." }
      : busy !== null
        ? { label: `Resume · finishes ${busy.verb} · +${String(busy.remaining * 30)}s`, available: true, reason: null }
        : { label: "Wait 30s · +30s", available: true, reason: null };
  return {
    branchId, name: b.name, tick: b.head.tick, seatTitle, continueHref: runHref(branchId, b.head.index),
    from: b.parent === null ? "root" : `from ${b.parent.name}, before decision ${String(b.parent.cursor[0] + 1)}`,
    input,
  };
}

/**
 * The address bar follows Playing one task after the fork or input is applied. A synchronous
 * history write in the click task costs about a millisecond in Chromium and sits in front of the
 * new branch's usable control (V2). The latest href wins if two writes queue before the task runs.
 */
let pendingHref: string | null = null;
function replaceUrlAfterInput(href: string): void {
  const queued = pendingHref !== null;
  pendingHref = href;
  if (queued) return;
  setTimeout(() => {
    const next = pendingHref;
    pendingHref = null;
    if (next !== null) history.replaceState(null, "", next);
  }, 0);
}

export function DebriefRoute({ store, snapshot, desk, headingRef, pageUrl, newId, navigate, headerOf }: DebriefRouteProps) {
  const [playing, setPlaying] = useState<string | null>(null);
  const [nodeId, setNodeId] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [link, setLink] = useState<PostmortemLive["link"]>(NO_LINK);
  const [status, setStatus] = useState("");
  const branchId = playing ?? desk.branchId;
  // A real navigation (not the in-place fork's replaceState) returns Playing to the routed branch.
  useEffect(() => {
    const reset = () => setPlaying(null);
    window.addEventListener("hashchange", reset);
    return () => window.removeEventListener("hashchange", reset);
  }, []);
  // Re-assessment of the debrief is deferred so a fork's first lawful input is usable at once.
  const assessed = useDeferredValue(branchId);
  const revision = useDeferredValue(snapshot.revision);
  const run = snapshot.runs.get(desk.runId);
  const parent = run?.branches.find((b) => b.branchId === assessed)?.parent?.branchId ?? null;
  const compareWith = chosen ?? parent;
  const header = useMemo(() => headerOf(assessed), [headerOf, assessed, revision]);
  const data = useMemo(() => (header === null ? null : debriefOf(store, assessed, nodeId, compareWith, header)), [store, assessed, nodeId, compareWith, header]);
  const otherHref = desk.otherSeat?.href ?? null;
  const otherLabel = desk.otherSeat?.label ?? null;
  const view = useMemo(
    () => (data === null || header === null ? null : postmortemView(data, { header, otherSeat: otherHref === null || otherLabel === null ? null : { href: otherHref, label: otherLabel }, link })),
    [data, header, otherHref, otherLabel, link],
  );
  const seatTitle = desk.header.seatTitle;
  const bar = playing === null ? null : forkBarView(snapshot, desk.runId, playing, seatTitle);

  const handle = (intent: PostmortemIntent): void => {
    if (data === null) return;
    const headOf = (id: string): string | null => snapshot.runs.get(desk.runId)?.branches.find((b) => b.branchId === id)?.head.digest ?? null;
    const moment = (id: string | null) => {
      const record = id === null ? data.selected : data.index.byNode.get(id) ?? data.selected;
      return { record, file: store.exportMoment(record.branchId, "original", record.cursor) };
    };
    const companion = (): string => {
      const m = moment(null).file;
      return "error" in m ? "the replay file of this run" : m.name;
    };
    switch (intent.kind) {
      case "inspect":
        setNodeId(intent.nodeId);
        setLink(NO_LINK);
        return;
      case "compare":
        setChosen(intent.branchId === "" ? null : intent.branchId);
        return;
      case "fork": {
        const record = data.index.byNode.get(intent.nodeId);
        const head = record === undefined ? null : headOf(record.branchId);
        if (record === undefined || head === null) {
          setStatus("That boundary is not indexed in this tab.");
          return;
        }
        const out = store.fork(record.branchId, head, record.cursor, newId());
        if (!out.ok) {
          setStatus(`Not accepted: ${out.message}`);
          return;
        }
        // The new branch becomes Playing here; its seat opens from "Continue …" (06a S5).
        setPlaying(out.branchId);
        setNodeId(null);
        setChosen(null);
        setLink(NO_LINK);
        replaceUrlAfterInput(debriefHref(out.branchId, out.index));
        return;
      }
      case "rename": {
        const out = store.rename(intent.branchId, intent.name);
        setStatus(out.ok ? `Branch renamed to ${intent.name.trim()}.` : out.reason);
        return;
      }
      case "other-seat":
        if (desk.otherSeat !== null) navigate(desk.otherSeat.href, "heading");
        return;
      case "export-replay":
        void store.exportRun(desk.runId).then((file) => {
          if (file !== null) download(file);
          setStatus(file === null ? "This run could not be exported." : `Replay exported · ${file.name}`);
        });
        return;
      case "export-moment":
      case "export-return": {
        const file = intent.kind === "export-return" ? store.exportMoment(data.branchId, "return") : moment(intent.nodeId).file;
        if ("error" in file) {
          setStatus(file.error);
          return;
        }
        download(file);
        setStatus(`${intent.kind === "export-return" ? "Return fork" : "Shared moment"} exported · ${file.name}. Anyone with this file can forward it.`);
        return;
      }
      case "make-link": {
        const { file } = moment(intent.nodeId);
        if ("error" in file) {
          setStatus(file.error);
          return;
        }
        const made = momentLink(file.bytes, pageUrl);
        if ("href" in made) {
          setLink({ state: "ready", href: `${pageUrl}${made.href}`, detail: `${pageUrl}${made.href}` });
          setStatus(`Link made · ${String(made.bytes)} bytes. Anyone with this link can forward it.`);
        } else {
          setLink({ state: "too-large", href: null, detail: `This moment needs ${String(made.tooLarge)} bytes as a link, over the 6,000-byte limit. Share the replay file instead.` });
          setStatus("Too large for a link · share the replay file.");
        }
        return;
      }
      case "export-card":
      case "export-report": {
        const kind = intent.kind;
        void import("@branchlab/core/export").then(({ cardHtml, reportHtml }) => {
          const href = link.state === "ready" ? link.href : null;
          const name = `${data.scenarioId}-${data.seat === "ops" ? "opsarena" : "talktrack"}-seed${data.seed}-${data.selectedDigest.slice(0, 8)}`;
          if (kind === "export-card") {
            download(htmlFile(`${name}.card.html`, cardHtml({ card: cardView(data, href), companion: companion() })));
            setStatus("Card exported as a standalone HTML file.");
          } else {
            download(htmlFile(`${name}.report.html`, reportHtml(reportDoc(data, href), companion())));
            setStatus("Full report exported as a standalone HTML file.");
          }
        });
        return;
      }
    }
  };
  const latest = useRef(handle);
  latest.current = handle;
  const onIntent = useCallback((intent: PostmortemIntent) => latest.current(intent), []);
  const onInput = useCallback(() => {
    if (playing === null) return;
    const b = snapshot.runs.get(desk.runId)?.branches.find((x) => x.branchId === playing);
    if (b === undefined) return;
    const out = store.issue(playing, b.head.digest, "wait", { ticks: 1 }, newId());
    if (out.ok && out.kind === "input") replaceUrlAfterInput(debriefHref(playing, out.index));
  }, [playing, snapshot, desk.runId, store, newId]);
  const runBranches = run?.branches ?? [];
  const playingBranch = runBranches.find((b) => b.branchId === branchId);
  const panels = useHostedPanels(store, {
    runId: desk.runId,
    branchId: data?.selected.branchId ?? branchId,
    cursor: data?.selected.cursor ?? [0, 0],
    returnBranchId: playingBranch?.parent !== null && playingBranch?.parent !== undefined && hostedParents.has(desk.runId) ? branchId : null,
    rootBranchId: runBranches.find((b) => b.parent === null)?.branchId ?? null,
    dailyDate: data?.dailyDate ?? null,
    seat: data?.seat ?? "ops",
    hasSibling: runBranches.length > 1,
  }, pageUrl, newId, () => latest.current({ kind: "export-replay" }), setStatus);
  if (view === null || data === null) return <p className="bl-alert">This branch is not open in this tab.</p>;
  return (
    <div className="bl-desk pm-run" data-branch={branchId} data-node={data.selected.nodeId} data-assessed={assessed}>
      {bar === null ? null : <ForkBar view={bar} onInput={onInput} onContinue={(href) => navigate(href, "task")} />}
      <StablePostmortem view={view} onIntent={onIntent} headingRef={headingRef} status={status} community={panels.community} hostedShare={panels.share} />
    </div>
  );
}

// ---------------------------------------------------------------- S6

function decodeRoot(bytes: Uint8Array): string | null {
  try {
    return decodeMoment(bytes).rootId;
  } catch (error) {
    if (error instanceof PortableError) return null;
    throw error;
  }
}

export interface SharedRouteProps {
  readonly store: SessionStore;
  readonly prefix: "s" | "r" | "p";
  readonly payload: string;
  readonly headingRef: Ref<HTMLHeadingElement>;
  readonly seatLinks: readonly { readonly href: string; readonly label: string }[];
  readonly navigate: (hash: string, focus: "task" | "heading") => void;
}

type Reading =
  | { readonly kind: "moment"; readonly bytes: Uint8Array; readonly capsule: Capsule; readonly ok: boolean; readonly reason: string | null; readonly missing: string | null; readonly momentKind: "original" | "return"; readonly chronology: readonly { readonly tick: number; readonly label: string }[] }
  | { readonly kind: "capsule"; readonly capsule: Capsule }
  | { readonly kind: "error"; readonly reason: string };

function verified(store: SessionStore, bytes: Uint8Array): Reading {
  const r = store.readMoment(bytes);
  if ("error" in r) return { kind: "error", reason: r.error };
  return {
    kind: "moment", bytes, capsule: r.moment.capsule, ok: r.verified.ok, reason: r.verified.ok ? null : r.verified.reason, missing: r.verified.ok ? null : r.verified.missing,
    momentKind: r.moment.kind, chronology: r.chronology,
  };
}

function read(store: SessionStore, prefix: "s" | "r" | "p", payload: string): Reading {
  try {
    if (prefix === "p") return { kind: "capsule", capsule: readCapsule(fromBase64url(payload, "link")) };
    const hosted = prefix === "s" || payload.includes("/") ? parseHostedPayload(payload) : null;
    if (hosted !== null) return { kind: "capsule", capsule: readCapsule(fromBase64url(hosted.capsule, "link")) };
    if (prefix === "s") return { kind: "error", reason: "This hosted link is damaged: it needs a read capability and the sender’s summary." };
    const bytes = momentFromLink(payload);
    const r = store.readMoment(bytes);
    if ("error" in r) return { kind: "error", reason: r.error };
    return {
      kind: "moment", bytes, capsule: r.moment.capsule, ok: r.verified.ok, reason: r.verified.ok ? null : r.verified.reason, missing: r.verified.ok ? null : r.verified.missing,
      momentKind: r.moment.kind, chronology: r.chronology,
    };
  } catch (error) {
    if (error instanceof PortableError || error instanceof CapsuleError) return { kind: "error", reason: `This link is damaged: ${error.message}` };
    throw error;
  }
}

type Hosted = { readonly state: "loading" } | { readonly state: "done"; readonly reading: Reading } | { readonly state: "missing"; readonly reason: string } | { readonly state: "unavailable"; readonly reason: string };

export function SharedRoute({ store, prefix, payload, headingRef, seatLinks, navigate }: SharedRouteProps) {
  const linked = useMemo(() => read(store, prefix, payload), [store, prefix, payload]);
  const capability = prefix === "s" || payload.includes("/") ? parseHostedPayload(payload)?.capability ?? null : null;
  const [hosted, setHosted] = useState<Hosted | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState("");
  // A hosted record is read once because a person opened its link; retries are manual only.
  useEffect(() => {
    if (capability === null || linked.kind === "error") return;
    if (!shares.breaker.configured) {
      setHosted({ state: "unavailable", reason: "Hosted sharing is not configured in this edition" });
      return;
    }
    let live = true;
    setHosted({ state: "loading" });
    void shares.read(capability, true).then((out) => {
      if (!live) return;
      if (out.kind === "ok") {
        const reading = verified(store, out.value.momentBytes);
        if (reading.kind === "moment" && reading.momentKind === "original") {
          const root = decodeRoot(out.value.momentBytes);
          if (root !== null) hostedParents.set(root, capability);
        }
        setHosted({ state: "done", reading });
      } else if (out.kind === "content") setHosted({ state: "missing", reason: out.code === "missing" ? "the hosted record is missing or expired" : out.message });
      else if (out.kind === "limited") setHosted({ state: "unavailable", reason: `Limit reached · retry after ${untilOf(out.until)}` });
      else if (out.kind === "refused" && (out.view.kind === "unavailable" || out.view.kind === "limited")) setHosted({ state: "unavailable", reason: `Share service unavailable · retry after ${untilOf(out.view.until)}` });
      else if (out.kind === "unavailable") setHosted({ state: "unavailable", reason: out.message });
      else setHosted({ state: "unavailable", reason: "Share service unavailable" });
    });
    return () => {
      live = false;
    };
  }, [store, capability, linked.kind, attempt]);
  const reading: Reading = hosted?.state === "done" ? hosted.reading : linked;
  if (reading.kind === "error") {
    return (
      <section className="bl-sheet" aria-labelledby="page-title">
        <p className="bl-meta">Shared link</p>
        <h1 id="page-title" tabIndex={-1} ref={headingRef}>
          Link missing or expired
        </h1>
        <p className="bl-alert">{reading.reason}</p>
        <ul className="bl-list">
          <li>
            <a href="#/import">Import a replay file</a>
          </li>
          {seatLinks.map((l) => (
            <li key={l.href}>
              <a href={l.href}>{l.label}</a>
            </li>
          ))}
        </ul>
      </section>
    );
  }
  const capsule = reading.capsule;
  const view = reading.kind === "capsule" && capability !== null
    ? sharedView({
      capsule, kind: null, chronology: [], provenance: "carried in this hosted link",
      state: hosted === null || hosted.state === "loading" ? "loading" : hosted.state === "missing" ? "expired-summary" : "service-unavailable",
      reason: hosted?.state === "missing" || hosted?.state === "unavailable" ? hosted.reason : null,
    })
    : reading.kind === "capsule"
    ? sharedView({ capsule, state: "expired-summary", kind: null, reason: "this link carries only the sender’s summary, not the decisions", chronology: [], provenance: "carried in this link" })
    : sharedView({
      capsule, state: reading.ok ? "verified" : "retired", kind: reading.momentKind, reason: reading.reason, chronology: reading.chronology,
      provenance: `carried in this link · ${String(capsuleBytes(capsule).length)} bytes`,
    });
  const onIntent = (intent: SharedIntent): void => {
    switch (intent.kind) {
      case "play-copy":
        if (reading.kind !== "moment") return;
        setStatus("Verifying shared decisions");
        void store.importFile(reading.bytes, setStatus).then((out) => {
          if (out.ok && out.kind === "tree") navigate(runHref(out.branchId, out.index), "task");
          else setStatus(out.ok ? "Imported." : out.reason);
        });
        return;
      case "import":
        navigate("#/import", "heading");
        return;
      case "fresh-start":
        navigate(capsule.target, "heading");
        return;
      case "reveal":
        return;
      case "retry":
        setAttempt((n) => n + 1);
        return;
    }
  };
  return <Shared view={view} onIntent={onIntent} headingRef={headingRef} status={status} seatLinks={seatLinks} />;
}
