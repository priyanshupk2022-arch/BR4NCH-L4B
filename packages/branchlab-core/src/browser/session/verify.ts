/**
 * Seat feed → S4 verification view and the canonical diagnosis it submits (06a §5 S4, 06b §4,
 * 04 §6 Evidence & Diagnostic Discipline). Shared by both seats.
 *
 * Options come from the public catalogue (diagnosis paths, the trigger facts and mechanisms they
 * compete on, their aliases and declared next checks). Evidence is only what this seat has read.
 * A submitted verdict is the record the engine stored at issue; nothing is inferred here.
 */
import type { Json } from "../../contracts/canonical.ts";
import type { Certainty, Id, Observation } from "../../contracts/scenario.ts";
import type { CompiledScenario } from "../../engine/model.ts";
import { clock } from "../../ui/format.ts";
import type { CommandView, EvidenceRefView, NoteDraft, OptionView, RunHeaderView, VerificationView } from "../../ui/view.ts";
import type { FeedState } from "./feed.ts";
import { commandText, humanizeId, liveClock, openDutyViews, outcomeWords, readValueText } from "./ops.ts";

export interface VerifyInput {
  readonly compiled: CompiledScenario;
  readonly feed: FeedState;
  readonly header: RunHeaderView;
}

const keyId = (key: readonly number[]): string => key.join("-");

function label(c: CompiledScenario, id: Id): string {
  return c.entities.get(id)?.label ?? c.populations.get(id)?.label ?? id;
}

function actionText(c: CompiledScenario, id: Id): string {
  const a = c.actions.get(id);
  if (a === undefined) return humanizeId(id);
  const text = commandText(a);
  return text === "" ? a.label : text;
}

/** What a read observation lets the next person check, from the diagnosis links that name it. */
function distinguishes(c: CompiledScenario, obs: Id): string {
  const roles: string[] = [];
  for (const dx of c.diagnoses) {
    const names = (proofs: readonly (readonly (readonly [Id, Id])[])[]) => proofs.some((p) => p.some(([o]) => o === obs));
    if (names(dx.impactProof)) roles.push(`scoped impact on ${label(c, dx.path)}`);
    if (names(dx.triggerProof)) roles.push(`trigger ${humanizeId(dx.trigger)}`);
    if (names(dx.mechanismProof)) roles.push(`mechanism ${[dx.id, ...dx.alternatives].map(humanizeId).join(" versus ")}`);
  }
  const unique = [...new Set(roles)];
  return unique.length === 0 ? "context only, no diagnosis link names it" : unique.join(" · ");
}

function isEvidence(def: Observation): boolean {
  return def.fact !== null || def.channel[0] === "flow";
}

