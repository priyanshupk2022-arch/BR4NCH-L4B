import { useEffect, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { FontCredits } from "./credits.tsx";
import { cueFor, playCue, setSoundEnabled, soundEnabled, soundSupported, subscribeSound } from "./sound.ts";

export interface ShellProps {
  readonly buildId: string;
  readonly nav: ReactNode;
  readonly children: ReactNode;
  /** Edition line in the footer, e.g. "Edition 1 catalogue build". */
  readonly edition?: string;
  /** Optional band between the header and main, used by the QA shell's labelled fixture bar. */
  readonly banner?: ReactNode;
}

/** Three branching timelines: the BranchLab mark beside the wordmark. Decorative. */
function BrandMark() {
  return (
    <svg className="bl-brand__logo" viewBox="0 0 28 28" aria-hidden="true" focusable="false">
      <path className="bl-brand__rail" d="M7 22V6M7 14C7 10 12 9 14 9H21M7 18C7 16 10 15 13 15H21" />
      <circle className="bl-brand__a" cx="7" cy="22" r="3.5" />
      <circle className="bl-brand__b" cx="21" cy="9" r="3.5" />
      <circle className="bl-brand__c" cx="21" cy="15" r="3.5" />
    </svg>
  );
}

/** Header pill that turns the synthesized micro-sounds on or off. Off by default; memory only. */
function SoundToggle() {
  const on = useSyncExternalStore(subscribeSound, soundEnabled, () => false);
  if (!soundSupported()) return null;
  return (
    <button
      type="button"
      className="bl-sound"
      aria-pressed={on}
      data-sfx="click"
      onClick={() => {
        setSoundEnabled(!on);
        if (!on) playCue("click");
      }}
    >
      <svg className="bl-sound__icon" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
        <path className="bl-mark__fill" d="M2 6.5h3L9.5 3v12L5 11.5H2Z" />
        <path className="bl-sound__wave" d="M12 6.5a3.5 3.5 0 0 1 0 5M14 4.5a6.5 6.5 0 0 1 0 9" />
        <path className="bl-sound__cross" d="M12 6.5l4 5M16 6.5l-4 5" />
      </svg>
      {on ? "Sound on" : "Sound off"}
    </button>
  );
}

/** Global header (wordmark, seat navigation, sound), one main region and a footer with build ID and font credits. */
export function Shell({ buildId, nav, children, edition = "Edition 1 catalogue build", banner }: ShellProps) {
  useEffect(() => {
    // One delegated listener: a click on a control plays its tagged cue when sound is on.
    const onClick = (event: MouseEvent) => {
      if (!soundEnabled()) return;
      const cue = cueFor(event.target);
      if (cue !== null && !(event.target instanceof Element && event.target.closest(".bl-sound") !== null)) playCue(cue);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return (
    <div className="bl-shell">
      <a
        className="bl-skip"
        href="#main"
        onClick={(event) => {
          // Hash routes own the fragment: move focus without navigating.
          const main = document.getElementById("main");
          if (main === null) return;
          event.preventDefault();
          main.focus();
        }}
      >
        Skip to current task
      </a>
      <header className="bl-header">
        <a className="bl-brand" href="#/">
          <BrandMark />
          BranchLab
        </a>
        <div className="bl-header__end">
          <nav aria-label="Seats and tools">{nav}</nav>
          <SoundToggle />
        </div>
      </header>
      {banner ?? <span hidden />}
      <main id="main" className="bl-main" tabIndex={-1}>
        {children}
      </main>
      <footer className="bl-footer">
        <span>{edition}</span>
        <span>
          Build ID <code className="bl-mono">{buildId}</code>
        </span>
        <span>MIT licensed code and scenarios</span>
        <FontCredits />
      </footer>
    </div>
  );
}
