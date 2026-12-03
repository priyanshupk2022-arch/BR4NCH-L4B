import "@branchlab/core/ui/tokens.css";
import "@branchlab/core/ui/fonts.css";
import "@branchlab/core/ui/base.css";
import "@branchlab/core/ui/screens.css";
import { opsarenaSeatMeta } from "@branchlab/opsarena/meta";
import { talktrackSeatMeta } from "@branchlab/talktrack/meta";
import { loadCatalogue, seatCatalogue } from "@branchlab/core/catalogue";
import type { CatalogueItem } from "@branchlab/core/catalogue";
import { openIndexedDb } from "@branchlab/core/local";
import { offlineStatus, offlineSupport, prepareOffline } from "@branchlab/core/offline";
import type { OfflineState } from "@branchlab/core/offline";
import { SessionStore, openFeedChannel, utcDateOf } from "@branchlab/core/session";
import type { Entered, FeedChannel, HostMessage, MirrorSnapshot, StoreSnapshot } from "@branchlab/core/session";
import type { CommandResponse, Json } from "@branchlab/core/engine";
import { download } from "@branchlab/core/session/files";
import { deskView, launcherView, managedRuns, primaryItem, runHref } from "@branchlab/core/session/views";
import type { OfflineView, SeatInfo } from "@branchlab/core/session/views";
import { ImportPanel, RunDesk, RunHeader, SeatFrame, Shell, StatusRegion } from "@branchlab/core/ui";
import type { SeatModule, SeatProps, SeatRun as SeatRunProps } from "@branchlab/core/ui";
import { Launcher } from "@branchlab/core/ui/screens";
import type { Catalogue } from "@branchlab/core/catalogue";
import { StrictMode, Suspense, lazy, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ComponentType, ReactNode, Ref } from "react";
import { createRoot } from "react-dom/client";
import { isHostedPayload, parseHash, titleFor } from "./routes.ts";
import type { Route, SeatId } from "./routes.ts";

const buildId = __BRANCHLAB_BUILD_ID__;
/**
 * Seat workspaces, the debrief and the shared reader load on demand (03 §9 entry budget); the
 * portable build inlines the same chunks into one file. Metadata stays in the entry for routing.
 */
const OpsArenaComponent: ComponentType<SeatProps> = lazy(() => import("@branchlab/opsarena").then((m) => ({ default: m.opsarenaSeat.Component })));
const TalkTrackComponent: ComponentType<SeatProps> = lazy(() => import("@branchlab/talktrack").then((m) => ({ default: m.talktrackSeat.Component })));
const DebriefRoute = lazy(() => import("./debrief.tsx").then((m) => ({ default: m.DebriefRoute })));
const SharedRoute = lazy(() => import("./debrief.tsx").then((m) => ({ default: m.SharedRoute })));
const MakerRoute = lazy(() => import("./maker.tsx").then((m) => ({ default: m.MakerRoute })));
const seats: readonly SeatModule[] = [
  { ...opsarenaSeatMeta, Component: OpsArenaComponent },
  { ...talktrackSeatMeta, Component: TalkTrackComponent },
];
const seatInfos: readonly SeatInfo[] = seats.map((s) => ({ seat: s.seat, id: s.id, title: s.title, verb: s.verb, sentence: s.sentence, route: s.route }));
/** Installation base: stores are scoped to the directory that serves this page (03 §4). */
const base = location.pathname.replace(/[^/]*$/, "");
const lastSeatKey = `branchlab:${base}:lastSeat`;

/** Random v4-style identifier from the platform CSPRNG; identifiers never enter a digest. */
function newId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = ((b[6] ?? 0) & 0x0f) | 0x40;
  b[8] = ((b[8] ?? 0) & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Created once the catalogue data chunk has loaded (see `boot`). */
let store: SessionStore;

/**
 * Device commits wait for an idle period (bounded at 1 s) so hashing and IndexedDB cloning never
 * sit in front of the next input. WebKit has no requestIdleCallback; there a macrotask yield is
 * the same contract with less slack.
 */
function yieldForDisk(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestIdleCallback === "function") requestIdleCallback(() => resolve(), { timeout: 1000 });
    else setTimeout(resolve, 0);
  });
}

