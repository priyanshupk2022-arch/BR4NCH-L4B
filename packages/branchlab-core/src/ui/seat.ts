import type { ComponentType, ReactNode, Ref } from "react";
import type { CatalogueItem, SeatCatalogue } from "../browser/catalogue.ts";
import type { Seat } from "../contracts/scenario.ts";

export interface SeatProps {
  readonly headingRef: Ref<HTMLHeadingElement>;
  readonly buildId: string;
  /** Admitted cases for this seat, discovered from `scenarios/*.scenario.json` or imported, plus blocked files. */
  readonly catalogue: SeatCatalogue;
  /** The live run desk for this seat, supplied by the root entry from the session store. */
  readonly desk?: ReactNode;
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
  readonly Component: ComponentType<SeatProps>;
}
