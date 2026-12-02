/**
 * V1 cross-runtime parity payload: for both flagships, every start and every witness trace,
 * the ordered prefix digests P0…Pn, every indexed boundary digest, S, G and the replay digest.
 * Pure: the same module runs in Node (Vitest) and Deno (the Edge verifier runtime).
 */
import { compileBytes } from "../../packages/branchlab-core/src/content/index.ts";
import type { Json } from "../../packages/branchlab-core/src/contracts/canonical.ts";
import { jcs } from "../../packages/branchlab-core/src/contracts/canonical.ts";
import { gradeDigest, replayDigest } from "../../packages/branchlab-core/src/contracts/replay.ts";
import { TRACE_NAMES, digestOf, evaluateRun, gradeJson, makeStart, replayRows } from "../../packages/branchlab-core/src/engine/index.ts";

export function parityPayload(files: readonly Uint8Array[]): string {
  const out: Json[] = [];
  for (const bytes of files) {
    const r = compileBytes(bytes);
    if (!r.ok) throw new Error(`${r.path}: ${r.reason}`);
    const c = r.compiled;
    for (const w of c.doc.witnesses) {
      const start = makeStart(c, { startId: w.start, seat: c.doc.seat });
      for (const name of TRACE_NAMES) {
        const rows = w[name].inputs.map((inp, i) => ({ index: i + 1, issueTick: inp.at, verb: inp.verb, args: inp.args as Json }));
        const res = replayRows(c, start, rows);
        const S = digestOf(res.state);
        const G = gradeDigest(gradeJson(evaluateRun(c, res.state)));
        const P = res.prefixes[res.prefixes.length - 1] ?? "";
        out.push([c.contentHash, w.start, name, [...res.prefixes], res.boundaries.map((b) => b.digest), S, G, replayDigest(P, [res.state.acceptedIndex, res.state.elapsed], S, G)]);
      }
    }
  }
  return jcs(out);
}
