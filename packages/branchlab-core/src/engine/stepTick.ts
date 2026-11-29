/**
 * stepTick (04 §2): advance one authorized interval. Returns the new immutable state
 * and the ordered dated events emitted during the step.
 */
import type { Meter } from "./budget.ts";
import type { CompiledScenario } from "./model.ts";
import type { DatedEvent, RunState } from "./state.ts";
import { advanceTick } from "./transition.ts";

export function stepTick(c: CompiledScenario, state: RunState, meter?: Meter): { readonly state: RunState; readonly events: readonly DatedEvent[] } {
  const next = advanceTick(c, state, meter);
  return { state: next, events: next.events.slice(state.events.length) };
}
