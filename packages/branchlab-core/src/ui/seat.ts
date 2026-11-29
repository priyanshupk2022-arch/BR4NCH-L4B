import type { ComponentType, Ref } from "react";

export interface SeatProps {
  readonly headingRef: Ref<HTMLHeadingElement>;
  readonly buildId: string;
}

/** Contract each seat app exports for the root hash router. */
export interface SeatModule {
  readonly id: "opsarena" | "talktrack";
  readonly title: string;
  readonly route: string;
  readonly Component: ComponentType<SeatProps>;
}
