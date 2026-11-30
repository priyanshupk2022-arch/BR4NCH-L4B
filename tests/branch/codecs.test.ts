/**
 * `npm run test:branch` · summary capsule v1 and moment envelopes (03 §6, 04 §8 transport).
 * Bounded decode, ≤ 1 KiB capsule, identity of a return, compact link limit, tamper detection.
 */
import { describe, expect, it } from "vitest";
import { jcsBytes, rootPrefix, makeStart } from "@branchlab/core/engine";
import {
  CapsuleError, MAX_CAPSULE_BYTES, MAX_LINK_BYTES, PortableError, capsuleBytes, decodeMoment, encodeMoment, makeCapsule, momentFromLink, momentIdentity, momentLink, readCapsule,
} from "@branchlab/core/local";
import type { Capsule } from "@branchlab/core/local";
import { flagship } from "../local/support.ts";
import { opsPair } from "./flagship.ts";

const DIGEST = "d".repeat(64);

function capsule(open = 1): Capsule {
  return makeCapsule({
    incident: "checkout-meltdown", scenarioId: "checkout-meltdown", scenarioVersion: "1", seat: "ops", seed: "0", edition: "abcdef012345", tick: 8, kind: "endpoint",
    decision: 7, outcome: "restored", time: 6, blast: { count: 0, unit: "persons", label: "East checkout buyers" }, cost: "500 offers without the feature", digest: DIGEST,
    target: "#/seat/opsarena",
  }, Array.from({ length: open }, (_, i) => ({ kind: "duty", what: `billing audit ${String(i)}`, owner: null, due: 12 })));
}

describe("summary capsule v1", () => {
  it("fits in 1 KiB canonical, keeps two open items by value and counts the rest", () => {
    const c = capsule(7);
    expect(c.open).toHaveLength(2);
    expect(c.more).toBe(5);
    expect(capsuleBytes(c).length).toBeLessThanOrEqual(MAX_CAPSULE_BYTES);
    expect(readCapsule(capsuleBytes(c))).toEqual(c);
  });

  it("rejects unknown members and over-long labels instead of trimming them", () => {
    const bytes = new TextEncoder().encode(JSON.stringify({ ...JSON.parse(new TextDecoder().decode(capsuleBytes(capsule()))), secret: "x" }));
    expect(() => readCapsule(bytes)).toThrow(CapsuleError);
    expect(() => makeCapsule({ ...capsule(), incident: "x".repeat(97) }, [])).toThrow(CapsuleError);
  });
});

describe("moment envelopes", () => {
  const s = opsPair();
  const a = s.branches.get("a");
  const b = s.branches.get("b");
  if (a === undefined || b === undefined) throw new Error("missing");
  const start = makeStart(flagship("ops").compiled);
  const head = (x: typeof a) => ({ index: x.head.cursor[0], cursor: x.head.cursor, tick: x.head.tick, kind: "endpoint" as const, digest: x.head.digest });
  const fork = b.boundaries.find((x) => x.cursor[0] === 2 && x.cursor[1] === 1);
  if (fork === undefined) throw new Error("no fork boundary");

  it("round-trips an original and a return; the return identity is (root, ancestor, continuation)", () => {
    const original = decodeMoment(encodeMoment({ kind: "original", rootId: "root", branchId: "a", start, boundary: head(a), rows: a.rows, ancestor: null, capsule: capsule() }));
    expect(original.p0).toBe(rootPrefix(start));
    expect(original.rows).toHaveLength(a.rows.length);
    expect(original.prefixes).toEqual(a.prefixes);
    const ancestor = { index: 2, cursor: fork.cursor, tick: fork.tick, digest: fork.digest };
    const ret = decodeMoment(encodeMoment({ kind: "return", rootId: "root", branchId: "b", start, boundary: head(b), rows: b.rows, ancestor, capsule: capsule() }));
    expect(ret.firstContinuation).toBe(3);
    expect(ret.identity).toBe(momentIdentity("return", "root", b.head.digest, fork.digest));
    expect(ret.identity).not.toBe(original.identity);
  });

  it("rejects a damaged chunk, a return without ancestor and trailing members", () => {
    const bytes = encodeMoment({ kind: "original", rootId: "root", branchId: "a", start, boundary: head(a), rows: a.rows, ancestor: null, capsule: capsule() });
    const doc = JSON.parse(new TextDecoder().decode(bytes)) as { data: { data: string }[]; extra?: number };
    const tampered = structuredClone(doc);
    const first = tampered.data[0];
    if (first === undefined) throw new Error("no chunk");
    first.data = `${first.data.slice(0, -4)}AAAA`;
    expect(() => decodeMoment(jcsBytes(JSON.parse(JSON.stringify(tampered))))).toThrow(PortableError);
    const extra = { ...doc, extra: 1 };
    expect(() => decodeMoment(jcsBytes(JSON.parse(JSON.stringify(extra))))).toThrow(PortableError);
    expect(() => encodeMoment({ kind: "return", rootId: "root", branchId: "b", start, boundary: head(b), rows: b.rows, ancestor: null, capsule: capsule() })).toThrow(PortableError);
  });

  it("makes a compact #/r/ link under 6,000 bytes and refuses a larger one", () => {
    const bytes = encodeMoment({ kind: "original", rootId: "root", branchId: "a", start, boundary: head(a), rows: a.rows, ancestor: null, capsule: capsule() });
    const link = momentLink(bytes, "https://example.github.io/BR4NCH-L4B/");
    if (!("href" in link)) throw new Error(`too large: ${String(link.tooLarge)}`);
    expect(link.bytes).toBeLessThanOrEqual(MAX_LINK_BYTES);
    expect(link.href.startsWith("#/r/")).toBe(true);
    expect(momentFromLink(link.href.slice(4))).toEqual(bytes);
    const big = momentLink(bytes, `https://example.github.io/${"x".repeat(MAX_LINK_BYTES)}/`);
    expect("tooLarge" in big).toBe(true);
  });
});
