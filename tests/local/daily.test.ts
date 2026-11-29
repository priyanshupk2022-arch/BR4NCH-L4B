/**
 * `npm run test:daily` (Vitest half): Daily selection by 04 §7 step 4 against an independent
 * SHA-256 oracle, seat chosen after the seed, pinning across midnight, first-attempt resume,
 * practice replay and recorded exposure.
 */
import { createHash } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { MemoryStore, dailyLedger, ledgerOf } from "@branchlab/core/local";
import { chooseDaily, dailyIndex, findDailyPair, utcDateOf } from "@branchlab/core/session";
import { bundled, headOf, storeOn } from "./support.ts";

beforeAll(() => {
  bundled();
}, 180_000);

function oracle(editionDigest: string, date: string, n: number): number {
  const bytes = createHash("sha256").update(JSON.stringify(["branchlab-daily-v1", editionDigest, date]), "utf8").digest();
  return bytes.readUInt32BE(0) % n;
}

function dates(from: string, count: number): string[] {
  const out: string[] = [];
  const start = Date.parse(`${from}T00:00:00Z`);
  for (let i = 0; i < count; i += 1) out.push(utcDateOf(start + i * 86_400_000));
  return out;
}

describe("Daily selection", () => {
  it("matches the independent oracle on 120 consecutive UTC dates and picks the literal seed before the seat", () => {
    const pair = findDailyPair(bundled().items, (i) => i.receipt.review === "reviewed");
    if (pair === null) throw new Error("no connected pair");
    expect(pair.starts.map((s) => s.id)).toEqual([...pair.starts.map((s) => s.id)].sort());
    expect(pair.ops.pairHash).toBe(pair.talk.pairHash);
    const seen = new Set<number>();
    for (const date of dates("2026-11-01", 120)) {
      const want = oracle(pair.editionDigest, date, pair.starts.length);
      expect(dailyIndex(pair.editionDigest, date, pair.starts.length)).toBe(want);
      const choice = chooseDaily(pair, date);
      expect(choice.seed).toBe(pair.starts[want]?.seed);
      expect(pair.ops.starts.find((s) => s.id === choice.startId)?.seed).toBe(choice.seed);
      expect(pair.talk.starts.find((s) => s.id === choice.startId)?.seed).toBe(choice.seed);
      seen.add(want);
    }
    expect(seen.size).toBe(pair.starts.length);
    expect(chooseDaily(pair, "2026-11-29").label).toBe("Local rehearsal Daily");
  });

  it("the UTC date adapter ignores the local time zone and rolls over at UTC midnight", () => {
    expect(utcDateOf(Date.parse("2026-11-29T23:59:59.999Z"))).toBe("2026-11-29");
    expect(utcDateOf(Date.parse("2026-11-30T00:00:00.000Z"))).toBe("2026-11-30");
    expect(utcDateOf(Date.parse("2026-11-29T23:30:00-08:00"))).toBe("2026-11-30");
  });
});

describe("Daily entries", () => {
  it("records the first attempt with the root, resumes it, pins its date across midnight and makes practice distinct", async () => {
    let today = "2026-11-29";
    const device = new MemoryStore();
    const store = await storeOn(device, { utcDate: () => today });
    const first = await store.enterDaily("ops", false);
    if ("error" in first) throw new Error(first.error);
    await store.settled();
    const ledger = ledgerOf((await device.listPractice()).records);
    expect(dailyLedger(ledger, "2026-11-29", "ops")).toMatchObject({ firstRunId: first.runId, completed: false, exposed: false });
    const run = store.getSnapshot().runs.get(first.runId);
    expect(run?.record.mode).toBe("daily");
    expect(run?.record.start[12]).toBe("2026-11-29");
    const expected = store.daily("2026-11-29");
    expect(run?.record.start[8]).toBe(expected?.seed);
    expect(run?.record.start[13]).toBe(expected?.pair.editionDigest);

    const talk = await store.enterDaily("talk", false);
    if ("error" in talk) throw new Error(talk.error);
    expect(store.getSnapshot().runs.get(talk.runId)?.record.start[8]).toBe(expected?.seed);

    const resumed = await store.enterDaily("ops", false);
    if ("error" in resumed) throw new Error(resumed.error);
    expect(resumed.runId).toBe(first.runId);

    today = "2026-11-30";
    const pinned = await storeOn(device, { utcDate: () => today });
    await pinned.openRun(first.runId);
    expect(pinned.getSnapshot().runs.get(first.runId)?.record.start[12]).toBe("2026-11-29");
    const next = await pinned.enterDaily("ops", false);
    if ("error" in next) throw new Error(next.error);
    expect(next.runId).not.toBe(first.runId);
    expect(pinned.getSnapshot().runs.get(next.runId)?.record.start[12]).toBe("2026-11-30");
    expect(pinned.getSnapshot().runs.get(next.runId)?.record.start[8]).toBe(pinned.daily("2026-11-30")?.seed);

    const practice = await pinned.enterDaily("ops", true);
    if ("error" in practice) throw new Error(practice.error);
    expect(practice.runId).not.toBe(next.runId);
    expect(pinned.getSnapshot().runs.get(practice.runId)?.record.mode).toBe("practice");
  });

  it("finishing completes the first attempt; a reference play on that seed marks open attempts as seen first", async () => {
    const device = new MemoryStore();
    const store = await storeOn(device, { utcDate: () => "2026-12-01" });
    const ops = await store.enterDaily("ops", false);
    const talk = await store.enterDaily("talk", false);
    if ("error" in ops || "error" in talk) throw new Error("daily unavailable");
    expect(store.issue(ops.branchId, headOf(store, ops.branchId), "finish", { intent: "unresolved" }, "d-finish").ok).toBe(true);
    await store.settled();
    const choice = store.daily("2026-12-01");
    if (choice === null) throw new Error("no daily");
    await store.recordExposure(choice.pair.talk, choice.startId);
    const ledger = ledgerOf((await device.listPractice()).records);
    expect(dailyLedger(ledger, "2026-12-01", "ops")).toMatchObject({ completed: true, exposed: false });
    expect(dailyLedger(ledger, "2026-12-01", "talk")).toMatchObject({ completed: false, exposed: true });
    expect(ledger.get(`exposure:${choice.pair.talk.contentHash}:${choice.seed}`)).toMatchObject({ via: "reference-play" });
    const after = await store.enterDaily("ops", false);
    if ("error" in after) throw new Error(after.error);
    expect(store.getSnapshot().runs.get(after.runId)?.record.mode).toBe("practice");
  });
});
