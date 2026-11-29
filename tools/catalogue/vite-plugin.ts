/**
 * Vite plugin: the typed virtual catalogue `virtual:branchlab-catalogue` (07 M3).
 *
 * On every dev load, build and CI build it enumerates `scenarios/` in path byte order, runs
 * each file through the same parse → compile → admit gate, and emits the raw UTF-8 text of
 * the admitted files together with their build-time gate receipt. Raw text (not a JSON
 * import) keeps the exact bytes the content hash covers. The module is regenerated as a
 * whole, so readers never see a half-updated catalogue.
 *
 * - `vite build`: any stray, invalid, conflicting or unproven file fails the build.
 * - `vite` (dev): add/change/remove under `scenarios/` regenerates the module and reloads the
 *   page without a restart; problems are carried in the module and shown by the seats.
 */
import { join, resolve, sep } from "node:path";
import type { Plugin } from "vite";
import { admitScenario } from "../../packages/branchlab-core/src/content/admit.ts";
import type { Admission } from "../../packages/branchlab-core/src/content/admit.ts";
import { compileCatalogue, describeProblem } from "../../packages/branchlab-core/src/content/catalogue.ts";
import type { CatalogueProblem } from "../../packages/branchlab-core/src/content/catalogue.ts";
import type { PassReceipt } from "../../packages/branchlab-core/src/engine/validateSolvability.ts";
import type { BuildReceipt, CatalogueModule } from "../../packages/branchlab-core/src/browser/catalogue.ts";
import { discoverScenarioSources } from "./discover.ts";
import { reviewStatus } from "./review-registry.ts";

export const VIRTUAL_ID = "virtual:branchlab-catalogue";
const RESOLVED_ID = `\0${VIRTUAL_ID}`;

export interface CatalogueOptions {
  /** Repository root. */
  readonly root: string;
  /** Launch directory; defaults to `<root>/scenarios`. Tests point this at a disposable copy. */
  readonly dir?: string | undefined;
}

function receiptOf(contentHash: string, receipts: readonly PassReceipt[]): BuildReceipt {
  return {
    contentHash,
    gateVersion: receipts[0]?.gateVersion ?? "",
    review: reviewStatus(contentHash),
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

/** Full-admission results by content hash; stage 1 and cross-file checks always rerun. */
const admissions = new Map<string, Admission>();

/** Build the module value from the directory as it is now. */
export function buildCatalogueModule(options: CatalogueOptions): CatalogueModule {
  const dir = options.dir ?? join(options.root, "scenarios");
  const found = discoverScenarioSources(options.root, dir);
  const stage1 = compileCatalogue(found.sources);
  const problems: CatalogueProblem[] = [...found.problems, ...stage1.problems];
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const files: CatalogueModule["files"][number][] = [];
  for (const e of stage1.entries) {
    const src = found.sources.find((s) => s.path === e.path);
    if (src === undefined) continue;
    const a = admissions.get(e.contentHash) ?? admitScenario(src.bytes);
    admissions.set(e.contentHash, a);
    if (a.status === "admitted") {
      const receipts = a.verdicts.filter((v): v is PassReceipt => v.status === "pass");
      files.push({ path: e.path, text: decoder.decode(src.bytes), receipt: receiptOf(e.contentHash, receipts) });
    } else if (a.status === "inconclusive") {
      problems.push({ path: e.path, stage: "budget", where: a.path, reason: a.reason, contentHash: a.contentHash });
    } else {
      problems.push({ path: e.path, stage: a.stage, where: a.path, reason: a.reason, contentHash: a.contentHash });
    }
  }
  return { files, problems };
}

export function branchlabCatalogue(options: CatalogueOptions): Plugin {
  const dir = resolve(options.dir ?? join(options.root, "scenarios"));
  let command: "build" | "serve" = "serve";
  return {
    name: "branchlab-catalogue",
    configResolved(config) {
      command = config.command;
    },
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : null;
    },
    load(id) {
      if (id !== RESOLVED_ID) return null;
      const value = buildCatalogueModule({ root: options.root, dir });
      if (command === "build" && value.problems.length > 0) {
        this.error(`scenario catalogue rejected ${String(value.problems.length)} file(s):\n${value.problems.map(describeProblem).join("\n")}`);
      }
      return `export default ${JSON.stringify(value)};\n`;
    },
    configureServer(server) {
      server.watcher.add(dir);
      const onChange = (file: string): void => {
        if (!resolve(file).startsWith(`${dir}${sep}`)) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (mod !== undefined) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.on("add", onChange);
      server.watcher.on("change", onChange);
      server.watcher.on("unlink", onChange);
    },
  };
}
