import type { SeatModule } from "@branchlab/core/ui";
import { talktrackSeatMeta } from "./meta.ts";
import { TalkTrackSeat } from "./TalkTrackSeat.tsx";

export const talktrackSeat: SeatModule = { ...talktrackSeatMeta, Component: TalkTrackSeat };

export { TalkTrackScreen } from "./screens/TalkTrack.tsx";
export type { TalkIntent, TalkTrackScreenProps } from "./screens/TalkTrack.tsx";
export { talktrackSeatMeta } from "./meta.ts";
