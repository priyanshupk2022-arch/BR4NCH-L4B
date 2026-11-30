/**
 * Seat metadata for the root router and launcher, without the workspace component, so the entry
 * chunk can list and route the seat while the workspace loads on demand.
 */
import type { SeatMeta } from "@branchlab/core/ui";

export const talktrackSeatMeta: SeatMeta = {
  id: "talktrack",
  seat: "talk",
  title: "TalkTrack",
  route: "#/seat/talktrack",
  verb: "Update customers",
  sentence: "You’re responsible for customer updates. Say what the evidence supports and keep each promise.",
  workspace: true,
};
