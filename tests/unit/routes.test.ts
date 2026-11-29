import { describe, expect, it } from "vitest";
import { parseHash, titleFor } from "../../tools/edition/entry/routes.ts";

describe("parseHash", () => {
  it.each(["", "#", "#/", "/"])("treats %j as the landing route", (hash) => {
    expect(parseHash(hash)).toEqual({ kind: "landing" });
  });

  it("parses both seat routes", () => {
    expect(parseHash("#/seat/opsarena")).toEqual({ kind: "seat", seat: "opsarena" });
    expect(parseHash("#/seat/talktrack")).toEqual({ kind: "seat", seat: "talktrack" });
  });

  it("parses the import route", () => {
    expect(parseHash("#/import")).toEqual({ kind: "import" });
  });

  it.each(["s", "r", "p"] as const)("routes shared prefix %s to the local import fallback", (prefix) => {
    expect(parseHash(`#/${prefix}/abc/def`)).toEqual({ kind: "shared", prefix, payload: "abc/def" });
  });

  it("reports unknown routes with the original hash", () => {
    expect(parseHash("#/seat/other")).toEqual({ kind: "not-found", hash: "#/seat/other" });
    expect(parseHash("#/seat/opsarena/extra")).toEqual({ kind: "not-found", hash: "#/seat/opsarena/extra" });
    expect(parseHash("#/s")).toEqual({ kind: "not-found", hash: "#/s" });
  });

  it("ignores a query string and gives each route a title", () => {
    expect(parseHash("#/seat/talktrack?x=1")).toEqual({ kind: "seat", seat: "talktrack" });
    expect(titleFor({ kind: "seat", seat: "opsarena" })).toBe("OpsArena");
    expect(titleFor(parseHash("#/s/zzz"))).toBe("Shared link unavailable");
  });
});
