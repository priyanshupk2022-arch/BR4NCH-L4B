/**
 * Above-the-fold playability at 1280×800 (`.kiro/skills/game-board-ui`, PR #12), on the release
 * build through its normal routes: both Play controls on Home, the OpsArena map, deck, first probe
 * and terminal, the TalkTrack pin and first composer step, and the Postmortem multiverse beside the
 * four-axis score bars, all without scrolling. The launcher tray shows one panel and no underlined
 * link walls.
 */
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { SITE, watch } from "./support.ts";

const FOLD = 800;

test.use({ viewport: { width: 1280, height: FOLD } });

async function box(locator: Locator, label: string): Promise<{ x: number; y: number; width: number; height: number }> {
  await expect(locator, label).toBeVisible();
  const b = await locator.boundingBox();
  expect(b, label).not.toBeNull();
  return b ?? { x: 0, y: 0, width: 0, height: 0 };
}

async function aboveFold(page: Page, locator: Locator, label: string): Promise<void> {
  expect(await page.evaluate(() => window.scrollY), `${label}: page is at the top`).toBe(0);
  const b = await box(locator, label);
  expect(b.y, `${label}: top`).toBeGreaterThanOrEqual(0);
  expect(b.y + b.height, `${label}: bottom ${String(Math.round(b.y + b.height))} within ${String(FOLD)}`).toBeLessThanOrEqual(FOLD);
}

test("Home: both Play controls are above the fold, the tray shows one panel and no underlined link wall", async ({ page }) => {
  const problems = watch(page);
  await page.goto(`${SITE}#/`);
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  for (const seat of ["OpsArena", "TalkTrack"]) {
    await aboveFold(page, page.locator(".bl-seat", { hasText: seat }).locator(".bl-seat__play"), `${seat} Play`);
  }
  const tray = page.getByRole("tablist", { name: "Runs, practice and files" });
  await expect(tray.getByRole("tab")).toHaveCount(3);
  await expect(tray.getByRole("tab", { selected: true })).toHaveCount(1);
  expect(await page.locator("main [role=tabpanel]:not([hidden])").count()).toBe(1);
  await tray.getByRole("tab", { selected: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(tray.getByRole("tab", { name: "Daily & practice" })).toBeFocused();
  await expect(tray.getByRole("tab", { name: "Daily & practice" })).toHaveAttribute("aria-selected", "true");
  expect(await page.locator("main [role=tabpanel]:not([hidden])").count()).toBe(1);
  const underlined = await page.evaluate(() =>
    [...document.querySelectorAll("main a[href]")]
      .filter((a) => a instanceof HTMLElement && a.checkVisibility() && [a, ...a.querySelectorAll("*")].some((el) => getComputedStyle(el).textDecorationLine.includes("underline")))
      .map((a) => (a.textContent ?? "").trim().slice(0, 40)),
  );
  expect(underlined).toEqual([]);
  expect(problems).toEqual([]);
});

test("OpsArena: the service map, active deck, first probe and terminal are above the fold; a node selects for 0s", async ({ page }) => {
  const problems = watch(page);
  await page.goto(`${SITE}#/seat/opsarena`);
  await expect(page.locator('.ops-run[data-feed="ready"]')).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  const nodes = page.locator(".ops-board .ops-node");
  expect(await nodes.count()).toBeGreaterThan(1);
  await aboveFold(page, page.locator(".ops-board"), "service map");
  await aboveFold(page, page.getByRole("group", { name: "Active deck" }), "active deck");
  await aboveFold(page, page.getByRole("toolbar", { name: "Probes" }).getByRole("button").first(), "first probe");
  await aboveFold(page, page.locator("#terminal"), "terminal");
  const head = await page.locator(".ops-run").getAttribute("data-head");
  const clockWord = page.locator(".bl-hud__clock .bl-clock .bl-state__word");
  const before = await clockWord.innerText();
  const first = nodes.first();
  await first.click();
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("div.ops-board__focus")).toBeVisible();
  expect(await page.locator(".ops-run").getAttribute("data-head")).toBe(head);
  await expect(clockWord).toHaveText(before);
  expect(problems).toEqual([]);
});

test("TalkTrack: the first pin and the open composer step are above the fold", async ({ page }) => {
  const problems = watch(page);
  await page.goto(`${SITE}#/seat/talktrack`);
  await expect(page.locator(".talk-run")).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await aboveFold(page, page.getByRole("button", { name: /^Pin / }).first(), "first pin");
  await aboveFold(page, page.locator(".talk-group[data-open='true'] .talk-group__toggle"), "open composer step");
  expect(problems).toEqual([]);
});

test("Postmortem: the multiverse and the four-axis score bars start above the fold, side by side", async ({ page }) => {
  const problems = watch(page);
  await page.goto(`${SITE}#/seat/opsarena`);
  await expect(page.locator('.ops-run[data-feed="ready"]')).toBeVisible();
  await page.getByRole("toolbar", { name: "Probes" }).getByRole("button", { name: /^Run status checkout · / }).click();
  await expect(page.locator(".bl-hud__clock .bl-clock .bl-state__word")).toHaveText("0:30");
  await page.getByRole("tab", { name: "Timeline & debrief" }).click();
  await page.getByRole("link", { name: "Open debrief and branch tree" }).click();
  await expect(page.locator(".pm-run")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  const lanes = await box(page.locator(".pm-lanes"), "multiverse");
  const axes = await box(page.getByRole("table", { name: /Four independent axes/ }), "score bars");
  expect(lanes.y, "multiverse starts above the fold").toBeLessThan(FOLD);
  expect(axes.y, "score bars start above the fold").toBeLessThan(FOLD);
  expect(lanes.x + lanes.width, "multiverse sits left of the score bars").toBeLessThanOrEqual(axes.x);
  expect(Math.abs(lanes.y - axes.y), "side by side").toBeLessThan(200);
  expect(problems).toEqual([]);
});
