/**
 * `npm run test:extension` — one-file contributor trial (07 V3, 05 §6) on a disposable
 * checkout of the launch directory. The new case reaches validation, the real Vite build and
 * the ordinary picker with no other file changed; removing it restores the two originals.
 * Malformed bytes, a changed flagship under its old revision, a renamed identity and an
 * unsupported extension are refused explicitly.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { compileBytes } from "@branchlab/core/content";
import { loadCatalogue, seatCatalogue } from "@branchlab/core/catalogue";
import { validateScenarios } from "../../tools/catalogue/validate.ts";
import { buildCatalogueModule } from "../../tools/catalogue/vite-plugin.ts";
import { CONTRIBUTOR, launchCopy } from "../support/catalogue.ts";
import { ROOT } from "../support/fixtures.ts";

const NAME = "partner-containment.scenario.json";
const trial = launchCopy("bl-extension-");
const target = join(trial.dir, NAME);

function git(...args: string[]): string {
  const r = spawnSync("git", ["-c", "user.name=BranchLab trial", "-c", "user.email=trial@branchlab.invalid", "-c", "commit.gpgsign=false", ...args], { cwd: trial.root, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${r.stderr}`);
  return r.stdout;
}

function viteBuild(outDir: string): { status: number | null; output: string } {
  const r = spawnSync(process.execPath, [join(ROOT, "node_modules", "vite", "bin", "vite.js"), "build", "--outDir", outDir, "--emptyOutDir"], {
    cwd: ROOT, encoding: "utf8", env: { ...process.env, BRANCHLAB_SCENARIOS_DIR: trial.dir, BRANCHLAB_BUILD_ID: "trial", NODE_ENV: "production" },
  });
  return { status: r.status, output: `${r.stdout}\n${r.stderr}` };
}

function bundleText(outDir: string): string {
  const assets = join(outDir, "assets");
  return readdirSync(assets).filter((n) => n.endsWith(".js")).map((n) => readFileSync(join(assets, n), "utf8")).join("\n");
}

let original: ReturnType<typeof validateScenarios>;
const digests = (r: ReturnType<typeof validateScenarios>, id: string): string[] =>
  r.catalogue.entries.filter((e) => e.scenarioId === id).flatMap((e) => [e.contentHash, ...e.receipts.flatMap((x) => x.repeat.map((d) => d.digest))]);

beforeAll(() => {
  git("init", "-q");
  git("add", "-A");
  git("commit", "-q", "-m", "launch scenarios");
  original = validateScenarios(trial.root, trial.dir);
}, 180_000);

describe("one-file contributor trial", () => {
  it("starts from the two admitted originals", () => {
    expect(original.problems).toEqual([]);
    expect(original.catalogue.entries.map((e) => e.scenarioId)).toEqual(["checkout-meltdown", "customer-stakeholder-crisis"]);
  });

  it("adds exactly one file, which is discovered, admitted and playable with zero other edits", () => {
    copyFileSync(CONTRIBUTOR, target);
    expect(git("status", "--porcelain", "--untracked-files=all").trim().split("\n")).toEqual([`?? scenarios/${NAME}`]);
    git("add", "-A");
    expect(git("diff", "--cached", "--name-only").trim().split("\n")).toEqual([`scenarios/${NAME}`]);

    const after = validateScenarios(trial.root, trial.dir);
    expect(after.problems).toEqual([]);
    expect(after.catalogue.entries.map((e) => e.scenarioId)).toEqual(["checkout-meltdown", "customer-stakeholder-crisis", "partner-containment"]);
    for (const id of ["checkout-meltdown", "customer-stakeholder-crisis"]) expect(digests(after, id)).toEqual(digests(original, id));

    const catalogue = loadCatalogue(buildCatalogueModule({ root: ROOT, dir: trial.dir }));
    const ops = seatCatalogue(catalogue, "ops");
    expect(ops.items.map((i) => i.scenarioId)).toEqual(["checkout-meltdown", "partner-containment"]);
    expect(seatCatalogue(catalogue, "talk").items.map((i) => i.scenarioId)).toEqual(["customer-stakeholder-crisis"]);
    const partner = ops.items.find((i) => i.scenarioId === "partner-containment");
    if (partner === undefined) throw new Error("partner case missing from the ops picker");
    for (const trace of ["policyA", "policyB"] as const) {
      const run = ops.runWitness(partner, partner.starts[0]?.id ?? "", trace);
      expect(run).toMatchObject({ status: "pass", outcome: "restored" });
    }
    expect(ops.runWitness(partner, partner.starts[0]?.id ?? "", "stale")).toMatchObject({ status: "pass", outcome: "unresolved" });
  }, 180_000);

  it("ships the new case in the real build without touching any index, route, renderer or rubric", () => {
    const outDir = join(trial.root, "dist");
    const built = viteBuild(outDir);
    expect(built.status, built.output).toBe(0);
    const js = bundleText(outDir);
    for (const id of ["checkout-meltdown", "customer-stakeholder-crisis", "partner-containment"]) expect(js).toContain(`${id}.scenario.json`);
  }, 300_000);

  it("re-importing identical bytes selects the same edition", () => {
    const bytes = new Uint8Array(readFileSync(target));
    const a = compileBytes(bytes);
    const b = compileBytes(new Uint8Array(readFileSync(CONTRIBUTOR)));
    if (!a.ok || !b.ok) throw new Error("contributor bytes failed to compile");
    expect(a.compiled.contentHash).toBe(b.compiled.contentHash);
  });

  it("removing the file restores the two originals unchanged", () => {
    rmSync(target);
    const back = validateScenarios(trial.root, trial.dir);
    expect(back.problems).toEqual([]);
    expect(back.catalogue.entries.map((e) => e.scenarioId)).toEqual(["checkout-meltdown", "customer-stakeholder-crisis"]);
    for (const id of ["checkout-meltdown", "customer-stakeholder-crisis"]) expect(digests(back, id)).toEqual(digests(original, id));
    expect(loadCatalogue(buildCatalogueModule({ root: ROOT, dir: trial.dir })).items).toHaveLength(2);
  }, 180_000);
});

describe("refused trials", () => {
  it("malformed bytes fail validation with a byte position and fail the build", () => {
    writeFileSync(target, readFileSync(CONTRIBUTOR, "utf8").slice(0, 4000));
    const r = validateScenarios(trial.root, trial.dir);
    expect(r.problems).toMatchObject([{ path: `scenarios/${NAME}`, stage: "bytes" }]);
    expect(r.catalogue.entries.map((e) => e.scenarioId)).toEqual(["checkout-meltdown", "customer-stakeholder-crisis"]);
    const built = viteBuild(join(trial.root, "dist-bad"));
    expect(built.status).not.toBe(0);
    expect(built.output).toContain(`scenarios/${NAME}: bytes at byte`);
    rmSync(target);
  }, 300_000);

  it("an unsolvable copy is rejected at its failing start and trace", () => {
    const doc = JSON.parse(readFileSync(CONTRIBUTOR, "utf8")) as { witnesses: { policyB: { inputs: { verb: string }[] } }[] };
    const set = doc.witnesses[0];
    if (set === undefined) throw new Error("no witness set");
    set.policyB.inputs = set.policyB.inputs.filter((i) => i.verb !== "cap-partner");
    writeFileSync(target, JSON.stringify(doc));
    const r = validateScenarios(trial.root, trial.dir);
    expect(r.problems).toMatchObject([{ path: `scenarios/${NAME}`, stage: "solvability", where: "a-partner-key:policyB" }]);
    rmSync(target);
  }, 180_000);

  it("changed flagship bytes under the old revision are refused", () => {
    const flagship = join(trial.dir, "checkout-meltdown.scenario.json");
    const before = readFileSync(flagship, "utf8");
    writeFileSync(flagship, before.replace('"objective": "Restore East checkout', '"objective": "Restore all East checkout'));
    const r = validateScenarios(trial.root, trial.dir);
    expect(r.problems.map((p) => [p.path, p.where])).toEqual(expect.arrayContaining([["scenarios/checkout-meltdown.scenario.json", "contentHash"]]));
    writeFileSync(flagship, before);
  }, 180_000);

  it("a file whose name differs from its scenarioId, and an unsupported extension, are refused", () => {
    copyFileSync(CONTRIBUTOR, join(trial.dir, "partner-copy.scenario.json"));
    copyFileSync(CONTRIBUTOR, join(trial.dir, "partner-containment.scenario.yaml"));
    const r = validateScenarios(trial.root, trial.dir);
    expect(r.problems.map((p) => [p.path, p.stage, p.where])).toEqual([
      ["scenarios/partner-containment.scenario.yaml", "path", "name"],
      ["scenarios/partner-copy.scenario.json", "path", "$.scenarioId"],
    ]);
    rmSync(join(trial.dir, "partner-copy.scenario.json"));
    rmSync(join(trial.dir, "partner-containment.scenario.yaml"));
    expect(validateScenarios(trial.root, trial.dir).problems).toEqual([]);
  }, 180_000);
});
