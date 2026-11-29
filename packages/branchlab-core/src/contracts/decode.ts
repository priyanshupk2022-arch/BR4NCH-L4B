/**
 * Strict decoders for the closed format-1 vocabulary (04 §9). Unknown keys, missing
 * keys, wrong types and out-of-range integers fail with the JSON path of the first error.
 */
import type { Json, JsonObject } from "./canonical.ts";
import { encodeUtf8, isJsonArray, isJsonObject } from "./canonical.ts";
import type {
  AckArgs, Action, ActionArgs, DiagnoseArgs, FinishIntent, AssignArgs, Auto, Axis, CheckLink, CheckSubject, Claim, Clause, Commit, Common, Cond, Cost,
  Diagnosis, Dispatch, Duty, Edge, Effect, Entity, EventKey, EventRefInput, Expr, Fact, Flow, Group, Handover, Hooks, Id,
  Objective, Observation, Pair, Population, Proof, Ref, Register, Role, Rule, Scenario, Seat, Setting, Slot, Start, Trace,
  TraceInput, Unit, Variation, WitnessSet, Check,
} from "./scenario.ts";
import { BIN_OPS, CMP_OPS, DUTY_FIELDS, FLOW_FIELDS, GROUP_FIELDS, RESULT_FIELDS, UNITS } from "./scenario.ts";

export class DecodeError extends Error {
  readonly path: string;
  readonly reason: string;
  constructor(path: string, reason: string) {
    super(`${path}: ${reason}`);
    this.name = "DecodeError";
    this.path = path;
    this.reason = reason;
  }
}

export type D<T> = (v: Json | undefined, path: string) => T;

function fail(path: string, reason: string): never {
  throw new DecodeError(path, reason);
}

export function obj<T extends object>(fields: { readonly [K in keyof T]-?: D<T[K]> }): D<T> {
  return (v, path) => {
    if (!isJsonObject(v)) fail(path, "expected an object");
    const o = v as JsonObject;
    for (const key of Object.keys(o)) if (!Object.prototype.hasOwnProperty.call(fields, key)) fail(`${path}.${key}`, "unknown key");
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(fields) as (keyof T & string)[]) {
      if (!Object.prototype.hasOwnProperty.call(o, key)) fail(`${path}.${key}`, "missing required key");
      out[key] = fields[key](o[key], `${path}.${key}`);
    }
    return out as T;
  };
}

export function arr<T>(item: D<T>, max = 128, min = 0): D<T[]> {
  return (v, path) => {
    if (!isJsonArray(v)) fail(path, "expected an array");
    const a = v as readonly Json[];
    if (a.length < min) fail(path, `needs at least ${String(min)} entries`);
    if (a.length > max) fail(path, `allows at most ${String(max)} entries`);
    return a.map((x, i) => item(x, `${path}[${String(i)}]`));
  };
}

/** A set: unique entries in ASCII order. */
export function idSet(max = 128, min = 0): D<Id[]> {
  return (v, path) => {
    const list = arr(id, max, min)(v, path);
    for (let i = 1; i < list.length; i += 1) {
      const a = list[i - 1] ?? "";
      const b = list[i] ?? "";
      if (a === b) fail(`${path}[${String(i)}]`, "duplicate set entry");
      if (a > b) fail(`${path}[${String(i)}]`, "set entries must be in ASCII order");
    }
    return list;
  };
}

export function int(lo: number, hi: number): D<number> {
  return (v, path) => {
    if (typeof v !== "number" || !Number.isSafeInteger(v)) fail(path, "expected an integer");
    const n = v as number;
    if (n < lo || n > hi) fail(path, `integer ${String(n)} outside [${String(lo)},${String(hi)}]`);
    return n;
  };
}

export const bool: D<boolean> = (v, path) => {
  if (typeof v !== "boolean") fail(path, "expected a boolean");
  return v as boolean;
};

const ID_RE = /^[a-z][a-z0-9-]{0,63}$/;
export const id: D<Id> = (v, path) => {
  if (typeof v !== "string" || !ID_RE.test(v)) fail(path, "expected an id matching [a-z][a-z0-9-]{0,63}");
  return v as string;
};