export function verificationView(input: VerifyInput): VerificationView {
  const { compiled: c, feed, header } = input;
  const clk = feed.clock;
  const objective = c.objectives.get(clk.seat);
  const flow = c.flows.find((f) => f.id === objective?.flow);
  const service = flow === undefined ? "Service" : label(c, flow.service);
  const open = openDutyViews(c, feed);
  const paths = [...new Set(c.diagnoses.map((d) => d.path))].map((id) => ({ id, label: label(c, id) }));
  const triggers = [...new Set(c.diagnoses.map((d) => d.trigger))].map((id) => ({ id, label: humanizeId(id) }));
  const mechanisms: OptionView[] = [];
  for (const dx of c.diagnoses) {
    for (const id of [dx.id, ...dx.aliases]) if (!mechanisms.some((m) => m.id === id)) mechanisms.push({ id, label: humanizeId(id) });
  }
  const checkIds = [...new Set(c.diagnoses.flatMap((d) => d.nextChecks.map((n) => n.action)))];
  const nextChecks = checkIds.map((id) => {
    const owners = c.roleIds.filter((r) => c.roles.get(r)?.can.includes(id) === true).map((r) => label(c, r));
    return { id, label: `${actionText(c, id)}${owners.length === 0 ? "" : ` · run by ${owners.join(", ")}`}` };
  });
  const evidence: EvidenceRefView[] = [];
  const refs: { id: string; key: readonly [number, number, number, number] }[] = [];
  for (const rec of feed.read) {
    const def = c.observations.get(rec.obs);
    if (def === undefined || !isEvidence(def)) continue;
    const value = readValueText(c, feed, rec);
    const id = keyId(rec.key);
    evidence.push({ id, text: value === null ? def.label : `${def.label} · ${value}`, source: `${label(c, def.source)} · received ${clock(rec.key[0])}`, tick: rec.sampleTick, distinguishes: distinguishes(c, rec.obs) });
    refs.push({ id, key: [rec.key[0], rec.key[1], rec.key[2], rec.key[3]] });
  }
  // Observations a diagnosis link names come first, in read order; context-only records follow.
  const named = (id: string) => !evidence.find((e) => e.id === id)?.distinguishes.startsWith("context only");
  evidence.sort((a, b) => Number(named(b.id)) - Number(named(a.id)));
  const last = feed.diagnoses[feed.diagnoses.length - 1];
  const verdict: VerificationView["verdict"] = last === undefined ? null : last.verifiedCause
    ? { state: "supported", statement: `${humanizeId(last.trigger ?? "")} and ${humanizeId(last.mechanism ?? "")} on ${label(c, last.path)} · submitted at ${clock(last.tick)}`, missing: null }
    : last.inference === 5000
      ? { state: "partial", statement: `${last.reason} · submitted at ${clock(last.tick)}`, missing: "the other link of the trigger and mechanism pair" }
      : last.inference === 10000
        ? { state: "calibrated-unknown", statement: `${last.reason} · submitted at ${clock(last.tick)}`, missing: `confirmed cause · next check ${last.nextCheck === null ? "none" : actionText(c, last.nextCheck)}` }
        : { state: "insufficient", statement: `${last.reason} · submitted at ${clock(last.tick)}`, missing: last.certainty === "confirmed" ? "a complete verified trigger and mechanism proof cited from this seat" : "a next check that distinguishes the live explanations" };
  const role = c.roles.get(clk.role);
  const seatChecks = checkIds.flatMap((id) => {
    const a = c.actions.get(id);
    const p = feed.actions.find((x) => x.id === id);
    return a === undefined || p === undefined || role?.can.includes(id) !== true || a.costTicks === 0 ? [] : [{ a, available: p.available && clk.busy === null }];
  });
  const pick = seatChecks.find((x) => x.available) ?? seatChecks[0];
  const getObservation: CommandView | null = pick === undefined || clk.terminal ? null : {
    id: pick.a.id, text: actionText(c, pick.a.id), label: pick.a.label, target: label(c, pick.a.target), costTicks: pick.a.costTicks, kind: "probe",
    available: pick.available, reason: pick.available ? null : "Not available at this boundary.",
  };
  const outcome = clk.terminal
    ? `${service} · this seat ${outcomeWords(clk.outcome)} at ${clock(clk.tick)}`
    : `${service} · ${String(open.length)} open item${open.length === 1 ? "" : "s"} at ${clock(clk.tick)}`;
  const cert = [...feed.read].reverse().find((r) => {
    const def = c.observations.get(r.obs);
    return def !== undefined && def.channel[0] === "flow" && def.channel[2] === "currentCertified";
  });
  const physical = cert === undefined
    ? "No service certificate has been read on this branch."
    : `Latest service certificate read · ${cert.value === 1 ? "certified" : "not certified"} · sampled ${clock(cert.sampleTick)} · received ${clock(cert.key[0])}${cert.fresh ? "" : " · historical"}`;
  return {
    header: { ...header, clock: liveClock(c, feed) },
    outcome,
    physical,
    openWork: open,
    options: { paths, triggers, mechanisms, nextChecks },
    evidence,
    note: { path: paths[0]?.id ?? "", trigger: "", mechanism: "", certainty: "unknown", cites: [], nextCheck: "" },
    verdict,
    getObservation,
    live: {
      refs,
      finishes: [
        { id: "close", label: "Close the incident" },
        { id: "handoff", label: "Hand off with open work" },
        { id: "unresolved", label: "End unresolved" },
      ],
      ended: clk.terminal,
      submitted: feed.diagnoses.length,
    },
  };
}

/** The canonical `diagnose` input of a reviewed note. */
export function noteToDiagnose(view: VerificationView, note: NoteDraft): Json {
  const refs = view.live?.refs ?? [];
  const certainty: Certainty = note.certainty;
  return {
    path: note.path,
    trigger: note.trigger === "" ? null : note.trigger,
    mechanism: note.mechanism === "" ? null : note.mechanism,
    certainty,
    cites: note.cites.flatMap((id) => {
      const k = refs.find((r) => r.id === id)?.key;
      return k === undefined ? [] : [[...k]];
    }),
    nextCheck: note.nextCheck === "" ? null : note.nextCheck,
  };
}
