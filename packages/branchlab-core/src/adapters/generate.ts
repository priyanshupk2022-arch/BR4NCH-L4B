/**
 * Replaceable generation port (03 §7 "Port", AC-37/41). The Maker view asks the adapter chosen in
 * the composition root for one `generateDraft(topic, schemaRevision, model, signal)`. Replies are
 * typed: candidate data or a named failure. The admission gate lives outside every adapter, so a
 * capped stand-in or a future proxy never changes the seats, the file format, the engine or grading.
 */
export const SCHEMA_REVISION = "branchlab-scenario-format-1";
export const PROVIDER_TIMEOUT_MS = 20_000;
/** 03 §7: one strict scenario document, at most 256 KiB UTF-8. */
export const MAX_CANDIDATE_BYTES = 256 * 1024;

export interface Destination {
  readonly provider: string;
  readonly origin: string;
  readonly models: readonly string[];
  readonly allowance: string;
}

export type DraftReply =
  | { readonly kind: "candidate"; readonly bytes: Uint8Array }
  | { readonly kind: "invalid-request"; readonly message: string }
  | { readonly kind: "credential"; readonly message: string }
  | { readonly kind: "allowance"; readonly message: string }
  | { readonly kind: "unreachable"; readonly offline: boolean; readonly message: string }
  | { readonly kind: "timeout" }
  | { readonly kind: "cancelled" }
  | { readonly kind: "rejected-output"; readonly message: string };

export interface GenerationPort {
  readonly destination: Destination;
  /** True when the adapter holds what it needs to send (for the direct adapter: a key in memory). */
  ready(): boolean;
  generateDraft(topic: string, schemaRevision: string, model: string, signal: AbortSignal): Promise<DraftReply>;
}

/** Words for each failure (06a S7 "Error"), each followed by manual retry and built-in play. */
export function replyProblem(r: Exclude<DraftReply, { kind: "candidate" }>): string {
  switch (r.kind) {
    case "invalid-request": return `The provider rejected the request: ${r.message}`;
    case "credential": return "The provider denied this key (401/403). Enter an authorized key.";
    case "allowance": return "Allowance or rate limit reached (429). Try again when your provider allows it.";
    case "unreachable": return r.offline ? "You are offline. The provider was not contacted." : "Provider unreachable or browser access blocked.";
    case "timeout": return "The provider did not answer within 20 seconds. The request was ended.";
    case "cancelled": return "Generation cancelled. Nothing was kept from the provider.";
    case "rejected-output": return `The reply was discarded: ${r.message}`;
  }
}

/** The fixed instruction text sent with the fictional topic. No prior run, draft or note is attached. */
export function generationPrompt(topic: string, schemaRevision: string): string {
  return [
    `Write one fictional BranchLab incident scenario as a single JSON document in ${schemaRevision}.`,
    "Return only the JSON object: no prose, no code fences, no comments, no URLs, no HTML.",
    "Exactly 16 top-level members: formatVersion (1), scenarioId, scenarioVersion, incidentId, seat (\"ops\" or \"talk\"), engineCompatibility, generatorVersion, rubricVersion, author, license (\"MIT\"), licenseNotice, fictionalSourceNote, objective, common, variation, witnesses.",
    "IDs match [a-z][a-z0-9-]{0,63}. Numbers are JSON integers. Nullable fields are explicit null. Sets are sorted by ASCII ID.",
    "Use only the closed vocabulary of format 1; unknown keys, executable fields and external references are rejected.",
    "Variation uses mulberry32-1 with 1 to 16 seeds. Witnesses carry an inaction baseline, two materially different passing policies, a wrong turn with its repair, a stale-evidence control and a false-close control.",
    "Everything is fictional. Do not name real companies or people.",
    `Fictional topic: ${topic}`,
  ].join("\n");
}
