/**
 * Zero-edit scenario catalogue (03 §3, 05 §1 "One contributor, one PR"). Pure: callers supply
 * `{path, bytes}` pairs found by an outer adapter (Node discovery, the Vite plugin, a test).
 * Every source goes through the same parse → compile → admit path. Discovery order is the
 * byte order of the path; the catalogue derives the picker entry, seat and start list from
 * the admitted document alone, so adding a file needs no index, route, renderer or rubric edit.
 */
import { encodeUtf8 } from "../contracts/canonical.ts";
import type { Id, Seat } from "../contracts/scenario.ts";
import type { BudgetLimits } from "../engine/budget.ts";
import { DEFAULT_LIMITS } from "../engine/budget.ts";
import type { CompiledScenario } from "../engine/model.ts";
import type { PassReceipt } from "../engine/validateSolvability.ts";
import { admitScenario, compileBytes } from "./admit.ts";

/** The only admissible location and name: `scenarios/<slug>.scenario.json`. */
export const SCENARIO_PATH = /^scenarios\/([a-z][a-z0-9-]{0,63})\.scenario\.json$/;
/** Non-scenario files that may live in the launch directory. Anything else is a stray. */
export const SCENARIO_DIR_NOTES: readonly string[] = ["scenarios/.gitkeep", "scenarios/README.md"];

export interface CatalogueSource {
  readonly path: string;
  readonly bytes: Uint8Array;
}

export type CatalogueStage = "path" | "bytes" | "schema" | "compile" | "conflict" | "pair" | "solvability" | "budget";

export interface CatalogueProblem {
  readonly path: string;
  readonly stage: CatalogueStage;
  /** JSON path, `<start>:<trace>` or the conflicting path, as reported by the owning stage. */
  readonly where: string;
  readonly reason: string;
  readonly contentHash: string | null;
}

export interface StartSummary {
  readonly id: Id;
  readonly seed: string;
  readonly family: Id;
  readonly billing: Id;
}

/** One discovered file that passed stage 1 (bounded parse, type check and compile). */
export interface CatalogueEntry {
  readonly path: string;
  readonly slug: string;
  readonly scenarioId: Id;
  readonly scenarioVersion: string;
  readonly incidentId: Id;
  readonly seat: Seat;
  readonly objective: string;
  readonly author: string;
  readonly contentHash: string;
  readonly commonHash: string;
  readonly pairHash: string;
  readonly starts: readonly StartSummary[];
  readonly compiled: CompiledScenario;
}

export interface CompiledCatalogue {
  readonly entries: readonly CatalogueEntry[];
  readonly problems: readonly CatalogueProblem[];
}

export interface AdmittedEntry extends CatalogueEntry {
  readonly receipts: readonly PassReceipt[];
}

export interface AdmittedCatalogue {
  readonly entries: readonly AdmittedEntry[];
  readonly problems: readonly CatalogueProblem[];
}

/** Unsigned byte order of the UTF-8 path (locale-free). */
function pathOrder(a: { path: string }, b: { path: string }): number {
  const x = encodeUtf8(a.path);
  const y = encodeUtf8(b.path);
  const n = Math.min(x.length, y.length);
  for (let i = 0; i < n; i += 1) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return d;
  }
  return x.length - y.length;
}

/** Classify a repository-relative path inside the launch directory. */
export function classifyPath(path: string): "scenario" | "note" | "stray" {
  if (SCENARIO_PATH.test(path)) return "scenario";
  return SCENARIO_DIR_NOTES.includes(path) ? "note" : "stray";
}

function problem(path: string, stage: CatalogueStage, where: string, reason: string, contentHash: string | null = null): CatalogueProblem {
  return { path, stage, where, reason, contentHash };
}

/**
 * Stage 1 for a whole directory: names, bounded parse, compile, identity conflicts and
 * connected-pair digests. Sources are processed in path byte order.
 */
