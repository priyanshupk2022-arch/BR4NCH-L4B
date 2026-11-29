/**
 * Compile a decoded format-1 scenario (04 §9, §10 stage 1): resolve references,
 * unit-check expressions, enforce one-writer ownership and permission-safe visibility.
 */
import { hashJson } from "../contracts/canonical.ts";
import type { Json } from "../contracts/canonical.ts";
import { DecodeError, actionArgsFor, encodeArgs } from "../contracts/decode.ts";
import type {
  Action, Auto, Cond, Effect, Expr, Flow, FlowRegisterField, Id, Observation, Proof, Ref, Register, Role, Scenario, Seat, Unit,
} from "../contracts/scenario.ts";
import { FLOW_REGISTER_FIELDS, RESERVED_VERBS } from "../contracts/scenario.ts";
import { DUTY_FIELD_UNITS, FLOW_FIELD_UNITS, GROUP_FIELD_UNITS } from "../engine/model.ts";
import type { CompiledScenario, FlowRegs } from "../engine/model.ts";
import { ENGINE_VERSION, GENERATOR_VERSION, RUBRIC_VERSION } from "../engine/rules.ts";

function fail(path: string, reason: string): never {
  throw new DecodeError(path, reason);
}

function byId<T extends { readonly id: Id }>(list: readonly T[], path: string): Map<Id, T> {
  const map = new Map<Id, T>();
  list.forEach((item, i) => {
    if (map.has(item.id)) fail(`${path}[${String(i)}].id`, `duplicate id "${item.id}"`);
    map.set(item.id, item);
  });
  return map;
}

function sortById<T extends { readonly id: Id }>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Component domains a flow register's declared bounds must nest inside (04 §3). */
const FLOW_DOMAINS: Readonly<Record<FlowRegisterField, readonly [Unit, number, number]>> = {
  offerDelta: ["orders", -10000, 10000], gate: ["bp", 0, 10000], workers: ["workers", 0, 64], warmWorkers: ["workers", 0, 64],
  slotsPerWorker: ["slots", 1, 10000], connections: ["connections", 0, 256], holdMs: ["ms", 1, 30000], bypassHoldMs: ["ms", 1, 30000],
  setupSlots: ["slots", 0, 10000], queueCap: ["orders", 0, 10000], retryCap: ["attempts", 0, 10000], gain: ["bp", 0, 40000],
  qGain: ["bp", 0, 40000], herd: ["attempts", 0, 10000], offline: ["bool", 0, 1], featureOff: ["bool", 0, 1], baseMs: ["ms", 0, 120000],
  timeoutMs: ["ms", 0, 120000], slaLatencyMs: ["ms", 1, 120000], fanoutDiv: ["count", 1, 1000], orderCents: ["cents", 0, 1_000_000],
  featureCents: ["cents", 0, 1_000_000],
};

const ENTITY_KIND_FOR: Readonly<Record<string, string>> = { service: "service", pool: "pool", queue: "queue", feature: "feature", dependency: "service" };

interface Tables {
  readonly doc: Scenario;
  readonly regs: Map<Id, Register>;
  readonly flows: Map<Id, Flow>;
  readonly groups: Map<Id, unknown>;
  readonly duties: Map<Id, unknown>;
  readonly obs: Map<Id, Observation>;
  readonly entities: Map<Id, { kind: string }>;
}

function refUnit(t: Tables, r: Ref, path: string, viewer: Seat | "world"): Unit {
  switch (r[0]) {
    case "reg": {
      const reg = t.regs.get(r[1]);
      if (reg === undefined) return fail(path, `unknown register "${r[1]}"`);
      if (viewer !== "world" && reg.visibility !== "both" && reg.visibility !== viewer) {
        fail(path, `register "${r[1]}" (${reg.visibility}) is not visible to the ${viewer} role`);
      }
      return reg.unit;
    }
    case "flow":
      if (!t.flows.has(r[1])) fail(path, `unknown flow "${r[1]}"`);
      return FLOW_FIELD_UNITS[r[2]] ?? fail(path, "unknown flow field");
    case "group":
      if (!t.groups.has(r[1])) fail(path, `unknown group "${r[1]}"`);
      return GROUP_FIELD_UNITS[r[2]] ?? fail(path, "unknown group field");
    case "duty":
      if (!t.duties.has(r[1])) fail(path, `unknown duty "${r[1]}"`);
      return DUTY_FIELD_UNITS[r[2]] ?? fail(path, "unknown duty field");
    case "seen":
      if (!t.obs.has(r[2])) fail(path, `unknown observation "${r[2]}"`);
      if (viewer !== "world" && viewer !== r[1]) fail(path, `a ${viewer} guard cannot read the ${r[1]} frontier`);
      return "bool";
    case "clock":
      return "tick";
  }
  return fail(path, "unknown reference");
}

