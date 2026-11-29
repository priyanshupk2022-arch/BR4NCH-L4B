/**
 * `npm run demo:shell` — build the M4 QA shell (07 M4) under a relative base and as a portable
 * single-file test edition, then print what a reviewer can open. Development and test only:
 * output goes to dist-shell/, never into the release dist/.
 *
 *   dist-shell/index.html                    served under any renamed directory
 *   dist-shell/offline/branchlab-shell.html  opens from file:// with no network
 *   dist-shell/shell-manifest.json           build ID, fixtures, file digests
 *
 * `--if-stale` skips the build when dist-shell already matches the current sources.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { listFiles, outputInventory, sha256, sourceInventory } from "../edition/inventory.mjs";
import { makePortable, stampIndex } from "../edition/portable.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const out = join(root, "dist-shell");
const manifestPath = join(out, "shell-manifest.json");

/** Shell build ID: release sources plus fixtures, the QA entry and its config. */
export function shellBuildId() {
  const lines = sourceInventory(root).map((item) => `${item.sha256}  ${item.path}\n`);
  for (const tree of ["fixtures/ui", "tools/qa/browser"]) {
    for (const path of listFiles(root, join(root, tree))) lines.push(`${sha256(readFileSync(join(root, path)))}  ${path}\n`);
  }
  lines.push(`${sha256(readFileSync(join(root, "vite.shell.config.ts")))}  vite.shell.config.ts\n`);
  return `qa-${sha256(lines.join("")).slice(0, 12)}`;
}

function current(buildId) {
  if (!existsSync(manifestPath)) return false;
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  return manifest.buildId === buildId && existsSync(join(out, "offline", "branchlab-shell.html"));
}

export function buildShell({ ifStale = false, quiet = false } = {}) {
  const buildId = shellBuildId();
  if (ifStale && current(buildId)) return { buildId, built: false };
  const result = spawnSync(process.execPath, [join(root, "node_modules", "vite", "bin", "vite.js"), "build", "--config", "vite.shell.config.ts", "--logLevel", quiet ? "warn" : "info"], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, BRANCHLAB_BUILD_ID: buildId, NODE_ENV: "production" },
  });
  if (result.status !== 0) {
    throw new Error(`QA shell vite build failed (exit ${String(result.status)}). Run "npx vite build --config vite.shell.config.ts" for the full diagnostics.`);
  }
  stampIndex(out, buildId);
  makePortable(out, "branchlab-shell.html");
  return { buildId, built: true };
}

async function main() {
  const ifStale = process.argv.includes("--if-stale");
  const { buildId, built } = buildShell({ ifStale });
  const { FIXTURES, FIXTURE_LABEL } = await import("../../fixtures/ui/index.ts");
  const manifest = {
    schema: 1,
    kind: "qa-shell",
    buildId,
    label: FIXTURE_LABEL,
    fixtures: FIXTURES.map((f) => ({ id: f.id, screen: f.screen, title: f.title, stress: f.stress, source: f.source })),
    files: outputInventory(out, ["shell-manifest.json"]),
  };
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  if (manifest.fixtures.length === 0) {
    console.error("QA shell has no fixtures; refusing an empty demo.");
    process.exit(1);
  }
  const screens = [...new Set(manifest.fixtures.map((f) => f.screen))];
  console.log(`\nQA shell ${buildId}${built ? "" : " (already current)"} · ${FIXTURE_LABEL}`);
  console.log(`  ${String(screens.length)} screens: ${screens.join(", ")}`);
  for (const screen of screens) {
    const list = manifest.fixtures.filter((f) => f.screen === screen);
    console.log(`  ${screen.padEnd(10)} ${list.map((f) => f.id).join(", ")}`);
  }
  const portable = manifest.files.find((f) => f.path === "offline/branchlab-shell.html");
  console.log(`  site: dist-shell/index.html (serve under any directory; hash routes #/, #/seat/opsarena, #/seat/talktrack, #/verify, #/postmortem, #/shared, #/maker)`);
  console.log(`  portable test edition: dist-shell/offline/branchlab-shell.html · ${String(portable?.bytes ?? 0)} bytes · sha256 ${portable?.sha256 ?? "missing"}`);
  if (screens.length !== 7 || portable === undefined) {
    console.error("QA shell must cover all seven screens and emit the portable test edition.");
    process.exit(1);
  }
}

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
