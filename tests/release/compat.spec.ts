/**
 * `npm run test:compat` (browser half) · 07 V5 §5 and AC-31/35: a link to an older pinned edition
 * opens the read-only postmortem with the sender's summary and a separately labelled fresh start
 * at 0:00 on the latest edition; a damaged capsule and a foreign local run address open only the
 * local exits, with no invented history.
 */
import { expect, test } from "@playwright/test";
import { momentLink } from "../../packages/branchlab-core/src/local/index.ts";
import { moment } from "../cloud/fixtures.ts";

const SITE = "/renamed-project-path/";

test("an older pinned edition opens read-only and offers a labelled fresh start on the latest version", async ({ page }) => {
  const made = momentLink(moment("0b9f7d4e-2c4a-4f0b-9c5e-7a1d3e5f6a70", "policyA", 3, null, "0.9.0"), "");
  if (!("href" in made)) throw new Error("the fixture moment does not fit a link");
  await page.goto(`${SITE}${made.href}`);
  await expect(page.getByText("Read-only postmortem · edition retired")).toBeVisible();
  await expect(page.locator(".shared-banner")).toContainText("engine 0.9.0");
  await expect(page.getByText("Sender’s summary")).toBeVisible();
  await expect(page.getByRole("button", { name: "Play a copy" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Import matching file or edition" })).toBeVisible();
  await page.getByRole("button", { name: /^Play on latest version \(fresh start\) · OpsArena · 0:00$/ }).click();
  await expect(page.locator('.ops-run[data-feed="ready"]')).toBeVisible();
  await expect(page.locator(".bl-hud__clock")).toContainText("0:00");
});

test("a damaged capsule and a foreign local address show only local exits", async ({ page }) => {
  await page.goto(`${SITE}#/p/not-a-capsule`);
  await expect(page.getByRole("heading", { name: "Link missing or expired" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Import a replay file" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Start OpsArena at 0:00" })).toBeVisible();
  await page.goto(`${SITE}#/run/3d1c6a0e-1f2b-4c3d-8e9f-0a1b2c3d4e5f/0`);
  await expect(page.getByRole("heading", { name: "This run can’t be opened here" })).toBeVisible();
  await expect(page.getByText("This run is not saved on this device.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Import a replay or scenario file" })).toBeVisible();
  await expect(page.locator(".bl-desk")).toHaveCount(0);
});
