/**
 * `npm run test:ac` (07 §2 "The no-argument AC runner at M9 requires IDs 01–46 exactly once in
 * its case registry and fails if a selection is skipped").
 *  - With no argument: validates the registry. Every ID AC-01…AC-46 appears exactly once; every
 *    referenced suite exists, declares at least one test and contains no skipped, focused or
 *    todo test; every human observation is a known release-evidence record.
 *  - With IDs (`npm run test:ac -- AC-33 AC-34`): also runs those cases' Vitest suites and fails
 *    if any selected test is skipped or no test ran. Playwright suites run in their gate steps.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OBSERVATIONS } from "./evidence.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const registry = JSON.parse(readFileSync(join(root, "tests", "ac", "registry.json"), "utf8"));
const problems = [];
const ids = registry.cases.map((c) => c.id);
for (let n = 1; n <= 46; n += 1) {
  const id = `AC-${String(n).padStart(2, "0")}`;
  const count = ids.filter((x) => x === id).length;
  if (count !== 1) problems.push(`${id} appears ${String(count)} times (exactly once required)`);
}
for (const id of ids) if (!/^AC-(0[1-9]|[1-3][0-9]|4[0-6])$/.test(id)) problems.push(`unknown case ${id}`);
for (const c of registry.cases) {
  if (c.suites.length === 0) problems.push(`${c.id} has no executable suite`);
  for (const s of c.suites) {
    const path = join(root, s);
    if (!existsSync(path)) {
      problems.push(`${c.id}: ${s} does not exist`);
      continue;
    }
    const text = readFileSync(path, "utf8");
    if (!/\b(test|it)\s*\(/.test(text)) problems.push(`${c.id}: ${s} declares no test`);
    if (/\b(test|it|describe)\.(skip|only|todo)\s*\(/.test(text) || /\b(xit|xtest|fit)\s*\(/.test(text)) problems.push(`${c.id}: ${s} has a skipped, focused or todo test`);
  }
  for (const h of c.human) if (!OBSERVATIONS.includes(h)) problems.push(`${c.id}: unknown human observation ${h}`);
}
if (problems.length > 0) {
  for (const p of problems) console.error(`test:ac: ${p}`);
  process.exit(1);
}
const humans = new Set(registry.cases.flatMap((c) => c.human));
console.log(`test:ac registry: 46 cases exactly once, ${String(new Set(registry.cases.flatMap((c) => c.suites)).size)} suites, ${String(humans.size)} human observations (${[...humans].join(", ")}).`);

const selected = process.argv.slice(2);
if (selected.length === 0) process.exit(0);
const unknown = selected.filter((id) => !ids.includes(id));
if (unknown.length > 0) {
  console.error(`test:ac: unknown selection ${unknown.join(", ")}`);
  process.exit(2);
}
const files = [...new Set(registry.cases.filter((c) => selected.includes(c.id)).flatMap((c) => c.suites).filter((s) => /\.test\.tsx?$/.test(s)))];
if (files.length === 0) {
  console.error(`test:ac: ${selected.join(", ")} have no Vitest suite; their Playwright suites run in the gate.`);
  process.exit(1);
}
const report = join(root, "test-results", "ac-report.json");
rmSync(report, { force: true });
const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const run = spawnSync(npx, ["vitest", "run", ...files, "--reporter=default", "--reporter=json", `--outputFile.json=${report}`, "--testTimeout=180000", "--hookTimeout=180000"], { cwd: root, stdio: "inherit" });
if (run.status !== 0) process.exit(run.status ?? 1);
const r = JSON.parse(readFileSync(report, "utf8"));
const skipped = (r.numPendingTests ?? 0) + (r.numTodoTests ?? 0);
if (r.numPassedTests === 0 || skipped > 0) {
  console.error(`test:ac: ${String(r.numPassedTests)} passed, ${String(skipped)} skipped or todo; a selection must run every test.`);
  process.exit(1);
}
console.log(`test:ac ${selected.join(", ")}: ${String(r.numPassedTests)} tests passed in ${String(files.length)} suites, none skipped.`);
