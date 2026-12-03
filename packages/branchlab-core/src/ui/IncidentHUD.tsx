/**
 * Incident HUD (06b §4 "Incident HUD and logical clock"): the run strip with identity, playing
 * branch, held clock and local durability, followed by any persistent durability notice with its
 * free-standing Export replay action, and the projection status when the view is refreshing.
 * The clock never runs between inputs: there is no interval, countdown or animated colon.
 */
import type { ReactNode } from "react";
import { RunHeader, StateLabel } from "./primitives.tsx";
import type { RunHeaderView, Ticks } from "./view.ts";
import { clock } from "./format.ts";

export interface IncidentHUDProps {
  readonly header: RunHeaderView;
  readonly onExport: () => void;
  /** Persistent durability notice (session only, conflict, last intact, space) with its actions. */
  readonly notice?: ReactNode;
  /** Projection channel state: commits are held while a full projection is being fetched. */
  readonly feed?: "ready" | "refreshing" | "preparing";
  /** Preview of the next paid acquisition, e.g. the first entry probe and its interval. */
  readonly nextSample?: { readonly label: string; readonly from: Ticks; readonly to: Ticks } | null;
  /** Seat meters read from the projection (OpsArena: service health, recovery proof, horizon). */
  readonly meters?: ReactNode;
}

export function IncidentHUD({ header, onExport, notice, feed = "ready", nextSample = null, meters }: IncidentHUDProps) {
  const extra = (
    <>
      {nextSample === null || header.clock.mode !== "holding" ? null : (
        <p className="bl-meta bl-hud__next">
          {nextSample.label} · <span className="bl-num">{clock(nextSample.from)}</span> → <span className="bl-num">{clock(nextSample.to)}</span>
        </p>
      )}
      {feed === "ready" ? null : (
        <p className="bl-meta" data-feed={feed}>
          <StateLabel state="shell-loading" word={feed === "preparing" ? "Loading war room" : "Refreshing the seat view"}>
            · actions are held until the full projection arrives
          </StateLabel>
        </p>
      )}
    </>
  );
  return (
    <>
      <RunHeader header={header} onExport={onExport} extra={extra} {...(meters === undefined ? {} : { meters })} />
      {notice}
    </>
  );
}