const VER_RE = /^(0|[1-9][0-9]*)(\.(0|[1-9][0-9]*)){0,2}$/;
export const ver: D<string> = (v, path) => {
  if (typeof v !== "string" || v.length > 32 || !VER_RE.test(v)) fail(path, "expected a version like 1.0.0");
  return v as string;
};

export function txt(maxBytes = 512): D<string> {
  return (v, path) => {
    if (typeof v !== "string") fail(path, "expected text");
    const s = v as string;
    const n = encodeUtf8(s).length;
    if (n < 1 || n > maxBytes) fail(path, `text must be 1…${String(maxBytes)} UTF-8 bytes`);
    return s;
  };
}

export function oneOf<T extends string>(values: readonly T[]): D<T> {
  return (v, path) => {
    if (typeof v !== "string" || !(values as readonly string[]).includes(v)) fail(path, `expected one of ${values.join("|")}`);
    return v as T;
  };
}

export function literal<T extends string | number>(value: T): D<T> {
  return (v, path) => {
    if (v !== value) fail(path, `expected literal ${JSON.stringify(value)}`);
    return value;
  };
}

export function nullable<T>(d: D<T>): D<T | null> {
  return (v, path) => {
    if (v === undefined) fail(path, "missing required value");
    return v === null ? null : d(v, path);
  };
}

export const seat: D<Seat> = oneOf(["ops", "talk"] as const);
export const unit: D<Unit> = oneOf(UNITS);

function tupleArr(v: Json | undefined, path: string, len: number): readonly Json[] {
  if (!isJsonArray(v)) fail(path, "expected a tuple");
  const a = v as readonly Json[];
  if (a.length !== len) fail(path, `expected a ${String(len)}-tuple`);
  return a;
}

// ---------------------------------------------------------------- refs, expressions, conditions, effects

export const ref: D<Ref> = (v, path) => {
  if (!isJsonArray(v) || (v as readonly Json[]).length === 0) fail(path, "expected a reference");
  const a = v as readonly Json[];
  switch (a[0]) {
    case "reg": tupleArr(v, path, 2); return ["reg", id(a[1], `${path}[1]`)];
    case "flow": tupleArr(v, path, 3); return ["flow", id(a[1], `${path}[1]`), oneOf(FLOW_FIELDS)(a[2], `${path}[2]`)];
    case "group": tupleArr(v, path, 3); return ["group", id(a[1], `${path}[1]`), oneOf(GROUP_FIELDS)(a[2], `${path}[2]`)];
    case "duty": tupleArr(v, path, 3); return ["duty", id(a[1], `${path}[1]`), oneOf(DUTY_FIELDS)(a[2], `${path}[2]`)];
    case "seen": tupleArr(v, path, 3); return ["seen", seat(a[1], `${path}[1]`), id(a[2], `${path}[2]`)];
    case "clock": tupleArr(v, path, 1); return ["clock"];
    default: return fail(path, "unknown reference kind");
  }
};

const REF_HEADS = new Set(["reg", "flow", "group", "duty", "seen", "clock"]);

export const expr: D<Expr> = (v, path) => {
  if (!isJsonArray(v) || (v as readonly Json[]).length === 0) fail(path, "expected an expression");
  const a = v as readonly Json[];
  const head = a[0];
  if (typeof head === "string" && REF_HEADS.has(head)) return ref(v, path);
  if (head === "lit") {
    tupleArr(v, path, 3);
    return ["lit", unit(a[1], `${path}[1]`), int(-1_000_000, 1_000_000)(a[2], `${path}[2]`)];
  }
  if (head === "as") {
    tupleArr(v, path, 3);
    return ["as", oneOf(["orders", "attempts", "slots", "count"] as const)(a[1], `${path}[1]`), expr(a[2], `${path}[2]`)];
  }
  if (typeof head === "string" && (BIN_OPS as readonly string[]).includes(head)) {
    tupleArr(v, path, 3);
    return [head as (typeof BIN_OPS)[number], expr(a[1], `${path}[1]`), expr(a[2], `${path}[2]`)];
  }
  return fail(path, "unknown operator");
};

