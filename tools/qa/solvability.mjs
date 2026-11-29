/**
 * Solvability gate CLI (04 §10): every candidate runs in its own killable worker with a
 * 5-second wall guard (including parsing) and a 128 MiB heap limit. A timeout, memory
 * refusal or budget exhaustion is `inconclusive` and blocks admission; nothing retries
 * with another seed. Exit 0 only when every distributed candidate is admitted and the
 * watchdog and hostile-input controls behave as required.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const WATCHDOG_MS = 5000;
const LIMITS = { maxOldGenerationSizeMb: 96, maxYoungGenerationSizeMb: 16, codeRangeSizeMb: 16 };

function runCandidate(label, bytes, watchdogMs = WATCHDOG_MS) {
  return new Promise((resolve) => {
    const worker = new Worker(new URL("./solvability-worker.mjs", import.meta.url), { workerData: { bytes }, resourceLimits: LIMITS });
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ label, ...result });
    };
    const timer = setTimeout(() => {
      void worker.terminate();
      finish({ status: "inconclusive", path: "watchdog", reason: `wall guard of ${String(watchdogMs)} ms exceeded` });
    }, watchdogMs);
    worker.once("message", (summary) => finish(summary));
    worker.once("error", (error) => finish({ status: "inconclusive", path: "worker", reason: error.code === "ERR_WORKER_OUT_OF_MEMORY" ? "128 MiB worker limit reached" : error.message }));
    worker.once("exit", (code) => finish({ status: "inconclusive", path: "worker", reason: `worker exited with code ${String(code)} before a verdict` }));
  });
}

function candidates() {
  const out = [];
  for (const dir of ["scenarios", join("fixtures", "engine"), join("fixtures", "contributor")]) {
    for (const name of readdirSync(join(root, dir)).sort()) {
      if (!name.endsWith(".scenario.json")) continue;
      out.push({ label: join(dir, name), bytes: readFileSync(join(root, dir, name)) });
    }
  }
  return out;
}

const files = candidates();
if (files.length === 0) {
  console.error("test:solvability: no candidate files selected.");
  process.exit(1);
}
let failed = false;
for (const file of files) {
  const r = await runCandidate(file.label, file.bytes);
  if (r.status === "admitted") {
    for (const s of r.starts) console.log(`PASS ${r.label} seed ${s.start} ${s.seat}: events ${s.usage.events}, fuel ${s.usage.fuel}; ablations ${s.ablations.join(", ")}; trap ${s.worsening}`);
  } else {
    failed = true;
    console.error(`${r.status.toUpperCase()} ${r.label}: ${r.path}: ${r.reason}`);
  }
}

// Controls: the watchdog must stop a candidate job, and hostile bytes must be refused in the worker.
const first = files[0];
const watchdog = await runCandidate(`${first.label} (watchdog control)`, first.bytes, 1);
if (watchdog.status !== "inconclusive" || watchdog.path !== "watchdog") {
  failed = true;
  console.error(`CONTROL watchdog did not stop the candidate: ${JSON.stringify(watchdog)}`);
} else console.log(`CONTROL watchdog: ${watchdog.reason} → inconclusive, nothing admitted`);
const hostile = [
  ["duplicate keys", Buffer.from('{"formatVersion":1,"formatVersion":1}')],
  ["prototype key", Buffer.from('{"__proto__":{}}')],
  ["empty output", Buffer.alloc(0)],
];
for (const [label, bytes] of hostile) {
  const r = await runCandidate(label, bytes);
  if (r.status !== "rejected") {
    failed = true;
    console.error(`CONTROL ${label} was not rejected: ${JSON.stringify(r)}`);
  } else console.log(`CONTROL ${label}: rejected at ${r.path}`);
}
if (failed) {
  console.error("test:solvability failed.");
  process.exit(1);
}
console.log(`test:solvability passed: ${String(files.length)} candidate file(s) admitted; controls refused.`);
