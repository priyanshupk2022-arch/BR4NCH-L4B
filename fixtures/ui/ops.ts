/**
 * OpsArena visual fixtures: seed 0 (start a-pool-early) of scenarios/checkout-meltdown.scenario.json
 * on the Original branch, which follows reference trace policyB: status checkout at 0:00,
 * inspect pressure at 0:30, compare revision at 1:00, rollback at 1:30, then waits.
 * Row values below were transcribed from a real engine replay of that trace;
 * tests/unit/ui-fixtures.test.ts replays it and fails on any difference.
 */
import type { CommandView, MeasureView, MitigationView, OpsView, ReceiptView, RunHeaderView, SamplePoint, TopologyNodeView } from "@branchlab/core/ui";
import type { Fixture } from "./types.ts";

/** Per-interval flow rows at the end of each tick on policyB (engine FlowRow fields). */
export const POLICY_B_ROWS = [
  { tick: 1, offers: 100, served: 78, failed: 0, queue: 22, rawWaiters: 22, retries: 12, cpuBp: 2500, poolBp: 10000 },
  { tick: 2, offers: 100, served: 79, failed: 0, queue: 43, rawWaiters: 43, retries: 11, cpuBp: 2500, poolBp: 10000 },
  { tick: 3, offers: 100, served: 69, failed: 0, queue: 74, rawWaiters: 74, retries: 21, cpuBp: 2500, poolBp: 10000 },
  { tick: 4, offers: 100, served: 53, failed: 0, queue: 121, rawWaiters: 121, retries: 37, cpuBp: 2500, poolBp: 10000 },
  { tick: 5, offers: 100, served: 70, failed: 21, queue: 130, rawWaiters: 151, retries: 60, cpuBp: 3611, poolBp: 10000 },
  { tick: 6, offers: 100, served: 150, failed: 0, queue: 80, rawWaiters: 80, retries: 100, cpuBp: 6944, poolBp: 10000 },
  { tick: 7, offers: 100, served: 180, failed: 0, queue: 0, rawWaiters: 0, retries: 40, cpuBp: 6111, poolBp: 6111 },
  { tick: 8, offers: 100, served: 100, failed: 0, queue: 0, rawWaiters: 0, retries: 0, cpuBp: 2777, poolBp: 2777 },
] as const;

/** Proof windows on policyB: [end tick, qualifies]. */
export const POLICY_B_WINDOWS = [
  [5, false],
  [6, false],
  [7, true],
  [8, true],
] as const;

const HORIZON = 40;
const row = (tick: number) => {
  const r = POLICY_B_ROWS.find((x) => x.tick === tick);
  if (r === undefined) throw new RangeError(`No recorded policyB row at tick ${String(tick)}.`);
  return r;
};

function header(tick: number, head: string, lastAccepted: string | null, mode: RunHeaderView["clock"]["mode"] = "holding", busy: { until: number; label: string } | null = null): RunHeaderView {
  return {
    incident: "East checkout",
    seatTitle: "OpsArena",
    seed: 0,
    edition: "Edition 1",
    mode: null,
    playing: { id: "b-0a4f71c2", name: "Original", title: null, parentId: null, parentName: null, from: null },
    lastAccepted,
    clock: { tick, horizon: HORIZON, mode, busyUntil: busy?.until ?? null, busyLabel: busy?.label ?? null },
    save: { state: "saved-on-device", head, tick },
  };
}

const probe = (text: string, label: string, available = true, reason: string | null = null): CommandView => ({
  id: text.replace(/\s+/g, "-"),
  text,
  label,
  target: "East",
  costTicks: 1,
  kind: "probe",
  available,
  reason,
});
const change = (text: string, label: string): CommandView => ({ id: text.replace(/\s+/g, "-"), text, label, target: "East checkout", costTicks: 1, kind: "change", available: true, reason: null });