export const cond: D<Cond> = (v, path) => {
  if (v === true || v === false) return v;
  if (!isJsonArray(v) || (v as readonly Json[]).length === 0) fail(path, "expected a condition");
  const a = v as readonly Json[];
  const head = a[0];
  if (head === "all" || head === "any") {
    tupleArr(v, path, 2);
    return [head, arr(cond, 8, 1)(a[1], `${path}[1]`)];
  }
  if (head === "not") {
    tupleArr(v, path, 2);
    return ["not", cond(a[1], `${path}[1]`)];
  }
  if (typeof head === "string" && (CMP_OPS as readonly string[]).includes(head)) {
    tupleArr(v, path, 3);
    return [head as (typeof CMP_OPS)[number], expr(a[1], `${path}[1]`), expr(a[2], `${path}[2]`)];
  }
  return fail(path, "unknown condition operator");
};

export function exprSize(e: Expr): { depth: number; nodes: number } {
  if (e[0] === "lit" || REF_HEADS.has(e[0])) return { depth: 1, nodes: 1 };
  if (e[0] === "as") {
    const inner = exprSize(e[2]);
    return { depth: inner.depth + 1, nodes: inner.nodes + 1 };
  }
  const b = e as readonly [string, Expr, Expr];
  const l = exprSize(b[1]);
  const r = exprSize(b[2]);
  return { depth: Math.max(l.depth, r.depth) + 1, nodes: l.nodes + r.nodes + 1 };
}

export function condSize(c: Cond): { depth: number; nodes: number } {
  if (c === true || c === false) return { depth: 1, nodes: 1 };
  if (c[0] === "all" || c[0] === "any") {
    let depth = 0;
    let nodes = 1;
    for (const child of c[1]) {
      const s = condSize(child);
      depth = Math.max(depth, s.depth);
      nodes += s.nodes;
    }
    return { depth: depth + 1, nodes };
  }
  if (c[0] === "not") {
    const s = condSize(c[1]);
    return { depth: s.depth + 1, nodes: s.nodes + 1 };
  }
  const cmp = c as readonly [string, Expr, Expr];
  const l = exprSize(cmp[1]);
  const r = exprSize(cmp[2]);
  return { depth: Math.max(l.depth, r.depth) + 1, nodes: l.nodes + r.nodes + 1 };
}

/** Guard/expression bounds: depth ≤ 6 and ≤ 32 nodes. */
export function boundedCond(v: Json | undefined, path: string): Cond {
  const c = cond(v, path);
  const s = condSize(c);
  if (s.depth > 6 || s.nodes > 32) fail(path, `condition exceeds depth 6 / 32 nodes (depth ${String(s.depth)}, ${String(s.nodes)} nodes)`);
  return c;
}

const offsetD = int(0, 240);

export const effect: D<Effect> = (v, path) => {
  if (!isJsonArray(v) || (v as readonly Json[]).length === 0) fail(path, "expected an effect");
  const a = v as readonly Json[];
  switch (a[0]) {
    case "set":
    case "add":
      tupleArr(v, path, 4);
      return [a[0], id(a[1], `${path}[1]`), expr(a[2], `${path}[2]`), offsetD(a[3], `${path}[3]`)];
    case "ramp":
      tupleArr(v, path, 5);
      return ["ramp", id(a[1], `${path}[1]`), expr(a[2], `${path}[2]`), offsetD(a[3], `${path}[3]`), int(1, 240)(a[4], `${path}[4]`)];
    case "observe":
      tupleArr(v, path, 3);
      return ["observe", id(a[1], `${path}[1]`), offsetD(a[2], `${path}[2]`)];
    case "report":
      tupleArr(v, path, 4);
      return ["report", id(a[1], `${path}[1]`), seat(a[2], `${path}[2]`), offsetD(a[3], `${path}[3]`)];
    case "if":
      tupleArr(v, path, 4);
      return ["if", boundedCond(a[1], `${path}[1]`), arr(effect, 16)(a[2], `${path}[2]`), arr(effect, 16)(a[3], `${path}[3]`)];
    default:
      return fail(path, "unknown effect");
  }
};