const COUNT_LIKE: ReadonlySet<Unit> = new Set(["orders", "attempts", "slots", "count"]);

function exprUnit(t: Tables, e: Expr, path: string, viewer: Seat | "world"): Unit {
  if (e[0] === "lit") return e[1];
  if (e[0] === "as") {
    const inner = exprUnit(t, e[2], `${path}[2]`, viewer);
    if (!COUNT_LIKE.has(inner)) fail(path, `cannot cast ${inner} to ${e[1]}`);
    return e[1];
  }
  if (e[0] === "add" || e[0] === "sub" || e[0] === "min" || e[0] === "max") {
    const a = exprUnit(t, e[1], `${path}[1]`, viewer);
    const b = exprUnit(t, e[2], `${path}[2]`, viewer);
    if (a !== b) fail(path, `unit mismatch ${a} vs ${b}`);
    return a;
  }
  return refUnit(t, e as Ref, path, viewer);
}

function checkCond(t: Tables, c: Cond, path: string, viewer: Seat | "world"): void {
  if (c === true || c === false) return;
  if (c[0] === "all" || c[0] === "any") {
    c[1].forEach((child, i) => checkCond(t, child, `${path}[1][${String(i)}]`, viewer));
    return;
  }
  if (c[0] === "not") {
    checkCond(t, c[1], `${path}[1]`, viewer);
    return;
  }
  const a = exprUnit(t, c[1], `${path}[1]`, viewer);
  const b = exprUnit(t, c[2], `${path}[2]`, viewer);
  if (a !== b) fail(path, `comparison unit mismatch ${a} vs ${b}`);
}

function checkEffects(t: Tables, list: readonly Effect[], path: string, writers: Map<Id, string>, owner: string, written: Set<Id>, seatOk: (s: Seat) => boolean): void {
  list.forEach((e, i) => {
    const p = `${path}[${String(i)}]`;
    if (e[0] === "if") {
      checkCond(t, e[1], `${p}[1]`, "world");
      checkEffects(t, e[2], `${p}[2]`, writers, owner, written, seatOk);
      checkEffects(t, e[3], `${p}[3]`, writers, owner, written, seatOk);
      return;
    }
    if (e[0] === "observe") {
      if (!t.obs.has(e[1])) fail(`${p}[1]`, `unknown observation "${e[1]}"`);
      return;
    }
    if (e[0] === "report") {
      const o = t.obs.get(e[1]);
      if (o === undefined) fail(`${p}[1]`, `unknown observation "${e[1]}"`);
      if (!o.visible.includes(e[2]) || !seatOk(e[2])) fail(`${p}[2]`, `report of ${e[1]} cannot be granted to ${e[2]}`);
      return;
    }
    const reg = t.regs.get(e[1]);
    if (reg === undefined) fail(`${p}[1]`, `unknown register "${e[1]}"`);
    const u = exprUnit(t, e[2], `${p}[2]`, "world");
    if (u !== reg.unit) fail(`${p}[2]`, `effect unit ${u} does not match register ${reg.id} (${reg.unit})`);
    if (e[0] === "ramp" && (reg.unit === "bool" || reg.unit === "enum")) fail(p, "cannot ramp a bool or enum register");
    writers.set(e[1], writers.get(e[1]) ?? owner);
    written.add(e[1]);
  });
}

function checkProofs(t: Tables, proofs: readonly Proof[], path: string): void {
  proofs.forEach((proof, i) => proof.forEach(([obsId, value], j) => checkPair(t, obsId, value, `${path}[${String(i)}][${String(j)}]`)));
}

function checkPair(t: Tables, obsId: Id, value: Id, path: string): void {
  const o = t.obs.get(obsId);
  if (o === undefined) fail(path, `unknown observation "${obsId}"`);
  if (o.fact === null) fail(path, `observation "${obsId}" carries no fact`);
  if (!o.valueMap.some(([, sym]) => sym === value)) fail(path, `value "${value}" is not a symbol of ${obsId}`);
}

function sameRef(a: Ref, b: Ref): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Compile a decoded scenario. `contentHash` is SHA-256 of the full JCS document. */
/**
 * Edition match for `ver` strings (04 §9: one to three decimal components). Missing trailing
 * components are zero, so the 05 §1 header triplet "1" names the same edition as the pinned
 * rules artifact "1.0.0"; any differing component (e.g. "2", "1.1") is a different edition.
 */
