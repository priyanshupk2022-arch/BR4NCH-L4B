/**
 * Bounded command-sequence generators for property tests. Many generated commands are
 * deliberately illegal at their boundary; the gateway must reject those with no effect.
 */
import type { Json } from "@branchlab/core/engine";
import type { Gen } from "./pbt.ts";
import type { Step } from "./fixtures.ts";

const CLAIMS = ["checkout-impaired", "checkout-restored", "cause-release"] as const;
const DIMENSIONS: Readonly<Record<(typeof CLAIMS)[number], string>> = { "checkout-impaired": "impact", "checkout-restored": "status", "cause-release": "cause" };
const CITES: readonly Json[] = [["latest", "handover-symptom"], ["latest", "checkout-certificate"], ["latest", "customer-report"]];
const CERTAINTY = ["confirmed", "reported", "suspected", "unknown"] as const;

function clause(g: Gen): Json {
  if (g.int(0, 4) === 0) return { dimension: "cause", scope: "shoppers", claim: null, certainty: "unknown", cites: [] };
  const claim = g.pick(CLAIMS);
  const cites = g.bool() ? [g.pick(CITES)] : [];
  return { dimension: DIMENSIONS[claim], scope: "shoppers", claim, certainty: g.pick(CERTAINTY.slice(0, 3)), cites };
}

export function dispatchArgs(g: Gen, tick: number): Json {
  const audiences = g.bool() ? ["customers"] : g.pick([["sales"], ["support"], ["customers", "sales"]]);
  const clauses = g.int(0, 2) === 0 ? [] : [clause(g)];
  const due = Math.min(16, tick + g.int(1, 6));
  const commitments: Json[] = [];
  if (g.bool()) commitments.push({ kind: "contact", recipient: audiences[0] ?? "customers", scope: "shoppers", due, claim: null, duty: g.bool() ? "customer-updates" : null });
  if (g.int(0, 3) === 0) commitments.push({ kind: "outcome", recipient: audiences[0] ?? "customers", scope: "shoppers", due, claim: "checkout-restored", duty: null });
  const replyTo: Json[] = g.int(0, 2) === 0 ? [["latestDuty", "customer-updates", "promise"]] : [];
  return {
    audiences, scope: "shoppers", clauses, owner: g.bool() ? "ops-lead" : null, nextAction: g.bool() ? "probe-region" : null,
    framing: g.pick(["neutral", "blameless", "neutral", "blame"]), commitments, replyTo, assignment: null, correction: null,
  };
}

const OPS_ACTIONS = ["probe-region", "probe-pool", "compare-revision", "bypass", "rollback", "scale-up"] as const;

/** Steps carry the tick they assume only for argument generation; the gateway decides legality. */
/** Generated steps; the gateway decides legality at each boundary. */
export function opsSteps(g: Gen, n: number): Step[] {
  const steps: Step[] = [];
  for (let i = 0; i < n; i += 1) {
    const roll = g.int(0, 9);
    if (roll < 3) {
      const ticks = g.int(1, 4);
      steps.push(["wait", { ticks }]);
    } else if (roll < 9) {
      steps.push([g.pick(OPS_ACTIONS), {}]);
    } else {
      steps.push(["diagnose", {
        path: "checkout-pool", trigger: g.bool() ? "trigger-release" : null, mechanism: g.pick(["mechanism-hold", "long-hold", "cpu-saturation"]),
        certainty: g.pick(CERTAINTY), cites: g.bool() ? [["latest", "release-diff"]] : [], nextCheck: g.bool() ? "compare-revision" : null,
      }]);
    }
  }
  return steps;
}

export function talkSteps(g: Gen, n: number): Step[] {
  const steps: Step[] = [];
  let tick = 0;
  for (let i = 0; i < n; i += 1) {
    const roll = g.int(0, 9);
    if (roll < 4) {
      const ticks = g.int(1, 3);
      steps.push(["wait", { ticks }]);
      tick += ticks;
    } else if (roll < 9) {
      steps.push(["send-update", dispatchArgs(g, tick)]);
    } else {
      steps.push(["assign-update", { duty: "customer-updates", to: "support-liaison", brief: dispatchArgs(g, tick) }]);
    }
  }
  return steps;
}
