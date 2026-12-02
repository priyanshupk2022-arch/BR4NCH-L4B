import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const M1 = ["typecheck", "lint", "test:unit", "build", "test:pages"];
const M2 = [...M1, "test:determinism", "test:solvability", ["bench:fork", "--", "--surface=engine"]];
const M3 = [...M2, "validate:scenarios", "test:flagships", "test:extension"];
const M4 = [...M3, "demo:shell", "test:visual", "test:contrast", "test:break-ui"];
const M5 = [...M4, "test:storage", "test:daily", "test:offline", "test:packs"];
const M6 = [...M5, "test:ops", "test:frames"];
const M7 = [...M6, "test:talk", "test:diagnosis"];
// M8 also names test:frames and test:break-ui; both already run in the cumulative M4/M6 steps above.
const M8 = [...M7, "test:branch", "test:exports", "check:budget", ["bench:fork", "--", "--surface=production"]];
// M9 names test:break-ui again; it already runs in the cumulative M4 step. test:first-use runs inside check:release.
const M9 = [...M8, "test:cloud", "test:maker", "test:compat", "test:ac", "test:e2e", "check:release"];
const GATES = {
  m1: M1,
  m2: M2,
  m3: M3,
  m4: M4,
  m5: M5,
  m6: M6,
  m7: M7,
  m8: M8,
  m9: M9,
};

const name = process.argv[2];
const steps = name === undefined ? undefined : GATES[name];
if (steps === undefined) {
  console.error(`Unknown gate "${String(name)}". Available: ${Object.keys(GATES).join(", ")}.`);
  process.exit(2);
}
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
for (const step of steps) {
  const [script, ...extra] = Array.isArray(step) ? step : [step];
  const label = [script, ...extra].join(" ");
  console.log(`\n== gate ${name}: npm run ${label}`);
  const result = spawnSync(npm, ["run", script, ...extra], { cwd: root, stdio: "inherit" });
  if (result.status !== 0) {
    console.error(`gate ${name} failed at "npm run ${label}" (exit ${String(result.status)}).`);
    process.exit(result.status ?? 1);
  }
}
console.log(`\ngate ${name} passed: ${steps.map((s) => (Array.isArray(s) ? s.join(" ") : s)).join(", ")}.`);
