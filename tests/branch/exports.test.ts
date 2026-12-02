/**
 * `npm run test:exports` (Vitest half) · the two standalone documents (04 §6 Postmortem, 06b
 * card/report, AC-25, AC-36). Built from the real engine debrief of a played flagship: one card
 * and one ten-group report, escaped, self-contained, with embedded fonts and credits, and a
 * spoiler-safe card.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { cardHtml, reportHtml } from "@branchlab/core/export";
import { MemoryStore } from "@branchlab/core/local";
import type { SessionStore } from "@branchlab/core/session";
import { debriefOf } from "@branchlab/core/session/debrief";
import { cardView, reportDoc } from "@branchlab/core/session/postmortem";
import { deskView } from "@branchlab/core/session/views";
import type { Json } from "@branchlab/core/engine";
import { assertSelfContained } from "../../tools/edition/portable.mjs";
import { bundled, flagship, headOf, storeOn } from "../local/support.ts";
import { witness } from "./flagship.ts";

beforeAll(() => {
  bundled();
}, 180_000);

let n = 0;
function act(store: SessionStore, branchId: string, verb: string, args: Json): void {
  const r = store.issue(branchId, headOf(store, branchId), verb, args, `x-${String((n += 1))}`);
  if (!r.ok) throw new Error(`${verb}: ${r.message}`);
}

async function played() {
  const store = await storeOn(new MemoryStore());
  const item = flagship("ops");
  const run = store.startRun({ item, startId: item.starts[0]?.id ?? "", mode: "standard", daily: null });
  for (const i of witness(item, "policyA")) act(store, run.branchId, i.verb, i.args);
  const f = store.forkBefore(run.branchId, headOf(store, run.branchId), 3, "x-fork");
  if (!f.ok) throw new Error("fork");
  for (const i of witness(item, "policyB").slice(2)) act(store, f.branchId, i.verb, i.args);
  store.rename(f.branchId, `<script>alert("x")</script> & "quotes"`);
  const desk = deskView(store.getSnapshot(), run.branchId, [{ seat: "ops", id: "opsarena", title: "OpsArena", verb: "", sentence: "", route: "#/seat/opsarena" }], null, null);
  if (desk === null) throw new Error("desk");
  const data = debriefOf(store, run.branchId, null, f.branchId, desk.header);
  if (data === null) throw new Error("debrief");
  return data;
}

describe("standalone card and full report", () => {
  it("the card holds every §5 field, a 1200×900 artboard and its text view, and withholds cause and decisive input", async () => {
    const data = await played();
    const html = cardHtml({ card: cardView(data, null), companion: "checkout-moment.branchlab-replay.json" });
    assertSelfContained(html);
    expect(html).not.toMatch(/<script\b/i);
    expect(html).toContain("default-src 'none'");
    expect(html).toContain('aria-label="Incident Postmortem Card, 1200 by 900"');
    expect(html).toContain("aspect-ratio: 4 / 3");
    for (const field of ["East checkout promotion", "checkout-meltdown@", "OpsArena · Seed 0 · Edition 1", "Time to restore 3:00", "persons affected", "500 offers without basket recommendations × $0.50 · $250.00 estimated contribution lost", "Open with companion replay file", "checkout-moment.branchlab-replay.json", "Card text"]) {
      expect(html).toContain(field);
    }
    expect(html).toMatch(/url\("data:font\/woff2;base64,/);
    expect(html).toContain("SIL Open Font License");
    for (const hidden of ["Bypass regional", "Return checkout image", "pool-hold", "Pool hold", "release-trigger", "Release trigger", "Diagnosis"]) expect(html).not.toContain(hidden);
  });

  it("the full report has the ten groups, escapes every value and names unavailable facts", async () => {
    const data = await played();
    const html = reportHtml(reportDoc(data, null), "checkout-moment.branchlab-replay.json");
    assertSelfContained(html);
    const groups = [...html.matchAll(/<h2 id="g\d+">([^<]+)<\/h2>/g)].map((m) => m[1]);
    expect(groups).toEqual([
      "1 · Seat and physical outcomes", "2 · Assessment horizon", "3 · Four independent axes", "4 · Reason references and units", "5 · Chronology",
      "6 · Submitted diagnosis", "7 · Customer and feature cost", "8 · Billing scope", "9 · Open owners, checks and contacts", "10 · Selected equal-horizon comparison",
    ]);
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &quot;quotes&quot;");
    expect(html).toContain("Service Recovery");
    expect(html).toContain("Communication &amp; Promise Integrity");
    expect(html).toContain("Billing scope unavailable");
    expect(html).toContain("<thead>");
    expect(html).toContain("break-before: page");
  });
});