function createStore(catalogue: Catalogue): SessionStore {
  return new SessionStore({
    base,
    catalogue,
    now: () => Date.now(),
    utcDate: () => utcDateOf(Date.now()),
    newId,
    openDevice: () => openIndexedDb(base),
    yieldToHost: () => new Promise((resolve) => setTimeout(resolve, 0)),
    yieldForDisk,
  });
}

// ---------------------------------------------------------------- preferences (03 §4: last seat only)

function readLastSeat(): SeatId | null {
  try {
    const value = localStorage.getItem(lastSeatKey);
    return value === "opsarena" || value === "talktrack" ? value : null;
  } catch (error) {
    // 03 §4: denied preferences fall back to defaults. The launcher then orders seats as shipped.
    if (error instanceof DOMException) return null;
    throw error;
  }
}

function writeLastSeat(seat: SeatId): void {
  try {
    localStorage.setItem(lastSeatKey, seat);
  } catch (error) {
    // 03 §4: a preference that cannot be stored changes nothing but launcher order.
    if (!(error instanceof DOMException)) throw error;
  }
}

// ---------------------------------------------------------------- offline status

let offline: OfflineState = offlineSupport() === "portable" ? { state: "portable" } : { state: "available", detail: null };
const offlineListeners = new Set<() => void>();
function setOffline(next: OfflineState): void {
  offline = next;
  for (const l of offlineListeners) l();
}
const offlineStore = {
  subscribe: (l: () => void) => {
    offlineListeners.add(l);
    return () => offlineListeners.delete(l);
  },
  get: () => offline,
};
offlineStatus(buildId).then(setOffline, (error: unknown) => setOffline({ state: "failed", detail: error instanceof Error ? error.message : String(error) }));

function offlineView(state: OfflineState): OfflineView {
  const edition = "Edition 1";
  switch (state.state) {
    case "portable":
      return { state: "portable", edition };
    case "ready":
      return { state: "ready", edition: `${edition} · build ${state.buildId}` };
    case "preparing":
      return { state: "preparing", edition, detail: "checking every file of this build" };
    case "available":
      return state.detail === null ? { state: "available", edition } : { state: "available", edition, detail: state.detail };
    case "failed":
      return { state: "failed", edition, detail: state.detail };
    case "unsupported":
      return { state: "unsupported", edition, detail: state.detail };
  }
}

// ---------------------------------------------------------------- router

interface View {
  readonly route: Route;
  readonly branchId: string | null;
  readonly requested: number | null;
  readonly pending: string | null;
  readonly error: string | null;
}

let view: View = { route: parseHash(location.hash), branchId: null, requested: null, pending: "Opening", error: null };
let navigated = false;
let token = 0;
const viewListeners = new Set<() => void>();
function setView(next: View): void {
  view = next;
  for (const l of viewListeners) l();
}
const viewStore = {
  subscribe: (l: () => void) => {
    viewListeners.add(l);
    return () => viewListeners.delete(l);
  },
  get: () => view,
};

function seatModule(id: SeatId): SeatModule | undefined {
  return seats.find((s) => s.id === id);
}

function enterRun(entered: Entered): void {
  const hash = runHref(entered.branchId, entered.index);
  history.replaceState(null, "", hash);
  void resolve(hash);
}

