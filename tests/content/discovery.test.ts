import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { classifyPath, compileCatalogue } from "@branchlab/core/content";
import { loadCatalogue, seatCatalogue } from "@branchlab/core/catalogue";
import { discoverScenarioSources } from "../../tools/catalogue/discover.ts";
import { buildCatalogueModule } from "../../tools/catalogue/vite-plugin.ts";
import { emptyDir, fixtureAt, mutate } from "../support/catalogue.ts";
import { ROOT } from "../support/fixtures.ts";

const OPS = "scenarios/engine-pool-ops.scenario.json";
const TALK = "scenarios/engine-pool-talk.scenario.json";

describe("launch-directory names", () => {
  it.each([
    ["scenarios/checkout-meltdown.scenario.json", "scenario"],
    ["scenarios/README.md", "note"],
    ["scenarios/.gitkeep", "note"],
    ["scenarios/partner.json", "stray"],
    ["scenarios/partner.scenario.yaml", "stray"],
    ["scenarios/Partner.scenario.json", "stray"],
    ["scenarios/nested/partner.scenario.json", "stray"],
    ["fixtures/partner.scenario.json", "stray"],
  ] as const)("%s is a %s", (path, kind) => {
    expect(classifyPath(path)).toBe(kind);
  });
});

describe("compileCatalogue", () => {
  it("orders entries by path bytes and derives seat, starts and hashes from the documents alone", () => {
    const cat = compileCatalogue([fixtureAt(TALK, "pool-limited-talk"), fixtureAt(OPS, "pool-limited-ops")]);
    expect(cat.problems).toEqual([]);
    expect(cat.entries.map((e) => e.path)).toEqual([OPS, TALK]);
    expect(cat.entries.map((e) => e.seat)).toEqual(["ops", "talk"]);
    expect(cat.entries[0]?.starts.map((s) => s.id)).toEqual(["a-pool-early"]);
    expect(cat.entries[0]?.commonHash).toBe(cat.entries[1]?.commonHash);
    expect(cat.entries[0]?.pairHash).toBe(cat.entries[1]?.pairHash);
  });

  it("refuses strays, a slug that differs from scenarioId and a repeated path", () => {
    const ops = fixtureAt(OPS, "pool-limited-ops");
    const cat = compileCatalogue([
      { path: "scenarios/notes.txt", bytes: ops.bytes },
      { path: "scenarios/other-name.scenario.json", bytes: ops.bytes },
      ops,
      ops,
    ]);
    expect(cat.entries.map((e) => e.path)).toEqual([OPS]);
    expect(cat.problems.map((p) => [p.path, p.stage, p.where])).toEqual([
      [OPS, "conflict", "path"],
      ["scenarios/notes.txt", "path", "name"],
      ["scenarios/other-name.scenario.json", "path", "$.scenarioId"],
    ]);
  });

  it("passes parse, schema and compile failures through with their JSON path", () => {
    const ops = fixtureAt(OPS, "pool-limited-ops");
    const cat = compileCatalogue([
      { path: "scenarios/broken-bytes.scenario.json", bytes: new TextEncoder().encode('{"formatVersion":1,') },
      { path: "scenarios/extra-key.scenario.json", bytes: mutate(ops.bytes, (d) => { d["scenarioId"] = "extra-key"; d["extra"] = 1; }) },
      { path: "scenarios/bad-version.scenario.json", bytes: mutate(ops.bytes, (d) => { d["scenarioId"] = "bad-version"; d["engineCompatibility"] = "2"; }) },
    ]);
    expect(cat.entries).toEqual([]);
    expect(cat.problems.map((p) => [p.path, p.stage, p.where])).toEqual([
      ["scenarios/bad-version.scenario.json", "compile", "$.engineCompatibility"],
      ["scenarios/broken-bytes.scenario.json", "bytes", expect.stringMatching(/^byte \d+$/)],
      ["scenarios/extra-key.scenario.json", "schema", "$.extra"],
    ]);
  });

  it("requires a connected pair to share common and variation, and one file per seat", () => {
    const ops = fixtureAt(OPS, "pool-limited-ops");
    const talk = fixtureAt(TALK, "pool-limited-talk");
    const drifted = mutate(talk.bytes, (d) => {
      const common = d["common"] as { entities: { label: string }[] };
      const first = common.entities[0];
      if (first !== undefined) first.label = `${first.label} (edited)`;
    });
    const pair = compileCatalogue([ops, { path: TALK, bytes: drifted }]);
    expect(pair.entries.map((e) => e.path)).toEqual([OPS]);
    expect(pair.problems).toMatchObject([{ path: TALK, stage: "pair", where: OPS }]);

    const second = mutate(ops.bytes, (d) => { d["scenarioId"] = "engine-pool-ops-copy"; });
    const seat = compileCatalogue([ops, { path: "scenarios/engine-pool-ops-copy.scenario.json", bytes: second }]);
    // Byte order decides which file keeps the seat: "-" (0x2d) sorts before "." (0x2e).
    expect(seat.entries.map((e) => e.path)).toEqual(["scenarios/engine-pool-ops-copy.scenario.json"]);
    expect(seat.problems).toMatchObject([{ path: OPS, stage: "conflict", where: "scenarios/engine-pool-ops-copy.scenario.json" }]);
  });
});