const STATUS = probe("status checkout", "Order flow / 30 s");
const PRESSURE = probe("inspect pressure", "Worker and pool sample");
const LOGS = probe("logs checkout", "Checkout log slice");
const ERRORS = probe("logs checkout errors", "Read archived checkout errors");
const COMPARE = probe("compare revision", "Compare rev-c81f2a with rev-b79a11");

const COMMANDS: readonly CommandView[] = [
  STATUS,
  PRESSURE,
  LOGS,
  ERRORS,
  COMPARE,
  change("rollback checkout", "Return checkout image rev-b79a11"),
  change("bypass recommendations", "Bypass regional recommendations and bound repeat lookups"),
  change("cap retries", "Bound repeat lookups"),
  change("scale checkout up", "Add one checkout worker"),
  change("shape intake", "Admit 70% of regional orders"),
  change("restart pool", "Restart the regional pool"),
];

const ALIASES = [
  { text: "checkout status", command: "status checkout" },
  { text: "add servers", command: "scale checkout up" },
] as const;

const NEEDS_PRESSURE = { reason: "Needs a current worker and pool sample", check: "inspect pressure" } as const;
const NEEDS_COMPARE = { reason: "Needs a current revision comparison", check: "compare revision" } as const;

function mitigations(state: { readonly pressureFresh: boolean; readonly compared: boolean; readonly queued: string | null }): readonly MitigationView[] {
  const base = (m: Omit<MitigationView, "available" | "missing">, missing: MitigationView["missing"]): MitigationView => ({ ...m, available: missing === null, missing });
  return [
    base(
      {
        id: "restore-rev-b79a11",
        group: "Build",
        command: "rollback checkout",
        label: "Return checkout image rev-b79a11",
        target: "checkout-east",
        costTicks: 1,
        effectiveDelay: 0,
        affected: "All East checkout requests on the canary cohort",
        authority: "Service owner · OpsArena on-call",
        existingWork: state.queued,
        sideEffect: null,
      },
      state.compared ? null : NEEDS_COMPARE,
    ),
    base(
      {
        id: "bypass-recs",
        group: "Recommendations and retries",
        command: "bypass recommendations",
        label: "Bypass regional recommendations and bound repeat lookups",
        target: "checkout-east",
        costTicks: 1,
        effectiveDelay: 0,
        affected: "East buyers lose merchant recommendations while the bypass holds",
        authority: "Service owner · OpsArena on-call",
        existingWork: state.queued,
        sideEffect: "Recommendations off for East until the owner reopens them",
      },
      state.pressureFresh ? null : NEEDS_PRESSURE,
    ),
    base(
      {
        id: "add-worker",
        group: "Resource and capacity",
        command: "scale checkout up",
        label: "Add one checkout worker",
        target: "checkout-east",
        costTicks: 1,
        effectiveDelay: 1,
        affected: "Checkout workers and the orders pool they lease from",
        authority: "Service owner · OpsArena on-call",
        existingWork: state.queued,
        sideEffect: "New worker setup reserves pool connections",
      },
      state.pressureFresh ? null : NEEDS_PRESSURE,
    ),
    base(
      {
        id: "cap-retries",
        group: "Recommendations and retries",
        command: "cap retries",
        label: "Bound repeat lookups",
        target: "checkout-east",
        costTicks: 1,
        effectiveDelay: 0,
        affected: "Repeat recommendation lookups from East checkout",
        authority: "Service owner · OpsArena on-call",
        existingWork: state.queued,
        sideEffect: null,
      },
      null,
    ),
    base(
      {
        id: "shape-intake",
        group: "Intake",
        command: "shape intake",
        label: "Admit 70% of regional orders",
        target: "checkout-east",
        costTicks: 1,
        effectiveDelay: 0,
        affected: "30% of new East orders are refused at the edge",
        authority: "Service owner · OpsArena on-call",
        existingWork: state.queued,
        sideEffect: "Refused buyers see an error page",
      },
      null,
    ),
    base(
      {
        id: "restart-pool",
        group: "Resource and capacity",
        command: "restart pool",
        label: "Restart the regional pool",
        target: "orders-east",
        costTicks: 1,
        effectiveDelay: 1,
        affected: "Every lease on the East orders pool",
        authority: "Service owner · OpsArena on-call",
        existingWork: state.queued,
        sideEffect: "In-flight orders on the pool are dropped",
      },
      state.pressureFresh ? null : NEEDS_PRESSURE,
    ),
  ];
}

