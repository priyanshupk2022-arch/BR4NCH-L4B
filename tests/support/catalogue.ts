/**
 * Helpers for catalogue tests: real fixture bytes placed at launch-directory paths, and
 * disposable directories that stand in for a clean checkout's `scenarios/`.
 */
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CatalogueSource } from "@branchlab/core/content";
import { ROOT } from "./fixtures.ts";

export const CONTRIBUTOR = join(ROOT, "fixtures", "contributor", "partner-containment.scenario.json");

export function fixtureAt(path: string, fixture: "pool-limited-ops" | "pool-limited-talk"): CatalogueSource {
  return { path, bytes: new Uint8Array(readFileSync(join(ROOT, "fixtures", "engine", `${fixture}.scenario.json`))) };
}

export function mutate(bytes: Uint8Array, edit: (doc: Record<string, unknown>) => void): Uint8Array {
  const doc = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
  edit(doc);
  return new TextEncoder().encode(JSON.stringify(doc));
}

/** A fresh directory holding a copy of the repository's launch scenarios. */
export function launchCopy(prefix: string): { root: string; dir: string } {
  const root = mkdtempSync(join(tmpdir(), prefix));
  const dir = join(root, "scenarios");
  mkdirSync(dir);
  for (const name of readdirSync(join(ROOT, "scenarios"))) copyFileSync(join(ROOT, "scenarios", name), join(dir, name));
  return { root, dir };
}

export function emptyDir(prefix: string): string {
  const root = mkdtempSync(join(tmpdir(), prefix));
  mkdirSync(join(root, "scenarios"));
  return join(root, "scenarios");
}
