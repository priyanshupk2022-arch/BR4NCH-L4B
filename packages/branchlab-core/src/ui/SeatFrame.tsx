import type { ReactNode, Ref } from "react";

export interface SeatFrameProps {
  readonly title: string;
  readonly role: string;
  readonly headingRef: Ref<HTMLHeadingElement>;
  readonly children: ReactNode;
}

export function SeatFrame({ title, role, headingRef, children }: SeatFrameProps) {
  return (
    <section className="bl-sheet" aria-labelledby="page-title">
      <p className="bl-meta">{role}</p>
      <h1 id="page-title" tabIndex={-1} ref={headingRef}>
        {title}
      </h1>
      {children}
    </section>
  );
}
