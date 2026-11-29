/**
 * `npm run demo:engine` — founder demo of the real reducer on the reference fixture.
 * Prints each policy's queue, qualifying windows, TTR and dollars; forks Original at 1:30
 * twice and applies a lawful control on each child; feeds a broken witness to the gate.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { admitScenario, compileBytes } from "../../packages/branchlab-core/src/content/index.ts";
import { evaluateRun, formatHalfUp, formatTicks, makeStart, openSession, submitCommand } from "../../packages/branchlab-core/src/engine/index.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const bytes = readFileSync(join(root, "fixtures", "engine", "pool-limited-ops.scenario.json"));
const compiled = compileBytes(new Uint8Array(bytes));
if (!compiled.ok) {
  console.error(`fixture failed to compile at ${compiled.path}: ${compiled.reason}`);
  process.exit(1);
}
const c = compiled.compiled;
let n = 0;
function submit(s, branchId, verb, args = {}) {
  const head = s.branches.get(branchId).head.digest;
  const out = submitCommand(s, { kind: "input", requestId: `demo-${(n += 1)}`, branchId, expectedHead: head, verb, args });
  if (!out.response.ok) throw new Error(`${verb} rejected: ${out.response.code} ${out.response.message}`);
  return out.session;
}
const dollars = (cents) => `$${formatHalfUp(cents, 100, 2)}`;
const POLICIES = {
  wait: [["wait", { ticks: 8 }]],
  scale: [["probe-region"], ["probe-pool"], ["scale-up"], ["wait", { ticks: 6 }]],
  bypass: [["probe-region"], ["probe-pool"], ["bypass"], ["wait", { ticks: 6 }]],
  rollback: [["probe-region"], ["probe-pool"], ["compare-revision"], ["rollback"], ["wait", { ticks: 5 }]],
};
for (const [name, steps] of Object.entries(POLICIES)) {
  let s = openSession(c, makeStart(c), "root", "main");
  for (const [verb, args] of steps) s = submit(s, "main", verb, args ?? {});
  const state = s.branches.get("main").head.state;
  const rows = [...new Map(s.branches.get("main").boundaries.filter((b) => b.state.flows[0].row !== null).map((b) => [b.state.flows[0].row.tick, b.state.flows[0].row])).values()];
  const g = evaluateRun(c, state);
  const windows = state.proofs[0].windows.map(([end, pass]) => `${formatTicks(end)}${pass ? "✓" : "✗"}`).join(" ");
  console.log(`\n${name.toUpperCase()}`);
  console.log(`  queue by row:  ${rows.map((r) => `${formatTicks(r.tick)}=${r.queue}`).join("  ")}`);
  console.log(`  windows:       ${windows || "none"}`);
  console.log(`  TTR:           ${g.measures.ttrTicks === null ? "null (not restored)" : formatTicks(g.measures.ttrTicks)}`);
  console.log(`  failed orders: ${g.measures.failedOrders}, outstanding ${g.measures.outstanding}, feature exposures ${g.measures.featureOffers}`);
  console.log(`  estimated loss ${dollars(g.measures.burnCents)}; collateral ${g.axes[2].score} bp, service ${g.axes[0].score} bp`);
}

let s = openSession(c, makeStart(c), "root", "original");
for (const [verb, args] of POLICIES.rollback) s = submit(s, "original", verb, args ?? {});
const originalHead = s.branches.get("original").head.digest;
for (const [id, verb] of [["branch-b", "bypass"], ["branch-c", "scale-up"]]) {
  const out = submitCommand(s, { kind: "fork", requestId: `fork-${id}`, branchId: "original", expectedHead: originalHead, cursor: [3, 1], newBranchId: id });
  if (!out.response.ok) throw new Error(`fork rejected: ${out.response.code}`);
  s = submit(out.session, id, verb);
  s = submit(s, id, "wait", { ticks: 5 });
}
console.log("\nFORK before decision 4 at 1:30, twice");
for (const id of ["original", "branch-b", "branch-c"]) {
  const b = s.branches.get(id);
  const g = evaluateRun(c, b.head.state);
  console.log(`  ${id.padEnd(9)} inputs: ${b.rows.map((r) => r.verb).join(" → ")}  | TTR ${g.measures.ttrTicks === null ? "null" : formatTicks(g.measures.ttrTicks)}, loss ${dollars(g.measures.burnCents)}`);
}
console.log(`  Original head unchanged: ${s.branches.get("original").head.digest === originalHead}`);

const broken = JSON.parse(bytes.toString("utf8"));
broken.witnesses[0].policyB.inputs = broken.witnesses[0].policyB.inputs.map((i) => (i.verb === "compare-revision" ? { at: i.at, verb: "wait", args: { ticks: 1 } } : i));
const verdict = admitScenario(new TextEncoder().encode(JSON.stringify(broken)));
console.log(`\nBROKEN WITNESS (rollback without its compatibility check): ${verdict.status} at ${verdict.path}\n  ${verdict.reason}`);
