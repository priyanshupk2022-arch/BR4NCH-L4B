/**
 * Service topology (06b §4 "Topology"): fixed lanes from the authored dependency edges, static
 * orthogonal routes in a viewBox, solid measured flows with arrowheads, a dashed optional
 * dependency and a bounded band for observed pressure. The ordered "affected path" list carries
 * the same relations, readings and sample times as text; when labels cannot fit, only the list
 * shows. Settings without a sample are labelled as settings, never as readings.
 */
import { StateLabel, clock, useWidth } from "@branchlab/core/ui";
import type { TopologyEdgeView, TopologyNodeView } from "@branchlab/core/ui";

const NODE_W = 128;
const NODE_H = 44;

function nodeText(n: TopologyNodeView): string {
  if (n.reading === null) return "Unknown";
  return n.reading.length > 18 ? `${n.reading.slice(0, 17)}…` : n.reading;
}

export function TopologyMap({ nodes, edges }: { readonly nodes: readonly TopologyNodeView[]; readonly edges: readonly TopologyEdgeView[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const lanes = Math.max(1, ...nodes.map((n) => n.lane + 1));
  const rows = new Map<number, number>();
  const placed = nodes.map((n) => {
    const row = rows.get(n.lane) ?? 0;
    rows.set(n.lane, row + 1);
    return { n, row };
  });
  const maxRows = Math.max(1, ...rows.values());
  const fits = width >= lanes * NODE_W + (lanes - 1) * 24;
  const gap = fits && lanes > 1 ? (width - lanes * NODE_W) / (lanes - 1) : 0;
  const height = maxRows * (NODE_H + 16);
  const pos = new Map(placed.map(({ n, row }) => [n.id, { x: n.lane * (NODE_W + gap), y: row * (NODE_H + 16) }]));
  return (
    <div ref={ref} className="ops-map" data-fits={fits ? "true" : "false"}>
      {!fits || width === 0 ? null : (
        <svg width={width} height={height} viewBox={`0 0 ${String(width)} ${String(height)}`} aria-hidden="true" focusable="false" className="ops-map__svg">
          {edges.map((e) => {
            const a = pos.get(e.from);
            const b = pos.get(e.to);
            if (a === undefined || b === undefined) return null;
            const x1 = a.x + NODE_W;
            const y1 = a.y + NODE_H / 2;
            const x2 = b.x;
            const y2 = b.y + NODE_H / 2;
            const mid = x1 + (x2 - x1) / 2;
            const d = y1 === y2 ? `M${String(x1)} ${String(y1)}H${String(x2 - 6)}` : `M${String(x1)} ${String(y1)}H${String(mid)}V${String(y2)}H${String(x2 - 6)}`;
            return (
              <g key={`${e.from}-${e.to}`} className={e.kind === "optional" ? "ops-map__edge ops-map__edge--optional" : "ops-map__edge"}>
                <path d={d} fill="none" strokeWidth={2} strokeDasharray={e.kind === "optional" ? "6 4" : undefined} />
                <path d={`M${String(x2 - 7)} ${String(y2 - 4)}L${String(x2 - 1)} ${String(y2)}L${String(x2 - 7)} ${String(y2 + 4)}`} fill="none" strokeWidth={2} />
              </g>
            );
          })}
          {placed.map(({ n }) => {
            const p = pos.get(n.id);
            if (p === undefined) return null;
            return (
              <g key={n.id} className="ops-map__node" data-state={n.state}>
                <rect x={p.x + 1} y={p.y + 1} width={NODE_W - 2} height={NODE_H - 2} rx={2} />
                {n.state === "critical" || n.state === "degraded" ? <rect x={p.x + 1} y={p.y + NODE_H - 7} width={NODE_W - 2} height={6} className="ops-map__pressure" /> : null}
                <text x={p.x + 10} y={p.y + 19}>
                  {n.label.length > 15 ? `${n.label.slice(0, 14)}…` : n.label}
                </text>
                <text x={p.x + 10} y={p.y + 35} className="ops-map__reading">
                  {nodeText(n)}
                </text>
              </g>
            );
          })}
        </svg>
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
      <TopologyMap nodes={nodes} edges={edges} />
      <PathList nodes={nodes} edges={edges} />
    </>
  );
}
