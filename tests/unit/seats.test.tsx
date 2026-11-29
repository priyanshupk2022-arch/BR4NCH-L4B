import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { loadCatalogue, seatCatalogue } from "@branchlab/core/catalogue";
import type { Catalogue } from "@branchlab/core/catalogue";
import { opsarenaSeat } from "@branchlab/opsarena";
import { talktrackSeat } from "@branchlab/talktrack";
import { buildCatalogueModule } from "../../tools/catalogue/vite-plugin.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
let catalogue: Catalogue;

beforeAll(() => {
  catalogue = loadCatalogue(buildCatalogueModule({ root }));
}, 120_000);

describe("seat modules", () => {
  it("export id, seat, title, route and a component", () => {
    expect(opsarenaSeat).toMatchObject({ id: "opsarena", seat: "ops", title: "OpsArena", route: "#/seat/opsarena" });
    expect(talktrackSeat).toMatchObject({ id: "talktrack", seat: "talk", title: "TalkTrack", route: "#/seat/talktrack" });
    expect(typeof opsarenaSeat.Component).toBe("function");
    expect(typeof talktrackSeat.Component).toBe("function");
  });

  it.each([opsarenaSeat, talktrackSeat])("renders one h1, the build ID and only its own admitted cases for $id", (seat) => {
    const own = seatCatalogue(catalogue, seat.seat);
    const html = renderToStaticMarkup(<seat.Component headingRef={null} buildId="abc123def456" catalogue={own} />);
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain(seat.title);
    expect(html).toContain("abc123def456");
    expect(own.items.length).toBeGreaterThan(0);
    for (const item of catalogue.items) {
      if (item.seat === seat.seat) expect(html).toContain(item.scenarioId);
      else expect(html).not.toContain(item.scenarioId);
    }
    expect(html).toContain("Run checked witness");
  });
});
