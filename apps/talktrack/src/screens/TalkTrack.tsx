/**
 * S3 · TalkTrack crisis-comms studio (06a §5 S3, 06b §4–5). Consumes only `TalkView`.
 * Reading order: due row → incoming and pin → Frontier → one open editor group → preview →
 * Send → delivered and open work. Reading, pinning and drafting cost 0s and never reach the
 * engine; only a reviewed Send, an owner request, a paid request, a wait or a read reaches
 * `onIntent`. Arrivals never take focus: the focused control, caret and scroll stay put.
 */
import { RunHeader, SkipLinks } from "@branchlab/core/ui";
import type { DraftView, FrontierRowView, TalkView } from "@branchlab/core/ui";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";
import { Composer } from "../talk/Composer.tsx";
import type { DraftIssue, GroupId } from "../talk/Composer.tsx";
import { MAX_ITEMS } from "../talk/Composer.tsx";
import { DeliveryHistory } from "../talk/DeliveryHistory.tsx";
import { FrontierPanel, IncomingPanel } from "../talk/Frontier.tsx";
import { DueLine, People, PromiseList } from "../talk/Promises.tsx";

export type TalkIntent =
  | { readonly kind: "send"; readonly draft: DraftView }
  | { readonly kind: "request"; readonly command: string }
  | { readonly kind: "assign"; readonly id: string }
  | { readonly kind: "read"; readonly ref: readonly [number, number, number, number] }
  | { readonly kind: "wait"; readonly ticks: number }
  | { readonly kind: "finish" }
  | { readonly kind: "export-replay" };

export interface TalkTrackScreenProps {
  readonly view: TalkView;
  readonly onIntent: (intent: TalkIntent) => void;
  readonly headingRef: Ref<HTMLHeadingElement>;
  readonly status: string;
  /** Why commits are held right now (projection refreshing, busy interval, ended), or null. */
  readonly held?: string | null;
  /** Head identity the view was built from; a different head disarms every review. */
  readonly head?: string;
  /** Wired studio: the incident HUD with its durability notice replaces the plain run header. */
  readonly hud?: ReactNode;
  /** Branch history, export and fork controls, shown under open work. */
  readonly history?: ReactNode;
  readonly previewLines?: (draft: DraftView) => readonly string[];
  readonly problems?: (draft: DraftView) => readonly DraftIssue[];
}

/** The clause a pin adds: the topic and certainty the pinned record itself states (live), else the first topic. */
function pinnedClause(view: TalkView, evidenceId: string) {
  const live = view.live;
  const cite = live?.citable.find((x) => x.id === evidenceId);
  const topic = cite === undefined ? undefined : live?.topics.find((t) => t.id === cite.topic);
  return {
    claim: topic?.id ?? view.options.claims[0]?.id ?? "",
    certainty: cite === undefined || cite.quality === "verified" ? ("confirmed" as const) : ("reported" as const),
    evidence: evidenceId,
    ...(live === undefined ? {} : { cites: [evidenceId] }),
  };
}

