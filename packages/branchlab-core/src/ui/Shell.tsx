import type { ReactNode } from "react";

export interface ShellProps {
  readonly buildId: string;
  readonly nav: ReactNode;
  readonly children: ReactNode;
}

export function Shell({ buildId, nav, children }: ShellProps) {
  return (
    <div className="bl-shell">
      <a className="bl-skip" href="#main">
        Skip to current task
      </a>
      <header className="bl-header">
        <span className="bl-brand">BranchLab</span>
        <nav aria-label="Seats and tools">{nav}</nav>
      </header>
      <main id="main" className="bl-main">
        {children}
      </main>
      <footer className="bl-footer">
        <span>Edition 1 catalogue build</span>{" "}
        <span>
          Build ID <code className="bl-mono">{buildId}</code>
        </span>
      </footer>
    </div>
  );
}
