/**
 * Snapshot → view models for the wired S1 launcher and the seat run desk (06a §5 S1, 06b §4).
 * Pure functions of an immutable store snapshot: every number comes from a seat projection or
 * a stored record, and blind play shows neutral seed numbers only.
 */
import type { Seat } from "../../contracts/scenario.ts";
import { dailyState, ledgerOf } from "../../local/practice.ts";
import type { DailyState } from "../../local/practice.ts";
import { clock } from "../../ui/format.ts";
import type { EntryLinkView, LauncherView, RunHeaderView, SaveState, SaveView } from "../../ui/view.ts";
import type { CatalogueItem } from "../catalogue.ts";
import type { DailyChoice } from "./daily.ts";
import type { BranchSnapshot, RunSnapshot, RunSummary, StoreSnapshot } from "./store.ts";

export interface SeatInfo {
  readonly seat: Seat;
  readonly id: "opsarena" | "talktrack";
  readonly title: string;
  readonly verb: string;
  readonly sentence: string;
  readonly route: string;
}

export type OfflineView = LauncherView["offline"];

export interface ManagedRunView {
  readonly runId: string;
  readonly label: string;
  readonly detail: string;
  readonly href: string;
  readonly saved: boolean;
}

export interface DeskActionView {
  readonly id: string;
  readonly label: string;
  readonly cost: string;
  readonly available: boolean;
  readonly reason: string | null;
}

export interface DeskEvidenceView {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly sampled: string;
  readonly fresh: boolean;
  readonly quality: "report" | "verified";
}

export interface DeskUnreadView {
  readonly key: string;
  readonly ref: readonly [number, number, number, number];
  readonly label: string;
}

export interface DeskBranchView {
  readonly branchId: string;
  readonly name: string;
  readonly href: string;
  readonly current: boolean;
  readonly detail: string;
}

export interface DeskCaseView {
  readonly contentHash: string;
  readonly label: string;
  readonly starts: readonly { readonly id: string; readonly label: string }[];
}

export type DeskNotice =
  | { readonly kind: "session-only"; readonly text: string }
  | { readonly kind: "conflict"; readonly text: string }
  | { readonly kind: "last-intact"; readonly text: string }
  | { readonly kind: "space"; readonly text: string };

export interface RunDeskView {
  readonly runId: string;
  readonly branchId: string;
  readonly headDigest: string;
  readonly index: number;
  readonly header: RunHeaderView;
  readonly terminal: boolean;
  readonly outcome: string;
  readonly busy: string | null;
  readonly notice: DeskNotice | null;
  readonly actions: readonly DeskActionView[];
  readonly wait: { readonly available: boolean; readonly reason: string | null };
  readonly read: readonly DeskEvidenceView[];
  readonly unread: readonly DeskUnreadView[];
  readonly duties: readonly string[];
  readonly branches: readonly DeskBranchView[];
  readonly decisions: readonly { readonly index: number; readonly label: string }[];
  readonly requested: number | null;
  readonly cases: readonly DeskCaseView[];
  readonly currentCase: string;
  readonly otherSeat: { readonly href: string; readonly label: string } | null;
  /** S5 debrief and branch tree of this branch at its head (`#/run/<branch>/<index>?view=debrief`). */
  readonly debriefHref: string;
}

const EDITION = "Edition 1";

export function seatInfo(seats: readonly SeatInfo[], seat: Seat): SeatInfo | undefined {
  return seats.find((s) => s.seat === seat);
}