function series(read: readonly number[], pick: (r: ReturnType<typeof row>) => number): readonly SamplePoint[] {
  return read.map((t) => ({ tick: t, value: pick(row(t)) }));
}

function measure(m: Omit<MeasureView, "latest">, now: number): MeasureView {
  const last = m.points[m.points.length - 1];
  if (last === undefined) return { ...m, latest: { tick: now, value: null, state: "no-sample" } };
  return { ...m, latest: { tick: last.tick, value: last.value, state: last.tick === now ? "fresh" : "stale" } };
}

function customerMeasures(read: readonly number[], now: number): readonly MeasureView[] {
  return [
    measure(
      {
        id: "failed-originals",
        label: "Failed originals",
        unit: "orders",
        format: "count",
        denominator: "of 100 offered originals",
        scope: "East checkout",
        source: "ops-window certificate",
        window: "30 s",
        severity: row(read[read.length - 1] ?? 1).failed > 0 ? "critical" : "nominal",
        points: series(read, (r) => r.failed),
        domainMax: 100,
        refresh: { command: "status checkout", costTicks: 1 },
      },
      now,
    ),
    measure(
      {
        id: "queue",
        label: "Queue (capped FIFO)",
        unit: "orders",
        format: "count",
        denominator: null,
        scope: "East checkout",
        source: "queue.close",
        window: "30 s",
        severity: row(read[read.length - 1] ?? 1).queue > 0 ? "degraded" : "nominal",
        points: series(read, (r) => r.queue),
        domainMax: 160,
        refresh: { command: "status checkout", costTicks: 1 },
      },
      now,
    ),
    measure(
      {
        id: "raw-waiters",
        label: "Raw waiters",
        unit: "orders",
        format: "count",
        denominator: null,
        scope: "East checkout, uncapped",
        source: "queue.close",
        window: "30 s",
        severity: null,
        points: series(read, (r) => r.rawWaiters),
        domainMax: 160,
        refresh: { command: "status checkout", costTicks: 1 },
      },
      now,
    ),
  ];
}

function queueMeasure(read: readonly number[], now: number): MeasureView {
  const m = customerMeasures(read, now).find((x) => x.id === "queue");
  if (m === undefined) throw new RangeError("queue measure missing from the customer set");
  return m;
}

function poolMeasure(read: readonly number[], now: number): MeasureView {
  return measure(
    {
      id: "pool",
      label: "Orders pool reserved",
      unit: "",
      format: "bp",
      denominator: "of pool connections, including worker setup",
      scope: "orders-east",
      source: "inspect pressure",
      window: "30 s",
      severity: row(read[read.length - 1] ?? 2).poolBp >= 8000 ? "critical" : "nominal",
      points: series(read, (r) => r.poolBp),
      domainMax: 10000,
      refresh: { command: "inspect pressure", costTicks: 1 },
    },
    now,
  );
}

const PATH_EDGES: OpsView["edges"] = [
  { from: "east-edge", to: "checkout", relation: "sends orders to", kind: "flow", pressure: false },
  { from: "checkout", to: "orders-pool", relation: "leases connections from", kind: "flow", pressure: true },
  { from: "checkout", to: "recommendations", relation: "looks up offers in", kind: "optional", pressure: false },
  { from: "checkout", to: "payments", relation: "authorizes payments with", kind: "flow", pressure: false },
];

