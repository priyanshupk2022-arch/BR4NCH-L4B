/**
 * `npm run test:storage`: copy → validate → switch migration (03 §4). The source stays
 * untouched; a copy that does not validate never activates.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { MIGRATIONS, MemoryStore, StorageError, copyValidateSwitch, dumpDigest, dumpStore } from "@branchlab/core/local";
import type { StoreDump } from "@branchlab/core/local";
import { bundled, flagship, storeOn } from "./support.ts";

beforeAll(() => {
  bundled();
}, 180_000);

async function populated(): Promise<MemoryStore> {
  const device = new MemoryStore("source");
  const store = await storeOn(device);
  const item = flagship("ops");
  const entered = store.startRun({ item, startId: item.starts[0]?.id ?? "", mode: "standard", daily: null });
  for (const verb of ["status-checkout", "inspect-pressure"]) {
    const head = store.getSnapshot().runs.get(entered.runId)?.branches[0]?.head.digest ?? "";
    expect(store.issue(entered.branchId, head, verb, {}, `m-${verb}`).ok).toBe(true);
  }
  await store.settled();
  return device;
}

describe("copy, validate, switch", () => {
  it("format 1 has no registered production migration", () => {
    expect(MIGRATIONS).toEqual([]);
  });

  it("copies every record through a migration, verifies the copy, then activates", async () => {
    const source = await populated();
    const before = dumpDigest(await dumpStore(source));
    const target = new MemoryStore("target");
    let activated = false;
    const relabel = (d: StoreDump): StoreDump => ({ ...d, runs: d.runs.map((r) => ({ ...r, branches: r.branches.map((b) => ({ ...b, name: `${b.name} (migrated)` })) })) });
    const report = await copyValidateSwitch(source, target, relabel, () => {
      activated = true;
      return Promise.resolve();
    });
    expect(activated).toBe(true);
    expect(report.runs).toBe(1);
    expect(report.decisions).toBe(2);
    expect((await target.listRuns()).branches[0]?.name).toBe("Original (migrated)");
    expect(dumpDigest(await dumpStore(source))).toBe(before);
    const reopened = await storeOn(target);
    const branchId = (await target.listRuns()).branches[0]?.branchId ?? "";
    expect((await reopened.openBranch(branchId))?.index).toBe(2);
  });

  it("refuses to activate a copy that breaks a decision chain and leaves the source in use", async () => {
    const source = await populated();
    const before = dumpDigest(await dumpStore(source));
    const target = new MemoryStore("target");
    let activated = false;
    const corrupt = (d: StoreDump): StoreDump => ({ ...d, runs: d.runs.map((r) => ({ ...r, decisions: r.decisions.map((x) => (x.index === 2 ? { ...x, issueTick: x.issueTick + 1 } : x)) })) });
    await expect(copyValidateSwitch(source, target, corrupt, () => {
      activated = true;
      return Promise.resolve();
    })).rejects.toBeInstanceOf(StorageError);
    expect(activated).toBe(false);
    expect((await target.listRuns()).runs).toEqual([]);
    expect(dumpDigest(await dumpStore(source))).toBe(before);
  });

  it("refuses a target that already holds runs", async () => {
    const source = await populated();
    const target = await populated();
    await expect(copyValidateSwitch(source, target, (d) => d, () => Promise.resolve())).rejects.toMatchObject({ code: "exists" });
  });
});