export function compileCatalogue(sources: readonly CatalogueSource[]): CompiledCatalogue {
  const problems: CatalogueProblem[] = [];
  const entries: CatalogueEntry[] = [];
  const sorted = [...sources].sort(pathOrder);
  for (let i = 0; i < sorted.length; i += 1) {
    const src = sorted[i];
    if (src === undefined) continue;
    if (i > 0 && sorted[i - 1]?.path === src.path) {
      problems.push(problem(src.path, "conflict", "path", "the same path was supplied twice"));
      continue;
    }
    const kind = classifyPath(src.path);
    if (kind === "note") continue;
    if (kind === "stray") {
      problems.push(problem(src.path, "path", "name", "only scenarios/<slug>.scenario.json files are discovered; rename the file or move it out of scenarios/"));
      continue;
    }
    const slug = SCENARIO_PATH.exec(src.path)?.[1] ?? "";
    const compiled = compileBytes(src.bytes);
    if (!compiled.ok) {
      problems.push(problem(src.path, compiled.stage, compiled.path, compiled.reason, compiled.contentHash));
      continue;
    }
    const c = compiled.compiled;
    if (c.doc.scenarioId !== slug) {
      problems.push(problem(src.path, "path", "$.scenarioId", `file slug "${slug}" must equal scenarioId "${c.doc.scenarioId}"`, c.contentHash));
      continue;
    }
    entries.push({
      path: src.path, slug, scenarioId: c.doc.scenarioId, scenarioVersion: c.doc.scenarioVersion, incidentId: c.doc.incidentId,
      seat: c.doc.seat, objective: c.doc.objective, author: c.doc.author, contentHash: c.contentHash, commonHash: c.commonHash,
      pairHash: c.pairHash, compiled: c,
      starts: c.doc.variation.starts.map((s) => ({ id: s.id, seed: s.seed, family: s.family, billing: s.billing })),
    });
  }
  // Identity conflicts: one file per scenarioId; a connected incident pairs distinct seats on identical common/variation.
  const kept: CatalogueEntry[] = [];
  for (const e of entries) {
    const clash = kept.find((k) => k.scenarioId === e.scenarioId);
    if (clash !== undefined) {
      problems.push(problem(e.path, "conflict", clash.path, `scenarioId "${e.scenarioId}" revision "${e.scenarioVersion}" conflicts with revision "${clash.scenarioVersion}" in ${clash.path}`, e.contentHash));
      continue;
    }
    const partner = kept.find((k) => k.incidentId === e.incidentId);
    if (partner !== undefined) {
      if (partner.seat === e.seat) {
        problems.push(problem(e.path, "conflict", partner.path, `incident "${e.incidentId}" already has a ${e.seat} seat in ${partner.path}`, e.contentHash));
        continue;
      }
      if (partner.commonHash !== e.commonHash || partner.pairHash !== e.pairHash) {
        problems.push(problem(e.path, "pair", partner.path, `connected pair "${e.incidentId}" must share byte-identical common and variation (common ${e.commonHash} vs ${partner.commonHash})`, e.contentHash));
        continue;
      }
    }
    kept.push(e);
  }
  return { entries: kept, problems };
}

/**
 * Full admission (stages 1–6) for every discovered file. Only `admitted` files become
 * entries; a rejected or inconclusive file is a problem and never reaches either seat.
 */
export function admitCatalogue(sources: readonly CatalogueSource[], limits: BudgetLimits = DEFAULT_LIMITS): AdmittedCatalogue {
  const stage1 = compileCatalogue(sources);
  const problems: CatalogueProblem[] = [...stage1.problems];
  const entries: AdmittedEntry[] = [];
  const bytesOf = new Map(sources.map((s) => [s.path, s.bytes]));
  for (const e of stage1.entries) {
    const bytes = bytesOf.get(e.path);
    if (bytes === undefined) continue;
    const a = admitScenario(bytes, limits);
    if (a.status === "admitted") {
      entries.push({ ...e, receipts: a.verdicts.filter((v): v is PassReceipt => v.status === "pass") });
    } else if (a.status === "inconclusive") {
      problems.push(problem(e.path, "budget", a.path, a.reason, a.contentHash));
    } else {
      problems.push(problem(e.path, a.stage, a.path, a.reason, a.contentHash));
    }
  }
  return { entries, problems };
}

/** One-line, actionable form used by CLI, build errors and the picker. */
export function describeProblem(p: CatalogueProblem): string {
  return `${p.path}: ${p.stage} at ${p.where}: ${p.reason}`;
}
