import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { computeBuildId, outputInventory } from "./inventory.mjs";
import { makePortable, stampIndex } from "./portable.mjs";
import { writeArchive } from "./archive.mjs";
import { ENGINE_VERSION, RULES_DIGEST } from "../../packages/branchlab-core/src/engine/rules.ts";
import { compileCatalogue } from "../../packages/branchlab-core/src/content/catalogue.ts";
import { discoverScenarioSources } from "../catalogue/discover.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dist = join(root, "dist");
const portableDist = join(root, "dist-portable");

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

// Same sources, one IIFE with every dynamic import inlined, for the single offline file.
run("vite build (portable edition)", process.execPath, [join(root, "node_modules", "vite", "bin", "vite.js"), "build", "--logLevel", "warn"], {
  BRANCHLAB_BUILD_ID: buildId,
  BRANCHLAB_TARGET: "portable",
  NODE_ENV: "production",
});

run("service worker", process.execPath, [join(root, "node_modules", "vite", "bin", "vite.js"), "build", "-c", "vite.sw.config.ts", "--logLevel", "warn"], {
  NODE_ENV: "production",
});

stampIndex(dist, buildId);
stampIndex(portableDist, buildId);
const portableFile = makePortable(portableDist);
mkdirSync(join(dist, "offline"), { recursive: true });
copyFileSync(portableFile, join(dist, "offline", "branchlab.html"));
rmSync(portableDist, { recursive: true, force: true });

// SIL OFL notices ship beside the fonts in the site, separate from the MIT notice (06b §2).
const fontsDir = join(root, "packages", "branchlab-core", "assets", "fonts");
mkdirSync(join(dist, "licenses"), { recursive: true });
for (const notice of ["OFL-SourceSans3.md", "OFL-IBMPlexMono.txt"]) copyFileSync(join(fontsDir, notice), join(dist, "licenses", notice));
// The MIT license of BranchLab's code and original content, and the third-party notices.
copyFileSync(join(root, "LICENSE"), join(dist, "licenses", "LICENSE.txt"));
copyFileSync(join(root, "THIRD-PARTY-NOTICES.md"), join(dist, "licenses", "THIRD-PARTY-NOTICES.md"));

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
// Compatibility archive inventory and budget (03 §6): fails the build one byte over 64 MiB.
writeArchive(dist, manifest, { engineVersion: ENGINE_VERSION, rulesDigest: RULES_DIGEST });
console.log(`build ${buildId}: ${manifest.files.length} files, dist/offline/branchlab.html ready.`);
