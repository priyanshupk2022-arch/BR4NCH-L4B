import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import type { ConsoleMessage, Page } from "@playwright/test";

const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "dist");
const manifest = JSON.parse(readFileSync(join(dist, "edition-manifest.json"), "utf8")) as { buildId: string };
const SITE = "/renamed-project-path/";

function watch(page: Page) {
  const problems: string[] = [];
  page.on("console", (message: ConsoleMessage) => {
    if (message.type() === "error" || message.type() === "warning") problems.push(`${message.type()}: ${message.text()}`);
  });
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  return problems;
}

async function exerciseRoutes(page: Page, open: (hash: string) => Promise<void>) {
  // M5: a seat route records a new root and is replaced by its local run pointer, which reload resumes.
  // M6: the OpsArena route opens the wired war room, whose heading names the paged service.
  // M7: the TalkTrack route opens the wired studio, whose heading names the service and the lead's job.
  const cases: [string, string, RegExp, RegExp | null][] = [
    ["#/", "Shoppers can’t finish checkout.", /^BranchLab · BranchLab$/, null],
    ["#/seat/opsarena", "Checkout application paged", /^OpsArena · Original · Playing · BranchLab$/, /#\/run\/[A-Za-z0-9-]+\/0$/],
    ["#/seat/talktrack", "Checkout application incident · customer updates", /^TalkTrack · Original · Playing · BranchLab$/, /#\/run\/[A-Za-z0-9-]+\/0$/],
    ["#/import", "Import", /^Import · BranchLab$/, null],
    ["#/s/not-a-real-capsule", "Shared link unavailable", /^Shared link unavailable · BranchLab$/, null],
  ];
  for (const [hash, heading, title, replaced] of cases) {
    await open(hash);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("main")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveText(heading);
    await expect(page).toHaveTitle(title);
    if (replaced !== null) await expect(page).toHaveURL(replaced);
    await expect(page.getByText(manifest.buildId).first()).toBeVisible();
    if (replaced !== null) await expect(page.locator(".bl-hud__save")).toContainText("Saved on device");
    await page.reload();
    await expect(page.locator("h1")).toHaveText(heading);
    await expect(page).toHaveTitle(title);
  }
}

test("both seat routes render and survive reload under a renamed subdirectory", async ({ page }) => {
  const problems = watch(page);
  await exerciseRoutes(page, async (hash) => {
    await page.goto(`${SITE}${hash}`);
  });
  expect(problems).toEqual([]);
});

test("route changes move focus to the heading and unknown links reach local import", async ({ page }) => {
  const problems = watch(page);
  await page.goto(`${SITE}#/`);
  await page.getByRole("navigation").getByRole("link", { name: "TalkTrack" }).click();
  await expect(page.locator("h1")).toHaveText("Checkout application incident · customer updates");
  await expect(page.locator(".bl-desk")).toBeVisible();
  await expect(page.locator("h1")).toBeFocused();
  await page.goto(`${SITE}#/s/zzz`);
  await expect(page.getByRole("link", { name: "Import a replay or scenario file" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Start OpsArena at 0:00" })).toBeVisible();
  expect(problems).toEqual([]);
});

test("layout fits a 360px viewport", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(`${SITE}#/seat/opsarena`);
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  expect(fits).toBe(true);
});

test("offline HTML works from file:// with every non-file request refused", async ({ page, context }) => {
  const problems = watch(page);
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await context.setOffline(true);
  const base = `file://${join(dist, "offline", "branchlab.html")}`;
  await exerciseRoutes(page, async (hash) => {
    await page.goto(`${base}${hash}`);
  });
  expect(requests.filter((url) => !url.startsWith("file:") && !url.startsWith("data:"))).toEqual([]);
  expect(problems).toEqual([]);
});
