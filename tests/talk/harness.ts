/**
 * Engine-level harness for the M7 studio suites: the real bundled TalkTrack and OpsArena
 * scenarios, a real session through the one command gateway, and the same feed → view mappings
 * the seats render (`talkView`, `verificationView`). Nothing here computes an expected value.
 */
import { evaluateRun, makeStart, openSession, projectSeat } from "@branchlab/core/engine";
import type { CompiledScenario, Grade, Json, RunState, Session } from "@branchlab/core/engine";
import { CommandGateway, feedState } from "@branchlab/core/session";
import type { FeedState } from "@branchlab/core/session";
import { sendInput, talkView } from "@branchlab/core/session/talk";
import { verificationView } from "@branchlab/core/session/verify";
import type { DraftView, RunHeaderView, TalkView, VerificationView } from "@branchlab/core/ui";
import { flagship, newId } from "../local/support.ts";

export const HEADER: RunHeaderView = {
  incident: "harness",
  seatTitle: "TalkTrack",
  seed: 0,
  edition: "Edition 1",
  mode: null,
  playing: { id: "main", name: "Original", title: null, parentId: null, parentName: null, from: null },
  lastAccepted: null,
  clock: { tick: 0, horizon: 40, mode: "holding", busyUntil: null, busyLabel: null },
  save: { state: "saved-on-device", head: "harness", tick: 0 },
};

export class Run {
  readonly c: CompiledScenario;
  readonly seat: "talk" | "ops";
  session: Session;
  private readonly gw = new CommandGateway(newId);

  constructor(seat: "talk" | "ops", seed: string) {
    this.seat = seat;
    this.c = flagship(seat).compiled;
    const startId = [...this.c.starts.values()].find((s) => s.seed === seed)?.id ?? "";
    this.session = openSession(this.c, makeStart(this.c, { startId, seat, dailyDate: null, dailyEdition: null }), "root", "main");
  }

  state(branch = "main"): RunState {
    const b = this.session.branches.get(branch);
    if (b === undefined) throw new Error(`no branch ${branch}`);
    return b.head.state;
  }

  feed(branch = "main"): FeedState {
    return feedState(projectSeat(this.c, this.state(branch), this.seat), []);
  }

  view(branch = "main"): TalkView {
    return talkView({ compiled: this.c, feed: this.feed(branch), header: HEADER });
  }

  verify(branch = "main"): VerificationView {
    return verificationView({ compiled: this.c, feed: this.feed(branch), header: HEADER });
  }

  grade(branch = "main"): Grade {
    return evaluateRun(this.c, this.state(branch));
  }

  head(branch = "main"): string {
    return this.session.branches.get(branch)?.head.digest ?? "";
  }

  /** Issue one input; throws with the typed rejection when the engine refuses it. */
  act(verb: string, args: Json = {}, branch = "main"): void {
    const out = this.gw.input(this.session, branch, this.head(branch), verb, args, this.gw.requestId());
    if (!out.response.ok) throw new Error(`${verb} rejected: ${out.response.code} ${out.response.message}`);
    this.session = out.session;
  }

  wait(ticks: number, branch = "main"): void {
    this.act("wait", { ticks }, branch);
  }

  /** Send a draft exactly as the studio's named Send would. */
  send(draft: DraftView, branch = "main"): string {
    const view = this.view(branch);
    const input = sendInput(this.c, this.feed(branch), view, draft);
    if (input === null) throw new Error("no send action");
    this.act(input.verb, input.args, branch);
    return input.verb;
  }

  /** Fork before decision `n` (selecting decision n means prefix n-1) into `child`. */
  forkBefore(decision: number, child: string, branch = "main"): void {
    const b = this.session.branches.get(branch);
    // The boundary just before decision n is the last one of prefix n-1 (after its full cost).
    const cursor = b?.boundaries.findLast((x) => x.cursor[0] === decision - 1)?.cursor;
    if (b === undefined || cursor === undefined) throw new Error("no boundary");
    const out = this.gw.fork(this.session, branch, b.head.digest, cursor, child, this.gw.requestId());
    if (!out.response.ok) throw new Error(`fork rejected: ${out.response.code}`);
    this.session = out.session;
  }
}

/** A draft with the given fields over the studio's empty draft. */
export function draft(view: TalkView, patch: Partial<DraftView>): DraftView {
  return { ...view.draft, ...patch };
}
