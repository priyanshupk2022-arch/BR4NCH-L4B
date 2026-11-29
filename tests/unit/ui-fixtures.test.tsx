/**
 * M4 visual fixtures: typed, frozen, labelled and seat-filtered, with every engine-backed
 * value re-derived from a real replay of the admitted flagship scenarios (AGENTS.md M4
 * exception: fixtures stay out of engine results, and the engine stays the source of truth).
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { compileBytes } from "@branchlab/core/content";
import { evaluateRun, makeStart, openSession, projectSeat, submitCommand } from "@branchlab/core/engine";
import type { CompiledScenario, Json, Session } from "@branchlab/core/engine";
import { OpsArenaScreen } from "@branchlab/opsarena";
import { TalkTrackScreen } from "@branchlab/talktrack";
import { Launcher, Maker, Postmortem, Shared, Verification } from "@branchlab/core/ui/screens";
import { FIXTURES, FIXTURE_LABEL, fixtureById } from "../../fixtures/ui/index.ts";
import type { Fixture } from "../../fixtures/ui/index.ts";
import { POLICY_B_ROWS, POLICY_B_WINDOWS } from "../../fixtures/ui/ops.ts";
import { POLICY_GRADES } from "../../fixtures/ui/screens.ts";
import { CASE_RECEIPT_TICK, ENGINEERING_RECEIPT_TICK, FIRST_CONTACT_DUE, TALK_ARRIVALS_SEED0 } from "../../fixtures/ui/talk.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

function compile(file: string): CompiledScenario {
  const out = compileBytes(new Uint8Array(readFileSync(join(root, "scenarios", file))));
  if (!out.ok) throw new Error(`${file} failed to compile at ${out.path}: ${out.reason}`);
  return out.compiled;
}

function play(c: CompiledScenario, steps: readonly (readonly [string, Json])[], startId?: string): Session {
  let s = openSession(c, startId === undefined ? makeStart(c) : makeStart(c, { startId, seat: c.doc.seat }), "root", "main");
  steps.forEach(([verb, args], i) => {
    const head = s.branches.get("main")?.head.digest ?? "";
    const out = submitCommand(s, { kind: "input", requestId: `fx-${String(i)}`, branchId: "main", expectedHead: head, verb, args });
    if (!out.response.ok) throw new Error(`${verb} rejected: ${out.response.code}`);
    s = out.session;
  });
  return s;
}

function head(s: Session) {
  const state = s.branches.get("main")?.head.state;
  if (state === undefined) throw new Error("session has no main head");
  return state;
}

const trace = (c: CompiledScenario, name: "policyA" | "policyB" | "baseline") => (c.doc.witnesses[0]?.[name].inputs ?? []).map((i) => [i.verb, i.args as Json] as const);

describe("fixture registry", () => {
  it("covers all seven screens and labels every fixture", () => {
    expect(new Set(FIXTURES.map((f) => f.screen))).toEqual(new Set(["launcher", "ops", "talk", "verify", "postmortem", "shared", "maker"]));
    expect(FIXTURE_LABEL).toBe("Visual fixture · recorded projection · not a played run");
    expect(new Set(FIXTURES.map((f) => f.id)).size).toBe(FIXTURES.length);
    for (const f of FIXTURES) {
      expect(f.title.length, f.id).toBeGreaterThan(8);
      expect(f.source.length, f.id).toBeGreaterThan(8);
    }
  });

  it("is deeply frozen so screens cannot mutate a recorded projection", () => {
    for (const f of FIXTURES) {
      expect(Object.isFrozen(f)).toBe(true);
      expect(Object.isFrozen(f.view)).toBe(true);
    }
    const ops = fixtureById("ops-0330-one-window");
    expect(ops?.screen === "ops" && Object.isFrozen(ops.view.measures[0]?.points)).toBe(true);
  });

  it("points every recorded continuation at an existing fixture", () => {
    for (const f of FIXTURES) for (const target of Object.values(f.next)) expect(fixtureById(target), `${f.id} → ${target}`).toBeDefined();
  });

  it("marks exactly the break-ui fixtures as stress and keeps them out of continuations", () => {
    const stress = FIXTURES.filter((f) => f.stress).map((f) => f.id);
    expect(stress).toEqual(["break-ops", "break-talk", "break-postmortem"]);
    for (const f of FIXTURES) for (const target of Object.values(f.next)) expect(stress).not.toContain(target);
  });
});

describe("OpsArena fixtures match the engine (checkout-meltdown seed 0, policyB)", () => {
  const c = compile("checkout-meltdown.scenario.json");
  const b = play(c, trace(c, "policyB")).branches.get("main");
  const rows = new Map((b?.boundaries ?? []).filter((x) => x.state.flows[0]?.row !== null).map((x) => [x.state.flows[0]?.row?.tick, x.state.flows[0]?.row]));

  it.each(POLICY_B_ROWS.map((r) => [r.tick, r]))("row at tick %i", (tick, expected) => {
    const r = rows.get(tick);
    expect(r).toBeDefined();
    expect({ tick, offers: r?.offers, served: r?.served, failed: r?.failed, queue: r?.queue, rawWaiters: r?.rawWaiters, retries: r?.retries, cpuBp: r?.cpuBp, poolBp: r?.poolBp }).toEqual(expected);
  });

  it("has the recorded proof windows", () => {
    const windows = b?.head.state.proofs[0]?.windows.map(([end, pass]) => [end, pass === 1]);
    expect(windows).toEqual(POLICY_B_WINDOWS.map(([end, pass]) => [end, pass]));
  });

  it("reads queue 22 and repeat lookups 12 after status checkout, as the 0:30 receipt shows", () => {
    const p = projectSeat(c, head(play(c, [["status-checkout", {}]])));
    const value = (obs: string) => p.read.filter((r) => r.obs === obs).at(-1)?.value;
    expect([p.tick, value("queue-read"), value("retry-read")]).toEqual([1, 22, 12]);
  });

  it("reads pool 100.00% and compute 25.00% after inspect pressure, as the 1:00 receipt shows", () => {
    const p = projectSeat(c, head(play(c, [["status-checkout", {}], ["inspect-pressure", {}]])));
    const value = (obs: string) => p.read.filter((r) => r.obs === obs).at(-1)?.value;
    expect([p.tick, value("pool-read"), value("cpu-read")]).toEqual([2, 10000, 2500]);
    expect(p.actions.filter((a) => a.available).map((a) => a.id)).toEqual(expect.arrayContaining(["bypass-recs", "add-worker"]));
  });

  it("offers rollback at 1:30 only after the revision comparison", () => {
    const before = head(play(c, [["status-checkout", {}], ["inspect-pressure", {}]]));
    const after = head(play(c, [["status-checkout", {}], ["inspect-pressure", {}], ["diff-rev-c81f2a", {}]]));
    const available = (state: typeof before) => projectSeat(c, state).actions.find((a) => a.id === "restore-rev-b79a11")?.available;
    expect([available(before), available(after)]).toEqual([false, true]);
  });

  it("ends the inaction baseline at 4:00 with 130 queued and no restoration", () => {
    const state = head(play(c, [["wait", { ticks: 8 }]]));
    expect(state.flows[0]?.row?.queue).toBe(130);
    expect(evaluateRun(c, state).measures.ttrTicks).toBeNull();
  });
});

describe("postmortem comparison matches the engine (policyA bypass + cap vs policyB rollback)", () => {
  const c = compile("checkout-meltdown.scenario.json");
  it.each(["policyA", "policyB"] as const)("%s grade measures", (name) => {
    const state = head(play(c, trace(c, name)));
    const g = evaluateRun(c, state);
    const expected = POLICY_GRADES[name];
    expect({
      ttrTicks: g.measures.ttrTicks,
      failedOrders: g.measures.failedOrders,
      featureOffers: g.measures.featureOffers,
      burnCents: g.measures.burnCents,
      service: g.axes.find((a) => a.axis === "service")?.score,
      collateral: g.axes.find((a) => a.axis === "collateral")?.score,
      blastPersons: g.measures.blast.find(([id]) => id === "east-buyers")?.[2],
    }).toEqual(expected);
  });

  it("puts the first changed decision at decision 3, 1:00", () => {
    const a = trace(c, "policyA");
    const b = trace(c, "policyB");
    const first = a.findIndex(([verb], i) => verb !== b[i]?.[0]);
    expect(first).toBe(2);
    expect(c.doc.witnesses[0]?.policyA.inputs[2]?.at).toBe(2);
  });
});

describe("TalkTrack fixtures match the engine (customer-stakeholder-crisis)", () => {
  const c = compile("customer-stakeholder-crisis.scenario.json");

  it("delivers the recorded arrivals at their ticks on seed 0", () => {
    const state = head(play(c, [["wait", { ticks: 9 }]]));
    const read = projectSeat(c, state).read;
    for (const [obs, tick, text] of TALK_ARRIVALS_SEED0) {
      const rec = read.find((r) => r.obs === obs && r.sampleTick === tick);
      expect(rec, `${obs} at ${String(tick)}`).toBeDefined();
      expect(rec?.label).toContain(text);
    }
    expect(read.some((r) => r.obs === "lead-window" && r.sampleTick === ENGINEERING_RECEIPT_TICK && r.value === 1)).toBe(true);
    expect(read.some((r) => r.obs === "case-receipt" && r.sampleTick === CASE_RECEIPT_TICK["a-pool-early"])).toBe(true);
  });

  it("delivers Billing's case receipt at 3:30 on late-billing seed 1", () => {
    const state = head(play(c, [["wait", { ticks: 7 }]], "b-pool-late"));
    const receipts = projectSeat(c, state).read.filter((r) => r.obs === "case-receipt");
    expect(receipts.map((r) => r.sampleTick)).toEqual([CASE_RECEIPT_TICK["b-pool-late"]]);
  });

  it("has every contact duty due at 3:00 at entry", () => {
    const state = head(play(c, []));
    const contacts = projectSeat(c, state).duties.filter((d) => d.id.endsWith("-contact"));
    expect(contacts.length).toBeGreaterThan(0);
    expect(new Set(contacts.map((d) => d.dueTick))).toEqual(new Set([FIRST_CONTACT_DUE]));
  });
});

function render(f: Fixture): string {
  const noop = () => undefined;
  switch (f.screen) {
    case "launcher":
      return renderToStaticMarkup(<Launcher view={f.view} headingRef={null} status="" onExport={noop} />);
    case "ops":
      return renderToStaticMarkup(<OpsArenaScreen view={f.view} onIntent={noop} headingRef={null} status="" />);
    case "talk":
      return renderToStaticMarkup(<TalkTrackScreen view={f.view} onIntent={noop} headingRef={null} status="" />);
    case "verify":
      return renderToStaticMarkup(<Verification view={f.view} onIntent={noop} headingRef={null} status="" />);
    case "postmortem":
      return renderToStaticMarkup(<Postmortem view={f.view} onIntent={noop} headingRef={null} status="" />);
    case "shared":
      return renderToStaticMarkup(<Shared view={f.view} onIntent={noop} headingRef={null} status="" seatLinks={[]} />);
    case "maker":
      return renderToStaticMarkup(<Maker view={f.view} onIntent={noop} headingRef={null} status="" />);
  }
}

describe("screens render each fixture through the view contract", () => {
  it.each(FIXTURES.map((f) => [f.id, f]))("%s renders one h1 and its live status region", (_id, f) => {
    const html = render(f);
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html.match(/role="status"/g)?.length ?? 0).toBeLessThanOrEqual(1);
    expect(html).not.toMatch(/\b(?:undefined|NaN|\[object Object\])\b/);
  });

  it("keeps the engineering restoration receipt out of every TalkTrack fixture before 4:30", () => {
    const talk = FIXTURES.filter((f) => f.screen === "talk" && !f.stress);
    expect(talk.length).toBeGreaterThan(4);
    for (const f of talk) {
      const html = render(f);
      const early = f.screen === "talk" && f.view.header.clock.tick < ENGINEERING_RECEIPT_TICK;
      if (early) {
        expect(html, f.id).not.toMatch(/restored at 4:00/i);
        expect(JSON.stringify(f.view), f.id).not.toMatch(/lead-window|restored at/i);
      } else {
        expect(html, f.id).toContain("East checkout restored at 4:00 · confirmation received 4:30");
      }
    }
  });

  it("shows Unknown as a dash and the word, never as 0", () => {
    const f = fixtureById("break-ops");
    if (f === undefined) throw new Error("break-ops missing");
    const html = render(f);
    expect(html).toContain('<span class="bl-unknown"><span class="bl-num">—</span> Unknown</span>');
    expect(html).toContain("9,999");
    expect(html).toContain("$12,345.67");
  });
});
