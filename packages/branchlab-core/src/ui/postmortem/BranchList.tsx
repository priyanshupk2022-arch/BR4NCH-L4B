/**
 * Chronological list (06b "Keyboard and phone"): the same records as the tree, in time order,
 * with distinct Inspect and Fork targets per row. One bounded page of rows is rendered at a time
 * with earlier/later paging, so a 4,096-decision history never renders every row.
 */
import { useState } from "react";
import type { TreeNodeView } from "../view.ts";

export const LIST_PAGE = 40;

export interface BranchListProps {
  readonly nodes: readonly TreeNodeView[];
  readonly selectedId: string;
  readonly label: (n: TreeNodeView) => string;
  readonly onInspect: (nodeId: string) => void;
  readonly onFork: (nodeId: string) => void;
}

export function BranchList({ nodes, selectedId, label, onInspect, onFork }: BranchListProps) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(nodes.length / LIST_PAGE));
  const current = Math.min(page, pages - 1);
  const rows = nodes.slice(current * LIST_PAGE, current * LIST_PAGE + LIST_PAGE);
  return (
    <>
      <ol className="pm-list" aria-label={`Chronological boundaries, page ${String(current + 1)} of ${String(pages)}`}>
        {rows.map((n) => (
          <li key={n.id} className="pm-list__row" aria-current={n.id === selectedId ? "true" : undefined}>
            <span className="pm-list__label">{label(n)}</span>
            <span className="pm-list__actions">
              <button type="button" className="bl-button bl-button--quiet" onClick={() => onInspect(n.id)} aria-pressed={n.id === selectedId}>
                Inspect
              </button>
              <button type="button" className="bl-button bl-button--quiet pm-list__fork" data-sfx="fork" onClick={() => onFork(n.id)}>
                Fork
                <span className="bl-visually-hidden"> from {label(n)}</span>
              </button>
            </span>
          </li>
        ))}
      </ol>
      {pages > 1 ? (
        <div className="pm-pager">
          <button type="button" className="bl-button bl-button--quiet" disabled={current === 0} onClick={() => setPage(Math.max(0, current - 1))}>
            Earlier boundaries
          </button>
          <span className="bl-meta">
            Page {current + 1} of {pages} · {nodes.length} boundaries
          </span>
          <button type="button" className="bl-button bl-button--quiet" disabled={current >= pages - 1} onClick={() => setPage(Math.min(pages - 1, current + 1))}>
            Later boundaries
          </button>
        </div>
      ) : null}
    </>
  );
}