async function resolve(hash: string): Promise<void> {
  const mine = (token += 1);
  const route = parseHash(hash);
  const stale = () => mine !== token;
  switch (route.kind) {
    case "seat":
    case "case":
    case "daily": {
      setView({ route, branchId: null, requested: null, pending: "Opening a new run at 0:00", error: null });
      await store.open();
      if (stale()) return;
      writeLastSeat(route.seat);
      const module = seatModule(route.seat);
      if (module === undefined) return;
      if (route.kind === "daily") {
        const entered = await store.enterDaily(module.seat, route.practice);
        if (stale()) return;
        if ("error" in entered) setView({ route, branchId: null, requested: null, pending: null, error: entered.error });
        else enterRun(entered);
        return;
      }
      let item: CatalogueItem | undefined;
      if (route.kind === "seat") item = primaryItem(store.getSnapshot(), module.seat, store.daily());
      else item = store.getSnapshot().catalogue.items.find((i) => i.scenarioId === route.scenarioId && i.scenarioVersion === route.revision && i.seat === module.seat);
      if (item === undefined) {
        const what = route.kind === "case" ? `Case ${route.scenarioId} revision ${route.revision} for ${module.title}` : `An admitted ${module.title} case`;
        setView({ route, branchId: null, requested: null, pending: null, error: `${what} is not installed on this device. Import the matching scenario file, or start a fresh run from the launcher.` });
        return;
      }
      const seed = route.kind === "case" ? route.seed : null;
      const start = seed === null ? item.starts[0] : item.starts.find((s) => s.seed === seed);
      if (start === undefined) {
        setView({ route, branchId: null, requested: null, pending: null, error: `Seed ${seed ?? ""} is not an admitted start of ${item.scenarioId}. Choose another variation.` });
        return;
      }
      enterRun(store.startRun({ item, startId: start.id, mode: route.kind === "case" && route.replay ? "replay" : "standard", daily: null }));
      return;
    }
    case "run": {
      setView({ route, branchId: route.branchId, requested: route.index, pending: "Opening this run", error: null });
      const entered = await store.openBranch(route.branchId);
      if (stale()) return;
      setView({ route, branchId: route.branchId, requested: route.index, pending: null, error: entered === null ? store.getSnapshot().recoveries.get(route.branchId)?.reason ?? "This run could not be opened." : null });
      return;
    }
    default:
      setView({ route, branchId: null, requested: null, pending: null, error: null });
      await store.open();
  }
}

/** Where focus goes when a seat workspace becomes usable after a navigation (06a §7). */
let pendingFocus: "heading" | "task" | null = null;
function takeFocus(): "heading" | "task" | null {
  const f = pendingFocus;
  pendingFocus = null;
  return f;
}

/** Navigate within the app and say where focus belongs once the new view is usable. */
function navigate(hash: string, focus: "task" | "heading"): void {
  navigated = true;
  pendingFocus = focus;
  location.hash = hash;
}

/** Run header of an open branch, for the debrief's in-place re-assessment after a fork. */
function headerOf(branchId: string) {
  return deskView(store.getSnapshot(), branchId, seatInfos, store.daily(), null)?.header ?? null;
}

