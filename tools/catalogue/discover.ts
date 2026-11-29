/**
 * Node discovery adapter for the zero-edit catalogue: list `scenarios/` in path byte order and
 * hand `{path, bytes}` to the pure catalogue in `@branchlab/core/content`. Subdirectories and
 * unreadable entries are reported as strays instead of being skipped silently.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { classifyPath } from "../../packages/branchlab-core/src/content/catalogue.ts";
import type { CatalogueProblem, CatalogueSource } from "../../packages/branchlab-core/src/content/catalogue.ts";

export const SCENARIO_DIR = "scenarios";

export interface Discovery {
  /** Every file under the launch directory, notes excluded, in path byte order. */
  readonly sources: readonly CatalogueSource[];
  /** Entries that cannot be read as plain files. */
  readonly problems: readonly CatalogueProblem[];
}

/** `root` is the repository (or disposable checkout) root; `dir` lets a test point elsewhere. */
export function discoverScenarioSources(root: string, dir: string = join(root, SCENARIO_DIR)): Discovery {
  const sources: CatalogueSource[] = [];
  const problems: CatalogueProblem[] = [];
  const names = readdirSync(dir).sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
  for (const name of names) {
    const path = `${SCENARIO_DIR}/${name}`;
    const full = join(dir, name);
    if (!statSync(full).isFile()) {
      problems.push({ path, stage: "path", where: "name", reason: "subdirectories are not discovered; keep one flat scenarios/<slug>.scenario.json per case", contentHash: null });
      continue;
    }
    if (classifyPath(path) === "note") continue;
    sources.push({ path, bytes: new Uint8Array(readFileSync(full)) });
  }
  return { sources, problems };
}
