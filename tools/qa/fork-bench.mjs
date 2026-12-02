/**
 * V2 engine-surface fork benchmark: `npm run bench:fork -- --surface=engine`.
 * Times each prepared (pre-indexed) fork from the fork command until the child has
 * accepted its next lawful input, across every indexed boundary of the reference
 * branches, including two forks before decision 4 at 1:30. Cold reconstruction by
 * replay is timed separately and never mixed into the hot sample.
 * Exit 1 if hot p95 or worst observed reaches 16 ms. `--surface=production` (M8) runs the
 * optimized browser build instead: see tools/qa/fork-bench-production.mjs.
 */
import { readFileSync } from "node:fs";
import { cpus, platform, release } from "node:os";
import { dirname, join } from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { compileBytes } from "../../packages/branchlab-core/src/content/index.ts";
import { forkFromNode, makeStart, openSession, submitCommand } from "../../packages/branchlab-core/src/engine/index.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const surface = (process.argv.find((a) => a.startsWith("--surface=")) ?? "--surface=engine").split("=")[1];
if (surface === "production") {
  const { runProductionBench } = await import("./fork-bench-production.mjs");
  process.exit(await runProductionBench());
}
if (surface !== "engine") {
  console.error(`bench:fork --surface=${String(surface)} is unknown; use --surface=engine or --surface=production.`);
  process.exit(2);
}
const BUDGET_MS = 16;
const ROUNDS = 3;

function compile(name) {
  const r = compileBytes(new Uint8Array(readFileSync(join(root, "fixtures", "engine", `${name}.scenario.json`))));
  if (!r.ok) throw new Error(`${name}: ${r.path} ${r.reason}`);
  return r.compiled;
}

function playTrace(c, trace) {
  let s = openSession(c, makeStart(c), "root", "main");
  trace.inputs.forEach((inp, i) => {
    const head = s.branches.get("main").head.digest;
    const out = submitCommand(s, { kind: "input", requestId: `m${i}`, branchId: "main", expectedHead: head, verb: inp.verb, args: inp.args });
    if (!out.response.ok) throw new Error(`reference input ${i + 1} rejected: ${out.response.code}`);
    s = out.session;
  });
  return s;
}

function nextLawful(s, branchId, horizon) {
  const head = s.branches.get(branchId).head;
  const verb = head.state.tick < horizon ? "wait" : "diagnose";
  const args = verb === "wait" ? { ticks: 1 } : { path: "checkout-pool", trigger: null, mechanism: null, certainty: "unknown", cites: [], nextCheck: null };
  return { kind: "input", requestId: `next-${branchId}`, branchId, expectedHead: head.digest, verb, args };
}

const hot = [];
const cold = [];
let forks = 0;
for (const name of ["pool-limited-ops", "pool-limited-talk"]) {
  const c = compile(name);
  const w = c.doc.witnesses[0];
  for (const traceName of ["policyA", "policyB", "trap", "repair"]) {
    const session = playTrace(c, w[traceName]);
    const main = session.branches.get("main");
    for (let round = 0; round < ROUNDS; round += 1) {
      let s = session;
      main.boundaries.forEach((b, i) => {
        if (b.state.terminal !== null) return;
        const id = `${traceName}-${round}-${i}`;
        const t0 = performance.now();
        const forked = submitCommand(s, { kind: "fork", requestId: `fork-${id}`, branchId: "main", expectedHead: main.head.digest, cursor: b.cursor, newBranchId: id });
        const accepted = submitCommand(forked.session, nextLawful(forked.session, id, c.horizon));
        const dt = performance.now() - t0;
        if (!forked.response.ok || !accepted.response.ok) throw new Error(`fork at [${b.cursor}] of ${name}/${traceName} did not accept input`);
        if (forked.session.branches.get(id).head.digest !== b.digest) throw new Error("child head does not match the indexed boundary");
        if (forked.session.branches.get("main").head.digest !== main.head.digest) throw new Error("parent changed");
        if (round > 0) hot.push(dt);
        forks += 1;
        s = accepted.session;
      });
    }
    for (const b of main.boundaries) {
      const t0 = performance.now();
      forkFromNode(c, makeStart(c), main.rows, b.cursor, "cold");
      cold.push(performance.now() - t0);
    }
  }
}
// The two 1:30 forks on the seed-0 rollback prefix (decision 4 = rollback at tick 3).
{
  const c = compile("pool-limited-ops");
  let s = playTrace(c, c.doc.witnesses[0].policyB);
  for (const id of ["branch-b", "branch-c"]) {
    const main = s.branches.get("main");
    const t0 = performance.now();
    const forked = submitCommand(s, { kind: "fork", requestId: `fork-${id}`, branchId: "main", expectedHead: main.head.digest, cursor: [3, 1], newBranchId: id });
    const accepted = submitCommand(forked.session, nextLawful(forked.session, id, c.horizon));
    hot.push(performance.now() - t0);
    if (!accepted.response.ok || forked.session.branches.get(id).head.tick !== 3) throw new Error("1:30 fork failed");
    s = accepted.session;
  }
}

const stats = (xs) => {
  const sorted = [...xs].sort((a, b) => a - b);
  const q = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * (sorted.length - 1)))];
  return { n: sorted.length, p50: q(0.5), p95: q(0.95), worst: sorted[sorted.length - 1] };
};
const h = stats(hot);
const k = stats(cold);
const fmt = (x) => `${x.toFixed(3)}ms`;
console.log(`host: ${platform()} ${release()} · ${cpus()[0]?.model ?? "unknown cpu"} × ${cpus().length} · node ${process.version} · no throttle`);
console.log(`hot prepared fork → next accepted input: n=${h.n} p50=${fmt(h.p50)} p95=${fmt(h.p95)} worst=${fmt(h.worst)} (first round of ${forks} forks discarded as warm-up)`);
console.log(`cold replay reconstruction (separate sample): n=${k.n} p50=${fmt(k.p50)} p95=${fmt(k.p95)} worst=${fmt(k.worst)}`);
if (h.n < 100) {
  console.error("bench:fork failed: fewer than 100 hot samples.");
  process.exit(1);
}
if (!(h.p95 < BUDGET_MS) || !(h.worst < BUDGET_MS)) {
  console.error(`bench:fork failed: hot fork must be < ${BUDGET_MS} ms at p95 and worst observed.`);
  process.exit(1);
}
console.log(`bench:fork passed: p95 and worst observed below ${BUDGET_MS} ms on the engine surface.`);
