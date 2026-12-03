/**
 * Service topology (06b §4 "Topology"): the game-board map lays the authored dependency lanes out
 * as node buttons on one SVG wiring layer, solid measured flows with arrowheads and a dashed
 * optional dependency, each coloured by its engine state. The ordered "affected path" list
 * carries the same relations, readings and sample times as text; when labels cannot fit, only
 * the list shows. Settings without a sample are labelled as settings, never as readings.
 */
import { StateLabel, clock, useWidth } from "@branchlab/core/ui";
import type { TopologyEdgeView, TopologyNodeView } from "@branchlab/core/ui";

const STATE_WORD: Readonly<Record<TopologyNodeView["state"], string>> = { critical: "Critical", degraded: "Degraded", nominal: "Healthy", unknown: "Unknown" };

function readingOf(n: TopologyNodeView): string {
  if (n.reading === null) return "Unknown · no reading";
  if (n.basis === "setting") return `Setting · ${n.reading}`;
  return n.sampleTick === null ? n.reading : `${n.reading} · ${clock(n.sampleTick)}`;
}

interface Slot {
  readonly n: TopologyNodeView;
  readonly x: number;
  readonly y: number;
  /** -1 above the bus, 1 below it, 0 centred on it. */
  readonly side: -1 | 0 | 1;
}

const BOARD_NODE_H = 50;
const BOARD_GAP = 14;
const BOARD_MIN_W = 112;
const BOARD_MAX_W = 200;

/**
 * Board layout for the game map. Columns follow the authored dependency lanes; a lane with more
 * than one service splits into pairs above and below one shared horizontal bus, so any scenario's
 * graph fits in two rows. Edges run source → bus → target with orthogonal turns. Pure geometry
 * from the projection; it reads no clock and holds no state.
 */
function boardLayout(nodes: readonly TopologyNodeView[], width: number) {
  const lanes = [...new Set(nodes.map((n) => n.lane))].sort((a, b) => a - b);
  const columns: TopologyNodeView[][] = [];
  for (const lane of lanes) {
    const inLane = nodes.filter((n) => n.lane === lane);
    if (inLane.length === 1) columns.push(inLane);
    else for (let i = 0; i < inLane.length; i += 2) columns.push(inLane.slice(i, i + 2));
  }
  const twoRows = columns.some((c) => c.length > 1);
  const colW = columns.length === 0 ? 0 : (width - BOARD_GAP * (columns.length - 1)) / columns.length;
  const nodeW = Math.min(BOARD_MAX_W, colW);
  const fits = columns.length > 0 && nodeW >= BOARD_MIN_W;
  const bus = twoRows ? BOARD_NODE_H + BOARD_GAP + 2 : BOARD_NODE_H / 2 + 2;
  const height = twoRows ? BOARD_NODE_H * 2 + BOARD_GAP * 2 + 4 : BOARD_NODE_H + 4;
  const step = columns.length > 1 ? (width - nodeW) / (columns.length - 1) : 0;
  const slots: Slot[] = [];
  columns.forEach((col, ci) => {
    const x = columns.length > 1 ? ci * step : (width - nodeW) / 2;
    if (col.length === 1 && col[0] !== undefined) slots.push({ n: col[0], x, y: bus - BOARD_NODE_H / 2, side: 0 });
    else
      col.forEach((n, ri) => {
        slots.push({ n, x, y: ri === 0 ? 2 : bus + BOARD_GAP, side: ri === 0 ? -1 : 1 });
      });
  });
  return { slots, nodeW, height, bus, fits };
}

function edgePath(a: Slot, b: Slot, w: number, bus: number): string {
  const ax = a.x + w / 2;
  const bx = b.x + w / 2;
  const start = a.side === 0 ? `M${String(a.x + w)} ${String(bus)}` : `M${String(ax)} ${String(a.side < 0 ? a.y + BOARD_NODE_H : a.y)}V${String(bus)}`;
  if (b.side === 0) return `${start}H${String(b.x - 7)}`;
  return `${start}H${String(bx)}V${String(b.side < 0 ? b.y + BOARD_NODE_H + 7 : b.y - 7)}`;
}

function arrowAt(b: Slot, w: number, bus: number): string {
  if (b.side === 0) return `M${String(b.x - 8)} ${String(bus - 5)}L${String(b.x - 1)} ${String(bus)}L${String(b.x - 8)} ${String(bus + 5)}`;
  const x = b.x + w / 2;
  const tip = b.side < 0 ? b.y + BOARD_NODE_H + 1 : b.y - 1;
  const back = b.side < 0 ? tip + 7 : tip - 7;
  return `M${String(x - 5)} ${String(back)}L${String(x)} ${String(tip)}L${String(x + 5)} ${String(back)}`;
}

const EDGE_ORDER: Readonly<Record<TopologyNodeView["state"], number>> = { unknown: 0, nominal: 1, degraded: 2, critical: 3 };

/**
 * The OpsArena game board: the scenario's own services as tactile node buttons on one SVG wiring
 * layer. Node colour and the printed reading come from the engine projection (state, reading,
 * sample time); a link takes its target's state colour, dashed when optional. Selecting a node
 * costs 0s and only shows its relations. Below the width where labels fit, only the text path
 * list shows (rendered by the caller).
 */
