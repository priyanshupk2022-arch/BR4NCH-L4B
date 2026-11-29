import { SeatFrame } from "@branchlab/core/ui";
import type { SeatProps } from "@branchlab/core/ui";

export function TalkTrackSeat({ headingRef, buildId }: SeatProps) {
  return (
    <SeatFrame title="TalkTrack" role="Crisis communications and stakeholder studio" headingRef={headingRef}>
      <p>
        This seat is a scaffold. The simulation engine and scenarios arrive in later milestones, so no stakeholder, message
        or result is shown.
      </p>
      <p>
        Build ID <code className="bl-mono">{buildId}</code>
      </p>
    </SeatFrame>
  );
}
