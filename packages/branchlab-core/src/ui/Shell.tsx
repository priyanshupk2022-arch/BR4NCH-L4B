import type { ReactNode } from "react";
import { FontCredits } from "./credits.tsx";

export interface ShellProps {
  readonly buildId: string;
  readonly nav: ReactNode;
  readonly children: ReactNode;
  /** Edition line in the footer, e.g. "Edition 1 catalogue build". */
  readonly edition?: string;
  /** Optional band between the header and main, used by the QA shell's labelled fixture bar. */
  readonly banner?: ReactNode;
}

/** Global header (wordmark, seat navigation), one main region and a footer with build ID and font credits. */
export function Shell({ buildId, nav, children, edition = "Edition 1 catalogue build", banner }: ShellProps) {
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
          BranchLab
        </a>
        <nav aria-label="Seats and tools">{nav}</nav>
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
