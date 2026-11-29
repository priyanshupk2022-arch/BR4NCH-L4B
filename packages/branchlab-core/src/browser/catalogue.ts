/**
 * Browser catalogue adapter. The root entry imports the build's virtual catalogue (raw file
 * text plus the build-time gate receipt) and hands it here. Every file is parsed and compiled
 * again in the page through the same stage-1 code, its content hash must equal the hash the
 * gate admitted, and connected pairs must still agree. Anything else is blocked from both
 * seats with a typed reason. Picker entries, seats and starts come from the documents alone.
 */
import { encodeUtf8 } from "../contracts/canonical.ts";
import type { Id, Seat } from "../contracts/scenario.ts";
import { compileCatalogue } from "../content/catalogue.ts";
import type { CatalogueEntry, CatalogueProblem } from "../content/catalogue.ts";
import { replayWitness } from "../engine/validateSolvability.ts";
import type { PassReceipt, TraceName, WitnessReplay } from "../engine/validateSolvability.ts";

export interface BuildStartReceipt {
  readonly id: Id;
  readonly checks: number;
  readonly events: number;
  readonly fuel: number;
  readonly witnesses: readonly { readonly name: TraceName; readonly outcome: string; readonly verifiedCause: boolean }[];
  readonly ablations: readonly { readonly policy: TraceName; readonly lost: boolean; readonly horizon: number }[];
  readonly worsening: string;
  readonly negativeControls: readonly string[];
}

/** Gate receipt issued at build time for the exact content hash (receipts live outside the file). */
export interface BuildReceipt {
  readonly contentHash: string;
  readonly gateVersion: string;
  /** Practitioner review from the release registry; admission alone never grants it. */
  readonly review: "reviewed" | "unreviewed";
  readonly starts: readonly BuildStartReceipt[];
}

/** Shape of `virtual:branchlab-catalogue`. */
export interface CatalogueModule {
  readonly files: readonly { readonly path: string; readonly text: string; readonly receipt: BuildReceipt }[];
  readonly problems: readonly CatalogueProblem[];
}

export interface CatalogueItem extends CatalogueEntry {
  readonly receipt: BuildReceipt;
  /** Exact UTF-8 text of the admitted file, for scenario and pack export. */
  readonly text: string;
}

/** Summarise one file's pass receipts. Review status comes from the release registry, never from admission. */
export function receiptOf(contentHash: string, receipts: readonly PassReceipt[], review: BuildReceipt["review"]): BuildReceipt {
  return {
    contentHash,
    gateVersion: receipts[0]?.gateVersion ?? "",
    review,
    starts: receipts.map((r) => ({
      id: r.startId,
      checks: r.checks,
      events: r.usage.events,
      fuel: r.usage.fuel,
      witnesses: r.witnesses.map((w) => ({ name: w.name, outcome: w.outcome, verifiedCause: w.verifiedCause })),
      ablations: r.ablations.map((a) => ({ policy: a.policy, lost: a.lost, horizon: a.horizon })),
      worsening: r.trap.worsening,
      negativeControls: r.negativeControls.map((n) => n.name),
    })),
  };
}

export interface Catalogue {
  readonly items: readonly CatalogueItem[];
  readonly problems: readonly CatalogueProblem[];
}

/** What one seat receives: its admitted cases, every blocked file, and the witness runner. */
export interface SeatCatalogue {
  readonly seat: Seat;
  readonly items: readonly CatalogueItem[];
  readonly problems: readonly CatalogueProblem[];
  readonly runWitness: (item: CatalogueItem, startId: Id, trace: TraceName) => WitnessReplay;
}

export function loadCatalogue(module: CatalogueModule): Catalogue {
  const stage1 = compileCatalogue(module.files.map((f) => ({ path: f.path, bytes: encodeUtf8(f.text) })));
  const problems: CatalogueProblem[] = [...module.problems, ...stage1.problems];
  const items: CatalogueItem[] = [];
  for (const entry of stage1.entries) {
    const file = module.files.find((f) => f.path === entry.path);
    if (file === undefined) continue;
    if (file.receipt.contentHash !== entry.contentHash) {
      problems.push({ path: entry.path, stage: "solvability", where: "receipt", reason: `content ${entry.contentHash} was not the content admitted by this build (${file.receipt.contentHash}); rebuild to re-run the gate`, contentHash: entry.contentHash });
      continue;
    }
    if (file.receipt.starts.length !== entry.starts.length) {
      problems.push({ path: entry.path, stage: "solvability", where: "receipt", reason: "the build receipt does not cover every declared start", contentHash: entry.contentHash });
      continue;
    }
    items.push({ ...entry, receipt: file.receipt, text: file.text });
  }
  return { items, problems };
}

export function seatCatalogue(catalogue: Catalogue, seat: Seat): SeatCatalogue {
  return {
    seat,
    items: catalogue.items.filter((item) => item.seat === seat),
    problems: catalogue.problems,
    runWitness: (item, startId, trace) => replayWitness(item.compiled, startId, trace),
  };
}
