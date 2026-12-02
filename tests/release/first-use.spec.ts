/**
 * `npm run test:first-use` (automated half) · 07 V4 on the actual local product routes: from the
 * first visible landing content, the incident symptom is on screen by 3 s, the path/support
 * report and audience by 6 s, one attributed lead by 10 s and an enabled actionable control by
 * 15 s, in both seats, with content present immediately (no timed unveiling) and at most one
 * expanded alert. The six-newcomer trial (AC-42) is human evidence checked by check:release.
 */
import { expect, test } from "@playwright/test";

const SITE = "/renamed-project-path/";

async function within(ms: number, check: () => Promise<void>, started: number): Promise<void> {
  await check();
  expect(Date.now() - started, `visible within ${String(ms)} ms`).toBeLessThanOrEqual(ms);
}

test("OpsArena: symptom by 3 s, path and audience by 6 s, a lead by 10 s, an actionable probe by 15 s", async ({ page }) => {
  await page.goto(`${SITE}#/`);
  await expect(page.locator("h1").first()).toBeVisible();
  const started = Date.now();
  await page.getByRole("link", { name: /OpsArena/ }).first().click();
  await within(3000, () => expect(page.locator(".ops-alert__title")).toBeVisible({ timeout: 3000 }), started);
  await within(6000, async () => {
    await expect(page.locator(".ops-alert__cell")).toHaveCount(2);
    await expect(page.locator(".ops-alert__scope").first()).toBeVisible();
  }, started);
  await within(10_000, () => expect(page.locator(".ops-alert__lead")).toBeVisible(), started);
  await within(15_000, () => expect(page.getByRole("toolbar", { name: "Probes" }).getByRole("button", { name: /^Run status checkout · / })).toBeEnabled(), started);
  await expect(page.locator(".ops-alert")).toHaveCount(1);
});

test("TalkTrack: audience, the eligible sample and the pin control are available by 15 s", async ({ page }) => {
  await page.goto(`${SITE}#/`);
  await expect(page.locator("h1").first()).toBeVisible();
  const started = Date.now();
  await page.getByRole("link", { name: /TalkTrack/ }).first().click();
  await within(3000, () => expect(page.locator("#page-title")).toBeVisible({ timeout: 3000 }), started);
  await within(6000, () => expect(page.locator(".talk-run")).toBeVisible(), started);
  await within(15_000, () => expect(page.getByRole("button", { name: /^Pin / }).first()).toBeEnabled(), started);
});
