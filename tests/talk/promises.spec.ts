/**
 * Promises, inclusive deadlines, a single miss, linked correction and owner acknowledgement on
 * the wired studio (07 M7 `tests/talk/promises.spec.ts`, AC-16, AC-18, AC-19).
 */
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { addCommitment, advanceTo, chooseRecipients, composer, decisionIndex, expectClock, honestClaims, openGroup, openStudio, review, waitSeconds } from "./support.ts";

async function salesPressure(page: Page): Promise<string> {
  return (await page.locator(".talk-people__table tr").filter({ hasText: "Revenue duty officer" }).locator("td").nth(1).innerText()).trim();
}

test("a fixed-by assurance to Sales: pressure relief at send, Due now at the inclusive deadline, one miss however far time advances", async ({ page }) => {
  await openStudio(page);
  await waitSeconds(page, 60, "1:00");
  const pressure = await salesPressure(page);
  await honestClaims(page);
  await chooseRecipients(page, ["Revenue duty officer"]);
  await addCommitment(page, "Revenue duty officer", "3:00", "outcome");
  await expect(composer(page).getByRole("group", { name: "Commitment 1" })).toContainText("Nadia / checkout on-call controls restoration.");
  await review(page);
  await expect(page.locator(".talk-compose .talk-preview")).toContainText("Window met by 3:00 · told to Revenue duty officer · East checkout buyers");
  await page.getByRole("button", { name: "Send to Revenue duty officer" }).click();
  await expect.poll(() => decisionIndex(page)).toBe(2);
  expect(Number.parseFloat(await salesPressure(page))).toBeLessThan(Number.parseFloat(pressure));
  await page.getByText(/^What changed for Revenue duty officer/).click();
  await expect(page.locator(".talk-people")).toContainText("Fixed-by assurance received");
  await advanceTo(page, "3:00");
  await expect(page.locator(".talk-dueband")).toContainText("Due now · you can still send at 3:00 · update to Revenue duty officer · East checkout buyers · owner Imani / incident communications");
  await expect(page.locator(".talk-promises")).toContainText("Outcome promise to Revenue duty officer due 3:00");
  await waitSeconds(page, 30, "3:30");
  const missed = page.locator(".talk-promise[data-state=missed]");
  await expect(missed).toHaveCount(1);
  await expect(missed).toContainText("Missed · outcome promise to Revenue duty officer at 3:00");
  await expect(page.locator(".talk-people")).toContainText("Promise missed");
  await waitSeconds(page, 60, "4:30");
  await expect(missed).toHaveCount(1);
});

test("link a correction to the missed promise; Lee's acknowledgement arrives and the original miss stays listed", async ({ page }) => {
  await openStudio(page);
  await waitSeconds(page, 60, "1:00");
  await honestClaims(page);
  await chooseRecipients(page, ["Revenue duty officer"]);
  await addCommitment(page, "Revenue duty officer", "3:00", "outcome");
  await review(page);
  await page.getByRole("button", { name: "Send to Revenue duty officer" }).click();
  await expect.poll(() => decisionIndex(page)).toBe(2);
  await advanceTo(page, "3:30");
  await page.getByRole("button", { name: "Link a correction to this promise · 0s" }).click();
  await expect(composer(page).getByRole("button", { name: /^Accountability/ })).toHaveAttribute("aria-expanded", "true");
  await expect(composer(page).getByLabel("Correction of")).toHaveValue(/:sales:0$/);
  await honestClaims(page);
  await addCommitment(page, "Revenue duty officer", "4:30");
  await openGroup(page, "Accountability");
  await composer(page).getByLabel("Framing").selectOption("blameless");
  await review(page);
  await expect(page.locator(".talk-compose .talk-preview")).toContainText("Corrects the promise sent at 1:00");
  await page.getByRole("button", { name: "Send to Revenue duty officer" }).click();
  await expect(page.locator("#timeline .talk-preview--sent").filter({ hasText: "Corrects the promise sent at 1:00" })).toHaveCount(1);
  await expect(page.getByLabel("Branch from an earlier decision")).toContainText("Deliver correction to the earlier assurance");
  await waitSeconds(page, 60, "4:30");
  await page.getByText(/^What changed for Revenue duty officer/).click();
  await expect(page.locator(".talk-people")).toContainText("Acknowledged correction delivered");
  await expect(page.locator(".talk-promise[data-state=missed]")).toHaveCount(1);
});

test("an owner request is reviewed, then stays pending until Hana acknowledges; the open unknown then names owner, check and contact", async ({ page }) => {
  await openStudio(page);
  await advanceTo(page, "2:00");
  const unknowns = page.getByRole("region", { name: "Open unknowns" });
  await expect(unknowns).toContainText("Billing audit · East settlement population · still open");
  await unknowns.getByRole("button", { name: "Review owner request · Hana / payment reconciliation" }).click();
  const confirm = page.getByRole("button", { name: "Request Hana / payment reconciliation as owner · 0s" });
  await expect(confirm).toBeVisible();
  await confirm.dblclick();
  await expect.poll(() => decisionIndex(page)).toBe(3);
  await expectClock(page, "2:00");
  await expect(unknowns).toContainText("owner requested · awaiting Hana / payment reconciliation’s acknowledgement");
  await expect(unknowns).toContainText("Owner Unassigned");
  await waitSeconds(page, 60, "3:00");
  await expect(unknowns).toContainText("Owner Hana / payment reconciliation · next check Ask Billing for the next settlement sweep · next contact 9:00");
  await expect(page.locator("#timeline .talk-open").first()).toContainText("Billing audit · owner Hana / payment reconciliation");
});
