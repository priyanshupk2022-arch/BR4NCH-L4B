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
    expect(titleFor(parseHash(`#/s/${"A".repeat(43)}/e30`))).toBe("Shared moment");
    expect(parseHash("#/maker")).toEqual({ kind: "maker" });
    expect(titleFor(parseHash("#/maker"))).toBe("Scenario Maker");
  });

  it("parses Daily, case and local run routes with their bounded parameters", () => {
    expect(parseHash("#/daily/opsarena")).toEqual({ kind: "daily", seat: "opsarena", practice: false });
    expect(parseHash("#/daily/talktrack?practice=1")).toEqual({ kind: "daily", seat: "talktrack", practice: true });
    expect(parseHash("#/case/checkout-meltdown/1/opsarena")).toEqual({ kind: "case", scenarioId: "checkout-meltdown", revision: "1", seat: "opsarena", seed: null, replay: false });
    expect(parseHash("#/case/checkout-meltdown/1/opsarena?seed=2&mode=replay")).toEqual({ kind: "case", scenarioId: "checkout-meltdown", revision: "1", seat: "opsarena", seed: "2", replay: true });
    expect(parseHash("#/run/0f8c2a8e-1b2c-4d5e-8f90-123456789abc/12")).toEqual({ kind: "run", branchId: "0f8c2a8e-1b2c-4d5e-8f90-123456789abc", index: 12 });
    expect(titleFor(parseHash("#/daily/talktrack"))).toBe("TalkTrack");
  });

  it("rejects malformed Daily, case and run parameters instead of guessing", () => {
    for (const hash of ["#/daily/other", "#/case/Bad_Id/1/opsarena", "#/case/checkout-meltdown/v1/opsarena", "#/case/checkout-meltdown/1/opsarena?seed=-1", "#/run/x/01", "#/run/../3", "#/run/a/5000"]) {
      expect(parseHash(hash).kind, hash).toBe("not-found");
    }
  });
});
