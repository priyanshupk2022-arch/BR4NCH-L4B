/**
 * S5 hosted panels: publish a hosted link and the Daily community comparison (03 §§4–5, 06a S5).
 * Both are opt-in and explicit; each request has its own pending state and breaker, and every
 * failure keeps the local exits (file export, local diff, first fork) on screen.
 */
import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { communityLines, hostedLink, newPublishIdentity, unavailableLabel } from "@branchlab/core/adapters";
import type { ServiceOutcome } from "@branchlab/core/adapters";
import { capsuleBytes, decodeMoment } from "@branchlab/core/local";
import type { SessionStore } from "@branchlab/core/session";
import { Community, HostedShare } from "@branchlab/core/ui";
import type { CommunityView, HostedShareView } from "@branchlab/core/ui";
import { benchmarks, hostedParents, proposals, shares, untilOf } from "./services.ts";

export interface HostedTarget {
  readonly runId: string;
  /** Branch and cursor of the selected boundary (an original moment). */
  readonly branchId: string;
  readonly cursor: readonly [number, number];
  /** The Playing branch, when it is a fork of a hosted original opened in this tab. */
  readonly returnBranchId: string | null;
  readonly rootBranchId: string | null;
  readonly dailyDate: string | null;
  readonly seat: "ops" | "talk";
  readonly hasSibling: boolean;
}

function failureView<T>(out: ServiceOutcome<T>, capability: "share" | "benchmark" | "verify"): { readonly kind: "unavailable"; readonly label: string; readonly retry: boolean } | { readonly kind: "limited"; readonly until: string } | null {
  if (out.kind === "unavailable") return { kind: "unavailable", label: out.message, retry: true };
  if (out.kind === "limited") return { kind: "limited", until: untilOf(out.until) };
  if (out.kind === "refused") {
    const v = out.view;
    if (v.kind === "limited") return { kind: "limited", until: untilOf(v.until) };
    if (v.kind === "unavailable") return { kind: "unavailable", label: `${unavailableLabel(capability, v.paused)} · retry after ${untilOf(v.until)}`, retry: true };
    if (v.kind === "pending") return { kind: "unavailable", label: "A request is already in progress", retry: false };
    if (v.kind === "probe") return { kind: "unavailable", label: `${unavailableLabel(capability, false)} · press Retry to check again`, retry: true };
  }
  return null;
}

