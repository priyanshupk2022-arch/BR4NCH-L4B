import type { SeatModule } from "@branchlab/core/ui";
import { OpsArenaSeat } from "./OpsArenaSeat.tsx";

export const opsarenaSeat: SeatModule = {
  id: "opsarena",
  seat: "ops",
  title: "OpsArena",
  route: "#/seat/opsarena",
  Component: OpsArenaSeat,
};

export { OpsArenaScreen } from "./screens/OpsArena.tsx";
export type { OpsArenaScreenProps, OpsIntent } from "./screens/OpsArena.tsx";