describe("Node discovery and the virtual catalogue", () => {
  it("lists files in byte order, skips notes and reports subdirectories", () => {
    const dir = emptyDir("bl-discover-");
    copyFileSync(join(ROOT, "fixtures", "engine", "pool-limited-talk.scenario.json"), join(dir, "engine-pool-talk.scenario.json"));
    copyFileSync(join(ROOT, "fixtures", "engine", "pool-limited-ops.scenario.json"), join(dir, "engine-pool-ops.scenario.json"));
    writeFileSync(join(dir, "README.md"), "notes\n");
    mkdirSync(join(dir, "drafts"));
    const found = discoverScenarioSources(ROOT, dir);
    expect(found.sources.map((s) => s.path)).toEqual([OPS, TALK]);
    expect(found.problems).toMatchObject([{ path: "scenarios/drafts", stage: "path" }]);
  });

  it("emits admitted text with receipts, carries problems, and the page re-checks every hash", () => {
    const dir = emptyDir("bl-module-");
    copyFileSync(join(ROOT, "fixtures", "engine", "pool-limited-ops.scenario.json"), join(dir, "engine-pool-ops.scenario.json"));
    copyFileSync(join(ROOT, "fixtures", "engine", "pool-limited-talk.scenario.json"), join(dir, "engine-pool-talk.scenario.json"));
    writeFileSync(join(dir, "draft.json"), "{}");
    const mod = buildCatalogueModule({ root: ROOT, dir });
    expect(mod.files.map((f) => f.path)).toEqual([OPS, TALK]);
    expect(mod.files.every((f) => f.receipt.starts.length === 1 && f.receipt.review === "unreviewed")).toBe(true);
    expect(mod.problems).toMatchObject([{ path: "scenarios/draft.json", stage: "path" }]);

    const catalogue = loadCatalogue(mod);
    expect(catalogue.items.map((i) => i.scenarioId)).toEqual(["engine-pool-ops", "engine-pool-talk"]);
    expect(seatCatalogue(catalogue, "ops").items.map((i) => i.scenarioId)).toEqual(["engine-pool-ops"]);
    expect(seatCatalogue(catalogue, "talk").items.map((i) => i.scenarioId)).toEqual(["engine-pool-talk"]);

    const [first, second] = mod.files;
    if (first === undefined || second === undefined) throw new Error("expected two files");
    const tampered = loadCatalogue({ files: [{ ...first, text: first.text.replace("Restore regional checkout", "Restore every checkout") }, second], problems: [] });
    expect(tampered.items.map((i) => i.scenarioId)).toEqual(["engine-pool-talk"]);
    expect(tampered.problems.map((p) => [p.path, p.stage])).toEqual(expect.arrayContaining([[OPS, "solvability"]]));
  }, 60_000);
});
