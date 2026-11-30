/**
 * Structured dispatch, arm → confirm Send, persistence, forks and the portable edition on the
 * wired studio (07 M7 `tests/talk/dispatch.spec.ts`, AC-15, G04). Selecting never sends; the
 * named Send issues exactly one decision however it is activated.
 */
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { ROOT_DIR } from "../local/browser.ts";
import {
  HEADING, PIN, SITE, addCommitment, chooseRecipients, clock, composer, decisionIndex, head, honestClaims, noPageOverflow, openGroup, openStudio, ready, review, saved,
  storedDecisions, watch,
} from "./support.ts";

test("pin, compose, review, an edit disarms, review again and a double activation sends exactly once", async ({ page }) => {
  const problems = watch(page);
  await openStudio(page);
  const startHead = await head(page);
  await honestClaims(page);
  await chooseRecipients(page, ["Revenue duty officer"]);
  await addCommitment(page, "Revenue duty officer", "3:00");
  expect(await head(page)).toBe(startHead);
  await review(page);
  await expect(page.getByRole("button", { name: "Send to Revenue duty officer" })).toBeVisible();
  const preview = page.locator(".talk-compose .talk-preview li");
  await expect(preview.nth(0)).toHaveText("Confirmed · Customer impact: Observed failures · East checkout buyers · citing Checkout customer monitor · 0:00");
  await expect(preview.nth(1)).toHaveText("Unknown · Cause · open question · East checkout buyers · no citation");
  await expect(preview.nth(2)).toHaveText("I’ll send an update to Revenue duty officer by 3:00 · East checkout buyers");
  await expect(preview.nth(3)).toHaveText("Owner Imani / incident communications · next action Request fresh service verification · framing neutral");
  // Any edit disarms the old preview.
  await chooseRecipients(page, ["Enterprise account desk"]);
  await expect(page.getByRole("button", { name: /^Send to/ })).toHaveCount(0);
  await review(page);
  const send = page.getByRole("button", { name: "Send to Revenue duty officer, Enterprise account desk" });
  await expect(send).toBeVisible();
  await saved(page);
  const stored = await storedDecisions(page);
  await send.dblclick();
  await expect.poll(() => decisionIndex(page)).toBe(1);
  await saved(page);
  expect(await storedDecisions(page)).toBe(stored + 1);
  await expect(page.locator("#timeline")).toContainText("Delivered to Enterprise account desk, Revenue duty officer · sent 0:00 · delivered 0:00");
  await expect(page.locator("#timeline .talk-preview--sent")).toContainText("Unknown · Cause · open question · East checkout buyers · no citation");
  await expect(page.locator(".talk-promises")).toContainText("Update to Revenue duty officer due 3:00");
  expect(await clock(page)).toBe("0:00");
  await expect(page.getByRole("button", { name: /^Send to/ })).toHaveCount(0);
  await expect(composer(page)).toContainText("0 of 8 clauses");
  await expect(page.locator("[role=status]")).toHaveText("Delivered to Enterprise account desk, Revenue duty officer at 0:00.");
  expect(problems).toEqual([]);
});

test("keyboard selection and Enter in a selector issue nothing; Remove and Move are buttons", async ({ page }) => {
  await openStudio(page);
  const before = await head(page);
  await honestClaims(page);
  const claim = composer(page).getByRole("group", { name: "Clause 2" }).getByLabel("Claim");
  await claim.focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await composer(page).getByRole("group", { name: "Clause 2" }).getByRole("button", { name: "Move earlier" }).click();
  await expect(composer(page).getByRole("group", { name: "Clause 1" }).getByLabel("Certainty")).toHaveValue("unknown");
  await composer(page).getByRole("button", { name: "Remove clause 1" }).click();
  await expect(composer(page).getByRole("group", { name: /^Clause \d$/ })).toHaveCount(1);
  await expect(composer(page).getByRole("group", { name: "Clause 1" }).locator("select").first()).toBeFocused();
  expect(await head(page)).toBe(before);
  expect(await decisionIndex(page)).toBe(0);
});

