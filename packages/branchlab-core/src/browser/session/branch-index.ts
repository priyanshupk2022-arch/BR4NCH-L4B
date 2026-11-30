/**
 * Branch index (04 §8 "Persistent prefix graph", §11 "Fork/tree and comparison"; 06b tree/list).
 * One ordered record set serves both the branching DAG and the chronological list. Records are
 * built from the immutable boundary handles the gateway already indexed for every branch, so a
 * selection maps to its fork cursor in O(1) and nothing is replayed, hashed or stored here.
 *
 * Kinds on one branch path, in order at each handle:
 *   start        cursor [0,0]
 *   tick         every tick crossed by an input, including mid-wait and paid-busy microstates
 *   predecision  the prestate of decision n (prefix n−1); equal-time decisions keep their own rows
 *   endpoint     the branch head, including its last accepted input
 * A child branch owns its handles from its fork cursor onward; its first record names the
 * ancestor record that owns the fork cursor as its parent.
 */
import type { Cursor, JournalRow } from "../../contracts/replay.ts";
import type { Branch, Session } from "../../engine/applyAction.ts";
import type { Boundary } from "../../engine/replay.ts";

export type BoundaryKind = "start" | "tick" | "predecision" | "endpoint";

export interface BoundaryRecord {
  /** Stable identity: branch + exact cursor + kind (+ decision for a predecision). */
  readonly nodeId: string;
  readonly branchId: string;
  readonly cursor: Cursor;
  readonly tick: number;
  readonly kind: BoundaryKind;
  /** Predecision: the decision n it precedes. Otherwise the last accepted decision on this prefix. */
  readonly decision: number;
  /** Label of the last accepted input on this prefix, or null at the start. */
  readonly lastInput: string | null;
  /** A multi-tick input in progress at this handle: wait (interruptible) or a compulsory/paid operation. */
  readonly inside: { readonly verb: string; readonly label: string; readonly elapsed: number; readonly cost: number; readonly interruptible: boolean } | null;
  readonly parentNodeId: string | null;
  readonly depth: number;
  readonly lane: number;
  /** The handle is indexed in this tab, so Fork is a pointer copy. */
  readonly ready: boolean;
  readonly terminal: boolean;
}

export interface BranchIndex {
  readonly records: readonly BoundaryRecord[];
  /** Chronological order: tick, then cursor, then kind order, then lane. */
  readonly chronological: readonly BoundaryRecord[];
  readonly byNode: ReadonlyMap<string, BoundaryRecord>;
  readonly lanes: ReadonlyMap<string, number>;
  /** Branch IDs in creation order (Original first). */
  readonly order: readonly string[];
}

const KIND_ORDER: Readonly<Record<BoundaryKind, number>> = { start: 0, tick: 1, predecision: 2, endpoint: 3 };

export function nodeIdOf(branchId: string, cursor: Cursor, kind: BoundaryKind, decision: number): string {
  return `${branchId}:${String(cursor[0])}:${String(cursor[1])}:${kind}${kind === "predecision" ? `:${String(decision)}` : ""}`;
}

function same(a: Cursor, b: Cursor): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

/** Last handle with cursor index i on a path (the prestate of decision i + 1). */
function lastAt(boundaries: readonly Boundary[], i: number): number {
  let found = -1;
  for (let p = 0; p < boundaries.length; p += 1) if (boundaries[p]?.cursor[0] === i) found = p;
  return found;
}

function depthOf(session: Session, b: Branch): number {
  let depth = 0;
  let parent = b.parent;
  const seen = new Set<string>([b.branchId]);
  while (parent !== null) {
    if (seen.has(parent.branchId)) break;
    seen.add(parent.branchId);
    depth += 1;
    parent = session.branches.get(parent.branchId)?.parent ?? null;
  }
  return depth;
}

/** Position on `b` of its fork handle (0 for a root). */
function forkPosition(b: Branch): number {
  if (b.parent === null) return 0;
  const cursor = b.parent.cursor;
  for (let p = b.boundaries.length - 1; p >= 0; p -= 1) {
    const x = b.boundaries[p];
    if (x !== undefined && same(x.cursor, cursor)) return p;
  }
  return 0;
}

export interface IndexOptions {
  /** Human label of an input row (catalogue action label, wait, read, diagnose, finish). */
  readonly labelOf: (row: JournalRow) => string;
  /** Label of an action ID for an input in progress. */
  readonly verbLabel: (verb: string) => string;
}

