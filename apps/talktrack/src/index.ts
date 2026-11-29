import type { SeatModule } from "@branchlab/core/ui";
import { TalkTrackSeat } from "./TalkTrackSeat.tsx";

export const talktrackSeat: SeatModule = {
  id: "talktrack",
  seat: "talk",
  title: "TalkTrack",
  route: "#/seat/talktrack",
  Component: TalkTrackSeat,
};

export { TalkTrackScreen } from "./screens/TalkTrack.tsx";
export type { TalkIntent, TalkTrackScreenProps } from "./screens/TalkTrack.tsx";
