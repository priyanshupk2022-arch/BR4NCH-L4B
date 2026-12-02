/**
 * `npm run test:cloud` (07 V7, V1 Edge runtime): type-check the Deno Edge entry points with the
 * actual Deno toolchain, then run the gateway suites against an ephemeral migrated PostgreSQL and
 * the three functions under Deno, plus Node/Deno byte parity. Exit nonzero on any failure,
 * missing binary or empty selection.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const deno = process.env.BRANCHLAB_DENO ?? "deno";
if (process.env.BRANCHLAB_DENO !== undefined && !existsSync(deno)) {
  console.error(`BRANCHLAB_DENO=${deno} does not exist.`);
  process.exit(2);
}
const env = { ...process.env, DENO_DIR: process.env.DENO_DIR ?? join(root, "node_modules", ".cache", "deno") };
const check = spawnSync(deno, ["check", "--config", "supabase/functions/deno.json", "supabase/functions/share/index.ts", "supabase/functions/benchmark/index.ts", "supabase/functions/verify/index.ts", "tests/parity-edge/deno-main.ts"], { cwd: root, stdio: "inherit", env });
if (check.error !== undefined) {
  console.error(`test:cloud needs Deno for the Edge runtime: ${check.error.message}. Install Deno or set BRANCHLAB_DENO.`);
  process.exit(2);
}
if (check.status !== 0) process.exit(check.status ?? 1);
const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const run = spawnSync(npx, ["vitest", "run", "tests/cloud", "--testTimeout=180000", "--hookTimeout=180000"], { cwd: root, stdio: "inherit", env });
process.exit(run.status ?? 1);