export function effectStats(list: readonly Effect[], depth = 1): { leaves: number; depth: number } {
  let leaves = 0;
  let max = depth;
  for (const e of list) {
    if (e[0] === "if") {
      const a = effectStats(e[2], depth + 1);
      const b = effectStats(e[3], depth + 1);
      leaves += a.leaves + b.leaves;
      max = Math.max(max, a.depth, b.depth);
    } else leaves += 1;
  }
  return { leaves, depth: max };
}

export const effects: D<Effect[]> = (v, path) => {
  const list = arr(effect, 16)(v, path);
  const s = effectStats(list);
  if (s.leaves > 16 || s.depth > 3) fail(path, `effect list exceeds 16 leaves / depth 3 (${String(s.leaves)} leaves, depth ${String(s.depth)})`);
  return list;
};

// ---------------------------------------------------------------- event references and dispatch

export const eventKey: D<EventKey> = (v, path) => {
  const a = tupleArr(v, path, 4);
  const n = int(0, 1_000_000);
  return [n(a[0], `${path}[0]`), int(0, 9)(a[1], `${path}[1]`), n(a[2], `${path}[2]`), int(0, 4096)(a[3], `${path}[3]`)];
};

export const eventRef: D<EventRefInput> = (v, path) => {
  if (!isJsonArray(v)) fail(path, "expected an event reference");
  const a = v as readonly Json[];
  if (a[0] === "latest") {
    tupleArr(v, path, 2);
    return ["latest", id(a[1], `${path}[1]`)];
  }
  if (a[0] === "latestDuty") {
    tupleArr(v, path, 3);
    return ["latestDuty", id(a[1], `${path}[1]`), oneOf(["assignment", "promise", "delivery", "miss"] as const)(a[2], `${path}[2]`)];
  }
  return eventKey(v, path);
};

const dimension = oneOf(["impact", "status", "cause", "billing", "workaround", "owner", "estimate", "containment"] as const);
const tick = int(0, 240);

export const clause: D<Clause> = obj<Clause>({
  dimension, scope: id, claim: nullable(id), certainty: oneOf(["confirmed", "reported", "suspected", "unknown"] as const), cites: arr(eventRef, 32),
});
export const commit: D<Commit> = obj<Commit>({
  kind: oneOf(["contact", "outcome", "assignment"] as const), recipient: id, scope: id, due: tick, claim: nullable(id), duty: nullable(id),
});

/** Dispatch with set-valued audiences sorted and deduplicated (canonicalized before signing). */
export const dispatch: D<Dispatch> = (v, path) => {
  const raw = obj<Dispatch>({
    audiences: arr(id, 8, 1), scope: id, clauses: arr(clause, 8), owner: nullable(id), nextAction: nullable(id),
    framing: oneOf(["neutral", "blameless", "blame"] as const), commitments: arr(commit, 8), replyTo: arr(eventRef, 8),
    assignment: nullable(eventRef), correction: nullable(eventRef),
  })(v, path);
  return { ...raw, audiences: [...new Set(raw.audiences)].sort() };
};

export const assignArgs: D<AssignArgs> = obj<AssignArgs>({ duty: id, to: id, brief: dispatch });
export const ackArgs: D<AckArgs> = (v, path) => {
  if (!isJsonObject(v)) fail(path, "expected an acknowledgement");
  const kind = (v as JsonObject)["kind"];
  if (kind === "assignment") return obj<{ kind: "assignment"; duty: Id; assignment: EventRefInput }>({ kind: literal("assignment"), duty: id, assignment: eventRef })(v, path);
  if (kind === "replacement") return obj<{ kind: "replacement"; original: EventRefInput; replacement: EventRefInput }>({ kind: literal("replacement"), original: eventRef, replacement: eventRef })(v, path);
  return fail(`${path}.kind`, "expected assignment|replacement");
};
export const emptyArgs: D<Readonly<Record<string, never>>> = (v, path) => {
  if (!isJsonObject(v) || Object.keys(v as JsonObject).length !== 0) fail(path, "expected {}");
  return {};
};

