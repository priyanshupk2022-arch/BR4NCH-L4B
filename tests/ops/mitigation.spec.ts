/**
 * AC-12 operational lag and deliberate arm → confirm on the wired war room (07 M6
 * `tests/ops/mitigation.spec.ts`). Every mitigation stage, cancel and Apply via pointer, touch
 * and keyboard; a new head or an edit disarms; busy and unavailable controls give a reason.
 */
import { expect, test } from "@playwright/test";
import {
  changeDeck, chip, clock, decisionIndex, evidenceForRollback, expectClock, group, head, openWarRoom, probe, reviewRollback, typeCommand, waitSeconds, watch,
} from "./support.ts";

test("stage shows the full 0s preview; Cancel and Escape leave time and head intact and restore focus", async ({ page }) => {
  await openWarRoom(page);
  await evidenceForRollback(page);
  const before = await head(page);
  await reviewRollback(page);
  const preview = page.locator(".bl-armed");
  await expect(preview).toContainText("Target");
  await expect(preview).toContainText("Regional release controller");
  await expect(preview).toContainText("East checkout buyers · 5,000 persons");
  await expect(preview).toContainText("+30s · 1:30 → 2:00");
  await expect(preview).toContainText("Earliest effect2:00");
  await expect(preview).toContainText("22 orders queued · sampled 0:30");
  await expect(preview).toContainText("Serves rev-b79a11 from the first stage");
  expect(await clock(page)).toBe("1:30");
  expect(await head(page)).toBe(before);
  await preview.getByRole("button", { name: "Cancel" }).click();
  await expect(preview).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Review rollback checkout rev-b79a11" })).toBeFocused();
  await page.getByRole("button", { name: "Review rollback checkout rev-b79a11" }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".bl-armed")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Review rollback checkout rev-b79a11" })).toBeFocused();
  expect(await head(page)).toBe(before);
  expect(await decisionIndex(page)).toBe(3);
});

test("pointer Apply issues once; pending, effective, drain samples and two fresh windows follow in order", async ({ page }) => {
  const problems = watch(page);
  await openWarRoom(page);
  await evidenceForRollback(page);
  const apply = await reviewRollback(page);
  await apply.click();
  await expectClock(page, "2:00");
  expect(await decisionIndex(page)).toBe(4);
  const chain = page.locator(".ops-change");
  await expect(chain).toContainText("Accepted at 1:30");
  await expect(chain).toContainText("Pending 1:30 → 2:00");
  await expect(chain).toContainText("Effective at 2:00 · rev-b79a11");
  await expect(chain).toContainText("0 of 2 qualifying windows");
  // A receipt alone cannot certify: fresh drain samples under offered demand come next.
  await probe(page, "status checkout", "2:30");
  await expect(chain).toContainText("Old orders still waiting · 130 orders outstanding · sampled 2:30");
  await probe(page, "status checkout", "3:00");
  await expect(chain).toContainText("80 orders outstanding · sampled 3:00");
  await waitSeconds(page, 60, "4:00");
  await expect(chain).toContainText("2 of 2 qualifying windows");
  const rows = chain.getByRole("list", { name: "Change consequences" }).getByRole("listitem");
  await expect(rows.filter({ hasText: "Qualifying window" })).toHaveCount(2);
  await expect(rows.filter({ hasText: "Qualifying window" }).first()).toContainText("3:30");
  expect(problems).toEqual([]);
});

test("keyboard: Enter stages, the Apply button is next in tab order, Space applies once", async ({ page }) => {
  await openWarRoom(page);
  await evidenceForRollback(page);
  await changeDeck(page);
  await group(page, "Regional release controller");
  const review = page.getByRole("button", { name: "Review rollback checkout rev-b79a11" });
  await review.focus();
  await page.keyboard.press("Enter");
  await expect(review).toBeFocused();
  await page.keyboard.press("Tab");
  const apply = page.getByRole("button", { name: /^Apply rollback checkout rev-b79a11/ });
  await expect(apply).toBeFocused();
  await page.keyboard.press("Space");
  await expectClock(page, "2:00");
  await page.keyboard.press("Space");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  expect(await decisionIndex(page)).toBe(4);
  await expect(page.locator(".ops-change")).toContainText("Accepted at 1:30");
});

test("touch: tap Review then Apply; a repeated tap where Apply stood adds nothing", async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 740 } });
  const page = await context.newPage();
  await openWarRoom(page);
  await evidenceForRollback(page);
  await changeDeck(page);
  await group(page, "Regional release controller");
  await page.getByRole("button", { name: "Review rollback checkout rev-b79a11" }).tap();
  const apply = page.getByRole("button", { name: /^Apply rollback checkout rev-b79a11/ });
  await apply.scrollIntoViewIfNeeded();
  const box = await apply.boundingBox();
  if (box === null) throw new Error("Apply has no box");
  expect(box.height).toBeGreaterThanOrEqual(44);
  await apply.tap();
  await expectClock(page, "2:00");
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(300);
  expect(await decisionIndex(page)).toBe(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await context.close();
});

test("a new head disarms a deck review, and editing the terminal disarms a typed review", async ({ page }) => {
  await openWarRoom(page);
  await probe(page, "status checkout", "0:30");
  await changeDeck(page);
  await group(page, "East storefront edge");
  await page.getByRole("button", { name: "Review shape checkout" }).click();
  await expect(page.getByRole("button", { name: /^Apply shape checkout/ })).toBeVisible();
  await probe(page, "status checkout", "1:00");
  await changeDeck(page);
  await expect(page.getByRole("button", { name: /^Apply / })).toHaveCount(0);

  await typeCommand(page, "shape checkout");
  await expect(page.getByRole("button", { name: /^Apply shape checkout/ })).toBeVisible();
  expect(await clock(page)).toBe("1:00");
  await page.locator("#terminal").press("End");
  await page.locator("#terminal").pressSequentially("x");
  await expect(page.getByRole("button", { name: /^Apply / })).toHaveCount(0);
  expect(await decisionIndex(page)).toBe(2);
});

test("unavailable and busy controls explain themselves; finishing ends time and records the verdict", async ({ page }) => {
  await openWarRoom(page);
  await changeDeck(page);
  await group(page, "Checkout application");
  const scale = page.getByRole("button", { name: "Review scale checkout up" });
  await expect(scale).toBeDisabled();
  await expect(scale).toHaveAccessibleDescription(/Needs a current reading: .* run inspect pressure first/);
  await evidenceForRollback(page);
  const apply = await reviewRollback(page);
  await apply.click();
  await expectClock(page, "2:00");
  await waitSeconds(page, 60, "3:00");
  await waitSeconds(page, 60, "4:00");
  await page.getByRole("radio", { name: "Close the incident" }).check();
  await page.getByRole("button", { name: "Review and finish" }).click();
  await expect(page.locator(".ops-finish .bl-armed")).toContainText("Ending a run alone cannot certify recovery.");
  await page.getByRole("button", { name: "Finish run · Close the incident" }).click();
  await expect(page.getByRole("heading", { name: "Checkout application restored at 4:00" })).toBeVisible();
  await expect(page.locator(".ops-verdict")).toContainText("time to restore 4:00");
  await expect(page.locator(".bl-hud__clock")).toContainText("ended");
  await page.getByRole("group", { name: "Active deck" }).getByRole("button", { name: "Investigate" }).click();
  await expect(chip(page, "status checkout")).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByText("Incident time has ended for this branch").first()).toBeVisible();
});
