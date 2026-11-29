/**
 * `npm run validate:scenarios` — the contributor and CI check for `scenarios/` (05 §1 step 3).
 *
 * 1. Discover every file in path byte order. Strays, bad names, parse, schema, compile,
 *    identity conflicts and connected-pair digest mismatches are errors.
 * 2. Admit each file through the same six-stage gate the apps use. Rejected or inconclusive
 *    files are errors with file, JSON path or `<start>:<trace>`, seat and condition.
 * 3. The Edition-1 flagships assembled from blueprint/05 §1 must be present with exactly the
 *    published content, common and pair digests.
 *
 * Exit 0 only when at least one file was selected and every check passed.
 *
 *   node tools/catalogue/validate.ts [--dir <path>]
 */
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { hashJson } from "../../packages/branchlab-core/src/contracts/canonical.ts";
import { admitCatalogue, describeProblem } from "../../packages/branchlab-core/src/content/catalogue.ts";
import type { AdmittedCatalogue, CatalogueProblem } from "../../packages/branchlab-core/src/content/catalogue.ts";
import { discoverScenarioSources } from "./discover.ts";
import { assembleFlagship, publishedDigests, readBlueprint, ROOT } from "./materialize.ts";

export interface ValidationReport {
  readonly catalogue: AdmittedCatalogue;
  readonly problems: readonly CatalogueProblem[];
  readonly lines: readonly string[];
}

/** Flagship identity and digest checks against the read-only blueprint. */
export function flagshipProblems(catalogue: AdmittedCatalogue): CatalogueProblem[] {
  const md = readBlueprint();
  const published = publishedDigests(md);
  const out: CatalogueProblem[] = [];
  for (const seat of ["ops", "talk"] as const) {
    const doc = assembleFlagship(md, seat);
    const id = String(doc["scenarioId"]);
    const path = `scenarios/${id}.scenario.json`;
    const entry = catalogue.entries.find((e) => e.scenarioId === id);
    if (entry === undefined) {
      out.push({ path, stage: "path", where: "edition", reason: `Edition-1 flagship ${id} is missing or not admitted`, contentHash: null });
      continue;
    }
    const expected = published.content[seat].sha256;
    if (entry.contentHash !== expected || hashJson(doc) !== expected) out.push({ path, stage: "pair", where: "contentHash", reason: `content ${entry.contentHash} differs from the published ${expected}`, contentHash: entry.contentHash });
    if (entry.commonHash !== published.common) out.push({ path, stage: "pair", where: "commonHash", reason: `common ${entry.commonHash} differs from the published ${published.common}`, contentHash: entry.contentHash });
    if (entry.pairHash !== published.pair) out.push({ path, stage: "pair", where: "pairHash", reason: `pair ${entry.pairHash} differs from the published ${published.pair}`, contentHash: entry.contentHash });
  }
  return out;
}

export function validateScenarios(root: string, dir?: string, options: { flagships?: boolean } = {}): ValidationReport {
  const found = discoverScenarioSources(root, dir);
  const catalogue = admitCatalogue(found.sources);
  const problems: CatalogueProblem[] = [...found.problems, ...catalogue.problems];
  if (options.flagships !== false) problems.push(...flagshipProblems(catalogue));
  const lines: string[] = [];
  for (const e of catalogue.entries) {
    lines.push(`ADMITTED ${e.path} · ${e.scenarioId}@${e.scenarioVersion} · seat ${e.seat} · incident ${e.incidentId}`);
    lines.push(`  content ${e.contentHash} · common ${e.commonHash} · pair ${e.pairHash}`);
    for (const r of e.receipts) {
      const checks = r.checks;
      lines.push(`  PASS ${r.startId} (seed ${r.start[8]}) seat ${r.start[9]}: ${String(checks)} dated checks, ablations ${r.ablations.map((a) => `${a.policy}:${a.lost ? "lost" : "kept"}`).join(" ")}, controls ${r.negativeControls.map((n) => n.name).join("/")}, repeat ${r.repeat.every((x) => x.equal) ? "equal" : "DIFFERENT"}, events ${String(r.usage.events)}, fuel ${String(r.usage.fuel)}`);
    }
  }
  if (found.sources.length === 0) problems.push({ path: "scenarios/", stage: "path", where: "selection", reason: "no scenario files were selected", contentHash: null });
  return { catalogue, problems, lines };
}

function main(argv: readonly string[]): number {
  const at = argv.indexOf("--dir");
  const dir = at >= 0 && argv[at + 1] !== undefined ? resolve(argv[at + 1] ?? "") : join(ROOT, "scenarios");
  const report = validateScenarios(ROOT, dir, { flagships: at < 0 });
  for (const line of report.lines) console.log(line);
  for (const p of report.problems) console.error(`ERROR ${describeProblem(p)}`);
  if (report.problems.length > 0) {
    console.error(`validate:scenarios failed: ${String(report.problems.length)} problem(s).`);
    return 1;
  }
  const checks = report.catalogue.entries.reduce((sum, e) => sum + e.receipts.reduce((s, r) => s + r.checks, 0), 0);
  console.log(`validate:scenarios passed: ${String(report.catalogue.entries.length)} file(s), ${String(report.catalogue.entries.reduce((s, e) => s + e.receipts.length, 0))} start(s), ${String(checks)} dated checks.`);
  return 0;
}

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exitCode = main(process.argv.slice(2));
}
