/**
 * Import-graph and ambient-read checks for the pure engine, contracts and content gate
 * (AGENTS.md purity; 03 §3 permitted imports). Comments and string literals are stripped so
 * only executable tokens are inspected.
 */
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const core = join(root, "packages", "branchlab-core", "src");
const IMPORT = /(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;

function closure(entry: string): Map<string, string> {
  const seen = new Map<string, string>();
  const queue = [entry];
  while (queue.length > 0) {
    const file = queue.pop();
    if (file === undefined || seen.has(file)) continue;
    const text = readFileSync(file, "utf8");
    seen.set(file, text);
    for (const m of text.matchAll(IMPORT)) {
      const spec = m[1] ?? m[2] ?? "";
      if (spec.startsWith(".")) queue.push(resolve(dirname(file), spec));
      else seen.set(`bare:${spec}`, "");
    }
  }
  return seen;
}

function code(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1")
    .replace(/`(?:\\[\s\S]|[^`\\])*`/g, "``")
    .replace(/"(?:\\.|[^"\\\n])*"/g, '""')
    .replace(/'(?:\\.|[^'\\\n])*'/g, "''");
}

const AMBIENT = /\b(Date|performance|setTimeout|setInterval|setImmediate|requestAnimationFrame|queueMicrotask|crypto|Intl|navigator|window|document|localStorage|sessionStorage|indexedDB|fetch|XMLHttpRequest|WebSocket|Worker|process|globalThis|structuredClone)\b|Math\.random|toLocale\w*|localeCompare/;

describe("pure engine and content gate import graph", () => {
  for (const [label, entry] of [["engine", join(core, "engine", "index.ts")], ["content", join(core, "content", "index.ts")]] as const) {
    const graph = closure(entry);
    it(`${label}: only relative imports inside contracts, engine and content`, () => {
      expect([...graph.keys()].filter((k) => k.startsWith("bare:"))).toEqual([]);
      for (const file of graph.keys()) {
        const rel = file.slice(core.length + 1);
        expect(rel, file).toMatch(/^(contracts|engine|content)\//);
      }
      if (label === "engine") expect([...graph.keys()].some((f) => f.includes(`${join("src", "content")}`))).toBe(false);
    });
    it(`${label}: no ambient host reads in executable code`, () => {
      for (const [file, text] of graph) {
        if (file.startsWith("bare:")) continue;
        const hit = code(text).match(AMBIENT);
        expect(hit?.[0] ?? null, file).toBeNull();
      }
    });
  }
});
