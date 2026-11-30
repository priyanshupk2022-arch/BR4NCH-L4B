/**
 * projectSeat (04 §2, §11): a pure role projection of one physical history.
 */
import type { SeatProjection } from "../contracts/projection.ts";
import { startSeat } from "../contracts/replay.ts";
import type { Seat } from "../contracts/scenario.ts";
import { evaluateRun } from "./evaluateRun.ts";
import { evalCond } from "./expr.ts";
import { findRecord, hasRead, isFresh, latestValid } from "./knowledge.ts";
import { at, lookup, playerRole } from "./model.ts";
import type { CompiledScenario } from "./model.ts";
import { TICK_MS } from "./rules.ts";
import type { RunState } from "./state.ts";
import { seatReads } from "./state.ts";

export function projectSeat(c: CompiledScenario, s: RunState, seat: Seat = startSeat(s.start)): SeatProjection {
  const role = playerRole(c, seat);
  const read = seatReads(s, seat).map((k) => findRecord(s, k)).filter((r) => r !== undefined).map((rec) => ({
    key: rec.key, obs: rec.obs, label: lookup(c.observations, rec.obs, "observation").label, value: rec.value, symbol: rec.symbol,
    sampleTick: rec.sampleTick, expiryTick: rec.expiryTick, fresh: isFresh(rec, s.tick), quality: rec.quality, rows: rec.rows,
  }));
  const unread = s.observations.filter((rec) => rec.seats.includes(seat) && !hasRead(s, seat, rec.key)).map((rec) => ({
    key: rec.key, obs: rec.obs, label: lookup(c.observations, rec.obs, "observation").label,
  }));
  const actions = role.can.map((id) => {
    const a = lookup(c.actions, id, "action");
    const missingEvidence = a.proofNeeded.filter((o) => latestValid(c, s, seat, o, s.tick) === undefined);
    return {
      id, label: a.label, verb: a.verb, costTicks: a.costTicks, effectiveDelay: a.effectiveDelay,
      available: s.terminal === null && s.tick + a.costTicks <= c.horizon && evalCond(c, s, a.guard) && missingEvidence.length === 0, missingEvidence,
    };
  });
  const registers = c.registers.flatMap((r, i) => (r.visibility === "both" || r.visibility === seat ? [[r.id, at(s.registers, i, "register")] as const] : []));
  const groups = seat === "talk" ? c.groups.map((g, i) => {
    const l = at(s.groups, i, "group");
    return { id: g.id, trustBp: l.trust, confidenceBp: l.confidence, pressureBp: l.pressure, moraleBp: l.morale, tickets: l.tickets };
  }) : [];
  const duties = c.duties.flatMap((d, i) => {
    if (d.owner !== role.id && !(c.objectives.get(seat)?.duties.includes(d.id) ?? false)) return [];
    const st = at(s.duties, i, "duty");
    return [{ id: d.id, open: st.open === 1, dueTick: st.open === 1 ? st.cycleDue : null, covered: st.covered === 1, missedCycles: st.missedCycles, acknowledged: st.acknowledged === 1 }];
  });
  const promises = s.promises.filter((p) => p.actor === role.id).map((p) => ({ recipient: p.recipient, kind: p.kind, due: p.due, state: p.state }));
  const labels: [string, string][] = [];
  const hooks = c.doc.variation.hooks;
  if (hooks !== null) {
    const subnet = s.mutations.find(([id]) => id === "c-subnet")?.[1] ?? 0;
    const instance = s.mutations.find(([id]) => id === "d-instance")?.[1] ?? 0;
    labels.push([hooks.subnetEntity, `192.0.2.${String(4 * subnet)}/30`]);
    labels.push([hooks.instanceEntity, `instance-${String(instance).padStart(3, "0")}`]);
  }
  const grade = seat === startSeat(s.start) ? evaluateRun(c, s) : null;
  return {
    seat, role: role.id, tick: s.tick, horizon: c.horizon, tickMs: TICK_MS, cursor: [s.acceptedIndex, s.elapsed],
    busy: s.active === null ? null : { verb: s.active.verb, remaining: s.active.cost - s.elapsed }, terminal: s.terminal !== null,
    outcome: grade?.outcome ?? "in-progress", ttrTicks: grade !== null && s.terminal !== null ? grade.measures.ttrTicks : null, registers, read, unread, actions, groups, duties, promises, labels,
  };
}
