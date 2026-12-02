import type { SeatModule } from "@branchlab/core/ui";
import { opsarenaSeatMeta } from "./meta.ts";
import { OpsArenaSeat } from "./OpsArenaSeat.tsx";

export const opsarenaSeat: SeatModule = { ...opsarenaSeatMeta, Component: OpsArenaSeat };

export { OpsArenaScreen } from "./screens/OpsArena.tsx";
export type { FinishIntent, OpsArenaScreenProps, OpsIntent } from "./screens/OpsArena.tsx";
export { opsarenaSeatMeta } from "./meta.ts";
