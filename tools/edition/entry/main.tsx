import "@branchlab/core/ui/tokens.css";
import "@branchlab/core/ui/fonts.css";
import "@branchlab/core/ui/base.css";
import { opsarenaSeat } from "@branchlab/opsarena";
import { talktrackSeat } from "@branchlab/talktrack";
import { loadCatalogue, seatCatalogue } from "@branchlab/core/catalogue";
import { SeatFrame, Shell } from "@branchlab/core/ui";
import type { SeatModule } from "@branchlab/core/ui";
import { StrictMode, useEffect, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";
import { createRoot } from "react-dom/client";
import scenarioModule from "virtual:branchlab-catalogue";
import { parseHash, titleFor } from "./routes.ts";
import type { Route } from "./routes.ts";

const buildId = __BRANCHLAB_BUILD_ID__;
const seats: readonly SeatModule[] = [opsarenaSeat, talktrackSeat];
/** Discovered from scenarios/*.scenario.json at build time and re-checked here; no per-file code. */
const catalogue = loadCatalogue(scenarioModule);

function Landing({ headingRef }: { readonly headingRef: Ref<HTMLHeadingElement> }) {
  return (
    <SeatFrame title="BranchLab" role="Edition 1 catalogue build" headingRef={headingRef}>
      <p>Choose a seat. Both run in this one page and in the downloadable offline file.</p>
      <ul className="bl-list">
        {seats.map((seat) => {
          const count = catalogue.items.filter((item) => item.seat === seat.seat).length;
          return (
            <li key={seat.id}>
              <a href={seat.route}>{seat.title}</a> · {count === 1 ? "1 admitted case" : `${String(count)} admitted cases`}
            </li>
          );
        })}
        <li>
          <a href="#/import">Import</a>
        </li>
      </ul>
    </SeatFrame>
  );
}

function ImportView({ headingRef, notice }: { readonly headingRef: Ref<HTMLHeadingElement>; readonly notice?: ReactNode }) {
  return (
    <SeatFrame title={notice === undefined ? "Import" : "Shared link unavailable"} role="Local import" headingRef={headingRef}>
      {notice}
      <p>Importing scenarios and runs arrives in a later milestone. Your local play is not affected.</p>
      <p>
        <a href="#/">Return to the seats</a>
      </p>
    </SeatFrame>
  );
}

function NotFound({ headingRef, hash }: { readonly headingRef: Ref<HTMLHeadingElement>; readonly hash: string }) {
  return (
    <SeatFrame title="Page not found" role="Unknown address" headingRef={headingRef}>
      <p>
        No page matches <code className="bl-mono">{hash}</code>.
      </p>
      <p>
        <a href="#/">Return to the seats</a>
      </p>
    </SeatFrame>
  );
}

function renderRoute(route: Route, headingRef: Ref<HTMLHeadingElement>): ReactNode {
  switch (route.kind) {
    case "landing":
      return <Landing headingRef={headingRef} />;
    case "seat": {
      const seat = seats.find((candidate) => candidate.id === route.seat);
      if (seat === undefined) return <NotFound headingRef={headingRef} hash={`#/seat/${route.seat}`} />;
      return <seat.Component headingRef={headingRef} buildId={buildId} catalogue={seatCatalogue(catalogue, seat.seat)} />;
    }
    case "import":
      return <ImportView headingRef={headingRef} />;
    case "shared":
      return (
        <ImportView
          headingRef={headingRef}
          notice={<p>This shared link cannot be opened here. Use local import instead.</p>}
        />
      );
    case "not-found":
      return <NotFound headingRef={headingRef} hash={route.hash} />;
  }
}

function App() {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  const headingRef = useRef<HTMLHeadingElement>(null);
  const navigated = useRef(false);

  useEffect(() => {
    const onHashChange = () => {
      navigated.current = true;
      setRoute(parseHash(window.location.hash));
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    document.title = `${titleFor(route)} · BranchLab`;
    if (navigated.current) headingRef.current?.focus();
  }, [route]);

  const nav = (
    <>
      <a href="#/" aria-current={route.kind === "landing" ? "page" : undefined}>
        Home
      </a>
      {seats.map((seat) => (
        <a key={seat.id} href={seat.route} aria-current={route.kind === "seat" && route.seat === seat.id ? "page" : undefined}>
          {seat.title}
        </a>
      ))}
      <a href="#/import" aria-current={route.kind === "import" ? "page" : undefined}>
        Import
      </a>
    </>
  );

  return (
    <Shell buildId={buildId} nav={nav}>
      {renderRoute(route, headingRef)}
    </Shell>
  );
}

const container = document.getElementById("root");
if (container === null) throw new Error("Missing #root element in index.html.");
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
