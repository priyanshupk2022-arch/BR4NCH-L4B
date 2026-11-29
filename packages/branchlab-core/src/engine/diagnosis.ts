/**
 * Root-cause diagnostic judgment at issue time (04 §6 Evidence & Diagnostic Discipline).
 */
import type { DiagnoseArgs, Diagnosis, Id, Proof, Seat } from "../contracts/scenario.ts";
import { EngineFault } from "./fault.ts";
import { findRecord, hasRead, isValidEvidence } from "./knowledge.ts";
import { PHASE } from "./rules.ts";
import type { DiagnosisRecord, Key, ObservationRecord, RunState } from "./state.ts";
import type { Ctx } from "./world.ts";
import { emit } from "./world.ts";

function satisfied(ctx: Ctx, d: RunState, seat: Seat, proofs: readonly Proof[], recs: readonly ObservationRecord[]): boolean {
  return proofs.some((proof) => proof.every((pair) => {
    ctx.meter?.burn(1);
    return recs.some((r) => r.obs === pair[0] && r.symbol === pair[1] && r.quality === "verified" && isValidEvidence(ctx.c, d, seat, r, d.tick));
  }));
}

/**
 * The identifier a link's own mechanism is known by. Links that compete on one path name
 * each other by link ID (05 §1 `pool-hold` / `worker-run` share one mechanism fact), so
 * their own ID is the token. A lone link is identified by its mechanism fact.
 */
export function selfMechanism(all: readonly Diagnosis[], link: Diagnosis): Id {
  return all.some((x) => x.path === link.path && x.id !== link.id && x.alternatives.includes(link.id)) ? link.id : link.mechanism;
}

function namesLink(all: readonly Diagnosis[], link: Diagnosis, id: Id): boolean {
  return id === selfMechanism(all, link) || id === link.id || link.aliases.includes(id);
}

export function canonicalMechanism(all: readonly Diagnosis[], link: Diagnosis, id: Id | null): Id | null {
  if (id === null) return null;
  return namesLink(all, link, id) || id === link.mechanism ? selfMechanism(all, link) : id;
}

/** The link judged for a submission: the one its mechanism names on that path, else the first on the path. */
export function linkFor(all: readonly Diagnosis[], path: Id, mechanism: Id | null): Diagnosis | undefined {
  const onPath = all.filter((x) => x.path === path);
  return (mechanism === null ? undefined : onPath.find((x) => namesLink(all, x, mechanism))) ?? onPath[0];
}

/** Mechanisms not excluded by a read verified finding that contradicts their declared prediction. */
export function plausibleMechanisms(ctx: Ctx, d: RunState, seat: Seat, link: Diagnosis): Id[] {
  const all = [selfMechanism(ctx.c.diagnoses, link), ...link.alternatives];
  return all.filter((m) => {
    for (const check of link.nextChecks) {
      const predicted = check.predictions.find(([mech]) => mech === m);
      if (predicted === undefined) continue;
      for (const rec of d.observations) {
        if (rec.obs !== check.obs || rec.quality !== "verified" || !hasRead(d, seat, rec.key)) continue;
        if (rec.symbol !== null && rec.symbol !== predicted[1]) return false;
      }
    }
    return true;
  });
}

export function discriminates(ctx: Ctx, d: RunState, seat: Seat, link: Diagnosis, actionId: Id | null): boolean {
  if (actionId === null || !ctx.c.actions.has(actionId)) return false;
  const live = plausibleMechanisms(ctx, d, seat, link);
  for (const check of link.nextChecks) {
    if (check.action !== actionId) continue;
    const values = new Set<Id>();
    for (const [mech, value] of check.predictions) if (live.includes(mech)) values.add(value);
    if (values.size >= 2) return true;
  }
  return false;
}

export function judgeDiagnosis(ctx: Ctx, d: RunState, seat: Seat, dx: DiagnoseArgs, cites: readonly Key[], index: number): DiagnosisRecord {
  for (const k of cites) if (!hasRead(d, seat, k)) throw new EngineFault("illegalCitation", "diagnosis cites evidence this seat has not read", {});
  if (!ctx.c.entities.has(dx.path)) throw new EngineFault("unknownId", `unknown path ${dx.path}`, { path: dx.path });
  const recs: ObservationRecord[] = [];
  for (const k of cites) {
    const r = findRecord(d, k);
    if (r !== undefined) recs.push(r);
  }
  const link = linkFor(ctx.c.diagnoses, dx.path, dx.mechanism);
  const partialEnabled = ctx.c.objectives.get(ctx.seat)?.partialAxes.includes("evidence") === true;
  let scopeMet = false;
  let inference = 0;
  let verifiedCause = false;
  let reason = "no diagnosis link on this path";
  if (link !== undefined) {
    scopeMet = satisfied(ctx, d, seat, link.impactProof, recs);
    const mech = canonicalMechanism(ctx.c.diagnoses, link, dx.mechanism);
    const triggerOk = dx.trigger === link.trigger && satisfied(ctx, d, seat, link.triggerProof, recs);
    const mechOk = mech === selfMechanism(ctx.c.diagnoses, link) && satisfied(ctx, d, seat, link.mechanismProof, recs);
    if (dx.certainty === "confirmed" && triggerOk && mechOk) {
      verifiedCause = true;
      inference = 10000;
      reason = "verified trigger and mechanism pair";
    } else if ((dx.certainty === "unknown" || dx.certainty === "suspected") && discriminates(ctx, d, seat, link, dx.nextCheck)) {
      inference = 10000;
      reason = "calibrated uncertainty with a discriminating next check";
    } else if (dx.certainty !== "confirmed" && (triggerOk || mechOk) && partialEnabled) {
      inference = 5000;
      reason = "supported single link labelled partial";
    } else {
      reason = dx.certainty === "confirmed" ? "confirmed cause without a complete verified proof" : "uncertainty without a discriminating next check";
    }
  }
  const key = emit(ctx, d, PHASE.actions, "diagnosis", ctx.player, dx.path, { path: dx.path, scope: scopeMet, inference, verifiedCause }, cites, index);
  const record: DiagnosisRecord = Object.freeze({
    key, seat, tick: d.tick, path: dx.path, trigger: dx.trigger, mechanism: link === undefined ? dx.mechanism : canonicalMechanism(ctx.c.diagnoses, link, dx.mechanism),
    certainty: dx.certainty, cites: Object.freeze([...cites]), nextCheck: dx.nextCheck, scopeMet, inference, verifiedCause, reason,
  });
  d.diagnoses.submissions.push(record);
  return record;
}
