/**
 * Branching DAG (06b "Tree anatomy", 04 §8 persistent prefix graph). The accessible tree is one
 * tab stop with roving focus over the shared record set; the lane drawing beside it is the same
 * records in time order (time runs downward, siblings take parallel 24px lanes): start square,
 * tick cross stroke, before-decision open bracket, endpoint end cap, double rail for Playing and
 * a hollow ring for the inspected boundary. Each lane takes its own timeline colour and the
 * Playing lane glows. The drawing is a pointer shortcut only: clicking a node inspects it, and
 * every action stays in the keyboard tree and the chronological list.
 */
import { useState } from "react";
import { clock } from "../format.ts";
import { Tree } from "../primitives.tsx";
import type { TreeItem } from "../primitives.tsx";
import type { TreeNodeView } from "../view.ts";

export interface BranchTreeProps {
  readonly nodes: readonly TreeNodeView[];
  readonly selectedId: string;
  readonly playingId: string;
  readonly label: (n: TreeNodeView) => string;
  readonly onInspect: (nodeId: string) => void;
}

export function BranchTree({ nodes, selectedId, playingId, label, onInspect }: BranchTreeProps) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const parentOf = new Map(nodes.map((n) => [n.id, n.parentNodeId]));
  const children = new Set(nodes.map((n) => n.parentNodeId).filter((p): p is string => p !== null));
  const hidden = (n: TreeNodeView): boolean => {
    let p = parentOf.get(n.id) ?? null;
    while (p !== null) {
      if (collapsed.has(p)) return true;
      p = parentOf.get(p) ?? null;
    }
    return false;
  };
  const items: TreeItem[] = nodes
    .filter((n) => !hidden(n))
    .map((n) => ({
      id: n.id,
      level: n.depth + 1,
      label: label(n),
      detail: `${n.depth > 4 ? `depth ${String(n.depth)} · ` : ""}${n.lastInput === null ? "no input yet" : `last input ${n.lastInput}`}`,
      parentId: n.parentNodeId,
      hasChildren: children.has(n.id),
      expanded: !collapsed.has(n.id),
    }));
  const drawn = nodes.every((n) => n.lane !== undefined);
  return (
    <div className="pm-tree">
      <Tree
        label="Branch tree"
        items={items}
        selectedId={selectedId}
        onInspect={onInspect}
        onToggle={(id, expanded) =>
          setCollapsed((c) => {
            const next = new Set(c);
            if (expanded) next.delete(id);
            else next.add(id);
            return next;
          })
        }
      />
      {drawn ? <LaneDrawing nodes={nodes} selectedId={selectedId} playingId={playingId} onInspect={onInspect} /> : null}
    </div>
  );
}

const LANE = 28;
const ROW = 10;
const PAD = 14;

function LaneDrawing({ nodes, selectedId, playingId, onInspect }: { readonly nodes: readonly TreeNodeView[]; readonly selectedId: string; readonly playingId: string; readonly onInspect: (nodeId: string) => void }) {
  const lanes = Math.max(1, ...nodes.map((n) => (n.lane ?? 0) + 1));
  const maxTick = Math.max(1, ...nodes.map((n) => n.tick));
  const width = PAD * 2 + lanes * LANE;
  const height = PAD * 2 + maxTick * ROW;
  const byBranch = new Map<string, TreeNodeView[]>();
  for (const n of nodes) {
    const list = byBranch.get(n.branchId) ?? [];
    list.push(n);
    byBranch.set(n.branchId, list);
  }
  const x = (lane: number) => PAD + lane * LANE + LANE / 2;
  const y = (tick: number) => PAD + tick * ROW;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  return (
    <figure className="pm-lanes" aria-hidden="true">
      <svg width={width} height={height} viewBox={`0 0 ${String(width)} ${String(height)}`} focusable="false">
        {[...byBranch.entries()].map(([branchId, list]) => {
          const lane = list[0]?.lane ?? 0;
          const first = Math.min(...list.map((n) => n.tick));
          const last = Math.max(...list.map((n) => n.tick));
          const parent = list[0]?.parentNodeId === null || list[0]?.parentNodeId === undefined ? undefined : byId.get(list[0].parentNodeId);
          const playing = branchId === playingId;
          return (
            <g key={branchId} className={`${playing ? "pm-lanes__playing" : "pm-lanes__branch"} pm-lanes__lane--${String(lane % 4)}`}>
              {playing ? <line x1={x(lane)} x2={x(lane)} y1={y(first)} y2={y(last)} className="pm-lanes__glow" /> : null}
              {parent === undefined ? null : <path d={`M${String(x(parent.lane ?? 0))} ${String(y(parent.tick))} H${String(x(lane))}`} className="pm-lanes__junction" />}
              <line x1={x(lane)} x2={x(lane)} y1={y(first)} y2={y(last)} className={lane === 0 ? "pm-lanes__stem" : "pm-lanes__child"} />
              {playing ? <line x1={x(lane) + 3} x2={x(lane) + 3} y1={y(first)} y2={y(last)} className="pm-lanes__rail" /> : null}
              {list.map((n) => {
                const cx = x(lane);
                const cy = y(n.tick);
                const glyph =
                  n.kind === "start" ? <rect x={cx - 4} y={cy - 4} width={8} height={8} />
                  : n.kind === "tick" ? <path d={`M${String(cx - 4)} ${String(cy)} H${String(cx + 4)}`} />
                  : n.kind === "predecision" ? <path d={`M${String(cx + 2)} ${String(cy - 4)} H${String(cx - 2)} V${String(cy + 4)} H${String(cx + 2)}`} />
                  : <path d={`M${String(cx - 5)} ${String(cy)} H${String(cx + 5)} M${String(cx - 5)} ${String(cy - 3)} V${String(cy + 3)} M${String(cx + 5)} ${String(cy - 3)} V${String(cy + 3)}`} />;
                return (
                  <g key={n.id} className="pm-lanes__node" data-kind={n.kind} onClick={() => onInspect(n.id)}>
                    <circle cx={cx} cy={cy} r={8} className="pm-lanes__hit" />
                    {glyph}
                    {n.id === selectedId ? <circle cx={cx} cy={cy} r={7} className="pm-lanes__ring" /> : null}
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
      <figcaption className="bl-meta">Timelines by branch · time runs downward · 0:00 to {clock(maxTick)} · click a node to inspect it</figcaption>
    </figure>
  );
}
