/**
 * Zero-edit scenario loader entry: pure parse → compile → admit. File and network I/O
 * stay in outer adapters (tools/qa, browser workers).
 */
export { parseScenarioBytes, parseFailure, MAX_SCENARIO_BYTES, MAX_SCENARIO_DEPTH } from "./parse.ts";
export type { Parsed, ParseFailure } from "./parse.ts";
export { compileScenario } from "./compile.ts";
export { admitScenario, compileBytes } from "./admit.ts";
export type { Admission } from "./admit.ts";
export { admitCatalogue, classifyPath, compileCatalogue, describeProblem, SCENARIO_DIR_NOTES, SCENARIO_PATH } from "./catalogue.ts";
export type { AdmittedCatalogue, AdmittedEntry, CatalogueEntry, CatalogueProblem, CatalogueSource, CatalogueStage, CompiledCatalogue, StartSummary } from "./catalogue.ts";
export { sameEdition } from "./compile.ts";
