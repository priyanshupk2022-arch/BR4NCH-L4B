import { SeatFrame } from "@branchlab/core/ui";
import type { SeatProps } from "@branchlab/core/ui";

export function OpsArenaSeat({ headingRef, buildId }: SeatProps) {
  return (
    <SeatFrame title="OpsArena" role="Technical SRE incident war room" headingRef={headingRef}>
      <p>
        This seat is a scaffold. The simulation engine and scenarios arrive in later milestones, so no incident, metric or
        result is shown.
      </p>
      <p>
        Build ID <code className="bl-mono">{buildId}</code>
      </p>
    </SeatFrame>
  );
}
