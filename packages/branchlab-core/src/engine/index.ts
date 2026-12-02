/**
 * Pure headless engine entry. No React, DOM, storage, timers, network, locale or
 * ambient randomness. Host SHA, UTC dates and wall-clock budgets enter via adapters.
 */
export { CORE_IDENTITY } from "./identity.ts";
export type { CoreIdentity } from "./identity.ts";

export { initRun, makeStart, selectStart } from "./initRun.ts";
export type { StartOptions } from "./initRun.ts";
export { stepTick } from "./stepTick.ts";
export { applyInput, advanceTick, cutActiveWait } from "./transition.ts";
export type { PlayerInput, InputResult } from "./transition.ts";
export { openSession, submitCommand, findBoundary, headOf } from "./applyAction.ts";
export type { Branch, Session, Submitted } from "./applyAction.ts";
export { evaluateRun, gradeJson, resultField, windowVisible } from "./evaluateRun.ts";
export type { AxisResult, Grade, Label, Mark } from "./evaluateRun.ts";
export { forkFromNode } from "./forkFromNode.ts";
export type { ForkResult } from "./forkFromNode.ts";
export { replayWitness, validateSolvability, GATE_VERSION, TRACE_NAMES } from "./validateSolvability.ts";
export type { Failure, GateStage, Inconclusive, PassReceipt, SolvabilityVerdict, TraceName, WitnessReplay } from "./validateSolvability.ts";
export { projectSeat } from "./projectSeat.ts";
export { diffBranches, firstSignalChange, seatSignals } from "./diff.ts";
export type { BranchDiff, DiffInput, Divergence, Signal, SignalChange } from "./diff.ts";
export { replayRows, boundaryOf, digestOf, splitCut, withCut } from "./replay.ts";
export type { Boundary, ReplayResult } from "./replay.ts";

export { bp, ceilDiv, clip, floorDiv, formatBpPercent, formatHalfUp, formatTicks, mulFloorDiv, sat } from "./arith.ts";
export { drawRange, nextWord, parseSeed, seedRng, GENERATOR_ID } from "./prng.ts";
export type { RngState } from "./prng.ts";
export { intervalCounts, latencyMs, popcount } from "./flow.ts";
export type { FlowParams, IntervalCounts } from "./flow.ts";
export { DEFAULT_LIMITS, Meter, playMeter } from "./budget.ts";
export type { BudgetLimits } from "./budget.ts";
export { EngineFault } from "./fault.ts";
export type { FaultCode, FaultData } from "./fault.ts";
export { ENGINE_VERSION, GENERATOR_VERSION, PHASE, REACTIONS, RULES_ARTIFACT, RULES_DIGEST, RUBRIC_VERSION, TICK_MS } from "./rules.ts";
export { canonicalState } from "./state.ts";
export type { DatedEvent, FlowRow, Key, RunState } from "./state.ts";
export type { CompiledScenario } from "./model.ts";

export * from "../contracts/canonical.ts";
export * from "../contracts/replay.ts";
export * from "../contracts/command.ts";
export type * from "../contracts/projection.ts";
export type * from "../contracts/scenario.ts";
