/**
 * `npm run test:packs`: the portable tree envelope v1 (03 §§4, 6; 04 §8). Round trip of a real
 * run tree with a fork, chunk deduplication, and rejection of every damage class the decoder
 * must catch before replay.
 */
import { deflateSync } from "fflate";
import { beforeAll, describe, expect, it } from "vitest";
import { jcsBytes, parseCanonicalJson, sha256Hex } from "@branchlab/core/engine";
import type { Json } from "@branchlab/core/engine";
import { CHUNK_ROWS, MemoryStore, PortableError, base64url, decodeTree, fromBase64url, inflateExactly } from "@branchlab/core/local";
import { verifyTree } from "@branchlab/core/session";
import { bundled, flagship, headOf, storeOn } from "./support.ts";

beforeAll(() => {
  bundled();
}, 180_000);

async function exported(waits: number, forkAt: number | null): Promise<{ bytes: Uint8Array; heads: string[] }> {
  const store = await storeOn(new MemoryStore());
  const item = flagship("ops");
  const entered = store.startRun({ item, startId: item.starts[0]?.id ?? "", mode: "standard", daily: null });
  expect(store.issue(entered.branchId, headOf(store, entered.branchId), "status-checkout", {}, "p-1").ok).toBe(true);
  for (let i = 0; i < waits; i += 1) expect(store.issue(entered.branchId, headOf(store, entered.branchId), "wait", { ticks: 1 }, `p-w${String(i)}`).ok).toBe(true);
  const heads = [headOf(store, entered.branchId)];
  if (forkAt !== null) {
    const fork = store.forkBefore(entered.branchId, headOf(store, entered.branchId), forkAt, "p-fork");
    if (!fork.ok) throw new Error(fork.message);
    expect(store.issue(fork.branchId, headOf(store, fork.branchId), "inspect-pressure", {}, "p-2").ok).toBe(true);
    heads.push(headOf(store, fork.branchId));
  }
  await store.settled();
  const file = await store.exportRun(entered.runId);
  if (file === null) throw new Error("no export");
  return { bytes: file.bytes, heads };
}

function edit(bytes: Uint8Array, change: (env: Record<string, unknown>) => void): Uint8Array {
  const env = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
  change(env);
  return new TextEncoder().encode(JSON.stringify(env));
}

function chunks(env: Record<string, unknown>): Record<string, unknown>[] {
  return env["chunks"] as Record<string, unknown>[];
}

function code(bytes: Uint8Array): string {
  try {
    decodeTree(bytes);
    return "accepted";
  } catch (error) {
    if (error instanceof PortableError) return error.code;
    throw error;
  }
}

describe("tree envelope round trip", () => {
  it("decodes, re-verifies by replay, and deduplicates the shared 32-row prefix", async () => {
    const { bytes, heads } = await exported(36, 35);
    const tree = decodeTree(bytes);
    expect(tree.branches).toHaveLength(2);
    expect(tree.branches.map((b) => b.boundary.digest).sort()).toEqual([...heads].sort());
    const env = JSON.parse(new TextDecoder().decode(bytes)) as { chunks: { first: number; count: number }[]; branches: { chunks: string[] }[] };
    expect(env.branches[0]?.chunks[0]).toBe(env.branches[1]?.chunks[0]);
    expect(env.chunks.filter((c) => c.first === 1)).toHaveLength(1);
    expect(env.chunks.every((c) => c.count <= CHUNK_ROWS)).toBe(true);
    const verified = verifyTree(flagship("ops"), tree);
    expect(verified.ok).toBe(true);
    expect(sha256Hex(jcsBytes(parseCanonicalJson(bytes, { maxBytes: 1 << 25, maxDepth: 32 })))).toBe(sha256Hex(bytes));
  });

  it("base64url is strict and inflation stops at the declared length", () => {
    const sample = new Uint8Array([0, 1, 2, 250, 251, 252, 253]);
    expect(fromBase64url(base64url(sample), "x")).toEqual(sample);
    expect(() => fromBase64url("ab=", "x")).toThrow(PortableError);
    expect(() => fromBase64url("abc+", "x")).toThrow(PortableError);
    expect(() => fromBase64url("AB", "x")).toThrow(/padding bits/);
    const big = new TextEncoder().encode("x".repeat(5000));
    const raw = deflateSync(big);
    expect(inflateExactly(raw, 5000, "c").length).toBe(5000);
    expect(() => inflateExactly(raw, 4000, "c")).toThrow(/beyond its declared/);
    expect(() => inflateExactly(raw, 6000, "c")).toThrow(/expands to 5000/);
    expect(() => inflateExactly(new Uint8Array([...raw, 7, 7]), 5000, "c")).toThrow(/follow the compressed stream/);
    expect(() => inflateExactly(raw.subarray(0, raw.length - 2), 5000, "c")).toThrow(PortableError);
  });
});

