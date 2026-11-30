import type { SeatModule } from "@branchlab/core/ui";
import { OpsArenaSeat } from "./OpsArenaSeat.tsx";

export const opsarenaSeat: SeatModule = {
  id: "opsarena",
  seat: "ops",
  title: "OpsArena",
  route: "#/seat/opsarena",
  verb: "Restore checkout",
  sentence: "You’re the on-call responder. Find what limits East checkout and show two clean windows.",
  workspace: true,
  Component: OpsArenaSeat,
};

export { OpsArenaScreen } from "./screens/OpsArena.tsx";
export type { FinishIntent, OpsArenaScreenProps, OpsIntent } from "./screens/OpsArena.tsx";