function pageUrl(): string {
  return location.href.replace(/#.*$/, "");
}

// ---------------------------------------------------------------- actions

function requestId(): string {
  return newId();
}

/** Keep `#/run/<branch>/<index>` on the playing head so reload resumes the exact cursor (06a §4). */
function followHead(response: CommandResponse): void {
  if (!response.ok || response.kind !== "input") return;
  const hash = runHref(response.branchId, response.index);
  if (location.hash === hash) return;
  history.replaceState(null, "", hash);
  setView({ ...view, route: parseHash(hash), requested: response.index });
}

/** A receipt on the projection channel moves the run pointer to the accepted head. */
function followReceipt(message: Extract<HostMessage, { kind: "receipt" }>): void {
  const hash = runHref(message.branchId, message.index);
  if (location.hash === hash || view.branchId !== message.branchId) return;
  history.replaceState(null, "", hash);
  setView({ ...view, route: parseHash(hash), requested: message.index });
}

const NO_MIRROR = () => () => undefined;

/** One projection channel per open branch view (04 §11 initial/delta with a revision check). */
function useFeed(branchId: string | null): { readonly mirror: MirrorSnapshot | null; readonly issue: (verb: string, args: Json) => string | null } {
  const [channel, setChannel] = useState<FeedChannel | null>(null);
  useEffect(() => {
    if (branchId === null) return undefined;
    const opened = openFeedChannel(store.feedSource(), branchId, { newId, onReceipt: followReceipt });
    setChannel(opened);
    return () => {
      opened.close();
      setChannel(null);
    };
  }, [branchId]);
  const mirror = useSyncExternalStore(channel?.mirror.subscribe ?? NO_MIRROR, () => channel?.mirror.getSnapshot() ?? null);
  return { mirror: mirror !== null && mirror.branchId === branchId ? mirror : null, issue: (verb, args) => channel?.mirror.issue(verb, args) ?? null };
}

async function exportRun(runId: string): Promise<void> {
  const file = await store.exportRun(runId);
  if (file !== null) download(file);
}

function exportLatest(snapshot: StoreSnapshot): void {
  const latest = snapshot.history.runs[0];
  if (latest !== undefined) void exportRun(latest.runId);
}

function prepare(): void {
  setOffline({ state: "preparing" });
  prepareOffline(buildId).then(setOffline, (error: unknown) => setOffline({ state: "failed", detail: error instanceof Error ? error.message : String(error) }));
}

// ---------------------------------------------------------------- views

function Frame({ headingRef, title, role, children }: { readonly headingRef: Ref<HTMLHeadingElement>; readonly title: string; readonly role: string; readonly children: ReactNode }) {
  return (
    <SeatFrame title={title} role={role} headingRef={headingRef}>
      {children}
    </SeatFrame>
  );
}

function LocalExits() {
  return (
    <ul className="bl-list">
      <li>
        <a href="#/import">Import a replay or scenario file</a>
      </li>
      {seats.map((s) => (
        <li key={s.id}>
          <a href={s.route}>Start {s.title} at 0:00</a>
        </li>
      ))}
      <li>
        <a href="#/">Return to the launcher</a>
      </li>
    </ul>
  );
}

function SeatRun({ snapshot, current, headingRef }: { readonly snapshot: StoreSnapshot; readonly current: View; readonly headingRef: Ref<HTMLHeadingElement> }) {
  const desk = current.branchId === null ? null : deskView(snapshot, current.branchId, seatInfos, store.daily(), current.requested);
  const runModule = seats.find((s) => s.seat === (desk === null ? undefined : snapshot.runs.get(desk.runId)?.record.start[9]));
  const debrief = current.route.kind === "run" && current.route.view === "debrief";
  const feed = useFeed(desk !== null && runModule?.workspace === true && !debrief ? desk.branchId : null);
  if (desk === null) {
    if (current.error !== null) {
      return (
        <Frame headingRef={headingRef} title="This run can’t be opened here" role="Local run">
          <p className="bl-alert">{current.error}</p>
          <LocalExits />
        </Frame>
      );
    }
    return (
      <Frame headingRef={headingRef} title="Opening run" role="Local run">
        <p>Reading and verifying the saved decisions on this device.</p>
      </Frame>
    );
  }
  const run = snapshot.runs.get(desk.runId);
  const seat = seats.find((s) => s.seat === run?.record.start[9]);
  if (run === undefined || seat === undefined) return null;
  const branchId = desk.branchId;
  if (current.route.kind === "run" && current.route.view === "debrief") {
    return (
      <Suspense
        fallback={
          <div className="bl-loading" aria-busy="true">
            <RunHeader header={desk.header} onExport={() => void exportRun(desk.runId)} />
            <p>Preparing history · loading the debrief</p>
          </div>
        }
      >
        <DebriefRoute store={store} snapshot={snapshot} desk={desk} headingRef={headingRef} pageUrl={pageUrl()} newId={newId} navigate={navigate} headerOf={headerOf} />
      </Suspense>
    );
  }
  const handlers = {
    onAct: (actionId: string, head: string) => followHead(store.issue(branchId, head, actionId, {}, requestId())),
    onWait: (head: string) => followHead(store.issue(branchId, head, "wait", { ticks: 1 }, requestId())),
    onRead: (ref: readonly [number, number, number, number], head: string) => followHead(store.issue(branchId, head, "read", { ref: [...ref] }, requestId())),
    onFinish: (intent: "close" | "handoff" | "unresolved", head: string) => followHead(store.issue(branchId, head, "finish", { intent }, requestId())),
    onForkBefore: (decision: number, head: string) => {
      const out = store.forkBefore(branchId, head, decision, requestId());
      if (out.ok) {
        navigated = true;
        pendingFocus = "task";
        location.hash = runHref(out.branchId, out.index);
      }
    },
    onExport: () => void exportRun(desk.runId),
    onRetry: () => void store.retrySaving(),
    onReloadSaved: () => {
      void store.reloadSaved(desk.runId).then(() => resolve(location.hash));
    },
    onKeepMine: () => {
      void store.keepAsBranch(branchId).then((entered) => {
        if (entered !== null) location.hash = runHref(entered.branchId, entered.index);
      });
    },
    onStartCase: (contentHash: string, startId: string) => {
      const item = snapshot.catalogue.items.find((i) => i.contentHash === contentHash);
      if (item === undefined) return;
      const entered = store.startRun({ item, startId, mode: "standard", daily: null });
      navigated = true;
      location.hash = runHref(entered.branchId, entered.index);
    },
    onExportScenario: (contentHash: string) => {
      const item = snapshot.catalogue.items.find((i) => i.contentHash === contentHash);
      if (item !== undefined) download(store.exportScenario(item));
    },
    onExportPack: () => download(store.exportPack(snapshot.catalogue.items)),
  };
  const live: SeatRunProps | undefined = seat.workspace === true && feed.mirror !== null
    ? { desk, handlers, item: run.item, startId: run.record.startId, mirror: feed.mirror, issue: feed.issue, announce: snapshot.announce, takeFocus }
    : undefined;
  return (
    <Suspense
      fallback={
        <div className="bl-loading" aria-busy="true">
          <RunHeader header={desk.header} onExport={handlers.onExport} />
          <p>Loading {seat.title} · preparing the seat workspace</p>
        </div>
      }
    >
      <seat.Component
        key={seat.workspace === true ? branchId : seat.id}
        headingRef={headingRef}
        buildId={buildId}
        catalogue={seatCatalogue(snapshot.catalogue, seat.seat)}
        desk={<RunDesk key={branchId} view={desk} handlers={handlers} />}
        {...(live === undefined ? {} : { run: live })}
        onReveal={(item, startId) => store.recordExposure(item, startId)}
      />
    </Suspense>
  );
}

function renderRoute(snapshot: StoreSnapshot, current: View, headingRef: Ref<HTMLHeadingElement>): ReactNode {
  const route = current.route;
  switch (route.kind) {
    case "landing":
      return (
        <Launcher
          view={launcherView(snapshot, seatInfos, store.daily(), offlineView(offline), (() => {
            const last = readLastSeat();
            return last === null ? null : seatModule(last)?.seat ?? null;
          })())}
          headingRef={headingRef}
          status={snapshot.announce.text}
          onExport={() => exportLatest(snapshot)}
          local={{
            runs: managedRuns(snapshot, seatInfos),
            problems: snapshot.history.problems,
            onExportRun: (runId) => void exportRun(runId),
            onDeleteRun: (runId) => void store.deleteRun(runId),
            onRetry: () => void store.retrySaving(),
            onFreeSpace: () => void store.freeSpace(),
            onPrepareOffline: prepare,
            portableHref: offline.state === "portable" ? null : "./offline/branchlab.html",
          }}
        />
      );
    case "seat":
    case "case":
    case "daily": {
      const title = titleFor(route);
      return (
        <Frame headingRef={headingRef} title={title} role={route.kind === "daily" ? "Daily seeded outage" : "New run"}>
          {current.error === null ? <p>{current.pending ?? "Opening"}</p> : (
            <>
              <p className="bl-alert">{current.error}</p>
              <LocalExits />
            </>
          )}
        </Frame>
      );
    }
    case "run":
      return <SeatRun snapshot={snapshot} current={current} headingRef={headingRef} />;
    case "import":
      return (
        <Frame headingRef={headingRef} title="Import" role="Local import">
          <p>Replays, packs and scenario files are checked on this device before they join it. Nothing is uploaded.</p>
          <ImportPanel preview={(bytes) => store.preview(bytes)} importBytes={(bytes, progress) => store.importFile(bytes, progress)} runHref={runHref} />
        </Frame>
      );
    case "shared":
      if (route.prefix === "s" && !isHostedPayload(route.payload)) {
        return (
          <Frame headingRef={headingRef} title="Shared link unavailable" role="Local import">
            <p>This shared link cannot be opened here. Import the sender’s replay file instead, or start a local seat.</p>
            <ImportPanel preview={(bytes) => store.preview(bytes)} importBytes={(bytes, progress) => store.importFile(bytes, progress)} runHref={runHref} />
            <LocalExits />
          </Frame>
        );
      }
      return (
        <Suspense fallback={<p>Reading summary · verifying shared decisions</p>}>
          <SharedRoute store={store} prefix={route.prefix} payload={route.payload} headingRef={headingRef} seatLinks={seats.map((s) => ({ href: s.route, label: `Start ${s.title} at 0:00` }))} navigate={navigate} />
        </Suspense>
      );
    case "maker":
      return (
        <Suspense fallback={<p>Opening the Scenario Maker · nothing is sent</p>}>
          <MakerRoute store={store} headingRef={headingRef} navigate={navigate} />
        </Suspense>
      );
    case "not-found":
      return (
        <Frame headingRef={headingRef} title="Page not found" role="Unknown address">
          <p>
            No page matches <code className="bl-mono">{route.hash}</code>.
          </p>
          <p>
            <a href="#/">Return to the seats</a>
          </p>
        </Frame>
      );
  }
}

/** A seat workspace renders the single polite status region of its route itself. */
function ownsStatus(snapshot: StoreSnapshot, current: View): boolean {
  if (current.route.kind !== "run" || current.branchId === null) return false;
  for (const run of snapshot.runs.values()) {
    if (run.branches.some((b) => b.branchId === current.branchId)) return seats.find((s) => s.seat === run.record.start[9])?.workspace === true;
  }
  return false;
}

function documentTitle(snapshot: StoreSnapshot, current: View): string {
  if (current.route.kind !== "run" || current.branchId === null) return titleFor(current.route);
  for (const run of snapshot.runs.values()) {
    const b = run.branches.find((x) => x.branchId === current.branchId);
    const seat = seats.find((x) => x.seat === run.record.start[9]);
    if (b !== undefined) return `${seat?.title ?? run.record.start[9]} · ${b.name} · ${current.route.kind === "run" && current.route.view === "debrief" ? "Debrief" : b.projection.terminal ? "Finished" : "Playing"}`;
  }
  return "Run";
}

function App() {
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const current = useSyncExternalStore(viewStore.subscribe, viewStore.get);
  useSyncExternalStore(offlineStore.subscribe, offlineStore.get);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const title = documentTitle(snapshot, current);

  useEffect(() => {
    document.title = `${title} · BranchLab`;
  }, [title]);

  useEffect(() => {
    if (navigated) headingRef.current?.focus();
  }, [current.route, current.branchId]);

  useEffect(() => {
    if (!snapshot.unsaved) return undefined;
    const guard = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [snapshot.unsaved]);

  const route = current.route;
  const nav = (
    <>
      <a href="#/" aria-current={route.kind === "landing" ? "page" : undefined}>
        Home
      </a>
      {seats.map((seat) => (
        <a key={seat.id} href={seat.route}>
          {seat.title}
        </a>
      ))}
      <a href="#/import" aria-current={route.kind === "import" ? "page" : undefined}>
        Import
      </a>
      <a href="#/maker" aria-current={route.kind === "maker" ? "page" : undefined}>
        Maker
      </a>
    </>
  );

  return (
    <Shell buildId={buildId} nav={nav}>
      {renderRoute(snapshot, current, headingRef)}
      {route.kind === "landing" || ownsStatus(snapshot, current) ? null : <StatusRegion message={snapshot.announce.text} />}
    </Shell>
  );
}

/**
 * Load the discovered catalogue (its own data chunk), create the session store, start routing and
 * render. Scenarios come from scenarios/*.scenario.json at build time and are re-checked here.
 */
async function boot(): Promise<void> {
  const container = document.getElementById("root");
  if (container === null) throw new Error("Missing #root element in index.html.");
  const scenarioModule = (await import("virtual:branchlab-catalogue")).default;
  store = createStore(loadCatalogue(scenarioModule));
  // Start fetching both seat workspaces now so a seat route rarely waits on its chunk.
  void import("@branchlab/opsarena");
  void import("@branchlab/talktrack");
  window.addEventListener("hashchange", () => {
    navigated = true;
    pendingFocus ??= "heading";
    void resolve(location.hash);
  });
  void resolve(location.hash);
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

boot().catch((error: unknown) => {
  const container = document.getElementById("root");
  const message = error instanceof Error ? error.message : String(error);
  if (container !== null) container.textContent = `BranchLab could not start: ${message}. Reload the page, or open the downloadable offline edition.`;
  throw error;
});