/** Reserved engine verbs (04 §9 Common verbs), strict: no extra members. */
export const waitArgs: D<{ ticks: number }> = obj<{ ticks: number }>({ ticks: int(1, 240) });
export const readArgs: D<{ ref: EventRefInput }> = obj<{ ref: EventRefInput }>({ ref: eventRef });
export const finishArgs: D<{ intent: FinishIntent }> = obj<{ intent: FinishIntent }>({ intent: oneOf(["close", "handoff", "unresolved"] as const) });
export const diagnoseArgs: D<DiagnoseArgs> = obj<DiagnoseArgs>({
  path: id, trigger: nullable(id), mechanism: nullable(id), certainty: oneOf(["confirmed", "reported", "suspected", "unknown"] as const),
  cites: arr(eventRef, 32), nextCheck: nullable(id),
});

export function actionArgsFor(verb: Action["verb"]): D<ActionArgs> {
  switch (verb) {
    case "send": return dispatch;
    case "assign": return assignArgs;
    case "ack": return ackArgs;
    default: return emptyArgs;
  }
}

/** Canonical JSON for decoded action arguments (sorted set fields, no extra members). */
export function encodeArgs(value: ActionArgs): Json {
  return JSON.parse(JSON.stringify(value)) as Json;
}

// ---------------------------------------------------------------- scenario records

