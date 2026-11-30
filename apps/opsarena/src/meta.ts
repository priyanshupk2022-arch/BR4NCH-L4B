/**
 * Seat metadata for the root router and launcher, without the workspace component, so the entry
 * chunk can list and route the seat while the workspace loads on demand.
 */
import type { SeatMeta } from "@branchlab/core/ui";

export const opsarenaSeatMeta: SeatMeta = {
  id: "opsarena",
  seat: "ops",
  title: "OpsArena",
  route: "#/seat/opsarena",
  verb: "Restore checkout",
  sentence: "You’re the on-call responder. Find what limits East checkout and show two clean windows.",
  workspace: true,
};
