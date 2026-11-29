/**
 * M4 visual fixtures (07 M4, AGENTS.md M4 exception). Each fixture is one immutable,
 * seat-filtered view projection typed against `@branchlab/core/ui` view contract, labelled as
 * a recorded projection and never a played run. Fixtures feed the QA shell only; production
 * and portable release editions never import this directory, and no engine calculation or
 * result reads it. `tests/unit/ui-fixtures.test.ts` re-derives the engine-backed values.
 */
import type { LauncherView, MakerView, OpsView, PostmortemView, SharedView, TalkView, VerificationView } from "@branchlab/core/ui";

export const FIXTURE_LABEL = "Visual fixture · recorded projection · not a played run";

export type ScreenId = "launcher" | "ops" | "talk" | "verify" | "postmortem" | "shared" | "maker";

interface FixtureBase {
  /** Stable fixture ID, also the `?fixture=` value in the QA shell. */
  readonly id: string;
  /** What this state shows, in walkthrough terms. */
  readonly title: string;
  /** Where the values come from. */
  readonly source: string;
  /** One polite summary for the status region after arriving here. */
  readonly announce: string;
  /** Recorded continuations: intent key → next fixture ID. */
  readonly next: Readonly<Record<string, string>>;
  /** Geometry stress fixture (06b §5); never a reference play outcome. */
  readonly stress: boolean;
}

export type Fixture =
  | (FixtureBase & { readonly screen: "launcher"; readonly view: LauncherView })
  | (FixtureBase & { readonly screen: "ops"; readonly view: OpsView })
  | (FixtureBase & { readonly screen: "talk"; readonly view: TalkView })
  | (FixtureBase & { readonly screen: "verify"; readonly view: VerificationView })
  | (FixtureBase & { readonly screen: "postmortem"; readonly view: PostmortemView })
  | (FixtureBase & { readonly screen: "shared"; readonly view: SharedView })
  | (FixtureBase & { readonly screen: "maker"; readonly view: MakerView });

/** Deep-freeze a fixture tree so screens cannot mutate recorded projections. */
export function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}
