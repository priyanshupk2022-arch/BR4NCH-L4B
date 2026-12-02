/**
 * V1 · the actual Edge-compatible verifier runtime (Deno) produces byte-identical JCS/SHA-256
 * digests at every decision and boundary to Node for both flagships, all starts and all traces.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { parityPayload } from "../parity-edge/compute.ts";
import { denoBin, root } from "./stack.ts";

test("Deno and Node agree byte for byte at every decision of every witness", () => {
  const files = ["checkout-meltdown", "customer-stakeholder-crisis"].map((n) => new Uint8Array(readFileSync(join(root, "scenarios", `${n}.scenario.json`))));
  const node = parityPayload(files);
  const deno = spawnSync(denoBin(), ["run", "--quiet", "--allow-read", "--config", join(root, "supabase", "functions", "deno.json"), join(root, "tests", "parity-edge", "deno-main.ts")], {
    encoding: "utf8", maxBuffer: 64 * 1024 * 1024, env: { ...process.env, DENO_DIR: process.env["DENO_DIR"] ?? join(root, "node_modules", ".cache", "deno") },
  });
  expect(deno.status, deno.stderr).toBe(0);
  const parsed = JSON.parse(node) as unknown[];
  expect(parsed.length).toBe(2 * 4 * 7);
  expect(deno.stdout.length).toBe(node.length);
  expect(deno.stdout).toBe(node);
}, 120_000);