export function branchIndex(session: Session, options: IndexOptions): BranchIndex {
  const order = [...session.branches.keys()];
  const lanes = new Map<string, number>();
  order.forEach((id, i) => lanes.set(id, i));
  const records: BoundaryRecord[] = [];
  // Records per branch keyed by cursor, used to resolve the owner of an inherited fork cursor.
  const owned = new Map<string, Map<string, BoundaryRecord>>();
  const ownerRecord = (branchId: string, cursor: Cursor, guard: Set<string>): BoundaryRecord | null => {
    if (guard.has(branchId)) return null;
    guard.add(branchId);
    const b = session.branches.get(branchId);
    if (b === undefined) return null;
    const mine = owned.get(branchId)?.get(`${String(cursor[0])}:${String(cursor[1])}`);
    if (mine !== undefined) return mine;
    return b.parent === null ? null : ownerRecord(b.parent.branchId, cursor, guard);
  };
  // Parents before children: creation order already guarantees it for forks made in this tab;
  // restored runs are sorted by lineage depth so a parent is always indexed first.
  const ordered = [...session.branches.values()].sort((x, y) => depthOf(session, x) - depthOf(session, y));
  for (const b of ordered) {
    const depth = depthOf(session, b);
    const lane = lanes.get(b.branchId) ?? 0;
    const from = forkPosition(b);
    const mine = new Map<string, BoundaryRecord>();
    owned.set(b.branchId, mine);
    // Prestate positions: decision n's prestate is the last handle with cursor index n−1.
    const prestate = new Map<number, number[]>();
    for (let n = 1; n <= b.rows.length; n += 1) {
      const p = lastAt(b.boundaries, n - 1);
      const list = prestate.get(p) ?? [];
      list.push(n);
      prestate.set(p, list);
    }
    let previous: string | null = null;
    if (b.parent !== null) previous = ownerRecord(b.parent.branchId, b.parent.cursor, new Set())?.nodeId ?? null;
    const headPos = b.boundaries.length - 1;
    for (let p = from; p <= headPos; p += 1) {
      const handle = b.boundaries[p];
      if (handle === undefined) continue;
      const [i, elapsed] = handle.cursor;
      const lastRow = i === 0 ? null : b.rows[i - 1] ?? null;
      const lastInput = lastRow === null ? null : options.labelOf(lastRow);
      const active = handle.state.active;
      const inside = active !== null && elapsed < active.cost
        ? { verb: active.verb, label: options.verbLabel(active.verb), elapsed, cost: active.cost, interruptible: active.interruptible }
        : null;
      const kinds: { kind: BoundaryKind; decision: number }[] = [];
      if (i === 0 && elapsed === 0 && b.parent === null) kinds.push({ kind: "start", decision: 0 });
      // A child's fork handle is the parent's tick; the child owns only its decisions and head there.
      if (elapsed > 0 && !(b.parent !== null && p === from)) kinds.push({ kind: "tick", decision: i });
      for (const n of prestate.get(p) ?? []) kinds.push({ kind: "predecision", decision: n });
      if (p === headPos) kinds.push({ kind: "endpoint", decision: i });
      for (const k of kinds) {
        const nodeId = nodeIdOf(b.branchId, handle.cursor, k.kind, k.decision);
        const record: BoundaryRecord = {
          nodeId, branchId: b.branchId, cursor: handle.cursor, tick: handle.tick, kind: k.kind, decision: k.decision, lastInput, inside,
          parentNodeId: depth === 0 ? null : previous, depth, lane, ready: true, terminal: handle.state.terminal !== null,
        };
        records.push(record);
        if (!mine.has(`${String(i)}:${String(elapsed)}`)) mine.set(`${String(i)}:${String(elapsed)}`, record);
        // A root's records are flat (outline level 1); a child's records all hang under its fork node.
        if (depth === 0) previous = null;
      }
    }
  }
  const byNode = new Map(records.map((r) => [r.nodeId, r]));
  const chronological = [...records].sort((x, y) => x.tick - y.tick || x.cursor[0] - y.cursor[0] || x.cursor[1] - y.cursor[1] || KIND_ORDER[x.kind] - KIND_ORDER[y.kind] || x.decision - y.decision || x.lane - y.lane);
  return { records: treeOrder(records), chronological, byNode, lanes, order };
}

/** Outline order: each child branch's records follow the record they fork from. */
function treeOrder(records: readonly BoundaryRecord[]): BoundaryRecord[] {
  const roots = records.filter((r) => r.depth === 0);
  const children = new Map<string, BoundaryRecord[]>();
  for (const r of records) {
    if (r.depth === 0 || r.parentNodeId === null) continue;
    const list = children.get(r.parentNodeId) ?? [];
    list.push(r);
    children.set(r.parentNodeId, list);
  }
  const out: BoundaryRecord[] = [];
  const seen = new Set<string>();
  const visit = (r: BoundaryRecord) => {
    if (seen.has(r.nodeId)) return;
    seen.add(r.nodeId);
    out.push(r);
    for (const c of children.get(r.nodeId) ?? []) visit(c);
  };
  for (const r of roots) visit(r);
  for (const r of records) visit(r);
  return out;
}

/** The fork cursor of a record: its own handle (prefix n−1 for a predecision n). */
export function forkCursor(record: BoundaryRecord): Cursor {
  return record.cursor;
}