describe("damaged or unsupported files are rejected before replay", () => {
  it("names each failure", async () => {
    const { bytes } = await exported(2, null);
    expect(code(bytes)).toBe("accepted");
    expect(code(edit(bytes, (e) => (e["envelopeVersion"] = 2)))).toBe("unsupported");
    expect(code(edit(bytes, (e) => (e["kind"] = "branch")))).toBe("unsupported");
    expect(code(edit(bytes, (e) => (e["extra"] = true)))).toBe("malformed");
    expect(code(edit(bytes, (e) => ((e["start"] as Record<string, unknown>)["seed"] = "1")))).toBe("digest");
    expect(code(edit(bytes, (e) => (chunks(e)[0] = { ...chunks(e)[0], digest: "0".repeat(64) })))).toBe("sequence");
    expect(code(edit(bytes, (e) => (chunks(e)[0] = { ...chunks(e)[0], bytes: Number(chunks(e)[0]?.["bytes"]) + 1 })))).toBe("sequence");
    expect(code(edit(bytes, (e) => (chunks(e)[0] = { ...chunks(e)[0], first: 2 })))).toBe("sequence");
    expect(code(edit(bytes, (e) => (chunks(e)[0] = { ...chunks(e)[0], data: String(chunks(e)[0]?.["data"]).slice(0, -6) })))).not.toBe("accepted");
    expect(code(edit(bytes, (e) => chunks(e).push({ ...chunks(e)[0], digest: "1".repeat(64) })))).toBe("trailing");
    expect(code(edit(bytes, (e) => ((e["branches"] as Record<string, unknown>[])[0] = { ...(e["branches"] as Record<string, unknown>[])[0], boundary: { index: 9, cursor: [9, 0], tick: 9, kind: "endpoint", digest: "2".repeat(64) } })))).toBe("sequence");
    expect(code(new TextEncoder().encode(new TextDecoder().decode(bytes).slice(0, 200)))).toBe("malformed");
  });

  it("a row with altered arguments under a recomputed digest fails the prefix chain", async () => {
    const { bytes } = await exported(2, null);
    const tampered = edit(bytes, (e) => {
      const c = chunks(e)[0];
      if (c === undefined) throw new Error("fixture");
      const rows = [[1, 0, String((e["p0"] as string)), "status-checkout", {}], [2, 1, "0".repeat(64), "wait", { ticks: 1 }], [3, 2, "0".repeat(64), "wait", { ticks: 1 }]] as Json;
      const expanded = jcsBytes(rows);
      c["data"] = base64url(deflateSync(expanded));
      c["bytes"] = expanded.length;
      c["digest"] = sha256Hex(expanded);
      (e["branches"] as { chunks: string[] }[])[0] = { ...(e["branches"] as { chunks: string[] }[])[0], chunks: [sha256Hex(expanded)] } as never;
    });
    expect(code(tampered)).toBe("digest");
  });
});
