import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { computeBuildId } from "../../tools/edition/inventory.mjs";

/** Make sure dist/ was built from the current sources before any local-first browser test. */
export default function globalSetup(): void {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
  const manifest = join(root, "dist", "edition-manifest.json");
  const want = computeBuildId(root);
  const have = existsSync(manifest) ? (JSON.parse(readFileSync(manifest, "utf8")) as { buildId: string }).buildId : null;
  if (have !== want || !existsSync(join(root, "dist", "sw.js"))) execFileSync(process.execPath, [join(root, "tools", "edition", "build.mjs")], { cwd: root, stdio: "inherit" });
}
