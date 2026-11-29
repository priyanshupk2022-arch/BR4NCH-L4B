export type SeatId = "opsarena" | "talktrack";

export type Route =
  | { readonly kind: "landing" }
  | { readonly kind: "seat"; readonly seat: SeatId }
  | { readonly kind: "import" }
  | { readonly kind: "shared"; readonly prefix: "s" | "r" | "p"; readonly payload: string }
  | { readonly kind: "not-found"; readonly hash: string };

/** Parse a location hash into a route. Pure, total, never throws. */
export function parseHash(hash: string): Route {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  const path = raw.split("?")[0] ?? "";
  const segments = path.split("/").filter((segment) => segment.length > 0);
  const [head, second, ...rest] = segments;

  if (head === undefined) return { kind: "landing" };
  if (head === "import" && second === undefined) return { kind: "import" };
  if (head === "seat" && rest.length === 0) {
    if (second === "opsarena" || second === "talktrack") return { kind: "seat", seat: second };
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
      return route.seat === "opsarena" ? "OpsArena" : "TalkTrack";
    case "import":
      return "Import";
    case "shared":
      return "Shared link unavailable";
    case "not-found":
      return "Page not found";
  }
}