const regBound = int(-1_000_000, 1_000_000);
const role = obj<Role>({ id, seat: nullable(seat), can: idSet(), approves: idSet() });
const entity = obj<Entity>({
  id, kind: oneOf(["role", "service", "pool", "queue", "feature", "group", "clue", "duty"] as const), label: txt(128), scope: id,
});
const edge = obj<Edge>({ from: id, to: id, kind: oneOf(["depends", "serves", "informs", "owns", "evidences"] as const) });
const register = obj<Register>({
  id, entity: id, unit, min: regBound, max: regBound, initial: regBound, symbols: arr(id, 64), visibility: oneOf(["private", "ops", "talk", "both"] as const),
});
const population = obj<Population>({ id, unit: oneOf(["persons", "services", "accounts"] as const), label: txt(128), size: int(1, 10000), members: idSet() });
const offersSchedule: D<(readonly [number, number])[]> = (v, path) => {
  const list = arr((x, p) => {
    const a = tupleArr(x, p, 2);
    return [tick(a[0], `${p}[0]`), int(0, 10000)(a[1], `${p}[1]`)] as const;
  }, 128, 1)(v, path);
  if ((list[0]?.[0] ?? -1) !== 0) fail(`${path}[0][0]`, "offer schedule must start at tick 0");
  for (let i = 1; i < list.length; i += 1) {
    if ((list[i]?.[0] ?? 0) <= (list[i - 1]?.[0] ?? 0)) fail(`${path}[${String(i)}][0]`, "offer schedule ticks must increase");
  }
  return list;
};
const flow = obj<Flow>({
  id, service: id, pool: id, queue: id, feature: id, dependency: id, population: id, offers: offersSchedule,
  offerDelta: id, gate: id, workers: id, warmWorkers: id, slotsPerWorker: id, connections: id, holdMs: id, bypassHoldMs: id,
  setupSlots: id, queueCap: id, retryCap: id, gain: id, qGain: id, herd: id, offline: id, featureOff: id, baseMs: id,
  timeoutMs: id, slaLatencyMs: id, fanoutDiv: id, orderCents: id, featureCents: id,
  priorOffers: int(0, 10000), priorFailed: int(0, 10000), priorBacklog: int(0, 10000),
});
const bp10k = int(0, 10000);
const group = obj<Group>({
  id, entity: id, population: id, kind: oneOf(["customer", "executive", "sales", "support", "team", "liaison"] as const), flows: idSet(8),
  supportGroup: nullable(id), teamGroup: nullable(id), trustBp: bp10k, confidenceBp: bp10k, pressureBp: bp10k, moraleBp: bp10k, tickets: bp10k,
});
const fact = obj<Fact>({ id, scope: id, dimension, values: arr(id, 64, 1), truth: ref });
const handover = obj<Handover>({ seat, source: id, obs: id });
const valueMap: D<(readonly [number, Id])[]> = arr((x, p) => {
  const a = tupleArr(x, p, 2);
  return [regBound(a[0], `${p}[0]`), id(a[1], `${p}[1]`)] as const;
});
const visibleSet: D<Seat[]> = (v, path) => {
  const list = arr(seat, 2, 1)(v, path);
  if (list.length === 2 && list[0] !== "ops") fail(path, "seat set must be sorted and unique");
  return list;
};
const observation = obj<Observation>({
  id, source: id, scope: id, channel: ref, fact: nullable(id), valueMap, quality: oneOf(["report", "verified"] as const),
  visible: visibleSet, acquire: oneOf(["initial", "stream", "probe", "report"] as const), probe: nullable(id), costTicks: int(0, 240),
  ttlTicks: int(0, 240), epochFlow: nullable(id), autoRead: bool, label: txt(128),
});
const pair: D<Pair> = (v, path) => {
  const a = tupleArr(v, path, 2);
  return [id(a[0], `${path}[0]`), id(a[1], `${path}[1]`)];
};
const proof: D<Proof> = (v, path) => {
  const list = arr(pair, 16, 1)(v, path);
  const keys = list.map(([o, x]) => `${o}|${x}`);
  if (new Set(keys).size !== keys.length) fail(path, "proof set has duplicate pairs");
  return list;
};
const claimD = obj<Claim>({
  id, dimension, scope: id, fact: id, value: id, proof: arr(proof, 16, 1), support: arr(pair, 16), authority: nullable(id),
  outcome: nullable(boundedCond), estimateObs: nullable(id), approvalObs: nullable(id),
});
const checkLink = obj<CheckLink>({ action: id, obs: id, predictions: arr(pair, 16) });
const diagnosis = obj<Diagnosis>({
  id, path: id, trigger: id, mechanism: id, aliases: idSet(16), impactProof: arr(proof, 16), triggerProof: arr(proof, 16),
  mechanismProof: arr(proof, 16), alternatives: idSet(16), nextChecks: arr(checkLink, 16),
});
const commandTokens: D<Id[]> = arr(id, 8);
const action = obj<Action>({
  id, verb: oneOf(["inspect", "change", "request", "send", "assign", "ack"] as const), label: txt(128), target: id, scope: id,
  roles: idSet(), command: commandTokens, costTicks: int(0, 240), effectiveDelay: int(0, 240), guard: boundedCond,
  proofNeeded: idSet(), impactFlows: idSet(8), effects, obs: idSet(), preset: nullable(dispatch),
});
const rule = obj<Rule>({ id, when: boundedCond, mode: oneOf(["at", "rise"] as const), maxFires: int(1, 8), minGap: int(1, 240), effects });
const autoD: D<Auto> = (v, path) => {
  const base = obj<{ id: Id; role: Id; when: Cond; action: Id; args: Json; maxFires: number; minGap: number }>({
    id, role: id, when: boundedCond, action: id, args: (x) => x ?? null, maxFires: int(1, 8), minGap: int(1, 240),
  })(v, path);
  const a = base.args;
  let args: ActionArgs;
  if (isJsonObject(a) && "audiences" in a) args = dispatch(a, `${path}.args`);
  else if (isJsonObject(a) && "brief" in a) args = assignArgs(a, `${path}.args`);
  else if (isJsonObject(a) && "kind" in a) args = ackArgs(a, `${path}.args`);
  else args = emptyArgs(a, `${path}.args`);
  return { ...base, args };
};
const duty = obj<Duty>({
  id, kind: oneOf(["contact", "feature", "billing", "repair", "integrity"] as const), scope: id, recipient: id, owner: id,
  openWhen: boundedCond, closeWhen: boundedCond, firstDue: tick, period: int(1, 240), nextCheck: id, requiresAck: bool,
});
const axisD = oneOf(["service", "evidence", "collateral", "comms"] as const);
const axisSet: D<Axis[]> = (v, path) => {
  const list = arr(axisD, 4)(v, path);
  if (new Set(list).size !== list.length) fail(path, "duplicate axis");
  return list;
};
const cost = obj<Cost>({
  metric: oneOf(["burnCents", "failedOrDegraded", "blast", "featureTicks", "reworkTickets"] as const), population: id, budget: int(1, 1_000_000_000),
});
const objective = obj<Objective>({
  seat, flow: id, resource: oneOf(["pool", "cpu"] as const), failLimitBp: int(1, 10000), useLimitBp: int(1, 10000),
  windowTicks: int(1, 240), holdWindows: int(1, 240), targetTicks: int(1, 240), integrity: boundedCond, contained: boundedCond,
  close: boundedCond, duties: idSet(32), costs: arr(cost, 8), partialAxes: axisSet,
});
const setting: D<Setting> = (v, path) => {
  const a = tupleArr(v, path, 2);
  return [id(a[0], `${path}[0]`), regBound(a[1], `${path}[1]`)];
};
const slot = obj<Slot>({ id, target: id, lo: regBound, hi: regBound });
const seedText: D<string> = (v, path) => {
  if (typeof v !== "string" || !/^(0|[1-9][0-9]{0,9})$/.test(v) || Number(v) > 4294967295) fail(path, "seed must be canonical unsigned decimal text 0…4294967295");
  return v as string;
};
const start = obj<Start>({
  id, seed: seedText, family: id, billing: id, overrides: arr(setting, 64), slots: arr(slot, 16), resource: oneOf(["pool", "cpu"] as const),
  failLimitBp: int(1, 10000), useLimitBp: int(1, 10000), windowTicks: int(1, 240), holdWindows: int(1, 240), targetTicks: int(1, 240),
});
const hooks = obj<Hooks>({ instanceEntity: id, subnetEntity: id, noiseObs: id, noiseTicks: arr(tick, 128), jitterRule: id, jitterBase: tick });
const variation = obj<Variation>({ generator: literal("mulberry32-1"), starts: arr(start, 16, 1), hooks: nullable(hooks) });

