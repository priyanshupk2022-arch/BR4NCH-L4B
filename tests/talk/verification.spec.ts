/**
 * S4 verification in both seats (07 M7 `tests/talk/verification.spec.ts`, AC-21). Submit
 * diagnosis costs 0s and is a separate input from Finish; Unknown with a discriminating next
 * check is a first-class answer; the recorded verdict appears only after submission.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { ROOT_DIR } from "../local/browser.ts";
import { auditContrast, openAllDetails } from "../ui/support.ts";
import { HEADING, clock, decisionIndex, noPageOverflow, openStudio, ready, watch } from "./support.ts";

const CAPTURES = join(ROOT_DIR, "visual-captures");

test("TalkTrack: Unknown with a next check is recorded as calibrated at 0s; finish is its own reviewed input with open work listed", async ({ page }) => {
  const problems = watch(page);
  await openStudio(page);
  await page.getByRole("button", { name: "Verify and finish" }).click();
  const h1 = page.locator("h1");
  await expect(h1).toHaveText(/^Checkout application · \d+ open items at 0:00$/);
  await expect(h1).toBeFocused();
  await expect(page.locator(".verify-open")).toContainText("Unassigned");
  await expect(page.getByText("What evidence would let the next person check your explanation?")).toBeVisible();
  await expect(page.locator(".verify-verdict")).toHaveCount(0);
  const note = page.getByRole("group", { name: "Incident note" });
  await expect(note.getByLabel("Mechanism")).toContainText("Connection lifetime");
  await note.getByLabel("Next check").selectOption({ label: "Request matched traces · run by Imani / incident communications" });
  await page.locator("#evidence").getByRole("button", { name: "Cite in note" }).first().click();
  await page.getByRole("button", { name: "Review diagnosis" }).click();
  // An edit disarms the review.
  await note.getByRole("radio", { name: "Suspected" }).check();
  await expect(page.getByRole("button", { name: "Submit diagnosis · 0s" })).toHaveCount(0);
  await note.getByRole("radio", { name: "Unknown" }).check();
  await page.getByRole("button", { name: "Review diagnosis" }).click();
  await page.getByRole("button", { name: "Submit diagnosis · 0s" }).dblclick();
  await expect.poll(() => decisionIndex(page)).toBe(1);
  expect(await clock(page)).toBe("0:00");
  await expect(page.locator(".verify-verdict")).toContainText("Cause still unknown");
  await expect(page.locator(".verify-verdict")).toContainText("Missing · confirmed cause · next check Request matched traces");
  await page.getByRole("radio", { name: "Hand off with open work" }).check();
  await page.getByRole("button", { name: "Review and finish" }).click();
  await page.getByRole("button", { name: "Finish run · Hand off with open work" }).click();
  await expect.poll(() => decisionIndex(page)).toBe(2);
  await expect(h1).toHaveText(/^Checkout application · this seat .+ at 0:00$/);
  await expect(page.getByRole("button", { name: /^Finish run/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Back to the studio" }).click();
  await expect(page.locator("h1")).toHaveText(HEADING);
  await expect(page.locator(".talk-verdict")).toContainText("East checkout buyers communications");
  await expect(page.getByRole("group", { name: "Wait" })).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("TalkTrack: Get observation is the lawful +30s request and returns to the same note at its new time", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("button", { name: "Verify and finish" }).click();
  const get = page.getByRole("button", { name: "Get observation · Request matched traces · +30s" });
  await expect(get).toBeDisabled();
  await expect(page.locator("#evidence")).toContainText("Not available at this boundary.");
  await page.getByRole("button", { name: "Back to the studio" }).click();
  for (let i = 0; i < 12 && (await page.getByRole("button", { name: "Request matched traces · +30s" }).isDisabled()); i += 1) {
    await page.getByRole("group", { name: "Wait" }).getByRole("button", { name: /^Wait 30s · / }).click();
    await ready(page);
  }
  await page.getByRole("button", { name: "Verify and finish" }).click();
  const before = await clock(page);
  await page.getByRole("button", { name: "Get observation · Request matched traces · +30s" }).click();
  await expect(page.locator(".bl-hud__clock .bl-clock .bl-state__word")).not.toHaveText(before);
  await ready(page);
  await expect(page.locator("h1")).toHaveText(/open items? at/);
  await expect(page.locator("#evidence")).toContainText("On-call briefing / archived critical path from matched requests");
});

test("OpsArena: the same incident note submits a calibrated Unknown at 0s beside the unchanged finish review", async ({ page }) => {
  await page.goto("/renamed-project-path/#/seat/opsarena");
  await expect(page.locator('.ops-run[data-feed="ready"]')).toBeVisible();
  await page.getByText("Diagnose the cause · incident note for the next operator").click();
  const note = page.getByRole("group", { name: "Incident note" });
  await note.getByLabel("Next check").selectOption({ label: "diff rev-c81f2a · run by Nadia / checkout on-call" });
  await page.locator(".ops-verify").getByRole("button", { name: "Cite in note" }).first().click();
  await page.locator(".ops-verify").getByRole("button", { name: "Review diagnosis" }).click();
  await page.getByRole("button", { name: "Submit diagnosis · 0s" }).click();
  await expect(page.locator(".ops-verify .verify-verdict")).toContainText("Cause still unknown");
  await expect(page.locator(".bl-hud__clock .bl-clock .bl-state__word")).toHaveText("0:00");
  await expect(page.getByRole("button", { name: "Review and finish" })).toBeVisible();
});

for (const [name, width, height] of [["1280", 1280, 800], ["360", 360, 740]] as const) {
  test(`S4 at ${name}px: no page overflow, text and control contrast`, async ({ browser }) => {
    mkdirSync(CAPTURES, { recursive: true });
    const context = await browser.newContext({ viewport: { width, height } });
    const page = await context.newPage();
    await openStudio(page);
    await page.getByRole("button", { name: "Verify and finish" }).click();
    await page.getByRole("button", { name: "Review diagnosis" }).click();
    await openAllDetails(page);
    expect(await noPageOverflow(page)).toBe(true);
    expect(await auditContrast(page)).toEqual([]);
    await page.screenshot({ path: join(CAPTURES, `m7-verify-${name}.png`), fullPage: true });
    await context.close();
  });
}
