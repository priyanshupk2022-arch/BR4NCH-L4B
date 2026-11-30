/**
 * Seat feed → S2 OpsArena view model (06a §5 S2, 06b §4 HUD, telemetry, terminal, commit).
 *
 * A pure function of three inputs: the admitted scenario's public catalogue (labels, actions,
 * observation definitions, entities and edges — the same file every player can read), the
 * revisioned seat feed of one branch head (04 §11) and the run header. Every number on the
 * screen comes from an observation this seat actually read, a seat-visible register, an
 * accepted input or the clock. Nothing reads hidden registers or flow rows, and nothing here is
 * specific to one scenario: a new admitted file renders through the same mapping.
 */
import type { ProjectedObservation } from "../../contracts/projection.ts";
import type { Action, Dimension, Effect, Entity, FlowField, FlowRegisterField, Id, Observation, Outcome, Start } from "../../contracts/scenario.ts";
import { FLOW_FIELD_UNITS } from "../../engine/model.ts";
import type { CompiledScenario } from "../../engine/model.ts";
import { clock, costText, count, percent } from "../../ui/format.ts";
import type {
  AlertCellView, ChangeView, ClockView, CommandView, DutyView, MeasureView, MessageView, MitigationView, OpsVerdictView, OpsView, ReceiptRowView,
  ReceiptView, RunHeaderView, Severity, TopologyEdgeView, TopologyNodeView, ValueFormat, WindowView,
} from "../../ui/view.ts";
import type { FeedInput, FeedState } from "./feed.ts";

export interface OpsInput {
  readonly compiled: CompiledScenario;
  readonly startId: string;
  readonly feed: FeedState;
  readonly header: RunHeaderView;
}

const DIMENSION_HEADING: Readonly<Record<Dimension, string>> = {
  impact: "Customer impact",
  status: "Service status",
  cause: "Cause",
  billing: "Billing",
  workaround: "Workaround",
  owner: "Owner",
  estimate: "Estimate",
  containment: "Containment",
};

const OUTCOME_WORDS: Readonly<Record<Outcome, string>> = {
  restored: "restored",
  contained: "contained, not restored",
  "verified-close": "verified and closed",
  "responsible-handoff": "handed off with open work",
  unresolved: "not restored",
  "in-progress": "in progress",
};

const CLOSING_FIELDS: readonly FlowField[] = ["queue", "rawWaiters", "currentCertified", "epoch"];

/** Literal command text of an action, e.g. `status checkout`. */
export function commandText(action: Action): string {
  return action.command.join(" ");
}

/** The seat action a literal command names, or undefined. Text is compared after normalization. */
export function actionForCommand(c: CompiledScenario, text: string): Action | undefined {
  const wanted = text.trim().replace(/\s+/g, " ").toLowerCase();
  const role = c.seatRole.get("ops");
  if (role === undefined) return undefined;
  for (const id of role.can) {
    const a = c.actions.get(id);
    if (a !== undefined && commandText(a).toLowerCase() === wanted) return a;
  }
  return undefined;
}

