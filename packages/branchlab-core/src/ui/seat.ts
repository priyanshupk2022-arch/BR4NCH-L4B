import type { ComponentType, ReactNode, Ref } from "react";
import type { CatalogueItem, SeatCatalogue } from "../browser/catalogue.ts";
import type { MirrorSnapshot } from "../browser/session/feed.ts";
import type { RunDeskView } from "../browser/session/views.ts";
import type { Json } from "../contracts/canonical.ts";
import type { Seat } from "../contracts/scenario.ts";
import type { RunDeskHandlers } from "./RunDesk.tsx";

/**
 * A live run for a seat that renders its own workspace (07 M6 war room). The seat reads the
 * revisioned projection mirror and issues every incident command through `issue`, which stamps
 * the head the mirror holds and a request ID (04 §11, one command gateway).
 */
export interface SeatRun {
  readonly desk: RunDeskView;
  readonly handlers: RunDeskHandlers;
  readonly item: CatalogueItem;
  readonly startId: string;
  readonly mirror: MirrorSnapshot;
  /** Issue one seat input against the mirrored head. Returns the request ID, or null while commits are held. */
  readonly issue: (verb: string, args: Json) => string | null;
  /** The store's latest announcement (durability, rejection, fork), id-stamped. */
  readonly announce: { readonly id: number; readonly text: string };
  /** Where focus belongs once the workspace is usable after a navigation; read once. */
  readonly takeFocus: () => "heading" | "task" | null;
}

export interface SeatProps {
  readonly headingRef: Ref<HTMLHeadingElement>;
  readonly buildId: string;
  /** Admitted cases for this seat, discovered from `scenarios/*.scenario.json` or imported, plus blocked files. */
  readonly catalogue: SeatCatalogue;
  /** The live run desk for this seat, supplied by the root entry from the session store. */
  readonly desk?: ReactNode;
  /** The live run itself, for seats that render a full workspace from the projection feed. */
  readonly run?: SeatRun;
  /** Records known exposure before a reference play (a solution) is shown. */
  readonly onReveal?: (item: CatalogueItem, startId: string) => Promise<void>;
}

/** Contract each seat app exports for the root hash router. */
export interface SeatModule {
  readonly id: "opsarena" | "talktrack";
  /** Scenario seat whose admitted files this app plays. */
  readonly seat: Seat;
  readonly title: string;
  readonly route: string;
  /** Launcher verb and one sentence describing the job (06a S1). */
  readonly verb: string;
  readonly sentence: string;
  /** True when a live run renders its own workspace and single status region from `run`. */
  readonly workspace?: boolean;
  readonly Component: ComponentType<SeatProps>;
}

/** Seat metadata without its workspace component (the router loads the component on demand). */
export type SeatMeta = Omit<SeatModule, "Component">;