export function useHostedPanels(store: SessionStore, target: HostedTarget, pageUrl: string, newId: () => string, exportFile: () => void, setStatus: (s: string) => void): { readonly share: ReactNode; readonly community: ReactNode } {
  const targetKey = `${target.branchId}:${String(target.cursor[0])}:${String(target.cursor[1])}:${target.returnBranchId ?? ""}`;
  const [shareState, setShareState] = useState<{ readonly key: string; readonly view: HostedShareView } | null>(null);
  const [communityView, setCommunityView] = useState<CommunityView | null>(null);
  const [pendingBytes, setPendingBytes] = useState<{ readonly key: string; readonly bytes: Uint8Array; readonly kind: "original" | "return"; readonly parent: string | null } | null>(null);
  const [attempt, setAttempt] = useState<Uint8Array | null>(null);
  const requestId = useMemo(() => newId(), [newId]);

  const shareView: HostedShareView = !shares.breaker.configured ? { kind: "unconfigured" } : shareState !== null && shareState.key === targetKey ? shareState.view : { kind: "ready" };
  const setShare = (view: HostedShareView) => setShareState({ key: targetKey, view });

  const review = () => {
    const parent = target.returnBranchId === null ? undefined : hostedParents.get(target.runId);
    const file = parent === undefined || target.returnBranchId === null ? store.exportMoment(target.branchId, "original", target.cursor) : store.exportMoment(target.returnBranchId, "return");
    if ("error" in file) {
      setShare({ kind: "refused", reason: file.error });
      return;
    }
    const m = decodeMoment(file.bytes);
    const expires = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);
    setPendingBytes({ key: targetKey, bytes: file.bytes, kind: m.kind, parent: parent ?? null });
    setShare({
      kind: "armed",
      what: `${m.kind === "return" ? "Return fork" : "Moment"} · ${m.start[0]} revision ${m.start[1]} · ${m.start[9] === "ops" ? "OpsArena" : "TalkTrack"} · seed ${m.start[8]} · ${String(m.boundary.index)} decisions`,
      fields: ["Pinned start: scenario, revision, content hash, engine, seed and seat", `${String(m.rows.length)} accepted public decisions up to this boundary`, "The sender’s summary card for this boundary", m.kind === "return" ? "The common ancestor with the original link" : "No later decisions or outcomes"],
      expiresOn: expires,
      bytes: file.bytes.length,
    });
  };

  const publish = () => {
    const p = pendingBytes;
    if (p === null || p.key !== targetKey) return;
    const m = decodeMoment(p.bytes);
    const identity = proposals.get(m.identity) ?? newPublishIdentity(newId);
    proposals.set(m.identity, identity);
    setShare({ kind: "pending" });
    setStatus("Publishing hosted link");
    void shares.publish(p.bytes, identity, p.parent, true).then((out) => {
      if (out.kind === "ok") {
        const href = `${pageUrl}${hostedLink(p.kind, identity.capability, capsuleBytes(m.capsule))}`;
        setShare({ kind: "published", href, expiresOn: out.value.expiresAt.slice(0, 10), replayed: out.value.replayed });
        setStatus(`Hosted link published · expires ${out.value.expiresAt.slice(0, 10)}. Anyone with this link can forward it.`);
        return;
      }
      if (out.kind === "content") {
        setShare({ kind: "refused", reason: out.code === "too-large" ? "Too large for a hosted link. Share the replay file." : out.code === "parent-missing" ? "The original link is missing or expired. Return this fork by file." : out.message });
        return;
      }
      if (out.kind === "unconfigured" || out.kind === "abandoned") {
        setShare({ kind: "ready" });
        return;
      }
      const f = failureView(out, "share");
      setShare(f ?? { kind: "ready" });
      setStatus(f?.kind === "limited" ? "Limit reached · export the replay file instead" : "Share service unavailable · export the replay file instead");
    });
  };

  const daily = target.dailyDate !== null;
  const communityConfigured = benchmarks.verifier.configured || benchmarks.reads.configured;
  const cView: CommunityView = !daily ? { kind: "not-daily" } : !communityConfigured ? { kind: "unconfigured" } : communityView ?? { kind: "ready", canRead: benchmarks.reads.configured };

  const preview = () => {
    if (target.rootBranchId === null) return;
    const a = store.dailyAttempt(target.rootBranchId, requestId);
    if ("ineligible" in a) {
      setCommunityView({ kind: "ineligible", reason: a.ineligible });
      return;
    }
    if (!benchmarks.verifier.configured) {
      setCommunityView({ kind: "unavailable", label: "Verified submission unconfigured in this edition", retry: false });
      return;
    }
    setAttempt(a.bytes);
    setCommunityView({ kind: "armed", cohort: a.cohort, replay: new TextDecoder().decode(a.bytes), bytes: a.bytes.length });
  };

  const submit = () => {
    const bytes = attempt;
    if (bytes === null) return;
    setCommunityView({ kind: "verifying" });
    void benchmarks.submit(bytes).then((out) => {
      if (out.kind === "ok") {
        const l = communityLines(out.value.aggregate, target.seat);
        setCommunityView({ kind: "result", receipt: `${out.value.receipt.replayed ? "Already submitted · " : ""}receipt ${out.value.receipt.attemptId.slice(0, 8)} · ${out.value.receipt.verifiedAt.slice(0, 10)}`, heading: l.heading, lines: l.lines, sufficient: out.value.aggregate.sufficient });
        return;
      }
      if (out.kind === "content") {
        setCommunityView({ kind: "rejected", reason: out.code === "duplicate" ? "Already submitted for this UTC day and seat" : out.message });
        return;
      }
      if (out.kind === "unconfigured" || out.kind === "abandoned") {
        setCommunityView(null);
        return;
      }
      setCommunityView(failureView(out, "verify") ?? null);
    });
  };

  const read = () => {
    if (target.rootBranchId === null) return;
    const a = store.dailyAttempt(target.rootBranchId, requestId);
    const cohort = "ineligible" in a ? null : a.cohort;
    if (cohort === null) {
      setCommunityView({ kind: "ineligible", reason: "ineligible" in a ? a.ineligible : "No Daily cohort" });
      return;
    }
    setCommunityView({ kind: "verifying" });
    void benchmarks.aggregate(cohort, target.seat === "ops" ? "ttr" : "first-update", false, true).then((out) => {
      if (out.kind === "ok") {
        const l = communityLines(out.value, target.seat);
        setCommunityView({ kind: "result", receipt: null, heading: l.heading, lines: l.lines, sufficient: out.value.sufficient });
        return;
      }
      if (out.kind === "content") {
        setCommunityView({ kind: "rejected", reason: out.message });
        return;
      }
      setCommunityView(failureView(out, "benchmark") ?? null);
    });
  };

  const latest = { review, publish, preview, submit, read, exportFile };
  const [handlers] = useState(() => ({ current: latest }));
  handlers.current = latest;
  // Memoized on state, not on fresh view objects, so a fork's re-render leaves the debrief subtree alone.
  const share = useMemo(
    () => <HostedShare view={shareView} onReview={() => handlers.current.review()} onCancel={() => setShareState(null)} onPublish={() => handlers.current.publish()} onRetry={() => handlers.current.publish()} onExportFile={() => handlers.current.exportFile()} />,
    // shareView is derived from exactly these inputs.
    [shareState, targetKey, handlers],
  );
  const community = useMemo(
    () => <Community view={cView} hasSibling={target.hasSibling} onPreview={() => handlers.current.preview()} onCancel={() => setCommunityView(null)} onSubmit={() => handlers.current.submit()} onRead={() => handlers.current.read()} onRetry={() => (attempt === null ? handlers.current.read() : handlers.current.submit())} />,
    // cView is derived from exactly these inputs.
    [communityView, daily, target.hasSibling, handlers, attempt],
  );
  return { share, community };
}