export function TalkTrackScreen({ view, onIntent, headingRef, status, held = null, head: headProp, hud, history, previewLines, problems }: TalkTrackScreenProps) {
  const ids = useId();
  const [draft, setDraft] = useState<DraftView>(view.draft);
  const [openGroup, setOpenGroup] = useState<GroupId>("recipients");
  const [note, setNote] = useState("");
  const [pinned, setPinned] = useState<ReadonlySet<string>>(new Set());
  const [sentAt, setSentAt] = useState<string | null>(null);
  const [seen, setSeen] = useState(view.incoming.length);
  const rootRef = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<string | null>(null);
  const anchor = useRef<{ readonly el: Element; readonly top: number } | null>(null);
  // Record the reading anchor before this render commits: the focused control inside the studio,
  // else the first studio region crossing the top of the viewport (06b §4 "lock the anchor").
  if (typeof document !== "undefined" && rootRef.current !== null) {
    const root = rootRef.current;
    const active = document.activeElement;
    const el = active !== null && active !== document.body && root.contains(active)
      ? active
      : [...root.querySelectorAll(".talk-grid section, .talk-grid li")].find((x) => {
        const r = x.getBoundingClientRect();
        return r.bottom > 0 && r.top >= 0;
      }) ?? null;
    anchor.current = el === null ? null : { el, top: el.getBoundingClientRect().top };
  }
  const head = headProp ?? view.header.save.head;
  const lastHead = useRef(head);

  useEffect(() => {
    if (lastHead.current === head) return;
    lastHead.current = head;
    // A head produced by our own Send consumes the draft; a rejected send keeps every field.
    if (sentAt !== null && sentAt !== head) {
      setDraft(view.draft);
      setSentAt(null);
      setPinned(new Set());
    }
  }, [head, sentAt, view.draft]);

  // Preserve focus across interrupts: if an update removed the focused control, return to the
  // control with the same id; arrivals never move focus otherwise (06a §7, G09).
  useLayoutEffect(() => {
    const kept = anchor.current;
    anchor.current = null;
    if (kept !== null && kept.el.isConnected) {
      const moved = kept.el.getBoundingClientRect().top - kept.top;
      if (Math.abs(moved) >= 1) window.scrollBy({ top: moved, behavior: "instant" });
    }
    const active = document.activeElement;
    if (active !== null && active !== document.body) return;
    const id = lastFocus.current;
    if (id === null) return;
    const target = rootRef.current?.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
    target?.focus({ preventScroll: true });
  }, [view]);

  const pin = (evidenceId: string) => {
    setPinned((p) => new Set([...p, evidenceId]));
    if (draft.clauses.length < MAX_ITEMS) setDraft({ ...draft, clauses: [...draft.clauses, pinnedClause(view, evidenceId)] });
    setOpenGroup("claims");
  };

  const live = view.live;
  const unseen = live === undefined ? view.unread : Math.max(0, view.incoming.length - seen);
  const correct = (promiseId: string) => {
    const p = live?.promises.find((x) => x.id === promiseId);
    if (p === undefined) return;
    setDraft({ ...draft, correction: promiseId, recipients: draft.recipients.includes(p.recipientId) ? draft.recipients : [...draft.recipients, p.recipientId] });
    setOpenGroup("accountability");
  };

  return (
    <div
      className="bl-screen talk"
      ref={rootRef}
      onFocusCapture={(event) => {
        const el: EventTarget = event.target;
        if (el instanceof HTMLElement && el.id !== "") lastFocus.current = el.id;
      }}
    >
      <SkipLinks
        links={[
          { href: "#task", label: "Skip to current task" },
          { href: "#composer", label: "Skip to composer" },
          { href: "#evidence", label: "Skip to evidence" },
          { href: "#timeline", label: "Skip to delivered and open work" },
        ]}
      />
      {hud === undefined ? (
        <RunHeader header={view.header} onExport={() => onIntent({ kind: "export-replay" })} extra={<DueLine due={view.due} />} />
      ) : (
        <>
          {hud}
          <div className="talk-dueband">
            <DueLine due={view.due} />
          </div>
        </>
      )}
      <div className="talk-grid">
        <section className="talk-brief" id="task" aria-labelledby="page-title" tabIndex={-1}>
          <h1 id="page-title" tabIndex={-1} ref={headingRef} className="talk-brief__title">
            {view.brief[0] ?? ""}
          </h1>
          {view.brief.slice(1).map((line) => (
            <p key={line} className="talk-brief__line">
              {line}
            </p>
          ))}
        </section>

        <div className="talk-rail">
          <IncomingPanel
            view={view}
            headingId={`${ids}-incoming`}
            unseen={unseen}
            onSeen={() => setSeen(view.incoming.length)}
            pinned={view.pin !== null && pinned.has(view.pin.evidenceId)}
            onPin={() => {
              if (view.pin !== null) pin(view.pin.evidenceId);
            }}
            held={held}
            onRead={(ref) => onIntent({ kind: "read", ref })}
          />
          {live === undefined ? null : <People people={live.people} headingId={`${ids}-people`} />}
          <FrontierPanel
            view={view}
            headingId={`${ids}-frontier`}
            pinned={pinned}
            onPin={(row: FrontierRowView) => pin(row.id)}
            held={held}
            head={head}
            onRequest={(command) => onIntent({ kind: "request", command: command?.id ?? "get-window" })}
            onAssign={(id) => onIntent({ kind: "assign", id })}
          />
        </div>

        <Composer
          view={view}
          draft={draft}
          setDraft={setDraft}
          openGroup={openGroup}
          setOpenGroup={setOpenGroup}
          head={head}
          held={held}
          note={note}
          setNote={setNote}
          status={status}
          onSend={(d) => {
            setSentAt(head);
            onIntent({ kind: "send", draft: d });
          }}
          {...(previewLines === undefined ? {} : { previewLines })}
          {...(problems === undefined ? {} : { problems })}
        />

        <DeliveryHistory view={view} headingId={`${ids}-delivered`} held={held} onWait={(ticks) => onIntent({ kind: "wait", ticks })} onFinish={() => onIntent({ kind: "finish" })}>
          {live === undefined ? null : (
            <>
              <PromiseList promises={live.promises} headingId={`${ids}-promises`} onCorrect={live.ended ? null : correct} />
            </>
          )}
          {history}
        </DeliveryHistory>
      </div>
    </div>
  );
}
