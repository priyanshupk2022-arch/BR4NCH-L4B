/**
 * `npm run test:daily` (browser half): the dated Daily under an injected clock. Two time zones
 * at one instant get the same UTC date and seed; an open Daily stays pinned across midnight; a
 * new entry the next UTC day gets that day's start; a reference play records exposure first.
 */
import { expect, test } from "@playwright/test";
import { loadCatalogue } from "@branchlab/core/catalogue";
import { chooseDaily, findDailyPair } from "@branchlab/core/session";
import { buildCatalogueModule } from "../../tools/catalogue/vite-plugin.ts";
import { ROOT_DIR, SITE, act, head, saved, trayTab } from "./browser.ts";

const pair = findDailyPair(loadCatalogue(buildCatalogueModule({ root: ROOT_DIR })).items, (i) => i.receipt.review === "reviewed");
if (pair === null) throw new Error("no connected pair for the Daily");
const seedOn = (date: string) => chooseDaily(pair, date).seed;

test.describe.configure({ timeout: 180_000 });

for (const timezoneId of ["Pacific/Kiritimati", "America/Los_Angeles"]) {
  test(`same instant in ${timezoneId}: UTC date 2026-11-29 and the edition's seed for both seats`, async ({ browser }) => {
    const context = await browser.newContext({ timezoneId });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date("2026-11-29T23:30:00Z"));
    for (const seat of ["opsarena", "talktrack"] as const) {
      await page.goto(`${SITE}#/daily/${seat}`);
      await expect(page.locator(".bl-desk")).toBeVisible();
      await expect(page.locator(".bl-hud")).toContainText("Local rehearsal Daily 2026-11-29 UTC · first attempt");
      await expect(page.locator(".bl-hud")).toContainText(`Seed ${seedOn("2026-11-29")}`);
    }
    await context.close();
  });
}

test("an open Daily stays pinned across midnight; the next UTC day's entry is a new root with that day's seed", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-29T23:59:00Z"));
  await page.goto(`${SITE}#/`);
  await trayTab(page, "Daily & practice");
  await page.getByRole("link", { name: /^Today’s outage · OpsArena/ }).click();
  await expect(page.locator(".bl-desk")).toBeVisible();
  await act(page, /^Wait/);
  await saved(page);
  const pinned = await head(page);
  const url = page.url();

  await page.clock.setFixedTime(new Date("2026-11-30T00:01:00Z"));
  await page.reload();
  await expect(page.locator(".bl-desk")).toBeVisible();
  expect(page.url()).toBe(url);
  expect(await head(page)).toBe(pinned);
  await expect(page.locator(".bl-hud")).toContainText("Local rehearsal Daily 2026-11-29 UTC");

  await page.goto(`${SITE}#/`);
  await trayTab(page, "Daily & practice");
  const today = page.getByRole("link", { name: /^Today’s outage · OpsArena/ });
  await expect(today).toContainText("2026-11-30 UTC");
  await expect(today).toContainText("first attempt");
  await today.click();
  await expect(page.locator(".bl-desk")).toBeVisible();
  await expect(page.locator(".bl-hud")).toContainText("Local rehearsal Daily 2026-11-30 UTC · first attempt");
  await expect(page.locator(".bl-hud")).toContainText(`Seed ${seedOn("2026-11-30")}`);
  expect(page.url()).not.toBe(url);

  await page.goto(`${SITE}#/daily/opsarena`);
  await expect(page.locator(".bl-desk")).toBeVisible();
  await expect(page.locator(".bl-hud")).toContainText("2026-11-30");
  await expect(page.locator(".bl-hud__clock")).toContainText("0:00");
});

test("running a reference play on the Daily seed marks the open first attempt as solution seen before it shows", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-29T12:00:00Z"));
  await page.goto(`${SITE}#/daily/opsarena`);
  await expect(page.locator(".bl-desk")).toBeVisible();
  await saved(page);
  await page.getByText("Reference plays · reveals a solution").click();
  const seed = seedOn("2026-11-29");
  const start = page.getByLabel("Start");
  const option = await start.locator("option").filter({ hasText: `seed ${seed} ` }).first().getAttribute("value");
  await start.selectOption(option ?? "");
  await page.getByRole("button", { name: "Run checked witness" }).click();
  await expect(page.getByRole("table").filter({ hasText: "Time to restore" })).toBeVisible();
  await page.goto(`${SITE}#/`);
  await trayTab(page, "Daily & practice");
  await expect(page.getByRole("link", { name: /^Today’s outage · OpsArena/ })).toContainText("solution seen · practice");
  await expect(page.getByRole("link", { name: /^Today’s outage · TalkTrack/ })).toContainText("first attempt");
});