test("a contradictory draft keeps its fields, names the problem and disables Send; the error link focuses the field", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("button", { name: PIN }).click();
  await composer(page).getByRole("button", { name: "Add clause" }).click();
  await composer(page).getByRole("group", { name: "Clause 2" }).getByLabel("Claim").selectOption({ label: "Customer impact · East checkout buyers · open question" });
  await chooseRecipients(page, ["Service on-call"]);
  await review(page);
  const send = page.getByRole("button", { name: "Send to Service on-call" });
  await expect(send).toBeDisabled();
  await expect(page.locator(".talk-issues")).toContainText("Clause 2 repeats an assertion at the same dimension and scope");
  await page.getByRole("button", { name: "Go to the first field to correct" }).click();
  await expect(composer(page).getByRole("button", { name: /^Claim, certainty and evidence/ })).toHaveAttribute("aria-expanded", "true");
  await expect(composer(page).getByRole("group", { name: "Clause 1" }).getByLabel("Claim")).toBeFocused();
  await expect(composer(page).getByRole("group", { name: /^Clause \d$/ })).toHaveCount(2);
  expect(await decisionIndex(page)).toBe(0);
});

test("reload resumes the exact head; a fork before the send plays from 0:00 while Original keeps its delivery", async ({ page }) => {
  await openStudio(page);
  await honestClaims(page);
  await chooseRecipients(page, ["Frontline support"]);
  await addCommitment(page, "Frontline support", "3:00");
  await openGroup(page, "Accountability");
  await composer(page).getByLabel("Framing").selectOption("blameless");
  await review(page);
  await page.getByRole("button", { name: "Send to Frontline support" }).click();
  await expect.poll(() => decisionIndex(page)).toBe(1);
  await saved(page);
  const sentHead = await head(page);
  const url = page.url();
  await page.reload();
  await ready(page);
  expect(await head(page)).toBe(sentHead);
  await expect(page.locator("#timeline")).toContainText("Delivered to Frontline support");
  await page.getByLabel("Branch from an earlier decision").selectOption("1");
  await page.getByRole("button", { name: "Create branch" }).click();
  await ready(page);
  await expect(page.locator(".bl-hud")).toContainText("Playing Branch B");
  expect(await clock(page)).toBe("0:00");
  await expect(page.locator("#timeline")).toContainText("No delivered update yet");
  await expect(page.getByRole("button", { name: PIN })).toBeFocused();
  await page.goto(url);
  await ready(page);
  expect(await head(page)).toBe(sentHead);
  await expect(page.locator("#timeline")).toContainText("Delivered to Frontline support");
});

test("the portable branchlab.html plays the studio offline with zero non-file requests", async ({ page, context }) => {
  const problems = watch(page);
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await context.setOffline(true);
  await page.goto(`file://${join(ROOT_DIR, "dist", "offline", "branchlab.html")}#/seat/talktrack`);
  await ready(page);
  await expect(page.locator("h1")).toHaveText(HEADING);
  await honestClaims(page);
  await chooseRecipients(page, ["VP of commerce"]);
  await addCommitment(page, "VP of commerce", "3:00");
  await review(page);
  await page.getByRole("button", { name: "Send to VP of commerce" }).click();
  await expect(page.locator("#timeline")).toContainText("Delivered to VP of commerce");
  await page.getByRole("button", { name: "Verify and finish" }).click();
  await expect(page.locator("h1")).toHaveText(/^Checkout application · \d+ open items at 0:00$/);
  await page.getByRole("button", { name: "Back to the studio" }).click();
  await expect(page.locator("h1")).toHaveText(HEADING);
  await expect(page.locator("h1")).toBeFocused();
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator("#timeline").getByRole("button", { name: "Export replay" }).click()]);
  expect(file.suggestedFilename()).toMatch(/\.branchlab-replay\.json$/);
  expect(await noPageOverflow(page)).toBe(true);
  expect(requests.filter((u) => !u.startsWith("file:") && !u.startsWith("data:") && !u.startsWith("blob:"))).toEqual([]);
  expect(problems).toEqual([]);
  expect(SITE).toBe("/renamed-project-path/");
});
