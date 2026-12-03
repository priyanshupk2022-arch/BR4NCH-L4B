/**
 * Branching DAG (06b "Tree anatomy", 04 §8 persistent prefix graph). The accessible tree is one
 * tab stop with roving focus over the shared record set. `Multiverse` draws the same records as
 * coloured timelines (time runs right, one line per branch, forks curve out of their parent
 * boundary): start square, boundary dots, a larger endpoint dot, a glowing Playing line and a
 * ring on the inspected boundary. The drawing is a pointer shortcut only: clicking a point
 * inspects it, and every action stays in the keyboard tree and the chronological list.
 */
import { useState } from "react";
import { clock } from "../format.ts";
import { Tree } from "../primitives.tsx";
import type { TreeItem } from "../primitives.tsx";
import type { TreeNodeView } from "../view.ts";

export interface BranchTreeProps {
  readonly nodes: readonly TreeNodeView[];
  readonly selectedId: string;
  readonly label: (n: TreeNodeView) => string;
  readonly onInspect: (nodeId: string) => void;
}

export function BranchTree({ nodes, selectedId, label, onInspect }: BranchTreeProps) {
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
    </div>
  );
}

const STEP = 30;
const ROW = 44;
const PAD_X = 18;
const PAD_TOP = 26;
const NAME_W = 112;

export interface MultiverseProps {
  readonly nodes: readonly TreeNodeView[];
  readonly selectedId: string;
  readonly playingId: string;
  readonly branchName: (branchId: string) => string;
  readonly onInspect: (nodeId: string) => void;
}

/**
 * The multiverse: every branch as one coloured timeline, time running right, forks joining their
 * parent boundary. Drawn from the same tree records as the keyboard tree (lane, tick, kind); the
 * Playing timeline is thicker and the inspected boundary ringed. A pointer shortcut only
 * (aria-hidden): every action stays in the keyboard tree and the chronological list.
 */
export function Multiverse({ nodes, selectedId, playingId, branchName, onInspect }: MultiverseProps) {
  if (nodes.length === 0 || !nodes.every((n) => n.lane !== undefined)) return null;
  const lanes = Math.max(1, ...nodes.map((n) => (n.lane ?? 0) + 1));
  const maxTick = Math.max(1, ...nodes.map((n) => n.tick));
  // At least 16 ticks (8:00) of track, so a short run still reads as a timeline.
  const width = NAME_W + PAD_X * 2 + Math.max(16, maxTick) * STEP;
  const height = PAD_TOP + lanes * ROW + 8;
  const byBranch = new Map<string, TreeNodeView[]>();
  for (const n of nodes) {
    const list = byBranch.get(n.branchId) ?? [];
    list.push(n);
    byBranch.set(n.branchId, list);
  }
  const x = (tick: number) => NAME_W + PAD_X + tick * STEP;
  const y = (lane: number) => PAD_TOP + lane * ROW + ROW / 2;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const every = maxTick <= 8 ? 2 : maxTick <= 24 ? 4 : 8;
  const marks: number[] = [];
  for (let t = 0; t <= maxTick; t += every) marks.push(t);
  return (
    <figure className="pm-lanes" aria-hidden="true">
      <svg viewBox={`0 0 ${String(width)} ${String(height)}`} width={width} height={height} focusable="false" className="pm-lanes__svg">
        {marks.map((t) => (
          <g key={t} className="pm-lanes__time">
            <line x1={x(t)} x2={x(t)} y1={PAD_TOP - 6} y2={height - 4} />
            <text x={x(t)} y={14}>
              {clock(t)}
            </text>
          </g>
        ))}
        {[...byBranch.entries()].map(([branchId, list]) => {
          const lane = list[0]?.lane ?? 0;
          const first = Math.min(...list.map((n) => n.tick));
          const last = Math.max(...list.map((n) => n.tick));
          const parentId = list[0]?.parentNodeId ?? null;
          const parent = parentId === null ? undefined : byId.get(parentId);
          const playing = branchId === playingId;
          const name = branchName(branchId);
          return (
            <g key={branchId} className={`${playing ? "pm-lanes__playing" : "pm-lanes__branch"} pm-lanes__lane--${String(lane % 4)}`}>
              <text x={8} y={y(lane) + 5} className="pm-lanes__name">
                {name.length > 14 ? `${name.slice(0, 13)}…` : name}
              </text>
              {playing ? <line x1={x(first)} x2={x(last)} y1={y(lane)} y2={y(lane)} className="pm-lanes__glow" /> : null}
              {parent === undefined ? null : <path d={`M${String(x(parent.tick))} ${String(y(parent.lane ?? 0))} C${String(x(parent.tick) + STEP)} ${String(y(parent.lane ?? 0))} ${String(x(first) - STEP)} ${String(y(lane))} ${String(x(first))} ${String(y(lane))}`} className="pm-lanes__junction" />}
              <line x1={x(first)} x2={x(last)} y1={y(lane)} y2={y(lane)} className={lane === 0 ? "pm-lanes__stem" : "pm-lanes__child"} />
              {list.map((n) => {
                const cx = x(n.tick);
                const cy = y(lane);
                return (
                  <g key={n.id} className="pm-lanes__node" data-kind={n.kind} onClick={() => onInspect(n.id)}>
                    <circle cx={cx} cy={cy} r={11} className="pm-lanes__hit" />
                    {n.kind === "start" ? <rect x={cx - 5} y={cy - 5} width={10} height={10} rx={2} /> : <circle cx={cx} cy={cy} r={n.kind === "endpoint" ? 6 : n.kind === "predecision" ? 5 : 3.5} className="pm-lanes__dot" />}
                    {n.id === selectedId ? <circle cx={cx} cy={cy} r={10} className="pm-lanes__ring" /> : null}
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
      <figcaption className="bl-meta">Multiverse · one line per branch · time runs right, 0:00 to {clock(maxTick)} · tap a point to inspect it</figcaption>
    </figure>
  );
}
