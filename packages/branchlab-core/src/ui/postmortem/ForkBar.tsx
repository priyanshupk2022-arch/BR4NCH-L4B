/**
 * The playing identity right after a fork in S5 (06a S5 "Response and diff", 06b "Fork latency").
 * It renders from the new branch's indexed head alone, before the debrief is re-assessed, and
 * moves focus to the branch's first lawful input: wait (which also resumes a compulsory operation
 * with its remaining time) or, when time cannot advance, the seat itself. The full seat workspace,
 * graph drawing and re-assessment follow without blocking this control.
 */
import { useLayoutEffect, useRef } from "react";
import { clock } from "../format.ts";
import { StateLabel } from "../primitives.tsx";

export interface ForkBarView {
  readonly branchId: string;
  readonly name: string;
  readonly from: string;
  readonly tick: number;
  readonly seatTitle: string;
  readonly continueHref: string;
  /** "Wait 30s · +30s", or "Resume · finishes [operation]" while a compulsory operation is busy. */
  readonly input: { readonly label: string; readonly available: boolean; readonly reason: string | null };
}

export interface ForkBarProps {
  readonly view: ForkBarView;
  readonly onInput: () => void;
  /** Open the seat on this branch with focus on its first usable control (plain link without it). */
  readonly onContinue?: (href: string) => void;
}

export function ForkBar({ view, onInput, onContinue }: ForkBarProps) {
  const input = useRef<HTMLButtonElement>(null);
  const seat = useRef<HTMLAnchorElement>(null);
  const focused = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (focused.current === view.branchId) return;
    focused.current = view.branchId;
    // preventScroll keeps the reader's position during a fork. The bar sits above the debrief, so a fork from lower down leaves it off screen until the reader scrolls up.
    (view.input.available ? input.current : seat.current)?.focus({ preventScroll: true });
  }, [view.branchId, view.input.available]);
  return (
    <section className="pm-forkbar" aria-label={`Playing ${view.name}`}>
      <p className="pm-forkbar__who">
        <StateLabel state="branch-ready-to-play" word={`Playing ${view.name}`}>
          · {view.from} · {clock(view.tick)}
        </StateLabel>
      </p>
      <div className="pm-forkbar__actions">
        <button type="button" ref={input} className="bl-button" disabled={!view.input.available} onClick={onInput} aria-describedby={view.input.reason === null ? undefined : `${view.branchId}-reason`}>
          {view.input.label}
        </button>
        <a
          ref={seat}
          className="bl-button bl-button--quiet"
          href={view.continueHref}
          onClick={(event) => {
            if (onContinue === undefined) return;
            event.preventDefault();
            onContinue(view.continueHref);
          }}
        >
          Continue {view.name} in {view.seatTitle}
        </a>
      </div>
      {view.input.reason === null ? null : (
        <p className="bl-reason" id={`${view.branchId}-reason`}>
          {view.input.reason}
        </p>
      )}
    </section>
  );
}
