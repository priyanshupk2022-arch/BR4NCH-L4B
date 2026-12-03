/**
 * QA shell entry: renders all seven screens from labelled visual fixtures through the normal
 * components. Development and test only. Release graphs never include this file.
 */
import "@branchlab/core/ui/tokens.css";
import "@branchlab/core/ui/fonts.css";
import "@branchlab/core/ui/base.css";
import "@branchlab/core/ui/screens.css";
import "./qa.css";
import { OpsArenaScreen } from "@branchlab/opsarena";
import type { OpsIntent } from "@branchlab/opsarena";
import { TalkTrackScreen } from "@branchlab/talktrack";
import type { TalkIntent } from "@branchlab/talktrack";
import { Shell, liveHandleCount, resetShownMotion } from "@branchlab/core/ui";
import type { MakerView } from "@branchlab/core/ui";
import { Launcher, Maker, Postmortem, Shared, Verification } from "@branchlab/core/ui/screens";
import type { MakerIntent, PostmortemIntent, SharedIntent, VerificationIntent } from "@branchlab/core/ui/screens";
import { StrictMode, useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";
import { createRoot } from "react-dom/client";
import { FIXTURE_LABEL } from "../../../fixtures/ui/index.ts";
import { SCREEN_ROUTES, fixtureById, fixturesFor, parseQaHash, routeFor, titleForScreen, transition } from "./shell-fixtures.ts";
import type { Fixture, QaRoute } from "./shell-fixtures.ts";

declare global {
  interface Window {
    /** Test hook for the QA shell only: drive recorded fixtures without moving focus. */
    __branchlabQa?: {
      readonly select: (id: string) => void;
      readonly current: () => string;
      readonly liveHandles: () => number;
      readonly resetMotion: () => void;
    };
  }
}

const buildId = __BRANCHLAB_BUILD_ID__;

type AnyIntent = OpsIntent | TalkIntent | VerificationIntent | PostmortemIntent | SharedIntent | MakerIntent;

function intentKey(intent: AnyIntent): string {
  switch (intent.kind) {
    case "probe":
    case "apply":
      return `${intent.kind}:${intent.command}`;
    case "request":
      return `request:${intent.command}`;
    case "get-observation":
      return "get-observation";
    case "wait":
      return `wait:${String(intent.ticks)}`;
    case "fork":
      return `fork:${intent.nodeId}`;
    case "compare":
      return `compare:${intent.branchId}`;
    default:
      return intent.kind;
  }
}

function QaBar({ fixture, message, onSelect }: { readonly fixture: Fixture; readonly message: string; readonly onSelect: (id: string) => void }) {
  const options = fixturesFor(fixture.screen);
  const nextId = fixture.next["next"];
  return (
    <section className="qa-bar" aria-label="QA shell fixture">
      <p className="qa-bar__label">
        <strong>QA shell</strong> · {FIXTURE_LABEL}
      </p>
      <div className="qa-bar__controls">
        <label className="bl-label qa-bar__select">
          Fixture for {titleForScreen(fixture.screen)}
          <select value={fixture.id} onChange={(event) => onSelect(event.target.value)}>
            {options.map((f) => (
              <option key={f.id} value={f.id}>
                {f.id}
                {f.stress ? " · stress" : ""}
              </option>
            ))}
          </select>
        </label>
        {nextId === undefined ? null : (
          <button type="button" className="bl-button bl-button--quiet" onClick={() => onSelect(nextId)}>
            Next recorded state
          </button>
        )}
      </div>
      <p className="qa-bar__title">
        {fixture.title} · <span className="qa-bar__source">{fixture.source}</span>
      </p>
      <p className="qa-bar__message" aria-live="polite">
        {message}
      </p>
    </section>
  );
}

function renderScreen(fixture: Fixture, onIntent: (intent: AnyIntent) => void, headingRef: Ref<HTMLHeadingElement>, status: string, onExport: () => void): ReactNode {
  switch (fixture.screen) {
    case "launcher":
      return <Launcher view={fixture.view} headingRef={headingRef} status={status} onExport={onExport} />;
    case "ops":
      return <OpsArenaScreen view={fixture.view} onIntent={onIntent} headingRef={headingRef} status={status} />;
    case "talk":
      return <TalkTrackScreen view={fixture.view} onIntent={onIntent} headingRef={headingRef} status={status} />;
    case "verify":
      return <Verification view={fixture.view} onIntent={onIntent} headingRef={headingRef} status={status} />;
    case "postmortem":
      return <Postmortem view={fixture.view} onIntent={onIntent} headingRef={headingRef} status={status} />;
    case "shared":
      return (
        <Shared
          view={fixture.view}
          onIntent={onIntent}
          headingRef={headingRef}
          status={status}
          seatLinks={[
            { href: "#/seat/opsarena", label: "OpsArena · Restore checkout" },
            { href: "#/seat/talktrack", label: "TalkTrack · Update customers" },
          ]}
        />
      );
    case "maker":
      return <ShellMaker view={fixture.view} onIntent={onIntent} headingRef={headingRef} status={status} />;
  }
}

/**
 * The product's Maker route hands the key to its direct adapter; the QA shell has no adapter, so
 * it records only whether a key is held (never the key) to exercise the same screen states.
 */
function ShellMaker({ view, onIntent, headingRef, status }: { readonly view: MakerView; readonly onIntent: (intent: MakerIntent) => void; readonly headingRef: Ref<HTMLHeadingElement>; readonly status: string }) {
  const [held, setHeld] = useState(view.keyHeld);
  return (
    <Maker
      view={{ ...view, keyHeld: held }}
      headingRef={headingRef}
      status={status}
      onIntent={(intent) => {
        if (intent.kind === "use-key") setHeld(true);
        else if (intent.kind === "clear-key") setHeld(false);
        else onIntent(intent);
      }}
    />
  );
}

function NotFound({ hash, headingRef }: { readonly hash: string; readonly headingRef: Ref<HTMLHeadingElement> }) {
  return (
    <section className="bl-sheet" aria-labelledby="page-title">
      <h1 id="page-title" tabIndex={-1} ref={headingRef}>
        No QA screen at this address
      </h1>
      <p>
        <code className="bl-mono">{hash}</code> is not a QA shell route or names an unknown fixture.
      </p>
      <p>
        <a href="#/">Open the launcher</a>
      </p>
    </section>
  );
}

function App() {
  const [route, setRoute] = useState<QaRoute>(() => parseQaHash(window.location.hash));
  const [message, setMessage] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const navigated = useRef(false);

  const routeRef = useRef(route);
  useEffect(() => {
    routeRef.current = route;
  }, [route]);

  const select = useCallback((id: string) => {
    const next = fixtureById(id);
    if (next === undefined) {
      setMessage(`Unknown fixture “${id}”.`);
      return;
    }
    const current = routeRef.current;
    if (current.kind === "screen" && current.fixture.screen === next.screen) {
      // Same screen: swap the projection in place and keep focus, caret and local draft state.
      window.history.replaceState(null, "", routeFor(next));
      routeRef.current = { kind: "screen", fixture: next };
      setRoute(routeRef.current);
      return;
    }
    // Different screen: a real route change; hashchange focuses the new heading.
    window.location.hash = routeFor(next);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      navigated.current = true;
      setRoute(parseQaHash(window.location.hash));
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    window.__branchlabQa = {
      select,
      current: () => (route.kind === "screen" ? route.fixture.id : ""),
      liveHandles: liveHandleCount,
      resetMotion: resetShownMotion,
    };
  }, [select, route]);

  useEffect(() => {
    const title = route.kind === "screen" ? `${titleForScreen(route.fixture.screen)} · ${route.fixture.id}` : "Not found";
    document.title = `${title} · BranchLab QA shell`;
    if (navigated.current) {
      navigated.current = false;
      headingRef.current?.focus();
    }
  }, [route]);

  const onIntent = (intent: AnyIntent) => {
    if (route.kind !== "screen") return;
    const t = transition(route.fixture, intentKey(intent));
    setMessage(t.message);
    if (t.next !== null) select(t.next.id);
  };
  const onExport = () => setMessage("Export replay would write the full accepted tree. This visual fixture has no recorded tree, so no file was written.");

  const current = route.kind === "screen" ? route.fixture : null;
  const nav = (
    <>
      {SCREEN_ROUTES.map(([screen, href, label]) => (
        <a key={screen} href={href} aria-current={current?.screen === screen ? "page" : undefined}>
          {label}
        </a>
      ))}
    </>
  );

  return (
    <Shell buildId={buildId} nav={nav} edition="QA shell · M4 visual fixtures" banner={current === null ? undefined : <QaBar fixture={current} message={message} onSelect={select} />}>
      {current === null || route.kind !== "screen" ? (
        <NotFound hash={route.kind === "not-found" ? route.hash : ""} headingRef={headingRef} />
      ) : (
        <div key={current.screen} className="qa-screen">
          {renderScreen(current, (i) => onIntent(i), headingRef, current.announce, onExport)}
        </div>
      )}
    </Shell>
  );
}

const container = document.getElementById("root");
if (container === null) throw new Error("Missing #root element in the QA shell page.");
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
