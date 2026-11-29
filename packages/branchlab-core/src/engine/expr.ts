/**
 * Bounded typed expressions and conditions (04 §9). Missing values propagate null and
 * every comparison with null is false, including `ne`.
 */
import type { Cond, Expr, Ref } from "../contracts/scenario.ts";
import type { Meter } from "./budget.ts";
import { EngineFault } from "./fault.ts";
import { latestValid } from "./knowledge.ts";
import { at, indexOf } from "./model.ts";
import type { CompiledScenario } from "./model.ts";
import type { RunState } from "./state.ts";

export function flowField(c: CompiledScenario, s: RunState, flowId: string, field: string): number | null {
  const fi = indexOf(c.flowIndex, flowId, "flow");
  const ledger = at(s.flows, fi, "flow ledger");
  const proof = at(s.proofs, fi, "proof epoch");
  if (field === "currentCertified") return proof.certified;
  if (field === "epoch") return proof.epoch;
  const row = ledger.row;
  if (row === null) {
    const flow = at(c.flows, fi, "flow");
    if (field === "offers") return flow.priorOffers;
    if (field === "failed") return flow.priorFailed;
    if (field === "queue") return flow.priorBacklog;
    return null;
  }
  switch (field) {
    case "offers": return row.offers;
    case "admitted": return row.admitted;
    case "refused": return row.refused;
    case "retries": return row.retries;
    case "served": return row.served;
    case "queue": return row.queue;
    case "rawWaiters": return row.rawWaiters;
    case "overflow": return row.overflow;
    case "failed": return row.failed;
    case "featureOffers": return row.featureOffers;
    case "cpuBp": return row.cpuBp;
    case "poolBp": return row.poolBp;
    case "failureBp": return row.failureBp;
    case "latencyMs": return row.latencyMs;
    case "paymentTimeouts": return row.paymentTimeouts;
    default:
      throw new EngineFault("unknownId", `unknown flow field "${field}"`, { field });
  }
}

export function evalRef(c: CompiledScenario, s: RunState, ref: Ref): number | null {
  switch (ref[0]) {
    case "reg":
      return at(s.registers, indexOf(c.regIndex, ref[1], "register"), "register");
    case "flow":
      return flowField(c, s, ref[1], ref[2]);
    case "group": {
      const g = at(s.groups, indexOf(c.groupIndex, ref[1], "group"), "group");
      switch (ref[2]) {
        case "trustBp": return g.trust;
        case "confidenceBp": return g.confidence;
        case "pressureBp": return g.pressure;
        case "moraleBp": return g.morale;
        case "tickets": return g.tickets;
      }
      break;
    }
    case "duty": {
      const d = at(s.duties, indexOf(c.dutyIndex, ref[1], "duty"), "duty");
      switch (ref[2]) {
        case "open": return d.open;
        case "acknowledged": return d.assignment === null ? null : d.acknowledged;
        case "delivered": return d.covered;
        case "dueTick": return d.open === 1 ? d.cycleDue : null;
      }
      break;
    }
    case "seen":
      return latestValid(c, s, ref[1], ref[2], s.tick) === undefined ? 0 : 1;
    case "clock":
      return s.tick;
  }
  throw new EngineFault("badInput", "unknown reference", {});
}

export function evalExpr(c: CompiledScenario, s: RunState, e: Expr, meter?: Meter): number | null {
  meter?.burn(1);
  switch (e[0]) {
    case "lit":
      return e[2];
    case "as":
      return evalExpr(c, s, e[2], meter);
    case "add":
    case "sub":
    case "min":
    case "max": {
      const a = evalExpr(c, s, e[1], meter);
      const b = evalExpr(c, s, e[2], meter);
      if (a === null || b === null) return null;
      const r = e[0] === "add" ? a + b : e[0] === "sub" ? a - b : e[0] === "min" ? Math.min(a, b) : Math.max(a, b);
      if (!Number.isSafeInteger(r)) throw new EngineFault("unsafeInteger", "expression overflow", {});
      return r;
    }
    default:
      return evalRef(c, s, e);
  }
}

export function evalCond(c: CompiledScenario, s: RunState, cond: Cond, meter?: Meter): boolean {
  meter?.burn(1);
  if (cond === true) return true;
  if (cond === false) return false;
  switch (cond[0]) {
    case "all":
      return cond[1].every((child) => evalCond(c, s, child, meter));
    case "any":
      return cond[1].some((child) => evalCond(c, s, child, meter));
    case "not":
      return !evalCond(c, s, cond[1], meter);
    default: {
      const a = evalExpr(c, s, cond[1], meter);
      const b = evalExpr(c, s, cond[2], meter);
      if (a === null || b === null) return false;
      switch (cond[0]) {
        case "eq": return a === b;
        case "ne": return a !== b;
        case "lt": return a < b;
        case "le": return a <= b;
        case "gt": return a > b;
        case "ge": return a >= b;
      }
    }
  }
  return false;
}
