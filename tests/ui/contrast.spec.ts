/**
 * `npm run test:contrast` (V6 contrast bullet): recompute the 06b §2 ledger from the emitted
 * CSS in the browser, then audit every rendered text node, control boundary, state mark and
 * focus ring on each screen and state, including hover, pressed, armed and disabled.
 */
import { expect, test } from "@playwright/test";
import { GRAPHIC_INKS, PUBLISHED, SUBSTRATES, TEXT_INKS, contrast, hexToRgb } from "../support/contrast.ts";
import { SITE, WALKTHROUGH, auditContrast, auditFocusRings, fixture, open, openAllDetails } from "./support.ts";

test.describe("ledger recomputed from emitted CSS", () => {
  for (const [label, url] of [
    ["release site", `${SITE}#/`],
    ["QA shell", "/renamed-qa-shell/#/"],
  ] as const) {
    test(`${label}: 48 text pairs ≥ 7:1, 12 graphical pairs ≥ 3:1, action label ≥ 7:1 in every state`, async ({ page }) => {
      await page.goto(url);
      const names = [...TEXT_INKS, ...GRAPHIC_INKS, ...SUBSTRATES, "--action-ink", "--action-fill", "--action-hover", "--action-down"];
      const values = await page.evaluate((list) => {
        const probe = document.createElement("span");
        document.body.append(probe);
        const out: Record<string, string> = {};
        for (const name of list) {
          probe.style.color = `var(${name})`;
          const m = /rgb\((\d+), (\d+), (\d+)\)/.exec(getComputedStyle(probe).color);
          out[name] = m === null ? "" : `#${[m[1], m[2], m[3]].map((v) => Number(v).toString(16).padStart(2, "0")).join("")}`;
        }
        probe.remove();
        return out;
      }, names);
      const rgb = (name: string) => hexToRgb(values[name] ?? "");
      let text = 0;
      let graphic = 0;
      for (const ink of TEXT_INKS) {
        SUBSTRATES.forEach((surface, i) => {
          const ratio = contrast(rgb(ink), rgb(surface));
          expect(ratio, `${ink} on ${surface}`).toBeGreaterThanOrEqual(7);
          expect(Math.abs(ratio - (PUBLISHED[ink]?.[i] ?? 0))).toBeLessThan(0.011);
          text += 1;
        });
      }
      for (const ink of GRAPHIC_INKS) {
        for (const surface of SUBSTRATES) {
          expect(contrast(rgb(ink), rgb(surface)), `${ink} on ${surface}`).toBeGreaterThanOrEqual(3);
          graphic += 1;
        }
      }
      expect([text, graphic]).toEqual([48, 12]);
      for (const fill of ["--action-fill", "--action-hover", "--action-down"]) expect(contrast(rgb("--action-ink"), rgb(fill)), fill).toBeGreaterThanOrEqual(7);
    });
  }
});

test.describe("rendered contrast on every screen and state", () => {
  for (const f of WALKTHROUGH) {
    test(`${f.id}: text ≥ 7:1, controls, marks and focus rings ≥ 3:1`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await open(page, f);
      await openAllDetails(page);
      expect(await auditContrast(page)).toEqual([]);
      expect(await auditFocusRings(page)).toEqual([]);
    });
  }

  test("release site routes and the credits disclosure", async ({ page }) => {
    for (const hash of ["#/", "#/seat/opsarena", "#/seat/talktrack", "#/import", "#/s/expired"]) {
      await page.goto(`${SITE}${hash}`);
      await expect(page.locator("h1")).toHaveCount(1);
      if (hash.startsWith("#/seat/")) await page.locator(".bl-desk").waitFor();
      if (hash === "#/seat/opsarena") {
        await page.getByText("Reference plays · reveals a solution").click();
        await page.getByRole("button", { name: "Run checked witness" }).click();
        await page.getByRole("button", { name: "Review and finish" }).click();
      }
      await page.getByText("Font licenses").click();
      expect(await auditContrast(page), hash).toEqual([]);
    }
  });

  test("hover, pressed, armed and disabled states", async ({ page }) => {
    await open(page, fixture("ops-0130-compare"));
    await page.getByRole("button", { name: "Change the service" }).click();
    await page.getByRole("button", { name: "Review rollback checkout" }).click();
    expect(await auditContrast(page, ".bl-armed"), "armed preview").toEqual([]);
    const apply = page.getByRole("button", { name: /^Apply rollback checkout/ });
    await apply.scrollIntoViewIfNeeded();
    await apply.hover();
    expect(await auditContrast(page, ".bl-armed__actions"), "hover").toEqual([]);
    const box = await apply.boundingBox();
    if (box === null) throw new Error("Apply has no box");
    await page.mouse.move(box.x + 8, box.y + 8);
    await page.mouse.down();
    expect(await auditContrast(page, ".bl-armed__actions"), "pressed").toEqual([]);
    await page.mouse.move(0, 0);
    await page.mouse.up();
    expect(await auditContrast(page, ".ops-mitigations"), "disabled reviews with reasons").toEqual([]);
    await open(page, fixture("maker-no-key"));
    expect(await auditContrast(page, ".maker-request"), "disabled review request").toEqual([]);
  });

  test("every state label pairs a drawn mark with a word, so colour never stands alone", async ({ page }) => {
    for (const id of ["ops-0330-one-window", "talk-0430-receipt", "postmortem-compare", "maker-failed", "launcher-session-only"]) {
      await open(page, fixture(id));
      const bare = await page.evaluate(() =>
        [...document.querySelectorAll(".bl-state")]
          .filter((el) => el.querySelector("svg.bl-mark") === null || (el.querySelector(".bl-state__word, .bl-state__text")?.textContent ?? "").trim() === "")
          .map((el) => el.outerHTML.slice(0, 80)),
      );
      expect(bare, id).toEqual([]);
    }
  });
});
