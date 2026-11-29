/**
 * `npm run test:packs`: scenario and pack export/import (03 §3 "Open-source portability",
 * AC-07 at M5 depth). Imports run the same admission gate as discovery; a same-revision
 * conflict keeps the installed copy; identical bytes are idempotent.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { PackError, decodePack, encodePack, packItem, planPackImport } from "@branchlab/core/content";
import { MemoryStore } from "@branchlab/core/local";
import { ROOT, bundled, flagship, storeOn } from "./support.ts";

const CONTRIBUTOR = readFileSync(join(ROOT, "fixtures", "contributor", "partner-containment.scenario.json"), "utf8");

beforeAll(() => {
  bundled();
}, 180_000);

describe("pack envelope", () => {
  it("round-trips both flagships with ordered identities, MIT licence and recomputed hashes", () => {
    const ops = flagship("ops");
    const talk = flagship("talk");
    const bytes = encodePack([talk.text, ops.text]);
    const items = decodePack(bytes);
    expect(items.map((i) => i.scenarioId)).toEqual([ops.scenarioId, talk.scenarioId].sort());
    expect(items.map((i) => i.contentHash).sort()).toEqual([ops.contentHash, talk.contentHash].sort());
    expect(items.every((i) => i.license === "MIT")).toBe(true);
    expect(items.find((i) => i.scenarioId === ops.scenarioId)?.text).toBe(ops.text);
    const installed = bundled().items.map((i) => ({ scenarioId: i.scenarioId, scenarioVersion: i.scenarioVersion, contentHash: i.contentHash }));
    expect(planPackImport(items, installed).map((e) => e.kind)).toEqual(["installed", "installed"]);
  });

  it("rejects a wrong declared hash, an unsupported version, duplicates and a non-MIT document", () => {
    const ops = flagship("ops");
    const env = JSON.parse(new TextDecoder().decode(encodePack([ops.text]))) as { packVersion: number; items: Record<string, unknown>[] };
    const hash = { ...env, items: [{ ...env.items[0], contentHash: "0".repeat(64) }] };
    expect(() => decodePack(new TextEncoder().encode(JSON.stringify(hash)))).toThrow(/declares 000000000000/);
    expect(() => decodePack(new TextEncoder().encode(JSON.stringify({ ...env, packVersion: 2 })))).toThrow(/pack version 2 is not supported/);
    expect(() => decodePack(new TextEncoder().encode(JSON.stringify({ ...env, items: [env.items[0], env.items[0]] })))).toThrow(PackError);
    const doc = JSON.parse(ops.text) as Record<string, unknown>;
    expect(() => packItem(JSON.stringify({ ...doc, license: "CC-BY-4.0" }))).toThrow(PackError);
  });

  it("classifies a changed document under an installed revision as a conflict", () => {
    const ops = flagship("ops");
    const doc = JSON.parse(ops.text) as Record<string, unknown>;
    const changed = packItem(JSON.stringify({ ...doc, author: "Someone else" }));
    const plan = planPackImport([changed], [{ scenarioId: ops.scenarioId, scenarioVersion: ops.scenarioVersion, contentHash: ops.contentHash }]);
    expect(plan[0]).toMatchObject({ kind: "conflict", installedHash: ops.contentHash });
  });
});

describe("importing through the session store", () => {
  it("admits a contributed scenario through the gate, lists it after reload and plays it", async () => {
    const device = new MemoryStore();
    const store = await storeOn(device);
    const progress: string[] = [];
    const out = await store.importFile(new TextEncoder().encode(`  ${CONTRIBUTOR}\n`), (t) => progress.push(t));
    expect(out).toMatchObject({ ok: true, kind: "scenarios", added: ["partner-containment revision 1"], saved: true });
    expect(progress.some((p) => p.startsWith("Checking playability on this device"))).toBe(true);
    const item = store.getSnapshot().catalogue.items.find((i) => i.scenarioId === "partner-containment");
    expect(item?.receipt.review).toBe("unreviewed");
    const again = await store.importFile(new TextEncoder().encode(CONTRIBUTOR));
    expect(again).toMatchObject({ ok: true, added: [], installed: ["partner-containment revision 1"] });

    const reopened = await storeOn(device);
    const listed = reopened.getSnapshot().catalogue.items.find((i) => i.scenarioId === "partner-containment");
    expect(listed?.contentHash).toBe(item?.contentHash);
    if (listed === undefined) throw new Error("imported case missing after reload");
    const entered = reopened.startRun({ item: listed, startId: listed.starts[0]?.id ?? "", mode: "standard", daily: null });
    await reopened.settled();
    expect(reopened.getSnapshot().runs.get(entered.runId)?.branches[0]?.durability).toBe("saved");
    const tree = await reopened.exportRun(entered.runId);
    const decoded = JSON.parse(new TextDecoder().decode(tree?.bytes)) as { scenarioSnapshot: { contentHash: string } | null };
    expect(decoded.scenarioSnapshot?.contentHash).toBe(listed.contentHash);

    const fresh = await storeOn(new MemoryStore());
    const imported = await fresh.importFile(tree?.bytes ?? new Uint8Array());
    expect(imported).toMatchObject({ ok: true, kind: "tree", duplicate: false });
    expect(fresh.getSnapshot().catalogue.items.some((i) => i.scenarioId === "partner-containment")).toBe(true);
  }, 120_000);

  it("refuses a same-revision conflict and an unprovable document, changing nothing", async () => {
    const store = await storeOn(new MemoryStore());
    const ops = flagship("ops");
    const doc = JSON.parse(ops.text) as Record<string, unknown>;
    const conflict = await store.importFile(new TextEncoder().encode(JSON.stringify({ ...doc, author: "Someone else" })));
    expect(conflict.ok).toBe(false);
    if (!conflict.ok) expect(conflict.reason).toMatch(/The installed copy is kept; give the changed file a new scenarioVersion/);
    const broken = JSON.parse(CONTRIBUTOR) as Record<string, unknown>;
    const bad = await store.importFile(new TextEncoder().encode(JSON.stringify({ ...broken, scenarioVersion: "2", witnesses: [] })));
    expect(bad.ok).toBe(false);
    const garbage = store.preview(new TextEncoder().encode("{\"hello\": 1}"));
    expect(garbage).toEqual({ error: "This is not a BranchLab replay, pack or scenario file." });
    expect(store.getSnapshot().catalogue.items).toHaveLength(bundled().items.length);
  }, 120_000);
});
