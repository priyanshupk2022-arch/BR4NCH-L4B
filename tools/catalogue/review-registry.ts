/**
 * Release registry of practitioner reviews (05 §1: review status lives outside the file;
 * 07 M3: independent responder and communications-lead review before official Daily).
 *
 * A review binds to one exact admitted content hash. Admission proves solvability; it never
 * grants reviewed status. Until a signed review is recorded here every admitted case is
 * shown as unreviewed and may only back a clearly labelled local rehearsal Daily.
 * Entries are appended only from a completed review with its evidence location.
 */
export interface ReviewRecord {
  readonly contentHash: string;
  readonly role: "responder" | "communications-lead";
  readonly reviewer: string;
  readonly date: string;
  readonly evidence: string;
}

export const REVIEWS: readonly ReviewRecord[] = [];

export type ReviewStatus = "reviewed" | "unreviewed";

/** Reviewed only when both seat disciplines signed this exact content hash. */
export function reviewStatus(contentHash: string, reviews: readonly ReviewRecord[] = REVIEWS): ReviewStatus {
  const roles = new Set(reviews.filter((r) => r.contentHash === contentHash).map((r) => r.role));
  return roles.has("responder") && roles.has("communications-lead") ? "reviewed" : "unreviewed";
}