export function BoardMap({ nodes, edges, selected, onSelect }: { readonly nodes: readonly TopologyNodeView[]; readonly edges: readonly TopologyEdgeView[]; readonly selected: string | null; readonly onSelect: (id: string | null) => void }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const { slots, nodeW, height, bus, fits } = boardLayout(nodes, width);
  const at = new Map(slots.map((s) => [s.n.id, s]));
  const drawn = [...edges].sort((a, b) => EDGE_ORDER[at.get(a.to)?.n.state ?? "unknown"] - EDGE_ORDER[at.get(b.to)?.n.state ?? "unknown"]);
  const show = fits && width > 0;
  return (
    <div ref={ref} className="ops-board" data-fits={show ? "true" : "false"} style={{ blockSize: show ? `${String(height)}px` : "0px" }}>
      {!show ? null : (
        <>
          <svg className="ops-board__wires" width={width} height={height} viewBox={`0 0 ${String(width)} ${String(height)}`} aria-hidden="true" focusable="false">
            {drawn.map((e) => {
              const a = at.get(e.from);
              const b = at.get(e.to);
              if (a === undefined || b === undefined) return null;
              const lit = selected !== null && (e.from === selected || e.to === selected);
              return (
                <g key={`${e.from}-${e.to}`} className="ops-board__edge" data-state={b.n.state} data-kind={e.kind} data-lit={lit ? "true" : "false"}>
                  <path d={edgePath(a, b, nodeW, bus)} />
                  <path d={arrowAt(b, nodeW, bus)} />
                </g>
              );
            })}
          </svg>
          {slots.map((s) => (
            <button
              key={s.n.id}
              type="button"
              className="ops-node"
              data-state={s.n.state}
              aria-pressed={selected === s.n.id}
              aria-label={`${s.n.label} · ${STATE_WORD[s.n.state]} · ${readingOf(s.n)}`}
              style={{ insetInlineStart: `${String(s.x)}px`, insetBlockStart: `${String(s.y)}px`, inlineSize: `${String(nodeW)}px`, blockSize: `${String(BOARD_NODE_H)}px` }}
              onClick={() => onSelect(selected === s.n.id ? null : s.n.id)}
            >
              <span className="ops-node__dot" aria-hidden="true" />
              <span className="ops-node__label">{s.n.label}</span>
              <span className="ops-node__reading">{s.n.reading === null ? "Unknown" : s.n.basis === "setting" ? `Setting · ${s.n.reading}` : s.n.reading}</span>
            </button>
          ))}
        </>
      )}
    </div>
  );
}

/** The selected node's state and relations in words, beside the map. Reading it costs 0s. */
export function BoardFocus({ nodes, edges, selected }: { readonly nodes: readonly TopologyNodeView[]; readonly edges: readonly TopologyEdgeView[]; readonly selected: string | null }) {
  const n = selected === null ? undefined : nodes.find((x) => x.id === selected);
  if (n === undefined) {
    return null;
  }
  const name = (id: string) => nodes.find((x) => x.id === id)?.label ?? id;
  const links = edges.filter((e) => e.from === n.id || e.to === n.id);
  return (
    <div className="ops-board__focus" data-state={n.state}>
      <p className="ops-board__focus-head">
        <span className="ops-board__focus-name">{n.label}</span> · <NodeState n={n} />
      </p>
      {links.length === 0 ? null : (
        <ul className="ops-board__links">
          {links.map((e) => (
            <li key={`${e.from}-${e.to}`}>
              {name(e.from)} <span className="ops-path__verb">{e.relation}</span> {name(e.to)}
              {e.kind === "optional" ? " · optional dependency" : ""}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function NodeState({ n }: { readonly n: TopologyNodeView | undefined }) {
  if (n === undefined || n.reading === null) {
    return (
      <StateLabel state="evidence-unknown" word="Unknown">
        · no reading{n === undefined ? "" : ` for ${n.label}`}
      </StateLabel>
    );
  }
  if (n.basis === "setting") {
    return (
      <StateLabel state="evidence-scope-limited" word={`Setting · ${n.reading}`}>
        · current configuration, not a sample
      </StateLabel>
    );
  }
  const state = n.state === "critical" ? "shell-error" : n.state === "degraded" ? "shell-degraded" : n.state === "nominal" ? "evidence-fresh" : "evidence-unknown";
  return (
    <StateLabel state={state} word={n.reading}>
      {n.sampleTick === null ? null : `· sampled ${clock(n.sampleTick)}`}
    </StateLabel>
  );
}

export function PathList({ nodes, edges }: { readonly nodes: readonly TopologyNodeView[]; readonly edges: readonly TopologyEdgeView[] }) {
  const name = (id: string) => nodes.find((n) => n.id === id)?.label ?? id;
  return (
    <ol className="ops-path" aria-label="Affected path, source to target">
      {edges.map((e) => (
        <li key={`${e.from}-${e.to}`} className="ops-path__row">
          <span className="ops-path__relation">
            {name(e.from)} <span className="ops-path__verb">{e.relation}</span> {name(e.to)}
            {e.kind === "optional" ? " · optional dependency" : " · measured flow"}
          </span>
          <span className="ops-path__state">
            <NodeState n={nodes.find((n) => n.id === e.to)} />
          </span>
        </li>
      ))}
    </ol>
  );
}

export function Topology({ nodes, edges, headingId }: { readonly nodes: readonly TopologyNodeView[]; readonly edges: readonly TopologyEdgeView[]; readonly headingId: string }) {
  const root = nodes.find((n) => !edges.some((e) => e.to === n.id));
  return (
    <>
      <h2 className="ops-evidence__path" id={headingId}>
        Affected path
      </h2>
      {root === undefined ? null : (
        <p className="bl-meta">
          Entry {root.label} · <NodeState n={root} />
        </p>
      )}
      <PathList nodes={nodes} edges={edges} />
    </>
  );
}