function nodes(reading: { readonly checkout: string; readonly pool: string | null; readonly poolTick: number | null; readonly checkoutTick: number; readonly severity: TopologyNodeView["state"]; readonly poolState: TopologyNodeView["state"] }): readonly TopologyNodeView[] {
  return [
    { id: "east-edge", label: "East edge", lane: 0, state: "unknown", reading: null, sampleTick: null },
    { id: "checkout", label: "Checkout", lane: 1, state: reading.severity, reading: reading.checkout, sampleTick: reading.checkoutTick },
    { id: "orders-pool", label: "Orders pool", lane: 2, state: reading.poolState, reading: reading.pool, sampleTick: reading.poolTick },
    { id: "recommendations", label: "Recommendations", lane: 2, state: "unknown", reading: null, sampleTick: null },
    { id: "payments", label: "Payments", lane: 3, state: "unknown", reading: null, sampleTick: null },
  ];
}

const ALERT: OpsView["alert"] = {
  harm: { heading: "East checkout", statement: "6 of 100 East orders failed", scope: "Previous 30 s · pager · 14:00 UTC", severity: "critical", source: "measured" },
  endpoint: { heading: "Readiness endpoint", statement: "Health check green", scope: "Health endpoint · briefing", severity: "nominal", source: "briefing" },
  sample: "Previous 30 s · pager · 14:00 UTC",
};

const LEAD: OpsView["lead"] = { id: "support-spin", tick: 0, speaker: "Support", role: "Support desk", audience: "on-call", kind: "report", text: "Customers see Place order spinning." };

const ROOM_START: OpsView["room"] = [
  { id: "onset", tick: 0, speaker: "Pager", role: "14:00Z East checkout monitor", audience: null, kind: "measured", text: "6 of 100 original orders failed in the preceding 30 s." },
  { id: "rollout", tick: 0, speaker: "Release", role: "East rollout receipt", audience: null, kind: "receipt", text: "Active and previous revision ordinals recorded for East." },
];

const R_STATUS: ReceiptView = {
  id: "r1",
  requestId: "req-0001",
  command: "status checkout",
  target: "East",
  issuedTick: 0,
  sampleFrom: 0,
  sampleTo: 1,
  source: "queue.close and lookup.repeat · ops-window certificate",
  rows: [
    { label: "Queue (capped FIFO)", value: 22, format: "count", unit: "orders" },
    { label: "Repeat lookups", value: 12, format: "count", unit: "attempts per 30 s" },
  ],
  lines: [],
};

const R_PRESSURE: ReceiptView = {
  id: "r2",
  requestId: "req-0002",
  command: "inspect pressure",
  target: "East",
  issuedTick: 1,
  sampleFrom: 1,
  sampleTo: 2,
  source: "checkout.compute.used and pool.reserved · archived trace class",
  rows: [
    { label: "Checkout compute used", value: 2500, format: "bp", unit: "" },
    { label: "Orders pool reserved, including worker setup", value: 10000, format: "bp", unit: "" },
  ],
  lines: ["Archived trace class · outer wait versus on-CPU span: outer pool wait"],
};

const R_COMPARE: ReceiptView = {
  id: "r3",
  requestId: "req-0003",
  command: "compare revision",
  target: "East",
  issuedTick: 2,
  sampleFrom: 2,
  sampleTo: 3,
  source: "rollout receipt, reader replay and matched traces",
  rows: [],
  lines: [
    "13:59:49Z rollout canary=rev-c81f2a stable=rev-b79a11 route=submit cohort=promo",
    "Previous reader accepted current order envelope / replay result",
    "13:59:51Z span=orders.conn lease_ms=4000 child=basket.rpc trace_id=829e16f0340c42beb75a273f0feba031",
    "13:59:55Z WARN checkout pool.acquire timed out after 2000ms pool=orders-east active=12 idle=0",
  ],
};

