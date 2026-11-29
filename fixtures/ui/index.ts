/**
 * Registry of every M4 visual fixture. Imported only by the QA shell and tests.
 */
import { BREAK_UI_FIXTURES } from "./break-ui.ts";
import { OPS_FIXTURES } from "./ops.ts";
import { SCREEN_FIXTURES } from "./screens.ts";
import { TALK_FIXTURES } from "./talk.ts";
import { deepFreeze } from "./types.ts";
import type { Fixture, ScreenId } from "./types.ts";

export { FIXTURE_LABEL } from "./types.ts";
export type { Fixture, ScreenId } from "./types.ts";

export const FIXTURES: readonly Fixture[] = deepFreeze([...SCREEN_FIXTURES.filter((f) => f.screen === "launcher"), ...OPS_FIXTURES, ...TALK_FIXTURES, ...SCREEN_FIXTURES.filter((f) => f.screen !== "launcher"), ...BREAK_UI_FIXTURES]);

export function fixturesFor(screen: ScreenId): readonly Fixture[] {
  return FIXTURES.filter((f) => f.screen === screen);
}

export function fixtureById(id: string): Fixture | undefined {
  return FIXTURES.find((f) => f.id === id);
}
