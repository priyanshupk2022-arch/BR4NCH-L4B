/**
 * The verifier's pinned edition (03 §5 step 2: "Load the reviewed, pinned instance from the
 * verifier deployment"). Built from the exact scenario bytes shipped with the deployment and a
 * manifest naming their content hashes and review state. Any mismatch fails closed.
 */
import { compileBytes } from "../content/admit.ts";
import type { CompiledScenario } from "../engine/model.ts";
import type { VerifierEdition } from "./attempt.ts";
import { editionDigest } from "./daily.ts";

export interface EditionManifest {
  readonly format: "branchlab-verifier-edition";
  readonly version: 1;
  /** Scenario files shipped with the verifier deployment, relative to the manifest. */
  readonly files: readonly string[];
  /** Content hashes of the two seat files, in any order. */
  readonly contentHashes: readonly string[];
  /** True only when both files carry recorded practitioner review (or an isolated test cohort says so). */
  readonly reviewed: boolean;
  /** Human label: "official" or "isolated test cohort". */
  readonly label: string;
}

export class EditionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EditionError";
  }
}

function ascii(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function verifierEdition(files: readonly Uint8Array[], manifest: EditionManifest): VerifierEdition {
  const compiled: CompiledScenario[] = [];
  for (const [i, bytes] of files.entries()) {
    const r = compileBytes(bytes);
    if (!r.ok) throw new EditionError(`edition file ${String(i)} does not compile: ${r.path} ${r.reason}`);
    compiled.push(r.compiled);
  }
  const hashes = compiled.map((c) => c.contentHash).sort(ascii);
  const pinned = [...manifest.contentHashes].sort(ascii);
  if (hashes.length !== pinned.length || hashes.some((h, i) => h !== pinned[i])) throw new EditionError("edition files do not match the pinned content hashes");
  const ops = compiled.filter((c) => c.doc.seat === "ops");
  const talk = compiled.filter((c) => c.doc.seat === "talk");
  const o = ops[0];
  const t = talk[0];
  if (ops.length !== 1 || talk.length !== 1 || o === undefined || t === undefined) throw new EditionError("an edition pairs exactly one file per seat");
  if (o.doc.incidentId !== t.doc.incidentId || o.pairHash !== t.pairHash) throw new EditionError("the two seat files are not one connected incident");
  const starts = o.doc.variation.starts.map((s) => ({ id: s.id, seed: s.seed })).sort((a, b) => ascii(a.id, b.id));
  const side = (c: CompiledScenario) => ({ contentHash: c.contentHash, generatorVersion: c.doc.generatorVersion, rubricVersion: c.doc.rubricVersion });
  return { incidentId: o.doc.incidentId, editionDigest: editionDigest(o.doc.incidentId, starts, side(o), side(t)), starts, ops: o, talk: t, reviewed: manifest.reviewed };
}
