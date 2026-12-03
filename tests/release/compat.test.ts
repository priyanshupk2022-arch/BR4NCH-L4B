/**
 * `npm run test:compat` (Node half) · 07 V5 §5 with injected dates and manifests: 180-day
 * retention after replacement, past-due runners may stay, the 64 MiB archive budget at the limit
 * and one byte over after deduplication, the shipped archive manifest, the capsule reader for an
 * expired hosted record, and an older pinned engine that opens read-only instead of replaying.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, test } from "vitest";
import buildIfStale from "../local/global-setup.ts";
import { ARCHIVE_BUDGET_BYTES, ArchiveError, checkArchiveBudget, dedupedBytes, mayRetire, retire } from "../../tools/edition/archive.mjs";
import type { ArchiveEdition } from "../../tools/edition/archive.mjs";
import { CapsuleError, readCapsule, decodeMoment } from "../../packages/branchlab-core/src/local/index.ts";
import { MemoryStore } from "../../packages/branchlab-core/src/local/memory.ts";
import { moment } from "../cloud/fixtures.ts";
import { storeOn } from "../local/support.ts";

const root = join(import.meta.dirname, "..", "..");
beforeAll(() => buildIfStale(), 600_000);

function edition(id: string, replacedAt: string | null, files: ArchiveEdition["files"]): ArchiveEdition {
  return { edition: id, buildId: id, engineVersion: "1", rulesDigest: "0".repeat(64), scenarios: [], replacedAt, retiresAfter: null, latestSeat: { ops: "#/seat/opsarena", talk: "#/seat/talktrack" }, files };
}

describe("retention", () => {
  const replaced = "2026-06-01T00:00:00Z";
  const day = (n: number) => Date.parse(replaced) + n * 86_400_000;
  test("an old runner must stay through day 179 and may retire from day 180", () => {
    expect(mayRetire({ replacedAt: replaced }, day(179))).toBe(false);
    expect(mayRetire({ replacedAt: replaced }, day(180))).toBe(true);
    expect(mayRetire({ replacedAt: null }, day(5000))).toBe(false);
    const old = edition("edition-0", replaced, []);
    expect(() => retire([old], ["edition-0"], day(179))).toThrow(ArchiveError);
    expect(retire([old], ["edition-0"], day(180))).toEqual([]);
    // A past-due runner can stay: nothing retires unless requested.
    expect(retire([old], [], day(900))).toEqual([old]);
  });
});

describe("archive budget after deduplication", () => {
  test("at budget passes, one byte over fails, duplicates count once", () => {
    const half = ARCHIVE_BUDGET_BYTES / 2;
    const a = edition("edition-1", null, [{ path: "a", sha256: "a".repeat(64), bytes: half }, { path: "b", sha256: "b".repeat(64), bytes: half }]);
    const b = edition("edition-0", "2026-06-01T00:00:00Z", [{ path: "a-copy", sha256: "a".repeat(64), bytes: half }]);
    expect(checkArchiveBudget([a, b])).toBe(ARCHIVE_BUDGET_BYTES);
    const over = edition("edition-0", "2026-06-01T00:00:00Z", [{ path: "c", sha256: "c".repeat(64), bytes: 1 }]);
    expect(() => checkArchiveBudget([a, over])).toThrow(/over the 67108864-byte budget/);
    expect(() => dedupedBytes([{ sha256: "d".repeat(64), bytes: 1 }, { sha256: "d".repeat(64), bytes: 2 }])).toThrow(ArchiveError);
  });

  test("the shipped archive manifest lists the current edition within budget", () => {
    const archive = JSON.parse(readFileSync(join(root, "dist", "archive-manifest.json"), "utf8")) as { budgetBytes: number; usedBytes: number; retentionDays: number; editions: ArchiveEdition[] };
    const manifest = JSON.parse(readFileSync(join(root, "dist", "edition-manifest.json"), "utf8")) as { buildId: string };
    expect(archive.budgetBytes).toBe(64 * 1024 * 1024);
    expect(archive.retentionDays).toBe(180);
    expect(archive.usedBytes).toBeLessThanOrEqual(archive.budgetBytes);
    expect(archive.editions[0]?.buildId).toBe(manifest.buildId);
    expect(archive.editions[0]?.files.some((f) => f.path === "offline/branchlab.html")).toBe(true);
  });
});

describe("expired hosted records and older engines", () => {
  test("a link capsule stays readable after the hosted record expires; a damaged capsule is a typed error", () => {
    const m = decodeMoment(moment("6f2d7d3c-58a5-4b47-a1cf-0b0d2d1e9c10", "policyA", 3, null));
    const bytes = new TextEncoder().encode(JSON.stringify(m.capsule));
    expect(readCapsule(new Uint8Array(bytes)).digest).toBe(m.boundary.digest);
    expect(() => readCapsule(new TextEncoder().encode('{"v":1}'))).toThrow(CapsuleError);
  });

  test("a moment pinned to another engine opens read-only with the named reason; nothing is invented", async () => {
    const store = await storeOn(new MemoryStore("compat"));
    const older = moment("6f2d7d3c-58a5-4b47-a1cf-0b0d2d1e9c11", "policyA", 3, null, "0.9.0");
    const r = store.readMoment(older);
    expect("error" in r).toBe(false);
    if ("error" in r) return;
    expect(r.verified).toMatchObject({ ok: false, missing: "edition" });
    expect(r.moment.start[4]).toBe("0.9.0");
    // Only the shared public decisions are listed; no outcome is replayed for the retired engine.
    expect(r.chronology.map((c) => c.label)).toEqual(r.moment.rows.map((row) => `Decision ${String(row.index)} · ${row.verb}`));
  }, 60_000);
});
