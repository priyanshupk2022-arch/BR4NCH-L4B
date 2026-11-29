import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { computeBuildId, outputInventory } from "./inventory.mjs";
import { makePortable, stampIndex } from "./portable.mjs";
import { compileCatalogue } from "../../packages/branchlab-core/src/content/catalogue.ts";
import { discoverScenarioSources } from "../catalogue/discover.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dist = join(root, "dist");

function run(label, command, args, env = {}) {
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit", env: { ...process.env, ...env } });
  if (result.status !== 0) {
    console.error(`build failed at step "${label}" (exit ${String(result.status)}).`);
    process.exit(result.status ?? 1);
  }
}

const buildId = computeBuildId(root);
const npm = process.platform === "win32" ? "npm.cmd" : "npm";

run("typecheck", npm, ["run", "--silent", "typecheck"]);
run("vite build", process.execPath, [join(root, "node_modules", "vite", "bin", "vite.js"), "build"], {
  BRANCHLAB_BUILD_ID: buildId,
  NODE_ENV: "production",
});

stampIndex(dist, buildId);
makePortable(dist);

// The bundle's catalogue was admitted by the Vite plugin; record the exact discovered identities here.
const scenariosDir = process.env.BRANCHLAB_SCENARIOS_DIR ?? join(root, "scenarios");
const scenarios = compileCatalogue(discoverScenarioSources(root, scenariosDir).sources).entries.map((e) => ({
  path: e.path,
  scenarioId: e.scenarioId,
  scenarioVersion: e.scenarioVersion,
  seat: e.seat,
  incidentId: e.incidentId,
  contentHash: e.contentHash,
  pairHash: e.pairHash,
}));
const manifest = {
  schema: 1,
  buildId,
  edition: "edition-1",
  scenarios,
  files: outputInventory(dist, ["edition-manifest.json"]),
};
writeFileSync(join(dist, "edition-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`build ${buildId}: ${manifest.files.length} files, dist/offline/branchlab.html ready.`);