export function sameEdition(declared: string, pinned: string): boolean {
  const parts = (v: string): number[] => {
    const xs = v.split(".").map((x) => Number(x));
    while (xs.length < 3) xs.push(0);
    return xs;
  };
  const a = parts(declared);
  const b = parts(pinned);
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

export function compileScenario(doc: Scenario, contentHash: string): CompiledScenario {
  if (!sameEdition(doc.engineCompatibility, ENGINE_VERSION)) fail("$.engineCompatibility", `engine ${ENGINE_VERSION} required`);
  if (!sameEdition(doc.generatorVersion, GENERATOR_VERSION)) fail("$.generatorVersion", `generator ${GENERATOR_VERSION} required`);
  if (!sameEdition(doc.rubricVersion, RUBRIC_VERSION)) fail("$.rubricVersion", `rubric ${RUBRIC_VERSION} required`);
  const cm = doc.common;
  const H = cm.horizon;
  const entities = byId(cm.entities, "$.common.entities");
  const roles = byId(cm.roles, "$.common.roles");
  const regs = byId(cm.registers, "$.common.registers");
  const pops = byId(cm.populations, "$.common.populations");
  const flows = byId(cm.flows, "$.common.flows");
  const groups = byId(cm.groups, "$.common.groups");
  const facts = byId(cm.facts, "$.common.facts");
  const obs = byId(cm.observations, "$.common.observations");
  const claims = byId(cm.claims, "$.common.claims");
  byId(cm.diagnoses, "$.common.diagnoses");
  const actions = byId(cm.actions, "$.common.actions");
  byId(cm.rules, "$.common.rules");
  byId(cm.counterparts, "$.common.counterparts");
  const duties = byId(cm.duties, "$.common.duties");
  const starts = byId(doc.variation.starts, "$.variation.starts");
  const t: Tables = { doc, regs, flows, groups, duties, obs, entities };
  const scopes = new Set<Id>([...pops.keys(), ...groups.keys()]);
  const entityOf = (id: Id, kind: string | null, path: string): void => {
    const e = entities.get(id);
    if (e === undefined) fail(path, `unknown entity "${id}"`);
    if (kind !== null && e.kind !== kind) fail(path, `entity "${id}" is a ${e.kind}, expected ${kind}`);
  };

  cm.entities.forEach((e, i) => {
    if (!scopes.has(e.scope) && !entities.has(e.scope)) fail(`$.common.entities[${String(i)}].scope`, `unknown scope "${e.scope}"`);
  });
  cm.edges.forEach((e, i) => {
    entityOf(e.from, null, `$.common.edges[${String(i)}].from`);
    entityOf(e.to, null, `$.common.edges[${String(i)}].to`);
  });
  // Roles and seats.
  const seatRole = new Map<Seat, Role>();
  cm.roles.forEach((r, i) => {
    const p = `$.common.roles[${String(i)}]`;
    entityOf(r.id, "role", `${p}.id`);
    if (r.seat !== null) {
      if (seatRole.has(r.seat)) fail(`${p}.seat`, `more than one player role for seat ${r.seat}`);
      seatRole.set(r.seat, r);
    }
    r.can.forEach((a, j) => {
      const act = actions.get(a);
      if (act === undefined) fail(`${p}.can[${String(j)}]`, `unknown action "${a}"`);
      if (!act.roles.includes(r.id)) fail(`${p}.can[${String(j)}]`, `action "${a}" does not list role "${r.id}"`);
    });
  });
  if (!seatRole.has(doc.seat)) fail("$.seat", `no player role for seat ${doc.seat}`);
  const approvals = new Set(cm.roles.flatMap((r) => r.approves));
  // Registers.
  cm.registers.forEach((r, i) => {
    const p = `$.common.registers[${String(i)}]`;
    entityOf(r.entity, null, `${p}.entity`);
    if (r.min > r.max || r.initial < r.min || r.initial > r.max) fail(p, "register bounds must satisfy min ≤ initial ≤ max");
    if (r.unit === "enum") {
      if (r.symbols.length === 0 || r.min !== 0 || r.max !== r.symbols.length - 1) fail(`${p}.symbols`, "enum registers map their symbols to 0…length−1");
      if (new Set(r.symbols).size !== r.symbols.length) fail(`${p}.symbols`, "duplicate enum symbol");
    } else if (r.symbols.length > 0) fail(`${p}.symbols`, "only enum registers declare symbols");
    // 05 §1 "Bool is 0/1": every value is 0 or 1; a fixed flag such as [1,1] is a valid bool.
    if (r.unit === "bool" && (r.min < 0 || r.max > 1)) fail(p, "bool registers are 0/1");
    if (["tick", "ms", "bp", "count", "slots", "orders", "attempts", "tickets", "persons", "workers", "connections", "cents"].includes(r.unit) && r.min < 0 && r.id.length > 0) {
      // Signed only for declared offsets: a flow's offer delta, or a variation slot whose
      // range itself is signed (04 §7 `f-jitter`, −1…+1 tick).
      const signedAllowed = cm.flows.some((f) => f.offerDelta === r.id)
        || doc.variation.starts.some((s) => s.slots.some((slot) => slot.target === r.id && slot.lo < 0));
      if (!signedAllowed) fail(`${p}.min`, "counts and timestamps are nonnegative");
    }
  });
  // Populations.
  cm.populations.forEach((pop, i) => {
    const p = `$.common.populations[${String(i)}]`;
    if (pop.members.length === 1) fail(`${p}.members`, "a composite needs at least two leaves");
    if (pop.members.length > 1) {
      let sum = 0;
      for (const m of pop.members) {
        const leaf = pops.get(m);
        if (leaf === undefined || leaf.members.length > 0 || leaf.unit !== pop.unit) fail(`${p}.members`, `member "${m}" must be a leaf of unit ${pop.unit}`);
        sum += leaf.size;
      }
      if (sum !== pop.size) fail(`${p}.size`, "composite size must equal the sum of its leaves");
    }
  });
  // Flows: bindings, domains, one-writer capacity ownership.
  const owned = new Map<string, Id>();
  const flowRegs: FlowRegs[] = [];
  const sortedFlows = sortById(cm.flows);
  const sortedRegs = sortById(cm.registers);
  const regIndex = new Map(sortedRegs.map((r, i) => [r.id, i]));
  for (const f of sortedFlows) {
    const p = `$.common.flows[${String(cm.flows.indexOf(f))}]`;
    for (const k of ["service", "pool", "queue", "feature", "dependency"] as const) entityOf(f[k], ENTITY_KIND_FOR[k] ?? null, `${p}.${k}`);
    const pop = pops.get(f.population);
    if (pop === undefined) fail(`${p}.population`, `unknown population "${f.population}"`);
    if (pop.members.length > 0) fail(`${p}.population`, "a flow binds only to a leaf population");
    const map: Partial<Record<FlowRegisterField, number>> = {};
    for (const field of FLOW_REGISTER_FIELDS) {
      const regId = f[field];
      const reg = regs.get(regId);
      if (reg === undefined) fail(`${p}.${field}`, `unknown register "${regId}"`);
      const [u, lo, hi] = FLOW_DOMAINS[field];
      if (reg.unit !== u) fail(`${p}.${field}`, `register "${regId}" must have unit ${u}`);
      if (reg.min < lo || reg.max > hi) fail(`${p}.${field}`, `register "${regId}" bounds must nest inside [${String(lo)},${String(hi)}]`);
      if (["workers", "slotsPerWorker", "connections", "holdMs", "bypassHoldMs", "queueCap", "gate"].includes(field)) {
        const prior = owned.get(regId);
        if (prior !== undefined && prior !== f.id) fail(`${p}.${field}`, `capacity register "${regId}" is already owned by flow "${prior}"`);
        owned.set(regId, f.id);
      }
      map[field] = regIndex.get(regId) ?? -1;
    }
    for (const k of ["pool", "queue"] as const) {
      const key = `${k}:${f[k]}`;
      const prior = owned.get(key);
      if (prior !== undefined) fail(`${p}.${k}`, `${k} "${f[k]}" is already owned by flow "${prior}"`);
      owned.set(key, f.id);
    }
    const delta = regs.get(f.offerDelta);
    const rates = f.offers.map(([, o]) => o);
    if (delta !== undefined && (Math.min(...rates) + delta.min < 0 || Math.max(...rates) + delta.max > 10000)) fail(`${p}.offerDelta`, "base offers + delta must stay within [0,10000]");
    if (f.priorFailed > f.priorOffers) fail(`${p}.priorFailed`, "priorFailed cannot exceed priorOffers");
    const cap = regs.get(f.queueCap);
    if (cap !== undefined && f.priorBacklog > cap.initial) fail(`${p}.priorBacklog`, "initial backlog exceeds the queue cap");
    flowRegs.push(map as FlowRegs);
  }
  // Groups.
  cm.groups.forEach((g, i) => {
    const p = `$.common.groups[${String(i)}]`;
    entityOf(g.entity, "group", `${p}.entity`);
    if (!pops.has(g.population)) fail(`${p}.population`, `unknown population "${g.population}"`);
    g.flows.forEach((f, j) => { if (!flows.has(f)) fail(`${p}.flows[${String(j)}]`, `unknown flow "${f}"`); });
    if (g.supportGroup !== null && (groups.get(g.supportGroup) as { kind?: string } | undefined)?.kind !== "support") fail(`${p}.supportGroup`, "must name a support group");
    if (g.teamGroup !== null && (groups.get(g.teamGroup) as { kind?: string } | undefined)?.kind !== "team") fail(`${p}.teamGroup`, "must name a team group");
  });
  // Facts.
  cm.facts.forEach((f, i) => {
    const p = `$.common.facts[${String(i)}]`;
    if (!scopes.has(f.scope)) fail(`${p}.scope`, `unknown scope "${f.scope}"`);
    if (new Set(f.values).size !== f.values.length) fail(`${p}.values`, "duplicate fact symbol");
    if (f.truth[0] === "reg") {
      const reg = regs.get(f.truth[1]);
      if (reg === undefined || reg.unit !== "enum") fail(`${p}.truth`, "truth must be an enum register");
      if (JSON.stringify(reg.symbols) !== JSON.stringify(f.values)) fail(`${p}.truth`, "truth register symbols must equal the fact values");
      if (reg.visibility !== "private") fail(`${p}.truth`, "hidden truth registers must be private");
    } else if (f.truth[0] === "flow" && f.truth[2] === "currentCertified") {
      if (!flows.has(f.truth[1]) || f.values.length !== 2) fail(`${p}.truth`, "a certificate fact has exactly two symbols on a declared flow");
    } else fail(`${p}.truth`, "truth must be an enum register or a flow certificate");
  });
  // Observations.
  cm.observations.forEach((o, i) => {
    const p = `$.common.observations[${String(i)}]`;
    entityOf(o.source, null, `${p}.source`);
    if (!scopes.has(o.scope)) fail(`${p}.scope`, `unknown scope "${o.scope}"`);
    refUnit(t, o.channel, `${p}.channel`, "world");
    if (o.epochFlow !== null && !flows.has(o.epochFlow)) fail(`${p}.epochFlow`, `unknown flow "${o.epochFlow}"`);
    if (o.acquire === "probe") {
      if (o.costTicks < 1 || o.probe === null) fail(`${p}.costTicks`, "a probe observation names its action and costs 1…H ticks");
      const act = actions.get(o.probe);
      if (act === undefined || !act.obs.includes(o.id) || act.costTicks !== o.costTicks) fail(`${p}.probe`, "probe action must list this observation with the same cost");
    } else if (o.costTicks !== 0) fail(`${p}.costTicks`, "only probes have a cost");
    if (o.fact !== null) {
      const fact = facts.get(o.fact);
      if (fact === undefined) fail(`${p}.fact`, `unknown fact "${o.fact}"`);
      const domain = o.channel[0] === "reg" && regs.get(o.channel[1])?.unit === "enum"
        ? (regs.get(o.channel[1])?.symbols ?? []).map((_, k) => k)
        : refUnit(t, o.channel, `${p}.channel`, "world") === "bool" ? [0, 1] : null;
      if (domain === null) fail(`${p}.channel`, "a fact-bearing observation needs a finite enum or bool channel");
      const keys = o.valueMap.map(([v]) => v);
      if (new Set(keys).size !== keys.length || keys.length !== domain.length || !domain.every((v) => keys.includes(v))) fail(`${p}.valueMap`, "value map must be total and unique over the channel domain");
      o.valueMap.forEach(([, sym], j) => { if (!fact.values.includes(sym)) fail(`${p}.valueMap[${String(j)}]`, `"${sym}" is not a value of ${fact.id}`); });
      if (o.quality === "verified" && !sameRef(o.channel, fact.truth)) fail(`${p}.channel`, "a verified source must bind the fact truth channel itself");
    } else if (o.valueMap.length > 0) fail(`${p}.valueMap`, "a numeric reading has an empty value map");
  });
  // Claims.
  cm.claims.forEach((c, i) => {
    const p = `$.common.claims[${String(i)}]`;
    const fact = facts.get(c.fact);
    if (fact === undefined) fail(`${p}.fact`, `unknown fact "${c.fact}"`);
    if (!fact.values.includes(c.value)) fail(`${p}.value`, `"${c.value}" is not a value of ${c.fact}`);
    if (!scopes.has(c.scope)) fail(`${p}.scope`, `unknown scope "${c.scope}"`);
    checkProofs(t, c.proof, `${p}.proof`);
    c.support.forEach(([o, v], j) => checkPair(t, o, v, `${p}.support[${String(j)}]`));
    if (c.authority !== null && !approvals.has(c.authority)) fail(`${p}.authority`, `no role approves "${c.authority}"`);
    if (c.estimateObs !== null && !obs.has(c.estimateObs)) fail(`${p}.estimateObs`, "unknown observation");
    if (c.approvalObs !== null && !obs.has(c.approvalObs)) fail(`${p}.approvalObs`, "unknown observation");
    if (c.outcome !== null) checkCond(t, c.outcome, `${p}.outcome`, "world");
  });
  // Diagnoses.
  cm.diagnoses.forEach((dx, i) => {
    const p = `$.common.diagnoses[${String(i)}]`;
    entityOf(dx.path, null, `${p}.path`);
    if (!facts.has(dx.trigger)) fail(`${p}.trigger`, `unknown fact "${dx.trigger}"`);
    checkProofs(t, dx.impactProof, `${p}.impactProof`);
    checkProofs(t, dx.triggerProof, `${p}.triggerProof`);
    checkProofs(t, dx.mechanismProof, `${p}.mechanismProof`);
    const mechs = [dx.id, dx.mechanism, ...dx.alternatives];
    dx.nextChecks.forEach((ck, j) => {
      if (!actions.has(ck.action)) fail(`${p}.nextChecks[${String(j)}].action`, "unknown action");
      if (!obs.has(ck.obs)) fail(`${p}.nextChecks[${String(j)}].obs`, "unknown observation");
      ck.predictions.forEach(([m], k) => { if (!mechs.includes(m)) fail(`${p}.nextChecks[${String(j)}].predictions[${String(k)}]`, `"${m}" is not a declared mechanism`); });
    });
  });
  // Actions: authority agreement, unit checks, one-writer customer registers, reserved names.
  const writers = new Map<Id, string>();
  const commands = new Set<string>();
  const flowOfReg = new Map<Id, Id>();
  cm.flows.forEach((f) => FLOW_REGISTER_FIELDS.forEach((field) => flowOfReg.set(f[field], f.id)));
  cm.actions.forEach((a: Action, i) => {
    const p = `$.common.actions[${String(i)}]`;
    if ((RESERVED_VERBS as readonly string[]).includes(a.id)) fail(`${p}.id`, `"${a.id}" is a reserved verb`);
    entityOf(a.target, null, `${p}.target`);
    a.roles.forEach((r, j) => {
      const role = roles.get(r);
      if (role === undefined) fail(`${p}.roles[${String(j)}]`, `unknown role "${r}"`);
      if (!role.can.includes(a.id)) fail(`${p}.roles[${String(j)}]`, `role "${r}" does not list "${a.id}" in can`);
    });
    if (a.command.length > 0) {
      const key = a.command.join(" ");
      if (commands.has(key)) fail(`${p}.command`, `command "${key}" is not unique`);
      commands.add(key);
    }
    const viewers = a.roles.map((r) => roles.get(r)?.seat ?? null);
    for (const v of viewers) checkCond(t, a.guard, `${p}.guard`, v ?? "world");
    a.proofNeeded.forEach((o, j) => { if (!obs.has(o)) fail(`${p}.proofNeeded[${String(j)}]`, "unknown observation"); });
    a.obs.forEach((o, j) => {
      const od = obs.get(o);
      if (od === undefined) fail(`${p}.obs[${String(j)}]`, "unknown observation");
      if (a.costTicks > 0 && (od.acquire !== "probe" || od.probe !== a.id)) fail(`${p}.obs[${String(j)}]`, `paid observation "${o}" must be a probe of this action`);
    });
    a.impactFlows.forEach((f, j) => { if (!flows.has(f)) fail(`${p}.impactFlows[${String(j)}]`, "unknown flow"); });
    const written = new Set<Id>();
    checkEffects(t, a.effects, `${p}.effects`, writers, `action:${a.id}`, written, (s) => viewers.includes(s));
    for (const reg of written) {
      const f = flowOfReg.get(reg);
      if (f !== undefined && !a.impactFlows.includes(f)) fail(`${p}.impactFlows`, `writes customer register "${reg}" without listing flow "${f}"`);
    }
    if (a.verb === "send" && a.costTicks !== 0) fail(`${p}.costTicks`, "a send has zero time cost; delivery uses effectiveDelay");
    if (a.preset !== null && a.verb !== "send") fail(`${p}.preset`, "only send actions carry a preset");
  });
  // Rules.
  cm.rules.forEach((r, i) => {
    const p = `$.common.rules[${String(i)}]`;
    checkCond(t, r.when, `${p}.when`, "world");
    const isJitter = doc.variation.hooks?.jitterRule === r.id;
    let atTick: number | null = null;
    if (r.mode === "at" && !isJitter) {
      const w = r.when;
      if (!(Array.isArray(w) && w[0] === "eq" && JSON.stringify(w[1]) === '["clock"]' && Array.isArray(w[2]) && w[2][0] === "lit" && w[2][1] === "tick")) {
        fail(`${p}.when`, "an at-rule must be [\"eq\",[\"clock\"],[\"lit\",\"tick\",k]]");
      }
      atTick = (w as readonly [string, Expr, readonly [string, string, number]])[2][2];
      if (atTick > H) fail(`${p}.when`, "at-rule tick beyond horizon");
    }
    const minOffset = (list: readonly Effect[]): number => list.reduce((m, e) => {
      if (e[0] === "if") return Math.min(m, minOffset(e[2]), minOffset(e[3]));
      const off = e[0] === "observe" ? e[2] : e[3];
      return Math.min(m, off);
    }, Number.MAX_SAFE_INTEGER);
    if (minOffset(r.effects) === 0 && atTick !== 0) fail(`${p}.effects`, "rule effects need a positive offset except tick-0 initialization");
    checkEffects(t, r.effects, `${p}.effects`, writers, `rule:${r.id}`, new Set(), () => true);
  });
  // Counterparts.
  const autos: Auto[] = [];
  cm.counterparts.forEach((a, i) => {
    const p = `$.common.counterparts[${String(i)}]`;
    const role = roles.get(a.role);
    if (role === undefined) fail(`${p}.role`, `unknown role "${a.role}"`);
    const act = actions.get(a.action);
    if (act === undefined || !role.can.includes(act.id)) fail(`${p}.action`, `role "${a.role}" cannot perform "${a.action}"`);
    checkCond(t, a.when, `${p}.when`, role.seat ?? "world");
    const args = actionArgsFor(act.verb)(encodeArgs(a.args) as Json, `${p}.args`);
    autos.push({ ...a, args });
  });
  // Duties and objectives.
  cm.duties.forEach((d, i) => {
    const p = `$.common.duties[${String(i)}]`;
    if (!groups.has(d.recipient)) fail(`${p}.recipient`, "unknown group");
    if (!roles.has(d.owner)) fail(`${p}.owner`, "unknown role");
    if (!actions.has(d.nextCheck) && !(RESERVED_VERBS as readonly string[]).includes(d.nextCheck)) fail(`${p}.nextCheck`, "unknown action");
    if (!scopes.has(d.scope)) fail(`${p}.scope`, "unknown scope");
    checkCond(t, d.openWhen, `${p}.openWhen`, "world");
    checkCond(t, d.closeWhen, `${p}.closeWhen`, "world");
    if (d.firstDue > H || d.period > H) fail(p, "duty timing beyond horizon");
  });
  const objectives = new Map<Seat, CompiledScenario["objectives"] extends ReadonlyMap<Seat, infer O> ? O : never>();
  cm.objectives.forEach((o, i) => {
    const p = `$.common.objectives[${String(i)}]`;
    if (objectives.has(o.seat)) fail(`${p}.seat`, `two objectives for seat ${o.seat}`);
    if (!seatRole.has(o.seat)) fail(`${p}.seat`, `no player role for seat ${o.seat}`);
    if (!flows.has(o.flow)) fail(`${p}.flow`, "unknown flow");
    if (o.windowTicks * o.holdWindows > H) fail(p, "window·hold must fit the horizon");
    checkCond(t, o.integrity, `${p}.integrity`, "world");
    checkCond(t, o.contained, `${p}.contained`, "world");
    checkCond(t, o.close, `${p}.close`, "world");
    o.duties.forEach((d, j) => { if (!duties.has(d)) fail(`${p}.duties[${String(j)}]`, "unknown duty"); });
    const metrics = new Set<string>();
    o.costs.forEach((c, j) => {
      if (!pops.has(c.population)) fail(`${p}.costs[${String(j)}].population`, "unknown population");
      if (metrics.has(c.metric)) fail(`${p}.costs[${String(j)}].metric`, "duplicate cost metric");
      metrics.add(c.metric);
    });
    objectives.set(o.seat, o);
  });
  if (!objectives.has(doc.seat)) fail("$.common.objectives", `no objective for seat ${doc.seat}`);
  cm.handover.forEach((h, i) => {
    const p = `$.common.handover[${String(i)}]`;
    entityOf(h.source, null, `${p}.source`);
    const o = obs.get(h.obs);
    if (o === undefined || o.acquire !== "initial" || !o.visible.includes(h.seat)) fail(`${p}.obs`, "handover needs an initial observation visible to that seat");
  });
  for (const seatId of seatRole.keys()) {
    if (!cm.handover.some((h) => h.seat === seatId)) fail("$.common.handover", `no handover for the ${seatId} role`);
  }
  // Variation.
  const seeds = new Set<string>();
  doc.variation.starts.forEach((s, i) => {
    const p = `$.variation.starts[${String(i)}]`;
    if (seeds.has(s.seed)) fail(`${p}.seed`, `duplicate seed "${s.seed}"`);
    seeds.add(s.seed);
    s.overrides.forEach(([reg, v], j) => {
      const r = regs.get(reg);
      if (r === undefined || v < r.min || v > r.max) fail(`${p}.overrides[${String(j)}]`, `override of "${reg}" is unknown or out of range`);
    });
    const targets = new Set<Id>();
    s.slots.forEach((sl, j) => {
      const q = `${p}.slots[${String(j)}]`;
      const r = regs.get(sl.target);
      if (r === undefined) fail(`${q}.target`, "unknown register");
      if (targets.has(sl.target)) fail(`${q}.target`, "slot targets must be unique");
      targets.add(sl.target);
      if (sl.lo > sl.hi || sl.lo < r.min || sl.hi > r.max) fail(q, "slot range must satisfy lo ≤ hi within register bounds");
      if (j > 0 && (s.slots[j - 1]?.id ?? "") >= sl.id) fail(`${q}.id`, "slot IDs must be sorted and unique");
    });
    if (s.windowTicks * s.holdWindows > H) fail(p, "window·hold must fit the horizon");
  });
  const hooks = doc.variation.hooks;
  if (hooks !== null) {
    entityOf(hooks.instanceEntity, null, "$.variation.hooks.instanceEntity");
    entityOf(hooks.subnetEntity, null, "$.variation.hooks.subnetEntity");
    const n = obs.get(hooks.noiseObs);
    if (n === undefined || n.quality !== "report") fail("$.variation.hooks.noiseObs", "noise must be a report-quality observation");
    if (!cm.rules.some((r) => r.id === hooks.jitterRule)) fail("$.variation.hooks.jitterRule", "unknown rule");
  }
  // Witnesses: one set per start for the file's seat.
  const witnessStarts = new Set<Id>();
  doc.witnesses.forEach((w, i) => {
    const p = `$.witnesses[${String(i)}]`;
    if (!starts.has(w.start)) fail(`${p}.start`, "unknown start");
    if (w.seat !== doc.seat) fail(`${p}.seat`, "witness seat must match the file seat");
    if (witnessStarts.has(w.start)) fail(`${p}.start`, "one witness set per start");
    witnessStarts.add(w.start);
  });
  for (const s of doc.variation.starts) if (!witnessStarts.has(s.id)) fail("$.witnesses", `start "${s.id}" has no witness set`);

  const informs = new Set<string>();
  const groupResponder = new Map<Id, Id>();
  for (const e of cm.edges) {
    const fromRole = roles.get(e.from);
    const toGroup = cm.groups.find((g) => g.entity === e.to);
    if (fromRole !== undefined && toGroup !== undefined) {
      if (e.kind === "informs") informs.add(`${fromRole.id}>${toGroup.id}`);
      if (e.kind === "owns") {
        if (groupResponder.has(toGroup.id)) fail("$.common.edges", `group "${toGroup.id}" has two responding actors`);
        groupResponder.set(toGroup.id, fromRole.id);
      }
    }
  }
  // 04 §9 Dispatch: an authorized, in-scope recipient. A role reaches every group whose
  // population lies inside the scope of a send action it holds, besides explicit informs edges.
  for (const r of cm.roles) {
    for (const a of r.can) {
      const act = actions.get(a);
      if (act === undefined || act.verb !== "send") continue;
      const covered = new Set([act.scope, ...(pops.get(act.scope)?.members ?? [])]);
      for (const g of cm.groups) if (covered.has(g.population)) informs.add(`${r.id}>${g.id}`);
    }
  }
  const integrityRegs = new Set<Id>();
  const collect = (c: Cond): void => {
    if (c === true || c === false) return;
    if (c[0] === "all" || c[0] === "any") c[1].forEach(collect);
    else if (c[0] === "not") collect(c[1]);
    else {
      const walk = (e: Expr): void => {
        if (e[0] === "reg") integrityRegs.add(e[1]);
        else if (e[0] === "as") walk(e[2]);
        else if (e[0] === "add" || e[0] === "sub" || e[0] === "min" || e[0] === "max") {
          walk(e[1]);
          walk(e[2]);
        }
      };
      walk(c[1]);
      walk(c[2]);
    }
  };
  for (const o of cm.objectives) collect(o.integrity);
  const sortedGroups = sortById(cm.groups);
  const sortedDuties = sortById(cm.duties);
  const sortedAutos = sortById(autos);
  return {
    doc,
    contentHash,
    commonHash: hashJson(cm as unknown as Json),
    pairHash: hashJson([doc.incidentId, cm as unknown as Json, doc.variation as unknown as Json]),
    horizon: H,
    registers: sortedRegs,
    regIndex,
    flows: sortedFlows,
    flowIndex: new Map(sortedFlows.map((f, i) => [f.id, i])),
    flowRegs,
    groups: sortedGroups,
    groupIndex: new Map(sortedGroups.map((g, i) => [g.id, i])),
    duties: sortedDuties,
    dutyIndex: new Map(sortedDuties.map((d, i) => [d.id, i])),
    roles,
    roleIds: [...roles.keys()].sort(),
    seatRole,
    entities: entities as CompiledScenario["entities"],
    populations: pops,
    facts,
    observations: obs,
    streamObs: sortById(cm.observations.filter((o) => o.acquire === "stream")),
    claims,
    claimList: sortById(cm.claims),
    diagnoses: sortById(cm.diagnoses),
    actions,
    rules: sortById(cm.rules),
    autos: sortedAutos,
    objectives,
    starts,
    informs,
    groupResponder,
    certifiedFlows: new Set(cm.objectives.map((o) => o.flow)),
    integrityRegs,
  };
}
