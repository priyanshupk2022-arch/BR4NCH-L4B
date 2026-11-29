import type { ComponentType, Ref } from "react";
import type { SeatCatalogue } from "../browser/catalogue.ts";
import type { Seat } from "../contracts/scenario.ts";

export interface SeatProps {
  readonly headingRef: Ref<HTMLHeadingElement>;
  readonly buildId: string;
  /** Admitted cases for this seat, discovered from `scenarios/*.scenario.json`, plus blocked files. */
  readonly catalogue: SeatCatalogue;
}

/** Contract each seat app exports for the root hash router. */
export interface SeatModule {
  readonly id: "opsarena" | "talktrack";
  /** Scenario seat whose admitted files this app plays. */
  readonly seat: Seat;
  readonly title: string;
  readonly route: string;
  readonly Component: ComponentType<SeatProps>;
}
