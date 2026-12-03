/**
 * Per-capability optional-service state machine (03 §4 "Optional service state machine", 06a §6).
 * Each capability (share, benchmark, verify) owns one breaker: its own pending attempt, a
 * 4-second end-to-end deadline, a circuit that opens for 60 s on the first transport failure and
 * doubles to at most 10 min, Retry-After (at least 60 s) for limits, and one manual half-open
 * probe after a cooldown. The breaker has no timers: nothing is ever retried, republished or
 * resubmitted automatically, including on reconnect.
 */
import { CIRCUIT_FIRST_MS, CIRCUIT_MAX_MS, LIMIT_MIN_COOLDOWN_MS, SERVICE_DEADLINE_MS } from "../cloud/limits.ts";

export type Capability = "share" | "benchmark" | "verify";

export type ServiceView =
  | { readonly kind: "unconfigured" }
  | { readonly kind: "ready" }
  | { readonly kind: "pending"; readonly attempt: number; readonly deadline: number }
  | { readonly kind: "unavailable"; readonly until: number; readonly paused: boolean }
  | { readonly kind: "limited"; readonly until: number }
  /** Cooldown over: one manual request may probe the service. */
  | { readonly kind: "probe"; readonly limited: boolean };

/** What a capability call resolved to. `content` errors (missing, expired, conflict…) never trip the circuit. */
export type ServiceOutcome<T> =
  | { readonly kind: "ok"; readonly value: T }
  | { readonly kind: "content"; readonly status: number; readonly code: string; readonly message: string }
  | { readonly kind: "unavailable"; readonly paused: boolean; readonly message: string }
  | { readonly kind: "limited"; readonly until: number; readonly message: string }
  | { readonly kind: "unconfigured" }
  | { readonly kind: "refused"; readonly view: ServiceView }
  | { readonly kind: "abandoned" };

export interface Exchange {
  readonly status: number;
  readonly body: unknown;
  readonly retryAfter: string | null;
}

export class ServiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ServiceError";
  }
}

const NAMES: Readonly<Record<Capability, string>> = { share: "Share service", benchmark: "Community comparison", verify: "Community comparison" };

export function unavailableLabel(capability: Capability, paused: boolean): string {
  return paused ? `${NAMES[capability]} paused` : `${NAMES[capability]} unavailable`;
}

export class CapabilityBreaker {
  private view: ServiceView;
  private failures = 0;
  private attempt = 0;
  private current: { readonly id: number; readonly controller: AbortController } | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(readonly capability: Capability, readonly configured: boolean, private readonly now: () => number, private readonly deadlineMs = SERVICE_DEADLINE_MS) {
    this.view = configured ? { kind: "ready" } : { kind: "unconfigured" };
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private set(view: ServiceView): void {
    this.view = view;
    for (const l of this.listeners) l();
  }

  /** Current state, with an elapsed cooldown shown as a manual probe opportunity. */
  state(): ServiceView {
    const v = this.view;
    if ((v.kind === "unavailable" || v.kind === "limited") && this.now() >= v.until) return { kind: "probe", limited: v.kind === "limited" };
    if (v.kind === "pending" && this.now() >= v.deadline) return { kind: "unavailable", until: this.now(), paused: false };
    return v;
  }

  /** Abandon the pending attempt; its late response is ignored. */
  abandon(): void {
    const c = this.current;
    if (c === null) return;
    this.current = null;
    c.controller.abort(new ServiceError("abandoned"));
    this.set(this.failures > 0 ? { kind: "probe", limited: false } : { kind: "ready" });
  }

  /**
   * Run one request. `manual` marks an explicit user action: only a manual request may probe
   * after a cooldown. `exchange` receives the abort signal for the whole round trip.
   */
  async run<T>(manual: boolean, exchange: (signal: AbortSignal) => Promise<Exchange>, accept: (body: unknown) => T): Promise<ServiceOutcome<T>> {
    if (!this.configured) return { kind: "unconfigured" };
    const before = this.state();
    if (before.kind === "unavailable" || before.kind === "limited" || before.kind === "pending") return { kind: "refused", view: before };
    if (before.kind === "probe" && !manual) return { kind: "refused", view: before };
    this.attempt += 1;
    const id = this.attempt;
    const controller = new AbortController();
    this.current = { id, controller };
    const deadline = this.now() + this.deadlineMs;
    this.set({ kind: "pending", attempt: id, deadline });
    const timer = setTimeout(() => controller.abort(new ServiceError("deadline")), this.deadlineMs);
    let result: Exchange | null = null;
    let transport = false;
    try {
      result = await exchange(controller.signal);
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      transport = true;
    } finally {
      clearTimeout(timer);
    }
    if (this.current?.id !== id) return { kind: "abandoned" };
    this.current = null;
    // A response that arrives after the absolute deadline (for example after the tab resumed) counts as no response.
    if (result !== null && this.now() > deadline) {
      result = null;
      transport = true;
    }
    if (transport || result === null) return this.trip(false, `${unavailableLabel(this.capability, false)}`);
    const body = result.body;
    const code = typeof body === "object" && body !== null && "error" in body && typeof body.error === "object" && body.error !== null && "code" in body.error && typeof body.error.code === "string" ? body.error.code : null;
    const msg = typeof body === "object" && body !== null && "error" in body && typeof body.error === "object" && body.error !== null && "message" in body.error && typeof body.error.message === "string" ? body.error.message : "";
    if (result.status === 429) {
      const seconds = result.retryAfter !== null && /^[0-9]{1,6}$/.test(result.retryAfter) ? Number(result.retryAfter) * 1000 : 0;
      const until = this.now() + Math.max(LIMIT_MIN_COOLDOWN_MS, seconds);
      this.set({ kind: "limited", until });
      return { kind: "limited", until, message: "Limit reached" };
    }
    if (result.status >= 500 || code === "paused") return this.trip(code === "paused", unavailableLabel(this.capability, code === "paused"));
    if (result.status >= 400) {
      this.closeCircuit();
      return { kind: "content", status: result.status, code: code ?? "error", message: msg };
    }
    try {
      const value = accept(body);
      this.closeCircuit();
      return { kind: "ok", value };
    } catch (error) {
      if (!(error instanceof ServiceError)) throw error;
      return this.trip(false, `${unavailableLabel(this.capability, false)}: ${error.message}`);
    }
  }

  private closeCircuit(): void {
    this.failures = 0;
    this.set({ kind: "ready" });
  }

  private trip<T>(paused: boolean, message: string): ServiceOutcome<T> {
    const cooldown = Math.min(CIRCUIT_MAX_MS, CIRCUIT_FIRST_MS * 2 ** this.failures);
    this.failures += 1;
    this.set({ kind: "unavailable", until: this.now() + cooldown, paused });
    return { kind: "unavailable", paused, message };
  }
}
