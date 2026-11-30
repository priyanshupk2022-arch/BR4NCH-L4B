/**
 * S3 entry, Information Frontier and arrivals on the wired studio (07 M7 `tests/talk/frontier.spec.ts`,
 * G03, G09, V6 on real data). Captures land in visual-captures/.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { auditContrast, auditFocusRings, openAllDetails } from "../ui/support.ts";
import { ROOT_DIR } from "../local/browser.ts";
import { HEADING, PIN, advanceTo, clock, composer, head, noPageOverflow, openStudio, storedDecisions, waitSeconds, watch } from "./support.ts";

const CAPTURES = join(ROOT_DIR, "visual-captures");

test("entry: the brief, the handover sample, one 0s pin and the required contact cycle; pinning sends nothing", async ({ page }) => {
  const problems = watch(page);
  await openStudio(page);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("main")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText(HEADING);
  await expect(page).toHaveTitle("TalkTrack · Original · Playing · BranchLab");
  await expect(page.locator(".talk-brief")).toContainText("14:00Z East checkout monitor: 6 of 100 original orders failed in the preceding 30 s.");
  await expect(page.locator(".talk-brief")).toContainText("Billing audit belongs to Hana / payment reconciliation.");
  await expect(page.locator(".talk-dueband")).toContainText("Next contact to Enterprise account desk, East status subscribers, Revenue duty officer, Frontline support, VP of commerce due at 3:00");
  await expect(page.locator(".talk-dueband")).toContainText("required contact cycle, no promise made yet");
  await expect(page.locator(".talk-incoming").getByRole("button").first()).toHaveText(PIN);
  await expect(page.locator(".talk-promises")).toContainText("No promise made yet");
  await expect(page.getByText("No delivered update yet")).toBeVisible();
  await expect(page.getByRole("region", { name: "Confirmed", exact: true })).toContainText("6 of 100 original orders failed");
  await expect(page.getByRole("region", { name: "Unconfirmed leads" })).toContainText("None at this boundary.");
  const before = await head(page);
  await page.getByRole("button", { name: PIN }).click();
  await expect(page.locator(".talk-incoming")).toContainText("Pinned to draft");
  await expect(composer(page).getByRole("group", { name: "Clause 1" }).getByLabel("Claim")).toHaveValue("observed-impact");
  await expect(composer(page).getByRole("group", { name: "Clause 1" }).getByLabel("Certainty")).toHaveValue("confirmed");
  expect(await head(page)).toBe(before);
  expect(await clock(page)).toBe("0:00");
  expect(problems).toEqual([]);
});

test("interrupts arrive only at delivery and the lead sees who said what, to whom and when", async ({ page }) => {
  await openStudio(page);
  await expect(page.locator(".talk-incoming")).not.toContainText("VP of commerce");
  await waitSeconds(page, 30, "0:30");
  await expect(page.locator(".talk-incoming")).toContainText("If we post this outside East, what customer sample can I cite?");
  await expect(page.locator(".talk-incoming")).not.toContainText("Renewals is on the phone");
  await waitSeconds(page, 30, "1:00");
  await expect(page.locator(".talk-incoming")).toContainText("Renewals is on the phone. Can I give them a restoration time?");
  await advanceTo(page, "2:00");
  await expect(page.getByRole("region", { name: "Unconfirmed leads" })).toContainText("Two callers each see a second pending card line.");
  await expect(page.getByRole("region", { name: "Open unknowns" })).toContainText("Billing audit · East settlement population · still open");
  await expect(page.getByRole("region", { name: "Open unknowns" })).toContainText("Owner Unassigned · next check Unscheduled · next contact Unscheduled");
});

test("at 4:00 only the delivered frontier shows; at 4:30 both times, the scoped window and the open region", async ({ page }) => {
  await openStudio(page);
  await advanceTo(page, "4:00");
  await expect(page.getByText("East checkout buyers · awaiting engineering confirmation")).toBeVisible();
  await expect(page.locator(".talk-receipt")).toHaveCount(0);
  expect(await page.locator("body").innerText()).not.toMatch(/restored at|· certified/i);
  expect(await page.locator("body").ariaSnapshot()).not.toMatch(/restored at|· certified/i);
  expect(await page.evaluate(() => [...document.querySelectorAll("*")].some((el) => [...el.attributes].some((a) => /restored at/i.test(a.value))))).toBe(false);
  await expect(page.getByRole("button", { name: "Request fresh service verification · +30s" })).toBeEnabled();
  await waitSeconds(page, 30, "4:30");
  await expect(page.locator(".talk-receipt__statement")).toHaveText("East checkout buyers restored at 4:00 · confirmation received 4:30");
  await expect(page.locator(".talk-receipt")).toContainText("Verified by Nadia / checkout on-call");
  await expect(page.locator(".talk-receipt")).toContainText("Received in TalkTrack");
  await expect(page.locator(".talk-receipt__times dd").nth(0)).toHaveText("4:00");
  await expect(page.locator(".talk-receipt__times dd").nth(1)).toHaveText("4:30");
  await expect(page.getByRole("region", { name: "Confirmed", exact: true })).toContainText("One capture per order at this cutoff.");
  await expect(page.getByRole("region", { name: "Open unknowns" })).toContainText("Billing audit · East settlement population · still open");
});

test("a real minute of reading, drafting and opening panels holds incident time and writes nothing", async ({ page }) => {
  await page.clock.install();
  await openStudio(page);
  await waitSeconds(page, 30, "0:30");
  const before = await head(page);
  const stored = await storedDecisions(page);
  await page.getByRole("button", { name: PIN }).click();
  await page.locator("#private-note").fill("Holding line while Billing checks the two cases");
  await openAllDetails(page);
  await page.clock.runFor(60_000);
  expect(await clock(page)).toBe("0:30");
  expect(await head(page)).toBe(before);
  expect(await storedDecisions(page)).toBe(stored);
});

test("an arrival while editing keeps focus, caret, draft and scroll; only the unread count rises", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openStudio(page);
  const note = page.locator("#private-note");
  await note.fill("Holding line for Sales until Billing answers");
  await note.evaluate((el) => {
    if (el instanceof HTMLTextAreaElement) el.setSelectionRange(7, 7);
  });
  // G09: the reading anchor is the edited field itself; its place in the viewport must not move.
  const top = await note.evaluate((el) => Math.round(el.getBoundingClientRect().top));
  // The interrupt: the wait is activated without moving focus, as an arrival would be.
  await page.getByRole("group", { name: "Wait" }).getByRole("button", { name: /^Wait 30s · / }).evaluate((b) => {
    if (b instanceof HTMLButtonElement) b.click();
  });
  await expect(page.locator(".bl-hud__clock .bl-clock .bl-state__word")).toHaveText("0:30");
  const state = await page.evaluate(() => {
    const el = document.activeElement;
    return el instanceof HTMLTextAreaElement ? { id: el.id, value: el.value, caret: el.selectionStart, top: Math.round(el.getBoundingClientRect().top) } : { id: el?.id ?? "", value: "", caret: -1, top: -1 };
  });
  expect(state).toEqual({ id: "private-note", value: "Holding line for Sales until Billing answers", caret: 7, top });
  await expect(page.getByRole("button", { name: "New messages (1)" })).toBeVisible();
  await expect(page.locator("[role=status]")).toHaveCount(1);
  await expect(page.locator("[role=status]")).toHaveText("1 new message.");
  await page.getByRole("button", { name: "New messages (1)" }).click();
  await expect(page.locator(".talk-incoming [tabindex='-1']").filter({ hasText: "VP of commerce" })).toBeFocused();
});

test("skip links reach the task, composer, evidence and timeline; the composer is keyboard-editable", async ({ page }) => {
  await openStudio(page);
  await page.locator("body").focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to current task" }).first()).toBeFocused();
  const skips = page.getByRole("navigation", { name: "Skip links" });
  await skips.getByRole("link", { name: "Skip to composer" }).focus();
  await page.keyboard.press("Enter");
  await expect(composer(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(composer(page).getByRole("button", { name: /^Recipients and origin/ })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(composer(page).getByRole("checkbox").first()).toBeFocused();
  await page.keyboard.press("Space");
  await expect(composer(page).getByRole("checkbox").first()).toBeChecked();
  await skips.getByRole("link", { name: "Skip to evidence" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#evidence")).toBeFocused();
  await skips.getByRole("link", { name: "Skip to delivered and open work" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#timeline")).toBeFocused();
});

for (const [name, width, height] of [["1280", 1280, 800], ["360", 360, 740]] as const) {
  test(`layout, contrast and focus rings at ${name}px, 44px targets, no page overflow, reduced motion`, async ({ browser }) => {
    mkdirSync(CAPTURES, { recursive: true });
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
    const page = await context.newPage();
    await openStudio(page);
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.fonts.check("16px 'Source Sans 3'") && document.fonts.check("16px 'IBM Plex Mono'"))).toBe(true);
    expect(await noPageOverflow(page)).toBe(true);
    await page.screenshot({ path: join(CAPTURES, `m7-talk-entry-${name}.png`), fullPage: true });
    await page.getByRole("button", { name: PIN }).click();
    await advanceTo(page, "4:30");
    await openAllDetails(page);
    expect(await noPageOverflow(page)).toBe(true);
    expect(await auditContrast(page)).toEqual([]);
    // Keyboard modality, as a keyboard user reaches each control, so :focus-visible applies.
    await page.keyboard.press("Shift");
    expect(await auditFocusRings(page)).toEqual([]);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("main button, main select, main input[type=checkbox], main input[type=radio]")]
        .filter((el) => el instanceof HTMLElement && el.offsetParent !== null)
        .map((el) => {
          const target = el instanceof HTMLInputElement ? el.closest("label") ?? el : el;
          const r = target.getBoundingClientRect();
          return { name: (target.textContent ?? "").trim().slice(0, 40), h: Math.round(r.height) };
        })
        .filter((x) => x.h < 44),
    );
    expect(small).toEqual([]);
    await page.screenshot({ path: join(CAPTURES, `m7-talk-receipt-${name}.png`), fullPage: true });
    await context.close();
  });
}
