import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CORE_IDENTITY } from "@branchlab/core/engine";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const coreSrc = join(root, "packages", "branchlab-core", "src");
const IMPORT = /(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;

function specifiers(file: string): string[] {
  const text = readFileSync(file, "utf8");
  return [...text.matchAll(IMPORT)].map((match) => match[1] ?? match[2] ?? "");
}

function closure(entry: string): Map<string, string[]> {
  const seen = new Map<string, string[]>();
  const queue = [entry];
  while (queue.length > 0) {
    const file = queue.pop();
    if (file === undefined || seen.has(file)) continue;
    const specs = specifiers(file);
    seen.set(file, specs);
    for (const spec of specs) {
      if (spec.startsWith(".")) queue.push(resolve(dirname(file), spec));
    }
  }
  return seen;
}

describe("core subpath boundary", () => {
  const manifest = JSON.parse(readFileSync(join(root, "packages", "branchlab-core", "package.json"), "utf8")) as {
    exports: Record<string, string>;
  };

  it("declares explicit engine and ui subpaths and no root export", () => {
    expect(Object.keys(manifest.exports)).toEqual(expect.arrayContaining(["./engine", "./ui", "./local", "./session", "./offline"]));
    expect(manifest.exports["."]).toBeUndefined();
  });

  it("keeps the engine entry free of React, DOM, apps, UI and Node I/O", () => {
    const graph = closure(resolve(root, "packages", "branchlab-core", manifest.exports["./engine"] ?? ""));
    expect(graph.size).toBeGreaterThan(0);
    const bare = [...graph.values()].flat().filter((spec) => !spec.startsWith("."));
    expect(bare).toEqual([]);
    for (const file of graph.keys()) {
      expect(file.startsWith(join(coreSrc, "ui"))).toBe(false);
      expect(readFileSync(file, "utf8")).not.toMatch(/\b(window|document|localStorage|indexedDB|fetch)\b/);
    }
  });

  it("only exposes real identity from the engine", () => {
    expect(CORE_IDENTITY.package).toBe("@branchlab/core");
    expect(CORE_IDENTITY.version).toBe((JSON.parse(readFileSync(join(root, "packages", "branchlab-core", "package.json"), "utf8")) as { version: string }).version);
  });

  it("has no engine-side source directory that imports ui", () => {
    for (const dir of ["engine", "contracts", "content"]) {
      const base = join(coreSrc, dir);
      for (const name of readdirSync(base)) {
        const file = join(base, name);
        if (!statSync(file).isFile() || !file.endsWith(".ts")) continue;
        for (const spec of specifiers(file)) expect(spec).not.toMatch(/ui|react|browser|local/);
      }
    }
  });
});
