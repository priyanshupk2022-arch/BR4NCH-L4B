/**
 * `npm run check:budget` (03 §9 "Performance acceptance budgets", §8 delivery atomics).
 * Reads the built dist/ and fails when:
 *   - the entry JavaScript (the module script in index.html plus its static import closure)
 *     exceeds 200 KiB gzip;
 *   - dist/offline/branchlab.html exceeds 8 MiB or references any resource outside the file;
 *   - the hosted index.html loads anything but relative same-site assets.
 * Lazy chunks (seats, debrief, exports, scenario data) are reported with their gzip size.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { assertSelfContained } from "../edition/portable.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dist = join(root, "dist");
const ENTRY_BUDGET = 200 * 1024;
const PORTABLE_BUDGET = 8 * 1024 * 1024;
const kib = (n) => `${(n / 1024).toFixed(1)} KiB`;
const gz = (bytes) => gzipSync(bytes, { level: 9 }).length;

if (!existsSync(join(dist, "index.html"))) {
  console.error("check:budget: dist/index.html is missing. Run `npm run build` first.");
  process.exit(1);
}
const failures = [];
const html = readFileSync(join(dist, "index.html"), "utf8");
const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>/g)].map((m) => m[1]);
if (scripts.length !== 1) failures.push(`index.html has ${String(scripts.length)} script tags; expected exactly one entry module.`);
for (const src of scripts) if (!src.startsWith("./assets/")) failures.push(`index.html loads ${src}, which is not a relative same-site asset.`);
if (/\b(?:src|href)\s*=\s*["']?(?:https?:)?\/\//i.test(html)) failures.push("index.html references an external resource.");

/** Entry chunk plus every chunk it imports statically (dynamic `import()` is excluded). */
function closure(entry) {
  const seen = new Set();
  const visit = (rel) => {
    const path = normalize(join(dist, rel));
    if (seen.has(path)) return;
    seen.add(path);
    const code = readFileSync(path, "utf8");
    for (const m of code.matchAll(/(?:^|[;}\s])import\s*(?:[\w$*{}\s,]+from\s*)?["'](\.\/[^"']+)["']/g)) visit(join(dirname(rel), m[1]));
  };
  visit(entry);
  return [...seen];
}

const entry = scripts[0]?.replace(/^\.\//, "");
let entryGzip = 0;
if (entry !== undefined) {
  const files = closure(entry);
  for (const f of files) entryGzip += gz(readFileSync(f));
  console.log(`entry JS: ${files.map((f) => f.slice(dist.length + 1)).join(" + ")} = ${kib(entryGzip)} gzip (budget ${kib(ENTRY_BUDGET)})`);
  if (entryGzip > ENTRY_BUDGET) failures.push(`entry JS is ${kib(entryGzip)} gzip, over the ${kib(ENTRY_BUDGET)} budget.`);
}
for (const f of readdirSync(join(dist, "assets")).filter((x) => x.endsWith(".js")).sort()) {
  const bytes = readFileSync(join(dist, "assets", f));
  console.log(`  chunk ${f}: ${kib(bytes.length)} raw, ${kib(gz(bytes))} gzip`);
}

const portablePath = join(dist, "offline", "branchlab.html");
if (!existsSync(portablePath)) failures.push("dist/offline/branchlab.html is missing.");
else {
  const portable = readFileSync(portablePath);
  console.log(`portable edition: ${kib(portable.length)} (budget ${kib(PORTABLE_BUDGET)}), ${kib(gz(portable))} gzip`);
  if (portable.length > PORTABLE_BUDGET) failures.push(`dist/offline/branchlab.html is ${kib(portable.length)}, over 8 MiB.`);
  try {
    assertSelfContained(portable.toString("utf8"));
  } catch (error) {
    failures.push(`dist/offline/branchlab.html is not self-contained: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (/<script\b[^>]*\bsrc=/i.test(portable.toString("utf8"))) failures.push("dist/offline/branchlab.html loads a script file; it must inline every chunk.");
}

if (failures.length > 0) {
  for (const f of failures) console.error(`check:budget failed: ${f}`);
  process.exit(1);
}
console.log("check:budget passed.");
