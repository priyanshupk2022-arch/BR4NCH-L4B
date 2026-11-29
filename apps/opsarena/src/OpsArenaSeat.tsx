import { ScenarioPicker, SeatFrame } from "@branchlab/core/ui";
import type { SeatProps } from "@branchlab/core/ui";

export function OpsArenaSeat({ headingRef, buildId, catalogue }: SeatProps) {
  return (
    <SeatFrame title="OpsArena" role="Technical SRE incident war room" headingRef={headingRef}>
      <p>
        Every admitted responder case in this build is listed below. Choose a case, a start and a reference witness to
        replay it through the engine from zero. The interactive war room arrives in a later milestone.
      </p>
      <ScenarioPicker catalogue={catalogue} />
      <p>
        Build ID <code className="bl-mono">{buildId}</code>
      </p>
    </SeatFrame>
  );
}
