import type { SeatModule } from "@branchlab/core/ui";
import { OpsArenaSeat } from "./OpsArenaSeat.tsx";

export const opsarenaSeat: SeatModule = {
  id: "opsarena",
  title: "OpsArena",
  route: "#/seat/opsarena",
  Component: OpsArenaSeat,
};
