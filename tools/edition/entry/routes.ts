export type SeatId = "opsarena" | "talktrack";

export type Route =
  | { readonly kind: "landing" }
  | { readonly kind: "seat"; readonly seat: SeatId }
  | { readonly kind: "case"; readonly scenarioId: string; readonly revision: string; readonly seat: SeatId; readonly seed: string | null; readonly replay: boolean }
  | { readonly kind: "daily"; readonly seat: SeatId; readonly practice: boolean }
  | { readonly kind: "run"; readonly branchId: string; readonly index: number; readonly view?: "debrief" }
  | { readonly kind: "import" }
  | { readonly kind: "shared"; readonly prefix: "s" | "r" | "p"; readonly payload: string }
  | { readonly kind: "not-found"; readonly hash: string };

const ID = /^[a-z][a-z0-9-]{0,63}$/;
const REVISION = /^(0|[1-9][0-9]*)(\.(0|[1-9][0-9]*)){0,2}$/;
const LOCAL_ID = /^[A-Za-z0-9-]{1,64}$/;
const SEED = /^(0|[1-9][0-9]{0,9})$/;
const INDEX = /^(0|[1-9][0-9]{0,3})$/;
/** 04 §8: at most 4,096 accepted decisions per branch. */
const MAX_DECISIONS = 4096;

function seatOf(value: string | undefined): SeatId | null {
  return value === "opsarena" || value === "talktrack" ? value : null;
}

function query(raw: string): ReadonlyMap<string, string> {
  const at = raw.indexOf("?");
  const out = new Map<string, string>();
  if (at < 0) return out;
  for (const part of raw.slice(at + 1).split("&")) {
    const [k, v] = part.split("=");
    if (k !== undefined && k.length > 0) out.set(k, v ?? "");
  }
  return out;
}

/** Parse a location hash into a route. Pure, total, never throws. */
export function parseHash(hash: string): Route {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  const path = raw.split("?")[0] ?? "";
  const q = query(raw);
  const segments = path.split("/").filter((segment) => segment.length > 0);
  const [head, second, ...rest] = segments;

  if (head === undefined) return { kind: "landing" };
  if (head === "import" && second === undefined) return { kind: "import" };
  if (head === "seat" && rest.length === 0) {
    const seat = seatOf(second);
    if (seat !== null) return { kind: "seat", seat };
  }
  if (head === "daily" && rest.length === 0) {
    const seat = seatOf(second);
    if (seat !== null) return { kind: "daily", seat, practice: q.get("practice") === "1" };
  }
  if (head === "case" && rest.length === 2 && second !== undefined && ID.test(second) && REVISION.test(rest[0] ?? "")) {
    const seat = seatOf(rest[1]);
    const seed = q.get("seed") ?? null;
    if (seat !== null && (seed === null || SEED.test(seed))) return { kind: "case", scenarioId: second, revision: rest[0] ?? "", seat, seed, replay: q.get("mode") === "replay" };
  }
  if (head === "run" && rest.length === 1 && second !== undefined && LOCAL_ID.test(second) && INDEX.test(rest[0] ?? "") && Number(rest[0]) <= MAX_DECISIONS) {
    const run = { kind: "run", branchId: second, index: Number(rest[0]) } as const;
    return q.get("view") === "debrief" ? { ...run, view: "debrief" } : run;
  }
  if ((head === "s" || head === "r" || head === "p") && second !== undefined) {
    return { kind: "shared", prefix: head, payload: [second, ...rest].join("/") };
  }
  return { kind: "not-found", hash };
}

export function titleFor(route: Route): string {
  switch (route.kind) {
    case "landing":
      return "BranchLab";
    case "seat":
    case "daily":
    case "case":
      return route.seat === "opsarena" ? "OpsArena" : "TalkTrack";
    case "run":
      return route.view === "debrief" ? "Debrief" : "Run";
    case "import":
      return "Import";
    case "shared":
      return route.prefix === "r" ? "Shared moment" : route.prefix === "p" ? "Sender’s summary" : "Shared link unavailable";
    case "not-found":
      return "Page not found";
  }
}