const SOURCE = "Engine replay of checkout-meltdown@1, start a-pool-early (seed 0), trace policyB; values transcribed.";

const DEPLOY_PAGE: OpsView["room"][number] = { id: "deploy-page", tick: 5, speaker: "Release", role: "Rollout bot", audience: "on-call", kind: "report", text: "Previous cohort is taking traffic. There is still work in the old queue." };

type Varying = Pick<OpsView, "header" | "chips" | "receipts" | "measures" | "nodes" | "mitigations" | "change" | "verdict">;

function opsView(v: Varying): OpsView {
  const tick = v.header.clock.tick;
  return {
    ...v,
    hook: "Support sees Place order spinning. Find the limiting resource and show two clean windows.",
    alert: ALERT,
    lead: LEAD,
    target: { name: "East checkout", id: "checkout-east" },
    commands: COMMANDS,
    aliases: ALIASES,
    edges: PATH_EDGES,
    room: tick >= DEPLOY_PAGE.tick ? [...ROOM_START, DEPLOY_PAGE] : ROOM_START,
    waits: [
      { ticks: 1, label: "Wait 30s" },
      { ticks: 2, label: "Wait 60s" },
    ],
  };
}

function ops(id: string, title: string, view: OpsView, announce: string, next: Readonly<Record<string, string>>): Fixture {
  return { id, title, source: SOURCE, announce, next, stress: false, screen: "ops", view };
}

const ENTRY_NODES = nodes({ checkout: "6 of 100 failed · pager", checkoutTick: 0, severity: "critical", pool: null, poolTick: null, poolState: "unknown" });

const ROLLBACK_CHANGE = {
  command: "rollback checkout",
  label: "Rollback",
  target: "East checkout",
  acceptedTick: 3,
  earliestEffect: 4,
  revision: "rev-b79a11",
} as const;

const queuedAt = (tick: number): string => `${String(row(tick).queue)} orders queued · sampled ${String(Math.floor((tick * 30) / 60))}:${String((tick * 30) % 60).padStart(2, "0")}`;

const windowReason = (tick: number): string => {
  const r = row(tick);
  const pool = `pool ${(r.poolBp / 100).toFixed(2)}%`;
  return r.failed > 0
    ? `${String(r.failed)} of ${String(r.offers)} originals failed, ${pool}`
    : `${String(r.served)} completed, 0 failed of ${String(r.offers)} offered, ${pool}`;
};

const windowsThrough = (tick: number) =>
  POLICY_B_WINDOWS.filter(([end]) => end <= tick).map(([end, pass]) => ({ endTick: end, pass, reason: pass ? windowReason(end) : `${windowReason(end)} · needs failures below 2% and pool below 80%` }));

const readThrough = (tick: number): readonly number[] => POLICY_B_ROWS.filter((r) => r.tick <= tick).map((r) => r.tick);

const afterRollback = (tick: number): Varying => ({
  header: header(tick, `fx${String(tick).padStart(2, "0")}b4`, tick === 4 ? "rollback checkout at 1:30" : `wait to ${String(Math.floor((tick * 30) / 60))}:${String((tick * 30) % 60).padStart(2, "0")}`),
  chips: [STATUS, PRESSURE, LOGS, ERRORS],
  receipts: [R_STATUS, R_PRESSURE, R_COMPARE],
  measures: [...customerMeasures(readThrough(tick), tick), poolMeasure([2, ...readThrough(tick).filter((t) => t >= 4)], tick)],
  nodes: nodes({
    checkout: `queue ${String(row(tick).queue)} orders`,
    checkoutTick: tick,
    severity: row(tick).failed > 0 ? "critical" : row(tick).queue > 0 ? "degraded" : "nominal",
    pool: `${(row(tick).poolBp / 100).toFixed(2)}% reserved`,
    poolTick: tick,
    poolState: row(tick).poolBp >= 8000 ? "critical" : "nominal",
  }),
  mitigations: mitigations({ pressureFresh: false, compared: false, queued: queuedAt(tick) }),
  change: {
    ...ROLLBACK_CHANGE,
    effectiveTick: 4,
    outstanding: row(tick).queue > 0 ? { orders: row(tick).queue, sampleTick: tick } : null,
    windows: windowsThrough(tick),
    required: 2,
  },
  verdict: null,
});

