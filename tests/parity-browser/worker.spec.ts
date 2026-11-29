/**
 * V1 cross-runtime parity: the real engine worker bundle runs in a browser dedicated worker
 * and must reproduce the Node digests byte for byte, with no network access.
 */
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { build } from "vite";
import { handleRequest } from "../../packages/branchlab-core/src/browser/workers/engine.ts";
import type { WorkerRequest } from "../../packages/branchlab-core/src/browser/workers/engine.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const outDir = join(root, "test-results", "parity-worker");
const FIXTURES = ["pool-limited-ops", "pool-limited-talk"] as const;
const TRACES = ["policyA", "policyB", "trap", "repair", "stale", "falseClose"] as const;
let bundle = "";

test.beforeAll(async () => {
  mkdirSync(outDir, { recursive: true });
  await build({
    configFile: false,
    logLevel: "silent",
    build: {
      outDir,
      emptyOutDir: true,
      minify: false,
      lib: { entry: join(root, "packages/branchlab-core/src/browser/workers/engine-entry.ts"), formats: ["iife"], name: "BranchLabEngineWorker", fileName: () => "engine-worker.js" },
    },
  });
  bundle = readFileSync(join(outDir, "engine-worker.js"), "utf8");
});

function bytesOf(name: string): number[] {
  return [...readFileSync(join(root, "fixtures", "engine", `${name}.scenario.json`))];
}

test("engine worker digests equal Node digests for every witness trace and admission verdict", async ({ page }) => {
  // Offline: the page and worker script are served by the route; every other request is refused.
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (url === "http://parity.invalid/") return route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>parity</title>" });
    if (url === "http://parity.invalid/engine-worker.js") return route.fulfill({ status: 200, contentType: "text/javascript", body: bundle });
    if (url.startsWith("blob:") || url.startsWith("data:")) return route.continue();
    return route.abort();
  });
  await page.goto("http://parity.invalid/");
  const requests: { id: number; op: WorkerRequest["op"]; name: string; trace?: string; steps?: [string, unknown][] }[] = [];
  let id = 0;
  for (const name of FIXTURES) {
    requests.push({ id: (id += 1), op: "admit", name });
    for (const trace of TRACES) requests.push({ id: (id += 1), op: "replay", name, trace });
  }
  requests.push({ id: (id += 1), op: "session", name: "pool-limited-ops", steps: [["probe-region", {}], ["probe-pool", {}], ["bypass", {}], ["wait", { ticks: 2 }], ["rollback", {}], ["wait", { ticks: 99 }], ["compare-revision", {}], ["rollback", {}], ["wait", { ticks: 4 }]] });
  const fixtureBytes = Object.fromEntries(FIXTURES.map((n) => [n, bytesOf(n)]));
  const browserResults = await page.evaluate(async ({ reqs, files }) => {
    const worker = new Worker("/engine-worker.js");
    const results: unknown[] = [];
    for (const r of reqs) {
      const bytes = new Uint8Array(files[r.name] ?? []);
      const response = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`worker gave no response to request ${String(r.id)} within 30 s`)), 30_000);
        worker.onmessage = (event: MessageEvent) => {
          clearTimeout(timer);
          resolve(event.data);
        };
        worker.onerror = (event: ErrorEvent) => {
          clearTimeout(timer);
          reject(new Error(`worker error: ${event.message} at ${event.filename}:${String(event.lineno)}`));
        };
        worker.onmessageerror = () => {
          clearTimeout(timer);
          reject(new Error("worker message could not be deserialized"));
        };
        worker.postMessage({ id: r.id, op: r.op, bytes, trace: r.trace, steps: r.steps });
      });
      results.push(response);
    }
    worker.terminate();
    return results;
  }, { reqs: requests, files: fixtureBytes });
  const nodeResults = requests.map((r) => handleRequest({ id: r.id, op: r.op, bytes: new Uint8Array(fixtureBytes[r.name] ?? []), ...(r.trace === undefined ? {} : { trace: r.trace }), ...(r.steps === undefined ? {} : { steps: r.steps as [string, never][] }) }));
  expect(browserResults).toHaveLength(nodeResults.length);
  for (let i = 0; i < nodeResults.length; i += 1) {
    expect(browserResults[i], `request ${String(i + 1)} ${requests[i]?.op ?? ""} ${requests[i]?.name ?? ""} ${requests[i]?.trace ?? ""}`).toEqual(JSON.parse(JSON.stringify(nodeResults[i])));
  }
  const admitted = nodeResults.filter((r) => r.ok && (r.result as { status?: string }).status === "admitted");
  expect(admitted).toHaveLength(2);
});
