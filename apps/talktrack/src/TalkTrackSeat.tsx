import { Disclosure, ScenarioPicker, SeatFrame } from "@branchlab/core/ui";
import type { SeatProps } from "@branchlab/core/ui";

export function TalkTrackSeat({ headingRef, buildId, catalogue, desk, onReveal }: SeatProps) {
  return (
    <SeatFrame title="TalkTrack" role="Crisis communications and stakeholder studio" headingRef={headingRef}>
      {desk}
      <Disclosure summary="Reference plays · reveals a solution" open={desk === undefined}>
        <p>
          Every admitted communications case in this build or imported on this device is listed here. Running a reference play
          replays an authored witness from zero through the engine. It shows a solution, so this device records the case
          and seed as seen before it is shown.
        </p>
        <ScenarioPicker catalogue={catalogue} {...(onReveal === undefined ? {} : { onReveal })} />
      </Disclosure>
      <p className="bl-meta">
        Build ID <code className="bl-mono">{buildId}</code>
      </p>
    </SeatFrame>
  );
}