export const OPS_FIXTURES: readonly Fixture[] = [
  ops(
    "ops-0000-entry",
    "S2 at 0:00 · paired alert, three paid probes, nothing spent",
    opsView({
      header: header(0, "fx00a0", null),
      chips: [STATUS, PRESSURE, LOGS],
      receipts: [],
      measures: [],
      nodes: ENTRY_NODES,
      mitigations: mitigations({ pressureFresh: false, compared: false, queued: null }),
      change: null,
      verdict: null,
    }),
    "",
    { "probe:status checkout": "ops-0030-status" },
  ),
  ops(
    "ops-0030-status",
    "S2 at 0:30 · one receipt for status checkout",
    opsView({
      header: header(1, "fx01a1", "status checkout at 0:00"),
      chips: [PRESSURE, LOGS, ERRORS, STATUS],
      receipts: [R_STATUS],
      measures: [queueMeasure([1], 1)],
      nodes: nodes({ checkout: "queue 22 orders", checkoutTick: 1, severity: "degraded", pool: null, poolTick: null, poolState: "unknown" }),
      mitigations: mitigations({ pressureFresh: false, compared: false, queued: queuedAt(1) }),
      change: null,
      verdict: null,
    }),
    "Sample received at 0:30 · status checkout · East.",
    { "probe:inspect pressure": "ops-0100-pressure" },
  ),
  ops(
    "ops-0100-pressure",
    "S2 at 1:00 · pool reserved 100.00%, compute 25.00%",
    opsView({
      header: header(2, "fx02a2", "inspect pressure at 0:30"),
      chips: [COMPARE, LOGS, ERRORS, STATUS],
      receipts: [R_STATUS, R_PRESSURE],
      measures: [queueMeasure([1], 2), poolMeasure([2], 2)],
      nodes: nodes({ checkout: "compute 25.00% used", checkoutTick: 2, severity: "degraded", pool: "100.00% reserved", poolTick: 2, poolState: "critical" }),
      mitigations: mitigations({ pressureFresh: true, compared: false, queued: queuedAt(2) }),
      change: null,
      verdict: null,
    }),
    "Sample received at 1:00 · inspect pressure · pool reserved 100.00%.",
    { "probe:compare revision": "ops-0130-compare" },
  ),
  ops(
    "ops-0130-compare",
    "S2 at 1:30 · before decision 4 · rollback is now available",
    opsView({
      header: header(3, "fx03a3", "compare revision at 1:00"),
      chips: [STATUS, PRESSURE, LOGS, ERRORS],
      receipts: [R_STATUS, R_PRESSURE, R_COMPARE],
      measures: [queueMeasure([1], 3), poolMeasure([2], 3)],
      nodes: nodes({ checkout: "canary rev-c81f2a", checkoutTick: 3, severity: "degraded", pool: "100.00% reserved", poolTick: 2, poolState: "critical" }),
      mitigations: mitigations({ pressureFresh: false, compared: true, queued: queuedAt(3) }),
      change: null,
      verdict: null,
    }),
    "Comparison received at 1:30 · canary rev-c81f2a, stable rev-b79a11.",
    { "apply:rollback checkout": "ops-0130-rollback-accepted" },
  ),
  ops(
    "ops-0130-rollback-accepted",
    "S2 during 1:30 → 2:00 · rollback accepted, pending until 2:00",
    opsView({
      header: header(3, "fx03b3", "rollback checkout at 1:30", "compulsory-busy", { until: 4, label: "rollback checkout" }),
      chips: [STATUS, PRESSURE, LOGS, ERRORS],
      receipts: [R_STATUS, R_PRESSURE, R_COMPARE],
      measures: [queueMeasure([1], 3), poolMeasure([2], 3)],
      nodes: nodes({ checkout: "rollback pending", checkoutTick: 3, severity: "degraded", pool: "100.00% reserved", poolTick: 2, poolState: "critical" }),
      mitigations: mitigations({ pressureFresh: false, compared: true, queued: queuedAt(3) }),
      change: { ...ROLLBACK_CHANGE, effectiveTick: null, outstanding: { orders: row(3).queue, sampleTick: 3 }, windows: [], required: 2 },
      verdict: null,
    }),
    "Rollback accepted at 1:30 · pending until 2:00.",
    { next: "ops-0200-effective" },
  ),
  ops("ops-0200-effective", "S2 at 2:00 · rollback effective, old work still queued", opsView(afterRollback(4)), "Rollback effective at 2:00 · 121 orders still queued.", { "wait:1": "ops-0230-draining" }),
  ops("ops-0230-draining", "S2 at 2:30 · 21 originals failed while the old queue drains", opsView(afterRollback(5)), "Window at 2:30 does not qualify · 21 of 100 failed.", { "wait:2": "ops-0330-one-window" }),
  ops("ops-0330-one-window", "S2 at 3:30 · 1 of 2 qualifying windows", opsView(afterRollback(7)), "Qualifying window at 3:30 · 1 of 2.", { "wait:1": "ops-0400-two-windows" }),
  ops(
    "ops-0400-two-windows",
    "S2 at 4:00 · 2 of 2 qualifying windows, checkout restored",
    opsView({
      ...afterRollback(8),
      verdict: {
        state: "restored",
        statement: "East checkout restored at 4:00",
        ttrTicks: 8,
        open: [
          { id: "billing-audit", what: "Billing audit", owner: "Billing owner", check: "Next settlement sweep", contactTick: 18, acknowledged: false },
          { id: "public-contact", what: "Public contact", owner: null, check: null, contactTick: 12, acknowledged: false },
        ],
      },
    }),
    "Qualifying window at 4:00 · 2 of 2 · checkout restored.",
    { finish: "verify-supported" },
  ),
  ops(
    "ops-0400-unresolved",
    "S2 at 4:00 on a waiting branch · unresolved finish",
    opsView({
      header: { ...header(8, "fx08w8", "wait to 4:00", "ended"), playing: { id: "b-wait-55e1", name: "Branch W", title: "Wait only", parentId: "b-0a4f71c2", parentName: "Original", from: { kind: "start", tick: 0, decision: null } } },
      chips: [STATUS, PRESSURE, LOGS, ERRORS],
      receipts: [],
      measures: [
        { id: "queue", label: "Queue (capped FIFO)", unit: "orders", format: "count", denominator: null, scope: "East checkout", source: "queue.close", window: "30 s", severity: "critical", points: [{ tick: 8, value: 130 }], domainMax: 160, latest: { tick: 8, value: 130, state: "fresh" }, refresh: null },
      ],
      nodes: nodes({ checkout: "queue 130 orders", checkoutTick: 8, severity: "critical", pool: null, poolTick: null, poolState: "unknown" }),
      mitigations: mitigations({ pressureFresh: false, compared: false, queued: "130 orders queued · sampled 4:00" }),
      change: null,
      verdict: {
        state: "unresolved",
        statement: "East checkout not restored at 4:00",
        ttrTicks: null,
        open: [
          { id: "service", what: "East checkout impaired · 130 orders queued", owner: null, check: "inspect pressure", contactTick: null, acknowledged: false },
          { id: "public-contact", what: "Public contact", owner: null, check: null, contactTick: 12, acknowledged: false },
        ],
      },
    }),
    "Ended at 4:00 · not restored · 130 orders queued.",
    {},
  ),
];