function humanize(symbol: string): string {
  const words = symbol.split("-").join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

interface Ctx {
  readonly c: CompiledScenario;
  readonly feed: FeedState;
  readonly start: Start | undefined;
  readonly tick: number;
}

function entity(ctx: Ctx, id: Id): Entity | undefined {
  return ctx.c.entities.get(id);
}

function label(ctx: Ctx, id: Id): string {
  return entity(ctx, id)?.label ?? id;
}

function obsDef(ctx: Ctx, id: Id): Observation | undefined {
  return ctx.c.observations.get(id);
}

function register(ctx: Ctx, id: Id): number | undefined {
  return ctx.feed.registers.find(([r]) => r === id)?.[1];
}

function registerSymbol(ctx: Ctx, id: Id, value: number): string | null {
  const def = ctx.c.registers.find((r) => r.id === id);
  return def?.symbols[value] ?? null;
}

function flowField(def: Observation): FlowField | null {
  return def.channel[0] === "flow" ? def.channel[2] : null;
}

function formatOf(field: FlowField): { readonly format: ValueFormat; readonly unit: string } {
  const unit = FLOW_FIELD_UNITS[field] ?? "count";
  if (unit === "bp") return { format: "bp", unit: "" };
  if (unit === "ms") return { format: "ms", unit: "" };
  if (field === "retries" || field === "paymentTimeouts") return { format: "count", unit: "attempts per 30 s" };
  return { format: "count", unit };
}

/** Readable value of a read record without its label, or null for a literal line. */
function valueText(ctx: Ctx, rec: ProjectedObservation): string | null {
  const def = obsDef(ctx, rec.obs);
  if (def === undefined) return null;
  if (rec.symbol !== null) return humanize(rec.symbol);
  if (rec.value === null) return "— Unknown";
  const field = flowField(def);
  if (field !== null) {
    if (field === "currentCertified") return rec.value === 1 ? "certified" : "not certified";
    const f = formatOf(field);
    return f.format === "bp" ? percent(rec.value) : `${count(rec.value)}${f.unit === "" ? "" : ` ${f.unit}`}`;
  }
  if (def.channel[0] === "reg") {
    const symbol = registerSymbol(ctx, def.channel[1], rec.value);
    if (symbol !== null) return symbol;
    if (def.channel[1] === "notice") return null;
    return count(rec.value);
  }
  return count(rec.value);
}

function isLine(def: Observation): boolean {
  return def.channel[0] === "reg" && def.channel[1] === "notice";
}

function isNumericFlow(def: Observation): boolean {
  const field = flowField(def);
  return field !== null && field !== "currentCertified" && field !== "epoch";
}

function isCertificate(def: Observation): boolean {
  return flowField(def) === "currentCertified";
}

/** The probe action that acquires an observation, if this seat may issue it. */
function probeOf(ctx: Ctx, obs: Id): Action | undefined {
  const def = obsDef(ctx, obs);
  if (def?.probe === null || def?.probe === undefined) return undefined;
  const role = ctx.c.seatRole.get(ctx.feed.clock.seat);
  return role?.can.includes(def.probe) === true ? ctx.c.actions.get(def.probe) : undefined;
}

function latestRead(ctx: Ctx, pick: (def: Observation) => boolean): ProjectedObservation | undefined {
  let best: ProjectedObservation | undefined;
  for (const rec of ctx.feed.read) {
    const def = obsDef(ctx, rec.obs);
    if (def === undefined || !pick(def)) continue;
    if (best === undefined || rec.sampleTick >= best.sampleTick) best = rec;
  }
  return best;
}

/* ---------------------------------------------------------------- severity and thresholds */

function limits(ctx: Ctx): { readonly resource: "pool" | "cpu"; readonly failLimitBp: number; readonly useLimitBp: number; readonly windowTicks: number; readonly holdWindows: number } {
  const objective = ctx.c.objectives.get(ctx.feed.clock.seat);
  const s = ctx.start;
  return {
    resource: s?.resource ?? objective?.resource ?? "pool",
    failLimitBp: s?.failLimitBp ?? objective?.failLimitBp ?? 0,
    useLimitBp: s?.useLimitBp ?? objective?.useLimitBp ?? 0,
    windowTicks: s?.windowTicks ?? objective?.windowTicks ?? 1,
    holdWindows: s?.holdWindows ?? objective?.holdWindows ?? 2,
  };
}

function severityOf(ctx: Ctx, field: FlowField, value: number | null): Severity | null {
  if (value === null) return null;
  const l = limits(ctx);
  if (field === "poolBp" || field === "cpuBp") return value >= l.useLimitBp ? "critical" : "nominal";
  if (field === "failureBp") return value >= l.failLimitBp ? "critical" : "nominal";
  if (field === "queue" || field === "failed" || field === "refused") return value > 0 ? "degraded" : "nominal";
  return null;
}

function testText(ctx: Ctx): string {
  const l = limits(ctx);
  const resource = l.resource === "pool" ? "pool" : "compute";
  const windows = l.holdWindows === 2 ? "two" : count(l.holdWindows);
  return `${windows} fresh ${String(l.windowTicks * 30)} s windows · failures below ${percent(l.failLimitBp)} · ${resource} below ${percent(l.useLimitBp)}`;
}

/* ---------------------------------------------------------------- commands */

function availability(ctx: Ctx, action: Action): { readonly available: boolean; readonly reason: string | null; readonly missing: Id[] } {
  const p = ctx.feed.actions.find((a) => a.id === action.id);
  if (p === undefined) return { available: false, reason: "Not authorized for this seat", missing: [] };
  if (p.available) return { available: true, reason: null, missing: [] };
  if (ctx.feed.clock.terminal) return { available: false, reason: "The run has finished", missing: [] };
  if (ctx.tick + action.costTicks > ctx.feed.clock.horizon) return { available: false, reason: "Not enough incident time left before the horizon", missing: [] };
  if (p.missingEvidence.length > 0) {
    return { available: false, reason: `Needs a current reading: ${p.missingEvidence.map((o) => obsDef(ctx, o)?.label ?? o).join(", ")}`, missing: [...p.missingEvidence] };
  }
  return { available: false, reason: "Not available at this boundary", missing: [] };
}

function commandView(ctx: Ctx, action: Action): CommandView {
  const a = availability(ctx, action);
  return {
    id: action.id,
    text: commandText(action),
    label: action.label,
    target: label(ctx, action.target),
    costTicks: action.costTicks,
    kind: action.verb === "inspect" ? "probe" : "change",
    available: a.available,
    reason: a.reason,
  };
}

function seatActions(ctx: Ctx): Action[] {
  const role = ctx.c.seatRole.get(ctx.feed.clock.seat);
  return (role?.can ?? []).flatMap((id) => {
    const a = ctx.c.actions.get(id);
    return a !== undefined && (a.verb === "inspect" || a.verb === "change" || a.verb === "request") ? [a] : [];
  });
}

/**
 * Entry chips (06a S2): unconditional probes that need no prior evidence, one per target on the
 * objective flow's path — the service, its pool and the archive that evidences the service —
 * choosing the shortest command for each target.
 */
function entryProbes(ctx: Ctx, actions: readonly Action[]): Action[] {
  const objective = ctx.c.objectives.get(ctx.feed.clock.seat);
  const flow = ctx.c.flows.find((f) => f.id === objective?.flow);
  if (flow === undefined) return [];
  const evidence = ctx.c.doc.common.edges.filter((e) => e.kind === "evidences" && e.to === flow.service).map((e) => e.from);
  const targets = [flow.service, flow.pool, ...evidence];
  const out: Action[] = [];
  for (const target of targets) {
    const candidates = actions.filter((a) => a.verb === "inspect" && a.target === target && a.guard === true && a.proofNeeded.length === 0);
    const best = [...candidates].sort((x, y) => x.command.length - y.command.length || commandText(x).localeCompare(commandText(y)))[0];
    if (best !== undefined && !out.includes(best)) out.push(best);
  }
  return out;
}

/* ---------------------------------------------------------------- receipts, measures, room */

function sourcesOf(ctx: Ctx, records: readonly ProjectedObservation[]): string {
  const names: string[] = [];
  for (const r of records) {
    const def = obsDef(ctx, r.obs);
    const name = def === undefined ? r.obs : label(ctx, def.source);
    if (!names.includes(name)) names.push(name);
  }
  return names.join(" · ");
}

function receiptFor(ctx: Ctx, input: FeedInput, action: Action): ReceiptView {
  const records = ctx.feed.read.filter((r) => r.key[3] === input.index && action.obs.includes(r.obs));
  const rows: ReceiptRowView[] = [];
  const lines: string[] = [];
  for (const rec of records) {
    const def = obsDef(ctx, rec.obs);
    if (def === undefined) continue;
    const field = flowField(def);
    if (field !== null && isNumericFlow(def)) {
      const f = formatOf(field);
      rows.push({ label: def.label, value: rec.value, format: f.format, unit: f.unit });
    } else if (isLine(def)) {
      lines.push(def.label);
    } else {
      lines.push(`${def.label} · ${valueText(ctx, rec) ?? "— Unknown"}`);
    }
  }
  const sampleTo = input.tick + action.costTicks;
  return {
    id: `r${String(input.index)}`,
    requestId: input.requestId ?? "restored from the saved journal",
    command: commandText(action),
    target: label(ctx, action.target),
    issuedTick: input.tick,
    sampleFrom: input.tick,
    sampleTo,
    source: records.length === 0 ? (action.verb === "request" ? `Relayed to the other seat · ${label(ctx, action.target)}` : label(ctx, action.target)) : sourcesOf(ctx, records),
    rows,
    lines,
  };
}

function measures(ctx: Ctx): MeasureView[] {
  const byObs = new Map<Id, ProjectedObservation[]>();
  for (const rec of ctx.feed.read) {
    const def = obsDef(ctx, rec.obs);
    if (def === undefined || def.acquire !== "probe" || !isNumericFlow(def)) continue;
    const list = byObs.get(rec.obs) ?? [];
    list.push(rec);
    byObs.set(rec.obs, list);
  }
  const out: MeasureView[] = [];
  for (const [obs, recs] of byObs) {
    const def = obsDef(ctx, obs);
    const field = def === undefined ? null : flowField(def);
    if (def === undefined || field === null) continue;
    const sorted = [...recs].sort((a, b) => a.sampleTick - b.sampleTick);
    const last = sorted[sorted.length - 1];
    if (last === undefined) continue;
    const f = formatOf(field);
    const flow = def.channel[0] === "flow" ? ctx.c.flows.find((x) => x.id === def.channel[1]) : undefined;
    const observedMax = Math.max(1, ...sorted.map((r) => r.value ?? 0));
    const probe = probeOf(ctx, obs);
    const l = limits(ctx);
    const limited = (field === "poolBp" && l.resource === "pool") || (field === "cpuBp" && l.resource === "cpu");
    const threshold = limited ? { threshold: { value: l.useLimitBp, label: "Recovery test limit" } } : field === "failureBp" ? { threshold: { value: l.failLimitBp, label: "Recovery test limit" } } : {};
    out.push({
      ...threshold,
      id: obs,
      label: def.label,
      unit: f.unit,
      format: f.format,
      denominator: field === "poolBp" ? `of ${label(ctx, flow?.pool ?? def.source)} connections` : field === "cpuBp" ? `of ${label(ctx, flow?.service ?? def.source)} compute` : field === "failureBp" ? "of offered originals" : null,
      scope: ctx.c.populations.get(def.scope)?.label ?? label(ctx, def.scope),
      source: label(ctx, def.source),
      window: CLOSING_FIELDS.includes(field) ? null : `${String(30 * limits(ctx).windowTicks)} s`,
      latest: { tick: last.sampleTick, value: last.value, state: last.fresh ? "fresh" : "stale" },
      severity: severityOf(ctx, field, last.value),
      points: sorted.map((r) => ({ tick: r.sampleTick, value: r.value })),
      domainMax: f.format === "bp" ? 10000 : observedMax,
      refresh: probe === undefined ? null : { command: commandText(probe), costTicks: probe.costTicks },
    });
  }
  return out;
}

function kindOfMessage(ctx: Ctx, def: Observation): MessageView["kind"] {
  const src = entity(ctx, def.source);
  if (src?.kind === "clue") return "measured";
  return def.quality === "verified" ? "receipt" : "report";
}

function roleWord(ctx: Ctx, source: Id): string {
  const e = entity(ctx, source);
  switch (e?.kind) {
    case "role":
      return "teammate report";
    case "group":
      return "team report";
    case "service":
    case "pool":
    case "queue":
    case "feature":
      return "system receipt";
    case "clue":
      return "monitor";
    case "duty":
    case undefined:
      return "report";
  }
}

function message(ctx: Ctx, rec: ProjectedObservation, def: Observation): MessageView {
  const value = isLine(def) ? null : valueText(ctx, rec);
  const seatRole = ctx.c.seatRole.get(ctx.feed.clock.seat);
  return {
    id: rec.key.join("-"),
    tick: rec.sampleTick,
    speaker: label(ctx, def.source),
    role: roleWord(ctx, def.source),
    audience: seatRole === undefined || def.source === seatRole.id ? null : label(ctx, seatRole.id),
    kind: kindOfMessage(ctx, def),
    text: value === null ? def.label : `${def.label} · ${value}`,
  };
}

/* ---------------------------------------------------------------- mitigations and change chain */

function flatEffects(effects: readonly Effect[]): Effect[] {
  return effects.flatMap((e) => (e[0] === "if" ? [...flatEffects(e[2]), ...flatEffects(e[3])] : [e]));
}

function boundField(ctx: Ctx, reg: Id): FlowRegisterField | null {
  for (const flow of ctx.c.flows) {
    for (const [key, value] of Object.entries(flow)) {
      if (value === reg && key !== "id") return key as FlowRegisterField;
    }
  }
  return null;
}

function literal(expr: unknown): number | null {
  return Array.isArray(expr) && expr[0] === "lit" && typeof expr[2] === "number" ? expr[2] : null;
}

function sideEffect(ctx: Ctx, action: Action): string | null {
  const objective = ctx.c.objectives.get(ctx.feed.clock.seat);
  const flow = ctx.c.flows.find((f) => f.id === objective?.flow);
  const notes: string[] = [];
  const push = (text: string) => {
    if (!notes.includes(text)) notes.push(text);
  };
  for (const e of flatEffects(action.effects)) {
    if (e[0] !== "set" && e[0] !== "add" && e[0] !== "ramp") continue;
    const reg = e[1];
    const field = boundField(ctx, reg);
    const v = literal(e[2]);
    if (field === "featureOff" && flow !== undefined) push(v === 1 ? `${label(ctx, flow.feature)} off for ${ctx.c.populations.get(flow.population)?.label ?? "the flow"} until reopened` : `${label(ctx, flow.feature)} back on the request path`);
    else if (field === "gate" && v !== null) push(v < 10000 ? `Admits ${percent(v)} of new orders; the rest are refused and counted as failures` : "Full admission of new orders");
    else if (field === "offline" && v === 1 && flow !== undefined) push(`${label(ctx, flow.pool)} offline for one interval`);
    else if (field === "retryCap" && v !== null) push(`Repeat attempts bounded at ${count(v)} per 30 s`);
    else if (field === "workers") push(`Changes the number of ${label(ctx, flow?.service ?? action.target)} workers`);
    else if (field === "holdMs" || field === "slotsPerWorker") push("Staged change: capacity steps up over successive intervals");
    else if (field === null) {
      const symbol = v === null ? null : registerSymbol(ctx, reg, v);
      if (symbol !== null) push(`Serves ${symbol} from the first stage`);
    }
  }
  return notes.length === 0 ? null : notes.join(". ");
}

function stageTicks(action: Action, issued: number): number[] {
  const offsets = flatEffects(action.effects).map((e) => (e[0] === "set" || e[0] === "add" ? e[3] : e[0] === "ramp" ? e[3] : e[0] === "observe" ? e[2] : e[0] === "report" ? e[3] : 0));
  const ticks = [...new Set(offsets.map((o) => issued + action.effectiveDelay + o))].sort((a, b) => a - b);
  return ticks.length === 0 ? [issued + action.effectiveDelay] : ticks;
}

function queueReading(ctx: Ctx): ProjectedObservation | undefined {
  return latestRead(ctx, (def) => flowField(def) === "queue");
}

function mitigation(ctx: Ctx, action: Action): MitigationView {
  const a = availability(ctx, action);
  const role = ctx.c.seatRole.get(ctx.feed.clock.seat);
  const q = queueReading(ctx);
  const flows = action.impactFlows.map((id) => ctx.c.flows.find((f) => f.id === id)).filter((f) => f !== undefined);
  const affected = flows.map((f) => {
    const pop = ctx.c.populations.get(f.population);
    return pop === undefined ? f.id : `${pop.label} · ${count(pop.size)} ${pop.unit}`;
  });
  const firstMissing = a.missing[0];
  const check = firstMissing === undefined ? undefined : probeOf(ctx, firstMissing);
  return {
    id: action.id,
    group: label(ctx, action.target),
    command: commandText(action),
    label: action.label,
    target: label(ctx, action.target),
    costTicks: action.costTicks,
    effectiveDelay: action.effectiveDelay,
    affected: affected.length === 0 ? (action.verb === "request" ? "No customer flow · relayed to the other seat" : "No customer flow") : affected.join(", "),
    authority: role === undefined ? "—" : `${label(ctx, role.id)} · authorized for this seat`,
    existingWork: q === undefined || q.value === null ? null : `${count(q.value)} orders queued · sampled ${clock(q.sampleTick)}`,
    sideEffect: sideEffect(ctx, action),
    available: a.available,
    verb: action.verb === "request" ? "request" : "change",
    missing: firstMissing === undefined ? null : { reason: a.reason ?? "Needs a current reading", check: check === undefined ? obsDef(ctx, firstMissing)?.label ?? firstMissing : commandText(check) },
  };
}

function changeChain(ctx: Ctx): ChangeView | null {
  const inputs = [...ctx.feed.inputs].reverse();
  const input = inputs.find((i) => ctx.c.actions.get(i.verb)?.verb === "change");
  if (input === undefined) return null;
  const action = ctx.c.actions.get(input.verb);
  if (action === undefined) return null;
  const stages = stageTicks(action, input.tick);
  const earliest = stages[0] ?? input.tick + action.effectiveDelay;
  const effective = ctx.tick >= earliest ? earliest : null;
  let revision = action.label;
  for (const e of flatEffects(action.effects)) {
    if (e[0] !== "set") continue;
    const v = literal(e[2]);
    const symbol = v === null ? null : registerSymbol(ctx, e[1], v);
    if (symbol !== null) revision = symbol;
  }
  const q = queueReading(ctx);
  const outstanding = q !== undefined && q.value !== null && q.value > 0 && q.sampleTick >= input.tick ? { orders: q.value, sampleTick: q.sampleTick } : null;
  const certs = ctx.feed.read.filter((r) => {
    const def = obsDef(ctx, r.obs);
    return def !== undefined && isCertificate(def) && effective !== null && r.sampleTick > effective;
  });
  const covered = new Set<number>();
  for (const r of certs) {
    if (r.value === 1 && r.rows !== null) for (let t = r.rows[0]; t <= r.rows[1]; t += 1) covered.add(t);
  }
  const test = testText(ctx);
  const windows: WindowView[] = certs.map((r) => {
    const pass = covered.has(r.sampleTick);
    return { endTick: r.sampleTick, pass, reason: pass ? `In the current certificate · ${test}` : `Certificate sampled ${clock(r.sampleTick)}: not certified · needs ${test}` };
  });
  return {
    command: commandText(action),
    label: action.label,
    target: label(ctx, action.target),
    acceptedTick: input.tick,
    earliestEffect: earliest,
    effectiveTick: effective,
    revision,
    outstanding,
    windows,
    required: limits(ctx).holdWindows,
  };
}

/* ---------------------------------------------------------------- topology */

function topology(ctx: Ctx): { nodes: TopologyNodeView[]; edges: TopologyEdgeView[] } {
  const objective = ctx.c.objectives.get(ctx.feed.clock.seat);
  const flow = ctx.c.flows.find((f) => f.id === objective?.flow);
  const depends = ctx.c.doc.common.edges.filter((e) => e.kind === "depends");
  if (flow === undefined) return { nodes: [], edges: [] };
  const lane = new Map<Id, number>();
  const roots = [...new Set(depends.map((e) => e.from))].filter((id) => !depends.some((e) => e.to === id));
  const queue: Id[] = [...roots];
  for (const r of roots) lane.set(r, 0);
  while (queue.length > 0) {
    const id = queue.shift();
    if (id === undefined) break;
    for (const e of depends.filter((x) => x.from === id)) {
      if (lane.has(e.to)) continue;
      lane.set(e.to, (lane.get(id) ?? 0) + 1);
      queue.push(e.to);
    }
  }
  const l = limits(ctx);
  const nodes: TopologyNodeView[] = [...lane.keys()].map((id) => {
    const sample = latestRead(ctx, (def) => isNumericFlow(def) && def.source === id && (flowField(def) !== "cpuBp" || l.resource === "cpu" || id !== flow.service));
    const base = { id, label: label(ctx, id), lane: lane.get(id) ?? 0 };
    if (sample !== undefined) {
      const def = obsDef(ctx, sample.obs);
      const field = def === undefined ? null : flowField(def);
      const sev = field === null ? null : severityOf(ctx, field, sample.value);
      const text = valueText(ctx, sample) ?? "— Unknown";
      const reading = field === "poolBp" || field === "cpuBp" ? `${text} ${field === "poolBp" ? "reserved" : "compute used"}` : field === "queue" ? `${text} queued` : text;
      return { ...base, state: sev ?? "unknown", reading: sample.fresh ? reading : `${reading} · stale`, sampleTick: sample.sampleTick, basis: "sample" as const };
    }
    const setting = settingText(ctx, flow, id);
    return setting === null ? { ...base, state: "unknown" as const, reading: null, sampleTick: null } : { ...base, state: "unknown" as const, reading: setting, sampleTick: null, basis: "setting" as const };
  });
  const edges: TopologyEdgeView[] = depends.filter((e) => lane.has(e.from) && lane.has(e.to)).map((e) => {
    const target = entity(ctx, e.to);
    const optional = e.to === flow.feature;
    const relation = target?.kind === "pool" ? "leases connections from" : target?.kind === "queue" ? "queues orders in" : target?.kind === "feature" ? "looks up" : e.to === flow.dependency ? "calls" : "sends orders to";
    const node = nodes.find((n) => n.id === e.to);
    return { from: e.from, to: e.to, relation, kind: optional ? "optional" : "flow", pressure: node?.state === "critical" };
  });
  return { nodes, edges };
}

function settingText(ctx: Ctx, flow: CompiledScenario["flows"][number], id: Id): string | null {
  const reading = (reg: Id, render: (v: number) => string): string | null => {
    const v = register(ctx, reg);
    return v === undefined ? null : render(v);
  };
  if (id === flow.service) return reading(flow.workers, (v) => `${count(v)} workers set`);
  if (id === flow.feature) return reading(flow.featureOff, (v) => (v === 1 ? "switched off" : "switched on"));
  const edge = ctx.c.doc.common.edges.find((e) => e.kind === "depends" && e.to === flow.service && e.from === id);
  if (edge !== undefined) return reading(flow.gate, (v) => `admits ${percent(v)} of new orders`);
  return null;
}

/* ---------------------------------------------------------------- verdict and waits */

function duties(ctx: Ctx): DutyView[] {
  return ctx.feed.duties.filter((d) => d.open).map((d) => {
    const def = ctx.c.duties.find((x) => x.id === d.id);
    const next = def === undefined ? undefined : ctx.c.actions.get(def.nextCheck);
    return {
      id: d.id,
      what: humanize(label(ctx, d.id)),
      owner: d.acknowledged && def !== undefined ? label(ctx, def.owner) : null,
      check: next === undefined ? null : commandText(next) === "" ? next.label : commandText(next),
      contactTick: d.dueTick,
      acknowledged: d.acknowledged,
    };
  });
}

function verdict(ctx: Ctx, service: string): OpsVerdictView | null {
  const clk = ctx.feed.clock;
  if (!clk.terminal) return null;
  const restored = clk.outcome === "restored" || clk.outcome === "verified-close";
  return {
    state: restored ? "restored" : "unresolved",
    statement: `${service} ${OUTCOME_WORDS[clk.outcome]} at ${clock(clk.tick)}`,
    ttrTicks: clk.ttrTicks,
    open: duties(ctx),
  };
}

function waits(ctx: Ctx, change: ChangeView | null): OpsView["waits"] {
  const clk = ctx.feed.clock;
  if (clk.terminal || clk.tick >= clk.horizon || clk.busy !== null) return [];
  const left = clk.horizon - clk.tick;
  const due = ctx.feed.duties.filter((d) => d.open && d.dueTick !== null && d.dueTick > clk.tick);
  const crossing = (to: number) => {
    const hit = due.filter((d) => (d.dueTick ?? 0) <= to).map((d) => `${humanize(label(ctx, d.id))} due ${clock(d.dueTick ?? 0)}`);
    return hit.length === 0 ? "" : ` · crosses ${hit.join(", ")}`;
  };
  const out: { ticks: number; label: string }[] = [];
  for (const n of [1, 2]) {
    if (n <= left) out.push({ ticks: n, label: `Wait ${String(n * 30)}s · ${clock(clk.tick)} → ${clock(clk.tick + n)}${crossing(clk.tick + n)}` });
  }
  const next = [
    ...(change === null ? [] : stageTicksOf(ctx, change)),
    ...due.map((d) => d.dueTick ?? 0),
  ].filter((t) => t > clk.tick + 2 && t <= clk.horizon).sort((a, b) => a - b)[0];
  if (next !== undefined) out.push({ ticks: next - clk.tick, label: `Wait to next known boundary · ${clock(next)} · ${costText(next - clk.tick)}${crossing(next)}` });
  return out;
}

function stageTicksOf(ctx: Ctx, change: ChangeView): number[] {
  const action = [...ctx.c.actions.values()].find((a) => commandText(a) === change.command);
  return action === undefined ? [] : stageTicks(action, change.acceptedTick);
}

/* ---------------------------------------------------------------- view */

const ALIAS_HINTS: readonly (readonly [string, readonly string[]])[] = [
  ["add servers", ["scale", "checkout", "up"]],
  ["add workers", ["scale", "checkout", "up"]],
  ["remove servers", ["scale", "checkout", "down"]],
];

export function opsView(input: OpsInput): OpsView {
  const { compiled: c, feed, header } = input;
  const ctx: Ctx = { c, feed, start: c.starts.get(input.startId), tick: feed.clock.tick };
  const objective = c.objectives.get(feed.clock.seat);
  const flow = c.flows.find((f) => f.id === objective?.flow);
  const service = flow === undefined ? "Service" : label(ctx, flow.service);
  const actions = seatActions(ctx);
  const commands = actions.map((a) => commandView(ctx, a));
  const byId = new Map(commands.map((cmd) => [cmd.id, cmd]));

  // Handover: harm, test and the attributed lead, in authored order (06a S2 attention anchor).
  const handover = feed.read.filter((r) => obsDef(ctx, r.obs)?.acquire === "initial");
  const factOf = (r: ProjectedObservation) => {
    const def = obsDef(ctx, r.obs);
    return def?.fact === null || def?.fact === undefined ? undefined : c.facts.get(def.fact);
  };
  const harmRec = handover.find((r) => factOf(r)?.dimension === "impact") ?? handover[0];
  const testRec = handover.find((r) => r !== harmRec && factOf(r)?.dimension === "status");
  const leadRec = handover.find((r) => r !== harmRec && r !== testRec);
  const harmDef = harmRec === undefined ? undefined : obsDef(ctx, harmRec.obs);
  const [harmCaption, harmStatement] = (() => {
    const text = harmDef?.label ?? "No customer reading at entry";
    const cut = text.indexOf(" | ");
    return cut === -1 ? [harmDef === undefined ? "—" : label(ctx, harmDef.source), text] : [text.slice(0, cut), text.slice(cut + 3)];
  })();
  const harmScope = harmDef === undefined ? "" : `${label(ctx, harmDef.source)} · ${c.populations.get(harmDef.scope)?.label ?? label(ctx, harmDef.scope)} · ${harmCaption}`;
  const testDef = testRec === undefined ? undefined : obsDef(ctx, testRec.obs);
  const harm: AlertCellView = {
    heading: DIMENSION_HEADING[harmRec === undefined ? "impact" : factOf(harmRec)?.dimension ?? "impact"],
    statement: harmStatement,
    scope: harmScope,
    severity: "critical",
    source: "measured",
  };
  const endpoint: AlertCellView = {
    heading: testRec === undefined ? "Restoration test" : DIMENSION_HEADING[factOf(testRec)?.dimension ?? "status"],
    statement: testDef?.label ?? `Restoration test: ${testText(ctx)}`,
    scope: `${testDef === undefined ? "Objective" : label(ctx, testDef.source)} · briefing · ${testText(ctx)}`,
    severity: "nominal",
    source: "briefing",
  };
  const leadDef = leadRec === undefined ? undefined : obsDef(ctx, leadRec.obs);
  const lead: MessageView = leadRec === undefined || leadDef === undefined
    ? { id: "lead-none", tick: 0, speaker: "Handover", role: "briefing", audience: null, kind: "briefing", text: c.doc.objective }
    : message(ctx, leadRec, leadDef);

  // Receipts: every accepted inspect or request on this branch path, oldest first.
  const receipts: ReceiptView[] = feed.inputs.flatMap((inp) => {
    const a = c.actions.get(inp.verb);
    return a !== undefined && (a.verb === "inspect" || a.verb === "request") ? [receiptFor(ctx, inp, a)] : [];
  });

  // Chips: three entry probes, then at most four contextual probes after the first receipt.
  const entry = entryProbes(ctx, actions);
  const issued = new Set(feed.inputs.map((i) => i.verb));
  let chipActions: Action[];
  if (receipts.length === 0) chipActions = entry;
  else {
    const probes = actions.filter((a) => a.verb === "inspect");
    const fresh = probes.filter((a) => a.guard !== true && byId.get(a.id)?.available === true && !issued.has(a.id));
    const rest = probes.filter((a) => !entry.includes(a) && !fresh.includes(a) && !issued.has(a.id) && byId.get(a.id)?.available === true);
    chipActions = [...fresh, ...entry, ...rest].slice(0, 4);
  }
  const chips = chipActions.flatMap((a) => {
    const v = byId.get(a.id);
    return v === undefined ? [] : [v];
  });

  // Aliases: reversed two-token probes and a small hint list, kept only for present commands.
  const texts = new Set(commands.map((x) => x.text));
  const aliases: { text: string; command: string }[] = [];
  for (const cmd of commands) {
    const parts = cmd.text.split(" ");
    if (parts.length === 2) aliases.push({ text: `${parts[1] ?? ""} ${parts[0] ?? ""}`, command: cmd.text });
  }
  for (const [text, tokens] of ALIAS_HINTS) if (texts.has(tokens.join(" "))) aliases.push({ text, command: tokens.join(" ") });

  const mitigations = actions.filter((a) => a.verb === "change" || a.verb === "request").map((a) => mitigation(ctx, a))
    .sort((x, y) => x.group.localeCompare(y.group) || x.command.localeCompare(y.command));

  const { nodes, edges } = topology(ctx);
  const change = changeChain(ctx);

  const used = new Set([harmRec, testRec, leadRec].filter((r) => r !== undefined).map((r) => r.key.join(",")));
  const room: MessageView[] = feed.read.flatMap((rec) => {
    const def = obsDef(ctx, rec.obs);
    if (def === undefined || used.has(rec.key.join(","))) return [];
    if (def.acquire !== "report" && def.acquire !== "initial") return [];
    return [message(ctx, rec, def)];
  });

  return {
    header: { ...header, clock: liveClock(c, feed) },
    hook: c.doc.objective,
    alert: { harm, endpoint, sample: harmScope },
    lead,
    target: { name: service, id: flow?.service ?? "" },
    chips,
    commands,
    aliases,
    receipts,
    measures: measures(ctx),
    nodes,
    edges,
    mitigations,
    change,
    room,
    verdict: verdict(ctx, service),
    waits: waits(ctx, change),
    unread: feed.unread.map((u) => ({ id: u.key.join("-"), label: u.label, ref: [u.key[0], u.key[1], u.key[2], u.key[3]] as const })),
  };
}

/* ---------------------------------------------------------------- shared with the other seat views (07 M7) */

function lens(c: CompiledScenario, feed: FeedState): Ctx {
  return { c, feed, start: undefined, tick: feed.clock.tick };
}

/** The held incident clock of a feed: holding between inputs, busy during a paid interval, ended at finish or H. */
export function liveClock(c: CompiledScenario, feed: FeedState): ClockView {
  const clk = feed.clock;
  return {
    tick: clk.tick,
    horizon: clk.horizon,
    mode: clk.terminal || clk.tick >= clk.horizon ? "ended" : clk.busy !== null ? "compulsory-busy" : "holding",
    busyUntil: clk.busy === null ? null : clk.tick + clk.busy.remaining,
    busyLabel: clk.busy === null ? null : c.actions.get(clk.busy.verb)?.label ?? clk.busy.verb,
  };
}

/** One attributed incoming record (speaker, role, audience, kind, text) for a read observation. */
export function seatMessage(c: CompiledScenario, feed: FeedState, rec: ProjectedObservation): MessageView | null {
  const ctx = lens(c, feed);
  const def = obsDef(ctx, rec.obs);
  return def === undefined ? null : message(ctx, rec, def);
}

/** Readable value of a read record without its label, or null for a literal line. */
export function readValueText(c: CompiledScenario, feed: FeedState, rec: ProjectedObservation): string | null {
  return valueText(lens(c, feed), rec);
}

/** Open duties of the seat with acknowledged owner, next check and next contact. A contact duty reads by its audience. */
export function openDutyViews(c: CompiledScenario, feed: FeedState): DutyView[] {
  const ctx = lens(c, feed);
  return duties(ctx).map((d) => {
    const def = c.duties.find((x) => x.id === d.id);
    return def?.kind === "contact" ? { ...d, what: `Next contact · ${label(ctx, def.recipient)}` } : d;
  });
}

/** Readable words for a scenario identifier, e.g. `release-trigger` → "Release trigger". */
export function humanizeId(id: string): string {
  return humanize(id);
}

/** Section heading of a claim dimension, e.g. `impact` → "Customer impact". */
export function dimensionHeading(dimension: Dimension): string {
  return DIMENSION_HEADING[dimension];
}

/** Seat outcome words, e.g. `responsible-handoff` → "handed off with open work". */
export function outcomeWords(outcome: Outcome): string {
  return OUTCOME_WORDS[outcome];
}
