/**
 * Compiled scenario tables. Produced by content/compile.ts from validated bytes and
 * addressed by contentHash. Lookups are deterministic and sorted by ASCII ID.
 */
import type {
  Action, Auto, Claim, Diagnosis, Duty, Entity, Fact, Flow, FlowRegisterField, Group, Id, Objective, Observation,
  Population, Register, Role, Rule, Scenario, Seat, Start, Unit,
} from "../contracts/scenario.ts";
import { EngineFault } from "./fault.ts";

export type FlowRegs = { readonly [K in FlowRegisterField]: number };

export interface CompiledScenario {
  readonly doc: Scenario;
  readonly contentHash: string;
  readonly commonHash: string;
  readonly pairHash: string;
  readonly horizon: number;
  readonly registers: readonly Register[];
  readonly regIndex: ReadonlyMap<Id, number>;
  readonly flows: readonly Flow[];
  readonly flowIndex: ReadonlyMap<Id, number>;
  readonly flowRegs: readonly FlowRegs[];
  readonly groups: readonly Group[];
  readonly groupIndex: ReadonlyMap<Id, number>;
  readonly duties: readonly Duty[];
  readonly dutyIndex: ReadonlyMap<Id, number>;
  readonly roles: ReadonlyMap<Id, Role>;
  readonly roleIds: readonly Id[];
  readonly seatRole: ReadonlyMap<Seat, Role>;
  readonly entities: ReadonlyMap<Id, Entity>;
  readonly populations: ReadonlyMap<Id, Population>;
  readonly facts: ReadonlyMap<Id, Fact>;
  readonly observations: ReadonlyMap<Id, Observation>;
  readonly streamObs: readonly Observation[];
  readonly claims: ReadonlyMap<Id, Claim>;
  readonly claimList: readonly Claim[];
  readonly diagnoses: readonly Diagnosis[];
  readonly actions: ReadonlyMap<Id, Action>;
  readonly rules: readonly Rule[];
  readonly autos: readonly Auto[];
  readonly objectives: ReadonlyMap<Seat, Objective>;
  readonly starts: ReadonlyMap<Id, Start>;
  /** "roleId>groupId" pairs from role→group informs edges. */
  readonly informs: ReadonlySet<string>;
  /** groupId → responding actor (role→group owns edge). */
  readonly groupResponder: ReadonlyMap<Id, Id>;
  /** Flows certified by some objective. */
  readonly certifiedFlows: ReadonlySet<Id>;
  /** Registers participating in any objective integrity predicate (containment family). */
  readonly integrityRegs: ReadonlySet<Id>;
}

export function lookup<T>(map: ReadonlyMap<Id, T>, id: Id, what: string): T {
  const value = map.get(id);
  if (value === undefined) throw new EngineFault("unknownId", `unknown ${what} "${id}"`, { what, id });
  return value;
}

export function indexOf(map: ReadonlyMap<Id, number>, id: Id, what: string): number {
  const value = map.get(id);
  if (value === undefined) throw new EngineFault("unknownId", `unknown ${what} "${id}"`, { what, id });
  return value;
}

export function at<T>(list: readonly T[], i: number, what: string): T {
  const value = list[i];
  if (value === undefined) throw new EngineFault("invalidIndex", `${what} index ${String(i)} out of range`, { what, index: i });
  return value;
}

export const FLOW_FIELD_UNITS: Readonly<Record<string, Unit>> = {
  offers: "orders", admitted: "orders", refused: "orders", retries: "attempts", served: "orders", queue: "orders",
  rawWaiters: "orders", overflow: "orders", failed: "orders", featureOffers: "orders", cpuBp: "bp", poolBp: "bp",
  failureBp: "bp", latencyMs: "ms", paymentTimeouts: "attempts", currentCertified: "bool", epoch: "count",
};
export const GROUP_FIELD_UNITS: Readonly<Record<string, Unit>> = {
  trustBp: "bp", confidenceBp: "bp", pressureBp: "bp", moraleBp: "bp", tickets: "tickets",
};
export const DUTY_FIELD_UNITS: Readonly<Record<string, Unit>> = {
  open: "bool", acknowledged: "bool", delivered: "bool", dueTick: "tick",
};

export function playerRole(c: CompiledScenario, seat: Seat): Role {
  const role = c.seatRole.get(seat);
  if (role === undefined) throw new EngineFault("unknownId", `no player role for seat ${seat}`, { seat });
  return role;
}

export function seatOfRole(c: CompiledScenario, roleId: Id): Seat | null {
  return lookup(c.roles, roleId, "role").seat;
}
