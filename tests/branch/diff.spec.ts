/**
 * `npm run test:branch` · the aligned comparison in the browser (AC-24, 06a S5 seed 0 table).
 * Original plays the compatible rollback to 4:00; Branch B forks before decision 3 (1:00) and
 * plays bypass + bounded lookups to 4:00. Values are the 06a/06b reference table read the other
 * way round (A = Original rollback, B = Branch B bypass).
 */
import { expect, test } from "@playwright/test";
import { expectClock, openWarRoom, ready, waitSeconds } from "../ops/support.ts";
import { applyBypass, forkHere, inspectNode, openDebrief, playRollback } from "./browser.ts";

test("Branch B (bypass) against Original (rollback) through 4:00: ancestor, first change at 1:00, first signal, signed B − A", async ({ page }) => {
  await openWarRoom(page);
  await playRollback(page);
  await openDebrief(page);
  await inspectNode(page, /^Original · Before decision 3 · 1:00/);
  await forkHere(page, "Branch B");
  await ready(page);
  await applyBypass(page, "1:30");
  await waitSeconds(page, 60, "2:30");
  await waitSeconds(page, 60, "3:30");
  await waitSeconds(page, 30, "4:00");
  await expectClock(page, "4:00");
  await openDebrief(page);
  const diff = page.locator("#evidence");
  await expect(diff.getByRole("heading", { level: 2 }).first()).toHaveText("Compare Original with Branch B");
  await expect(diff).toContainText("Common ancestor · after decision 2 at 1:00");
  await expect(diff).toContainText(/First changed decision · Decision 3 at 1:00 · Original: Compare rev-c81f2a with rev-b79a11 · Branch B: Bypass regional recommendations/);
  await expect(diff).not.toContainText("No different signal yet");
  const table = page.locator(".pm-diff__table");
  await expect(table).toHaveAccessibleName(/Through 4:00/);
  const row = (name: RegExp) => table.getByRole("row", { name });
  await expect(row(/^Time to restore/)).toContainText("4:00");
  await expect(row(/^Time to restore/)).toContainText("3:00");
  await expect(row(/^Time to restore/)).toContainText("−1:00 earlier");
  await expect(row(/^Distinct failed orders/)).toContainText("21");
  await expect(row(/^Distinct failed orders/)).toContainText("−21 orders");
  await expect(row(/^Offers without/)).toContainText("+500 offers");
  await expect(row(/^Estimated lost contribution/)).toContainText("$210.00");
  await expect(row(/^Estimated lost contribution/)).toContainText("$250.00");
  await expect(row(/^Estimated lost contribution/)).toContainText("+$40.00");
  await expect(row(/^Collateral Damage/)).toContainText("−8.00 pp");
  await expect(row(/^Service Recovery/)).toContainText("0.00 pp");
  await expect(diff).not.toContainText("Uncovered interval");
});

test("a shorter branch compares through its own end and names the uncovered interval", async ({ page }) => {
  await openWarRoom(page);
  await playRollback(page);
  await openDebrief(page);
  await inspectNode(page, /^Original · Tick · inside Wait 1 of 2 · 2:30/);
  await forkHere(page, "Branch B");
  await ready(page);
  await expectClock(page, "2:30");
  await openDebrief(page);
  const diff = page.locator("#evidence");
  await expect(diff).toContainText("Same decisions through 2:30");
  await expect(diff).toContainText("No different signal yet");
  await expect(diff).toContainText("Uncovered interval · 2:30–4:00 on Original only · not compared");
  await expect(page.locator(".pm-diff__table")).toHaveAccessibleName(/Through 2:30/);
});
