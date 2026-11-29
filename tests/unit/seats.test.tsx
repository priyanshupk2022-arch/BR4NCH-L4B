import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { opsarenaSeat } from "@branchlab/opsarena";
import { talktrackSeat } from "@branchlab/talktrack";

describe("seat modules", () => {
  it("export id, title, route and a component", () => {
    expect(opsarenaSeat).toMatchObject({ id: "opsarena", title: "OpsArena", route: "#/seat/opsarena" });
    expect(talktrackSeat).toMatchObject({ id: "talktrack", title: "TalkTrack", route: "#/seat/talktrack" });
    expect(typeof opsarenaSeat.Component).toBe("function");
    expect(typeof talktrackSeat.Component).toBe("function");
  });

  it.each([opsarenaSeat, talktrackSeat])("renders one h1 and the build ID for $id", (seat) => {
    const html = renderToStaticMarkup(<seat.Component headingRef={null} buildId="abc123def456" />);
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain(seat.title);
    expect(html).toContain("abc123def456");
  });
});