export function titleCase(id: string): string {
  return id.split("-").map((w, i) => (i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(" ");
}

export function caseHref(item: CatalogueItem, info: SeatInfo, seed: string | null): string {
  return `#/case/${item.scenarioId}/${item.scenarioVersion}/${info.id}${seed === null ? "" : `?seed=${seed}`}`;
}

export function runHref(branchId: string, index: number): string {
  return `#/run/${branchId}/${String(index)}`;
}

/** S5 for a local branch: the run route with the debrief view (03 §8 `#/run/…` local navigation). */
export function debriefHref(branchId: string, index: number): string {
  return `${runHref(branchId, index)}?view=debrief`;
}

function shortHead(digest: string): string {
  return digest.slice(0, 6);
}

function dailyWords(state: DailyState): string {
  switch (state) {
    case "first-attempt":
      return "first attempt";
    case "resume-first-attempt":
      return "resume first attempt";
    case "completed":
      return "first attempt finished · practice replay";
    case "solution-seen":
      return "solution seen · practice";
  }
}

function latestBranch(run: RunSummary): RunSummary["branches"][number] | undefined {
  return run.branches.reduce<RunSummary["branches"][number] | undefined>((best, b) => (best === undefined || b.index > best.index ? b : best), undefined);
}

/** Seeds this device has already started for a case, newest first. */
function playedSeeds(snapshot: StoreSnapshot, item: CatalogueItem): string[] {
  return snapshot.history.runs.filter((r) => r.contentHash === item.contentHash).map((r) => r.seed);
}

/** A seed not yet started here, else the one after the most recent (neutral, no family shown). */
export function nextVariation(snapshot: StoreSnapshot, item: CatalogueItem): string | null {
  const played = playedSeeds(snapshot, item);
  const seeds = item.starts.map((s) => s.seed);
  const fresh = seeds.find((s) => !played.includes(s));
  if (fresh !== undefined) return fresh;
  const last = played[0];
  const at = last === undefined ? -1 : seeds.indexOf(last);
  return seeds[(at + 1) % seeds.length] ?? null;
}

export function primaryItem(snapshot: StoreSnapshot, seat: Seat, daily: DailyChoice | null): CatalogueItem | undefined {
  if (daily !== null) return seat === "ops" ? daily.pair.ops : daily.pair.talk;
  return snapshot.catalogue.items.find((i) => i.seat === seat);
}

export function managedRuns(snapshot: StoreSnapshot, seats: readonly SeatInfo[]): readonly ManagedRunView[] {
  return snapshot.history.runs.flatMap((r) => {
    const info = seatInfo(seats, r.seat);
    const b = latestBranch(r);
    if (info === undefined || b === undefined) return [];
    const mode = r.mode === "daily" ? ` · Daily ${r.dailyDate ?? ""}` : r.mode === "practice" ? " · practice" : r.mode === "replay" ? " · replay" : "";
    return [{
      runId: r.runId,
      label: `${info.title} · Seed ${r.seed} · ${b.name} · ${clock(b.tick)}`,
      detail: `${r.scenarioId} revision ${r.scenarioVersion}${mode} · ${String(r.branches.length)} branch${r.branches.length === 1 ? "" : "es"} · decision ${String(b.index)} · ${r.inMemoryOnly ? "in memory only" : "saved on device"}${r.origin === "imported" ? " · imported" : ""}`,
      href: runHref(b.branchId, b.index),
      saved: !r.inMemoryOnly,
    }];
  });
}

export function launcherView(snapshot: StoreSnapshot, seats: readonly SeatInfo[], daily: DailyChoice | null, offline: OfflineView, lastSeat: Seat | null): LauncherView {
  const ordered = [...seats].sort((a, b) => (a.seat === lastSeat ? -1 : b.seat === lastSeat ? 1 : 0));
  const resume: EntryLinkView[] = [];
  for (const r of snapshot.history.runs) {
    if (resume.length >= 2) break;
    const info = seatInfo(seats, r.seat);
    const b = latestBranch(r);
    if (info === undefined || b === undefined) continue;
    resume.push({ label: `Resume ${b.name} · ${clock(b.tick)}`, detail: `${info.title} · Seed ${r.seed} · ${EDITION} · decision ${String(b.index)} · ${r.inMemoryOnly ? "in memory only" : "saved on device"}`, href: runHref(b.branchId, b.index) });
  }
  const ledger = ledgerOf(snapshot.practice);
  const practice: EntryLinkView[] = [];
  if (daily !== null) {
    for (const info of ordered) {
      const state = dailyState(ledger, daily.date, info.seat);
      const replay = state === "completed";
      practice.push({
        label: replay ? `Practice replay · Today’s outage · ${info.title}` : `Today’s outage · ${info.title}`,
        detail: `${daily.label} ${daily.date} UTC · ${EDITION} · ${dailyWords(state)}`,
        href: `#/daily/${info.id}${replay ? "?practice=1" : ""}`,
      });
    }
  }
  const first = ordered[0];
  if (first !== undefined) {
    const item = primaryItem(snapshot, first.seat, daily);
    if (item !== undefined) {
      const seed = nextVariation(snapshot, item);
      if (seed !== null) practice.push({ label: `New variation · ${first.title}`, detail: `Seed ${seed} · fresh start at 0:00`, href: caseHref(item, first, seed) });
      const last = snapshot.history.runs.find((r) => r.contentHash === item.contentHash);
      if (last !== undefined) practice.push({ label: `Replay Seed ${last.seed} · ${first.title}`, detail: "Same start, a new root at 0:00", href: `${caseHref(item, first, last.seed)}&mode=replay` });
    }
  }
  const pairHashes = daily === null ? [] : [daily.pair.ops.contentHash, daily.pair.talk.contentHash];
  const cases: EntryLinkView[] = snapshot.catalogue.items.filter((i) => !pairHashes.includes(i.contentHash)).flatMap((item) => {
    const info = seatInfo(seats, item.seat);
    if (info === undefined) return [];
    return [{ label: `${item.scenarioId} · ${info.title}`, detail: `Revision ${item.scenarioVersion} · ${item.author} · ${item.receipt.review === "reviewed" ? "reviewed" : "unreviewed, local play"}`, href: caseHref(item, info, null) }];
  });
  let save: SaveView | null = null;
  const recent = snapshot.history.runs[0];
  const recentBranch = recent === undefined ? undefined : latestBranch(recent);
  if (snapshot.storage.mode === "session-only") {
    save = { state: "session-only", head: recentBranch === undefined ? "none" : recentBranch.branchId.slice(0, 6), tick: recentBranch?.tick ?? 0 };
  } else if (snapshot.storage.warning) {
    save = { state: "space-warning", head: recentBranch?.branchId.slice(0, 6) ?? "none", tick: recentBranch?.tick ?? 0 };
  }
  return {
    symptom: "Shoppers can’t finish checkout.",
    premise: "One incident. You take one seat. A simulated colleague takes the other.",
    seats: seats.map((s) => ({ seat: s.seat, verb: s.verb, title: s.title, sentence: s.sentence, href: s.route })),
    resume,
    practice,
    cases,
    history: { state: snapshot.history.state === "loading" ? "loading" : snapshot.history.runs.length === 0 ? "empty" : "ready", rows: [] },
    save,
    offline,
    files: [{ label: "Import a replay or scenario", detail: "File or paste · checked before it joins this device", href: "#/import" }],
  };
}

function saveState(b: BranchSnapshot, warning: boolean): SaveState {
  switch (b.durability) {
    case "saving":
      return "saving";
    case "saved":
      return warning ? "space-warning" : "saved-on-device";
    case "session-only":
      return "session-only";
    case "conflict":
      return "accepted-in-memory";
    case "last-intact":
      return "last-intact";
  }
}

function modeLabel(run: RunSnapshot, daily: DailyChoice | null): string | null {
  const date = run.record.start[12];
  const label = daily?.label ?? "Local rehearsal Daily";
  switch (run.record.mode) {
    case "daily":
      return `${label} ${date ?? ""} UTC · first attempt`;
    case "practice":
      return date === null ? "Practice" : `${label} ${date} UTC · practice replay`;
    case "replay":
      return "Replay of a seed";
    case "standard":
      return null;
  }
}

export function deskView(snapshot: StoreSnapshot, branchId: string, seats: readonly SeatInfo[], daily: DailyChoice | null, requested: number | null): RunDeskView | null {
  let run: RunSnapshot | undefined;
  let branch: BranchSnapshot | undefined;
  for (const r of snapshot.runs.values()) {
    const found = r.branches.find((b) => b.branchId === branchId);
    if (found !== undefined) {
      run = r;
      branch = found;
    }
  }
  if (run === undefined || branch === undefined) return null;
  const c = run.item.compiled;
  const info = seatInfo(seats, run.record.start[9]);
  const p = branch.projection;
  const obsLabel = (id: string) => c.observations.get(id)?.label ?? id;
  const entityLabel = (id: string) => c.doc.common.entities.find((e) => e.id === id)?.label ?? id;
  const last = branch.decisions[branch.decisions.length - 1];
  const header: RunHeaderView = {
    incident: titleCase(c.doc.incidentId),
    seatTitle: info?.title ?? run.record.start[9],
    seed: Number(run.record.start[8]),
    edition: EDITION,
    mode: modeLabel(run, daily),
    playing: {
      id: branch.branchId,
      name: branch.name,
      title: null,
      parentId: branch.parent?.branchId ?? null,
      parentName: branch.parent?.name ?? null,
      from: branch.parent === null ? null : { kind: "predecision", tick: branch.parent.tick, decision: branch.parent.cursor[0] + 1 },
    },
    lastAccepted: last === undefined ? null : `${last.label} at ${clock(last.tick)}`,
    clock: {
      tick: p.tick,
      horizon: p.horizon,
      mode: p.terminal || p.tick >= p.horizon ? "ended" : p.busy !== null ? "compulsory-busy" : "holding",
      busyUntil: p.busy === null ? null : p.tick + p.busy.remaining,
      busyLabel: p.busy === null ? null : p.busy.verb,
    },
    save: { state: saveState(branch, snapshot.storage.warning), head: shortHead(branch.durable?.digest ?? branch.head.digest), tick: branch.durable?.tick ?? branch.head.tick },
  };
  let notice: DeskNotice | null = null;
  if (branch.durability === "conflict") notice = { kind: "conflict", text: "This branch moved in another tab. Your last decision is kept here in memory." };
  else if (branch.durability === "last-intact") notice = { kind: "last-intact", text: branch.lost ?? "The latest save could not be verified; the last intact save is open." };
  else if (branch.durability === "session-only") notice = { kind: "session-only", text: snapshot.storage.reason ?? "This run is not on the device." };
  else if (snapshot.storage.warning) notice = { kind: "space", text: "Device storage is almost full. Export replays before deleting runs." };
  const actions: DeskActionView[] = p.actions
    .filter((a) => a.verb === "inspect" || a.verb === "change" || a.verb === "request")
    .map((a) => ({
      id: a.id,
      label: a.label,
      cost: a.costTicks === 0 ? "0s" : `+${String(a.costTicks * 30)}s`,
      available: a.available,
      reason: a.available ? null : a.missingEvidence.length > 0 ? `Needs a current reading: ${a.missingEvidence.map(obsLabel).join(", ")}` : p.terminal ? "The run has finished" : "Not available at this boundary",
    }));
  const symbolLabel = (id: string | null) => (id === null ? null : titleCase(id));
  const read: DeskEvidenceView[] = p.read.map((r) => ({
    key: r.key.join("-"),
    label: r.label,
    value: r.value === null ? "— Unknown" : symbolLabel(r.symbol) ?? String(r.value),
    sampled: `Sampled at ${clock(r.sampleTick)}`,
    fresh: r.fresh,
    quality: r.quality,
  }));
  const unread: DeskUnreadView[] = p.unread.map((u) => ({ key: u.key.join("-"), ref: [u.key[0], u.key[1], u.key[2], u.key[3]] as const, label: u.label }));
  const duties = [
    ...p.duties.filter((d) => d.open).map((d) => `${titleCase(entityLabel(d.id))} · ${d.dueTick === null ? "Unscheduled" : `next due ${clock(d.dueTick)}`}${d.acknowledged ? " · acknowledged" : ""}${d.missedCycles > 0 ? ` · ${String(d.missedCycles)} missed` : ""}`),
    ...p.promises.filter((x) => x.state === "open").map((x) => `${titleCase(x.kind)} promised to ${entityLabel(x.recipient)} by ${clock(x.due)}`),
  ];
  const branches: DeskBranchView[] = run.branches.map((b) => ({
    branchId: b.branchId,
    name: b.name,
    href: runHref(b.branchId, b.head.index),
    current: b.branchId === branchId,
    detail: `${clock(b.head.tick)} · decision ${String(b.head.index)}${b.parent === null ? "" : ` · from ${b.parent.name} before decision ${String(b.parent.cursor[0] + 1)}`}`,
  }));
  const seat = run.record.start[9];
  const cases: DeskCaseView[] = snapshot.catalogue.items.filter((i) => i.seat === seat).map((i) => ({
    contentHash: i.contentHash,
    label: `${i.scenarioId} · revision ${i.scenarioVersion}${i.receipt.review === "reviewed" ? "" : " · unreviewed"}`,
    starts: i.starts.map((s) => ({ id: s.id, label: `Seed ${s.seed}` })),
  }));
  const other = seats.find((s) => s.seat !== seat);
  const otherItem = other === undefined ? undefined : snapshot.catalogue.items.find((i) => i.seat === other.seat && i.incidentId === run.item.incidentId && i.pairHash === run.item.pairHash);
  return {
    runId: run.record.runId,
    branchId,
    headDigest: branch.head.digest,
    index: branch.head.index,
    header,
    terminal: p.terminal,
    outcome: p.outcome,
    busy: p.busy === null ? null : `${p.busy.verb} · ${String(p.busy.remaining * 30)}s remaining`,
    notice,
    actions,
    wait: { available: !p.terminal && p.tick < p.horizon && p.busy === null, reason: p.terminal ? "The run has finished" : p.tick >= p.horizon ? "The horizon is reached" : null },
    read,
    unread,
    duties,
    branches,
    decisions: branch.decisions.map((d) => ({ index: d.index, label: `Before decision ${String(d.index)} · ${d.label} at ${clock(d.tick)}` })),
    requested,
    cases,
    currentCase: run.item.contentHash,
    otherSeat: other === undefined || otherItem === undefined ? null : { href: caseHref(otherItem, other, run.record.start[8]), label: `Same seed in ${other.title} · fresh root at 0:00` },
    debriefHref: debriefHref(branchId, branch.head.index),
  };
}
