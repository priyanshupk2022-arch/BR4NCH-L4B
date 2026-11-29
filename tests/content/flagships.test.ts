/**
 * `npm run test:flagships` — Edition-1 flagships (07 M3, V1.3). The expected digests, check
 * counts and trace counts are read from the read-only blueprint, never restated here.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { hashJson, jcs, parseCanonicalText, replayWitness, TRACE_NAMES } from "@branchlab/core/engine";
import type { PassReceipt } from "@branchlab/core/engine";
import { loadCatalogue, seatCatalogue } from "@branchlab/core/catalogue";
import type { AdmittedCatalogue, AdmittedEntry } from "@branchlab/core/content";
import { assembleFlagship, publishedDigests, readBlueprint } from "../../tools/catalogue/materialize.ts";
import { validateScenarios } from "../../tools/catalogue/validate.ts";
import { buildCatalogueModule } from "../../tools/catalogue/vite-plugin.ts";
import { ROOT } from "../support/fixtures.ts";

const md = readBlueprint();
const published = publishedDigests(md);
const SEATS = ["ops", "talk"] as const;
/** "Replay each of the 56 traces twice from zero, compare all 380 `at,after` check positions" (07 V1.3). */
const v13 = /Replay each of the (\d+) traces twice \*\*from zero\*\*, compare all (\d+) `at,after` check positions/.exec(readFileSync(join(ROOT, "blueprint", "07-build-plan.md"), "utf8"));
const TRACES = Number(v13?.[1]);
const CHECKS = Number(v13?.[2]);

let report: { catalogue: AdmittedCatalogue; problems: readonly unknown[] };
const entry = (seat: "ops" | "talk"): AdmittedEntry => {
  const e = report.catalogue.entries.find((x) => x.seat === seat && x.incidentId === "east-checkout-promotion");
  if (e === undefined) throw new Error(`no admitted ${seat} flagship`);
  return e;
};
const receipt = (seat: "ops" | "talk", start: string): PassReceipt => {
  const r = entry(seat).receipts.find((x) => x.startId === start);
  if (r === undefined) throw new Error(`no receipt for ${seat} ${start}`);
  return r;
};

beforeAll(() => {
  report = validateScenarios(ROOT);
}, 180_000);

describe("Edition-1 flagship bytes", () => {
  it("ships exactly the two flagship files in scenarios/", () => {
    const files = readdirSync(join(ROOT, "scenarios")).filter((n) => n.endsWith(".scenario.json")).sort();
    expect(files).toEqual(SEATS.map((s) => `${String(assembleFlagship(md, s)["scenarioId"])}.scenario.json`).sort());
  });

  it.each(SEATS)("%s file carries exactly the blueprint's canonical content, size and digest", (seat) => {
    const doc = assembleFlagship(md, seat);
    expect(Object.keys(doc)).toHaveLength(16);
    const onDisk = parseCanonicalText(readFileSync(join(ROOT, "scenarios", `${String(doc["scenarioId"])}.scenario.json`), "utf8"));
    expect(hashJson(onDisk)).toBe(published.content[seat].sha256);
    expect(hashJson(doc)).toBe(published.content[seat].sha256);
    expect(new TextEncoder().encode(jcs(onDisk)).length).toBe(published.content[seat].bytes);
    expect(entry(seat).contentHash).toBe(published.content[seat].sha256);
  });

  it("matches the shared common and connected pair digests in both seats", () => {
    for (const seat of SEATS) {
      expect(entry(seat).commonHash).toBe(published.common);
      expect(entry(seat).pairHash).toBe(published.pair);
    }
  });

  it("validate:scenarios reports no problem", () => {
    expect(report.problems).toEqual([]);
  });
});

describe("Edition-1 admission", () => {
  it("admits all four starts in both seats with identical start order", () => {
    const ops = entry("ops").starts.map((s) => s.id);
    expect(ops).toHaveLength(4);
    expect(entry("talk").starts.map((s) => s.id)).toEqual(ops);
    for (const seat of SEATS) expect(entry(seat).receipts.map((r) => r.startId)).toEqual(ops);
  });

  it(`asserts all ${String(CHECKS)} dated checks across ${String(TRACES)} traces, each replayed twice from zero with equal digests`, () => {
    expect(Number.isInteger(TRACES) && Number.isInteger(CHECKS)).toBe(true);
    const receipts = SEATS.flatMap((seat) => entry(seat).receipts);
    expect(receipts.length * TRACE_NAMES.length).toBe(TRACES);
    expect(receipts.reduce((n, r) => n + r.checks, 0)).toBe(CHECKS);
    for (const r of receipts) {
      expect(r.repeat.map((x) => x.name)).toEqual([...TRACE_NAMES]);
      expect(r.repeat.every((x) => x.equal)).toBe(true);
    }
  });

  it("proves both reference routes necessary, the wrong turn worse and every negative control refused", () => {
    for (const seat of SEATS) {
      for (const r of entry(seat).receipts) {
        expect(r.ablations.map((a) => [a.policy, a.lost])).toEqual([["policyA", true], ["policyB", true]]);
        expect(r.trap.worsening).not.toBe("");
        expect(r.trap.repairOutcome).toBe(seat === "ops" ? "restored" : "responsible-handoff");
        expect(r.negativeControls).toEqual([{ name: "stale", refused: true }, { name: "falseClose", refused: true }, { name: "zero-gate", refused: true }]);
        // Inaction never restores the responder's own flow; on TalkTrack the counterpart engineers still can.
        if (seat === "ops") expect(r.baseline.certified).toBe(false);
        else expect(r.baseline.missed).toBeGreaterThan(0);
      }
    }
  });

  it("confirms the diagnosis on Ops A/B and Talk B, and keeps Talk A calibrated and unconfirmed (05 §8 step 2)", () => {
    for (const start of entry("ops").starts.map((s) => s.id)) {
      const ops = receipt("ops", start).witnesses;
      const talk = receipt("talk", start).witnesses;
      expect(ops.find((w) => w.name === "policyA")?.verifiedCause).toBe(true);
      expect(ops.find((w) => w.name === "policyB")?.verifiedCause).toBe(true);
      expect(talk.find((w) => w.name === "policyB")?.verifiedCause).toBe(true);
      expect(talk.find((w) => w.name === "policyA")?.verifiedCause).toBe(false);
    }
  });

  it("replays each witness through the public picker path to the gate's own repeat digest", () => {
    for (const seat of SEATS) {
      const e = entry(seat);
      for (const r of e.receipts) {
        for (const name of TRACE_NAMES) {
          const run = replayWitness(e.compiled, r.startId, name);
          if (run.status !== "pass") throw new Error(`${seat} ${r.startId} ${name}: ${run.condition}`);
          expect(run.replay).toBe(r.repeat.find((x) => x.name === name)?.digest);
          // Unknown TTR stays null: an Ops run has a TTR exactly when it ends restored (05 §8 step 2).
          if (seat === "ops") expect(run.ttrTicks === null).toBe(run.outcome !== "restored");
        }
      }
    }
  }, 120_000);
});

describe("both apps and the offline bundle read the same catalogue", () => {
  it("the virtual module carries both admitted flagships and each seat sees only its own", () => {
    const catalogue = loadCatalogue(buildCatalogueModule({ root: ROOT }));
    expect(catalogue.problems).toEqual([]);
    expect(seatCatalogue(catalogue, "ops").items.map((i) => i.contentHash)).toEqual([published.content.ops.sha256]);
    expect(seatCatalogue(catalogue, "talk").items.map((i) => i.contentHash)).toEqual([published.content.talk.sha256]);
  }, 120_000);
});
