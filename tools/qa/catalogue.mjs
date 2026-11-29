/**
 * `npm run demo:catalogue -- [scenarioId] [startId] [trace]` — the founder's M3 click path
 * without a browser: list the discovered catalogue for both seats, then replay one checked
 * witness from zero through the engine and print its real outcome and admission receipt.
 * Defaults: every admitted file, its first start, trace policyA. Exits nonzero when the
 * catalogue has a problem, nothing was selected or the witness fails.
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadCatalogue } from "../../packages/branchlab-core/src/browser/catalogue.ts";
import { describeProblem } from "../../packages/branchlab-core/src/content/catalogue.ts";
import { formatTicks, replayWitness, TRACE_NAMES } from "../../packages/branchlab-core/src/engine/index.ts";
import { buildCatalogueModule } from "../catalogue/vite-plugin.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const [wantId, wantStart, wantTrace = "policyA"] = process.argv.slice(2);
if (!TRACE_NAMES.includes(wantTrace)) {
  console.error(`Unknown trace "${wantTrace}". Use one of ${TRACE_NAMES.join(", ")}.`);
  process.exit(2);
}
const catalogue = loadCatalogue(buildCatalogueModule({ root, dir: process.env.BRANCHLAB_SCENARIOS_DIR }));
for (const p of catalogue.problems) console.error(`BLOCKED ${describeProblem(p)}`);
for (const seat of ["ops", "talk"]) {
  const items = catalogue.items.filter((i) => i.seat === seat);
  console.log(`\n${seat === "ops" ? "OpsArena" : "TalkTrack"} picker: ${String(items.length)} admitted case(s)`);
  for (const i of items) console.log(`  ${i.scenarioId}@${i.scenarioVersion} · ${i.path} · content ${i.contentHash.slice(0, 12)} · ${i.receipt.review} · starts ${i.starts.map((s) => `${s.id}(seed ${s.seed})`).join(", ")}`);
}
const chosen = catalogue.items.filter((i) => wantId === undefined || i.scenarioId === wantId);
if (chosen.length === 0) {
  console.error(`No admitted case matches "${String(wantId)}".`);
  process.exit(1);
}
let failed = catalogue.problems.length > 0;
for (const item of chosen) {
  const start = item.starts.find((s) => wantStart === undefined || s.id === wantStart);
  if (start === undefined) {
    console.error(`${item.scenarioId} has no start "${String(wantStart)}".`);
    failed = true;
    continue;
  }
  const run = replayWitness(item.compiled, start.id, wantTrace);
  const receipt = item.receipt.starts.find((s) => s.id === start.id);
  console.log(`\n${item.scenarioId} · ${start.id} (seed ${start.seed}, ${start.family}, ${start.billing} billing) · ${wantTrace} replayed from zero`);
  if (run.status === "fail") {
    console.error(`  FAILED: ${run.condition}`);
    failed = true;
    continue;
  }
  console.log(`  outcome ${run.outcome} · TTR ${run.ttrTicks === null ? "unknown" : formatTicks(run.ttrTicks)} · ended ${formatTicks(run.endTick)} · verified cause ${run.verifiedCause ? "yes" : "no"}`);
  console.log(`  axes ${run.axes.map((a) => `${a.axis} ${a.score === null ? "not assessed" : `${String(a.score)} bp`}`).join(" · ")}`);
  console.log(`  ${String(run.checks)} in-file checks held · replay ${run.replay}`);
  if (receipt !== undefined) {
    console.log(`  receipt: gate ${item.receipt.gateVersion}, ${String(receipt.checks)} dated checks, ablations ${receipt.ablations.map((a) => `${a.policy}:${a.lost ? "lost" : "kept"}`).join(" ")}, trap ${receipt.worsening}, controls ${receipt.negativeControls.join("/")}, events ${String(receipt.events)}, fuel ${String(receipt.fuel)}`);
  }
}
process.exit(failed ? 1 : 0);
