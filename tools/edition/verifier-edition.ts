/**
 * Writes (or with --check, verifies) `supabase/functions/verify/edition.json`: the verifier
 * deployment's pinned flagship pair and its review state from the release registry. An
 * unreviewed pair is shipped as unreviewed, so the hosted verifier refuses official cohorts.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { compileCatalogue } from "../../packages/branchlab-core/src/content/catalogue.ts";
import { discoverScenarioSources } from "../catalogue/discover.ts";
import { reviewStatus } from "../catalogue/review-registry.ts";
import { verifierManifest } from "./archive.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const target = join(root, "supabase", "functions", "verify", "edition.json");

export function expectedVerifierEdition(): string {
  const entries = compileCatalogue(discoverScenarioSources(root, join(root, "scenarios")).sources).entries;
  const reviewed = entries.length === 2 && entries.every((e) => reviewStatus(e.contentHash) === "reviewed");
  return `${JSON.stringify(verifierManifest(root, entries, reviewed), null, 2)}\n`;
}

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1]) {
  const want = expectedVerifierEdition();
  if (process.argv.includes("--check")) {
    const have = readFileSync(target, "utf8");
    if (have !== want) {
      console.error("supabase/functions/verify/edition.json is out of date: run node tools/edition/verifier-edition.ts");
      process.exit(1);
    }
    console.log("verifier edition manifest matches the catalogue and review registry.");
  } else {
    writeFileSync(target, want);
    console.log(`wrote ${target}`);
  }
}
