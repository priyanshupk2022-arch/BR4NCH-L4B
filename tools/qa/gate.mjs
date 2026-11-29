import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const GATES = {
  m1: ["typecheck", "lint", "test:unit", "build", "test:pages"],
};

const name = process.argv[2];
const steps = name === undefined ? undefined : GATES[name];
if (steps === undefined) {
  console.error(`Unknown gate "${String(name)}". Available: ${Object.keys(GATES).join(", ")}.`);
  process.exit(2);
}
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
for (const step of steps) {
  console.log(`\n== gate ${name}: npm run ${step}`);
  const result = spawnSync(npm, ["run", step], { cwd: root, stdio: "inherit" });
  if (result.status !== 0) {
    console.error(`gate ${name} failed at "npm run ${step}" (exit ${String(result.status)}).`);
    process.exit(result.status ?? 1);
  }
}
console.log(`\ngate ${name} passed: ${steps.join(", ")}.`);