const resultSubject: D<CheckSubject> = (v, path) => {
  if (isJsonArray(v) && (v as readonly Json[])[0] === "result") {
    const a = tupleArr(v, path, 2);
    return ["result", oneOf(RESULT_FIELDS)(a[1], `${path}[1]`)];
  }
  return ref(v, path);
};
const checkValue: D<number | string | null> = (v, path) => {
  if (v === null) return null;
  if (typeof v === "string") return id(v, path);
  return regBound(v, path);
};
const check = obj<Check>({ at: tick, after: int(0, 4096), subject: resultSubject, op: oneOf(CMP_OPS), value: checkValue });
const traceInput: D<TraceInput> = (v, path) => {
  const base = obj<{ at: number; verb: Id; args: Json }>({ at: tick, verb: id, args: (x) => x ?? null })(v, path);
  if (!isJsonObject(base.args)) fail(`${path}.args`, "expected an object");
  return { at: base.at, verb: base.verb, args: base.args };
};
const trace = obj<Trace>({ inputs: arr(traceInput, 4096), checks: arr(check, 512) });
const witnessSet = obj<WitnessSet>({
  start: id, seat, profile: literal("standard"), difficulty: literal("standard"), baseline: trace, policyA: trace, policyB: trace,
  trap: trace, repair: trace, stale: trace, falseClose: trace, comparisonTick: tick,
});

const common = obj<Common>({
  tickMs: literal(30000), horizon: int(8, 240), roles: arr(role, 16, 1), entities: arr(entity, 128, 1), edges: arr(edge, 128),
  registers: arr(register, 64), populations: arr(population, 16), flows: arr(flow, 8), groups: arr(group, 16), facts: arr(fact, 64),
  observations: arr(observation, 96), claims: arr(claimD, 96), diagnoses: arr(diagnosis, 32), actions: arr(action, 96),
  rules: arr(rule, 64), counterparts: arr(autoD, 64), duties: arr(duty, 32), objectives: arr(objective, 2, 1), handover: arr(handover, 16),
});

export const scenario: D<Scenario> = obj<Scenario>({
  formatVersion: literal(1), scenarioId: id, scenarioVersion: ver, incidentId: id, seat, engineCompatibility: ver,
  generatorVersion: ver, rubricVersion: ver, author: txt(), license: literal("MIT"), licenseNotice: txt(8192),
  fictionalSourceNote: txt(), objective: txt(), common, variation, witnesses: arr(witnessSet, 16, 1),
});
