/**
 * `npm run test:diagnosis` (Vitest half): the shared S4 verification mapping in both seats
 * (07 M7, AC-21). A supported mechanism with eligible observations confirms the cause, an alias
 * earns identical credit, a release timestamp alone does not, and a calibrated Unknown with a
 * discriminating next check earns full inference while the cause stays unconfirmed. Diagnosis
 * never changes the service verdict, and finish is a separate input.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { resultField } from "@branchlab/core/engine";
import { noteToDiagnose } from "@branchlab/core/session/verify";
import type { NoteDraft } from "@branchlab/core/ui";
import { bundled } from "../local/support.ts";
import { Run } from "./harness.ts";

beforeAll(() => {
  bundled();
}, 180_000);

function ref(run: Run, obs: string): string {
  const rec = [...run.feed().read].reverse().find((r) => r.obs === obs);
  if (rec === undefined) throw new Error(`${obs} not read`);
  return rec.key.join("-");
}

function submit(run: Run, note: Partial<NoteDraft>): void {
  const view = run.verify();
  run.act("diagnose", noteToDiagnose(view, { ...view.note, ...note }));
}

/** TalkTrack seed 0 after Engineering's matched traces arrive (the lawful +30s request). */
function talkWithTraces(): Run {
  const run = new Run("talk", "0");
  while (run.feed().actions.find((a) => a.id === "ask-engineering")?.available !== true) run.wait(1);
  run.act("ask-engineering");
  return run;
}

describe("TalkTrack S4 incident note (AC-21)", () => {
  it("offers paths, triggers, mechanisms with aliases and declared next checks from the catalogue; evidence only from this seat", () => {
    const run = new Run("talk", "0");
    const v = run.verify();
    expect(v.options.paths.map((p) => p.id)).toEqual(["checkout"]);
    expect(v.options.triggers.map((t) => t.id)).toEqual(["release-trigger"]);
    expect(v.options.mechanisms.map((m) => m.id)).toEqual(["pool-hold", "connection-lifetime", "worker-run", "encoding-cost"]);
    expect(v.options.nextChecks.find((n) => n.id === "ask-engineering")?.label).toBe("Request matched traces · run by Imani / incident communications");
    expect(v.evidence.map((e) => e.text)).toEqual([
      "14:00Z East checkout monitor | 6 of 100 original orders failed in the preceding 30 s. · Observed failures",
      "Regional restoration test registered. Open the dated customer and resource certificate. · Window met",
    ]);
    expect(v.evidence[0]?.distinguishes).toBe("scoped impact on Checkout application");
    expect(v.verdict).toBeNull();
    expect(v.note).toEqual({ path: "checkout", trigger: "", mechanism: "", certainty: "unknown", cites: [], nextCheck: "" });
  });

  it("a supported trigger and mechanism with the matched traces confirms the cause; the alias earns identical credit", () => {
    const a = talkWithTraces();
    const b = talkWithTraces();
    const cites = [ref(a, "onset-sample"), ref(a, "lead-trigger"), ref(a, "lead-span")];
    submit(a, { trigger: "release-trigger", mechanism: "pool-hold", certainty: "confirmed", cites });
    submit(b, { trigger: "release-trigger", mechanism: "connection-lifetime", certainty: "confirmed", cites: [ref(b, "onset-sample"), ref(b, "lead-trigger"), ref(b, "lead-span")] });
    expect(a.verify().verdict?.state).toBe("supported");
    expect(b.verify().verdict?.state).toBe("supported");
    expect(a.feed().diagnoses[0]?.verifiedCause).toBe(true);
    expect(resultField(b.grade(), "evidence")).toBe(resultField(a.grade(), "evidence"));
    expect(resultField(a.grade(), "verifiedCause")).toBe(1);
  });

  it("a release timestamp alone does not confirm; the missing proof is named", () => {
    const run = talkWithTraces();
    submit(run, { trigger: "release-trigger", mechanism: "pool-hold", certainty: "confirmed", cites: [ref(run, "lead-trigger")] });
    const v = run.verify();
    expect(v.verdict?.state).toBe("insufficient");
    expect(v.verdict?.missing).toBe("a complete verified trigger and mechanism proof cited from this seat");
    expect(resultField(run.grade(), "verifiedCause")).toBe(0);
  });

  it("Unknown with a discriminating next check is calibrated: full inference, cause unconfirmed; without a check it is not", () => {
    const calibrated = new Run("talk", "0");
    submit(calibrated, { certainty: "unknown", cites: [ref(calibrated, "onset-sample")], nextCheck: "ask-engineering" });
    expect(calibrated.verify().verdict).toMatchObject({ state: "calibrated-unknown", missing: "confirmed cause · next check Request matched traces" });
    expect(calibrated.feed().diagnoses[0]).toMatchObject({ inference: 10000, verifiedCause: false, scopeMet: true });
    const bare = new Run("talk", "0");
    submit(bare, { certainty: "unknown", cites: [] });
    expect(bare.verify().verdict?.state).toBe("insufficient");
    expect(bare.feed().diagnoses[0]?.inference).toBe(0);
  });

  it("diagnosis costs 0s and finish is a separate input that ends time with open work listed", () => {
    const run = new Run("talk", "0");
    const service = resultField(run.grade(), "service");
    submit(run, { certainty: "unknown", nextCheck: "ask-engineering" });
    expect(run.feed().clock.tick).toBe(0);
    expect(resultField(run.grade(), "service")).toBe(service);
    run.act("finish", { intent: "handoff" });
    const v = run.verify();
    expect(v.live?.ended).toBe(true);
    expect(v.outcome).toMatch(/^Checkout application · this seat .+ at 0:00$/);
    expect(v.openWork.length).toBeGreaterThan(0);
    expect(run.session.branches.get("main")?.rows.map((r) => r.verb)).toEqual(["diagnose", "finish"]);
  });
});

describe("OpsArena uses the same note (AC-21 in either seat)", () => {
  it("Unknown with the revision comparison as next check is calibrated; after the comparison the matched pair confirms", () => {
    const early = new Run("ops", "0");
    const v = early.verify();
    expect(v.options.nextChecks.map((n) => n.id)).toContain("diff-rev-c81f2a");
    expect(v.getObservation?.costTicks).toBe(1);
    submit(early, { certainty: "unknown", cites: [ref(early, "onset-sample")], nextCheck: "diff-rev-c81f2a" });
    expect(early.verify().verdict?.state).toBe("calibrated-unknown");

    const late = new Run("ops", "0");
    const service = resultField(late.grade(), "service");
    late.act("diff-rev-c81f2a");
    submit(late, { trigger: "release-trigger", mechanism: "pool-hold", certainty: "confirmed", cites: [ref(late, "onset-sample"), ref(late, "build-0"), ref(late, "span-0")] });
    expect(late.verify().verdict?.state).toBe("supported");
    expect(late.verify().evidence.find((e) => e.id === ref(late, "span-0"))?.distinguishes).toBe("mechanism Pool hold versus Worker run");
    expect(resultField(late.grade(), "service")).toBe(service);
  });
});
