/**
 * `npm run test:branch` · S5 on the real engine and fork from any boundary (07 M8, AC-21–AC-23,
 * AC-44). Drives the release build: play the seed 0 rollback route in OpsArena, open the debrief,
 * read the four rows and their facts, fork from the tree and from the chronological list, and
 * check the forked branch opens with focus on a usable control while the parent is unchanged.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { auditContrast, auditFocusRings, openAllDetails } from "../ui/support.ts";
import { ROOT_DIR } from "../local/browser.ts";
import { clock, openWarRoom, ready } from "../ops/support.ts";
import { debriefReady, forkHere, inspectNode, noPageOverflow, openDebrief, playRollback, tree, watch } from "./browser.ts";

const CAPTURES = join(ROOT_DIR, "visual-captures");

test("S5 from the war room: seat and physical outcome, four independent rows with facts then, open work and practice", async ({ page }) => {
  const problems = watch(page);
  await openWarRoom(page);
  await playRollback(page);
  await openDebrief(page);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText(/^In progress at 4:00 · Checkout application restored in 4:00/);
  await expect(page.locator(".pm-physical")).toContainText("Physical service · Checkout application verified restored now");
  const axes = page.getByRole("table", { name: /Four independent axes at 4:00/ });
  await expect(axes.getByRole("rowheader")).toHaveText(["Service Recovery", "Evidence & Diagnostic Discipline", "Collateral Damage", "Communication & Promise Integrity"]);
  await expect(axes.getByRole("row", { name: /Service Recovery/ })).toContainText("100.00%");
  await expect(axes.getByRole("row", { name: /Collateral Damage/ })).toContainText("58.00%");
  await axes.getByText("Reason · Service Recovery").click();
  await expect(axes).toContainText("stability");
  await expect(axes).toContainText("Nadia / checkout on-call at 4:00");
  await expect(axes.locator(".pm-facts").first()).toContainText("Proof interval");
  await expect(page.locator(".pm-practice")).toContainText("Time to restore 4:00");
  await expect(page.getByText("No diagnosis submitted on this branch")).toBeVisible();
  expect(problems).toEqual([]);
});

test("fork before decision 3 at 1:00 from the tree: Branch B opens in the war room at 1:00, focused, parent unchanged", async ({ page }) => {
  await openWarRoom(page);
  await playRollback(page);
  const parentUrl = page.url();
  await openDebrief(page);
  await expect(tree(page).getByRole("treeitem")).not.toHaveCount(0);
  await inspectNode(page, /^Original · Before decision 3 · 1:00/);
  // Inspecting re-assesses at that boundary, with no later fact in any label.
  await expect(page.getByRole("table", { name: /Four independent axes at 1:00/ })).toBeVisible();
  await expect(page.locator(".pm-identities")).not.toContainText("rollback");
  await forkHere(page, "Branch B");
  await ready(page);
  await expect(page.locator(".bl-hud")).toContainText("Playing Branch B");
  expect(await clock(page)).toBe("1:00");
  // Focus lands on a usable lawful control of the new branch, not the page body.
  const focused = await page.evaluate(() => {
    const el = document.activeElement;
    return el instanceof HTMLElement ? { tag: el.tagName, disabled: el instanceof HTMLButtonElement ? el.disabled : false, inTask: el.closest("#task") !== null || el.id === "terminal" } : null;
  });
  expect(focused).not.toBeNull();
  expect(focused?.disabled).toBe(false);
  expect(focused?.inTask).toBe(true);
  await page.goto(parentUrl);
  await ready(page);
  expect(await clock(page)).toBe("4:00");
});

test("the chronological list has every tree record with Inspect and Fork; the tree is one tab stop with roving focus", async ({ page }) => {
  await openWarRoom(page);
  await playRollback(page);
  await openDebrief(page);
  const items = await tree(page).getByRole("treeitem").count();
  await expect(tree(page).locator("[role=treeitem][tabindex='0']")).toHaveCount(1);
  await tree(page).locator("[role=treeitem][tabindex='0']").focus();
  await page.keyboard.press("Home");
  await expect(tree(page).getByRole("treeitem").first()).toBeFocused();
  await expect(tree(page).getByRole("treeitem").first()).toHaveAccessibleName(/^Original · Start · 0:00/);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator(".pm-identities")).toContainText("Original · Before decision 1 · 0:00");
  await page.getByRole("button", { name: "Chronological list" }).click();
  const list = page.getByRole("list", { name: /Chronological boundaries/ });
  await expect(list.getByRole("listitem")).toHaveCount(Math.min(items, 40));
  await expect(list.getByRole("button", { name: /^Fork from Original · Tick · inside / }).first()).toBeVisible();
  await list.getByRole("button", { name: /^Fork from Original · Before decision 4 · 1:30/ }).click();
  await expect(page.getByRole("region", { name: "Playing Branch B" }).getByRole("button", { name: "Wait 30s · +30s" })).toBeFocused();
  await page.getByRole("link", { name: "Continue Branch B in OpsArena" }).click();
  await ready(page);
  await expect(page.locator(".bl-hud")).toContainText("Playing Branch B");
  expect(await clock(page)).toBe("1:30");
});

test("two forks at 1:30 keep separate names and handles; rename is presentation only", async ({ page }) => {
  await openWarRoom(page);
  await playRollback(page);
  await openDebrief(page);
  for (const name of ["Branch B", "Branch C"]) {
    await inspectNode(page, /^Original · Before decision 4 · 1:30/);
    await forkHere(page, name);
    await ready(page);
    await expect(page.locator(".bl-hud")).toContainText(`Playing ${name}`);
    await openDebrief(page);
  }
  await expect(tree(page).getByRole("treeitem", { name: /^Branch B · Endpoint .* · 1:30/ })).toHaveCount(1);
  await expect(tree(page).getByRole("treeitem", { name: /^Branch C · Endpoint .* · 1:30/ })).toHaveCount(1);
  await expect(page.locator(".pm-identities")).toContainText("Playing");
  await page.getByLabel(/^Rename Branch C/).fill("Second try at 1:30");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(tree(page).getByRole("treeitem", { name: /^Second try at 1:30 · Endpoint/ })).toHaveCount(1);
  await expect(page.locator(".bl-hud__save")).toContainText("Saved on device");
  await page.reload();
  await debriefReady(page);
  await expect(tree(page).getByRole("treeitem", { name: /^Second try at 1:30 · Endpoint/ })).toHaveCount(1);
});

for (const [name, width, height] of [["1280", 1280, 800], ["360", 360, 740]] as const) {
  test(`S5 at ${name}px: no page overflow, text ≥ 7:1, controls and focus ≥ 3:1, 44px targets`, async ({ browser }) => {
    mkdirSync(CAPTURES, { recursive: true });
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
    const page = await context.newPage();
    await openWarRoom(page);
    await playRollback(page);
    await openDebrief(page);
    // Below 768px the list comes first (06b); the tree stays one press away.
    await page.getByRole("button", { name: "Tree", exact: true }).click();
    await inspectNode(page, /^Original · Before decision 4 · 1:30/);
    await forkHere(page, "Branch B");
    await ready(page);
    await openDebrief(page);
    await page.getByRole("button", { name: "Preview card" }).click();
    await openAllDetails(page);
    expect(await noPageOverflow(page)).toBe(true);
    expect(await auditContrast(page)).toEqual([]);
    // Focus rings are audited as keyboard focus: one Tab puts the page in keyboard modality.
    await page.keyboard.press("Tab");
    expect(await auditFocusRings(page)).toEqual([]);
    const small = await page.locator("main :is(button, select, input, a.bl-button):visible").evaluateAll((els) => els.filter((el) => el.getBoundingClientRect().height < 44).map((el) => el.textContent ?? ""));
    expect(small).toEqual([]);
    await page.screenshot({ path: join(CAPTURES, `m8-debrief-${name}.png`), fullPage: true });
    await context.close();
  });
}

test("TalkTrack S5 audit: one h1 and main, fonts loaded, 200% zoom and WCAG text spacing without clipping, reduced motion", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  const problems = watch(page);
  await page.goto("/renamed-project-path/#/seat/talktrack");
  await expect(page.locator('.talk-run[data-feed="ready"]')).toBeVisible();
  await page.getByRole("group", { name: "Wait" }).getByRole("button", { name: /^Wait 60s · / }).click();
  await expect(page.locator(".bl-hud__clock .bl-clock .bl-state__word")).toHaveText("1:00");
  await openDebrief(page);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("main")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText("In progress at 1:00 · This seat has no qualifying close or handoff yet · no delivered update");
  await expect(page.getByRole("table", { name: /Four independent axes/ }).getByRole("row", { name: /Service Recovery/ })).toContainText("Not assessed");
  expect(await page.evaluate(async () => {
    await document.fonts.ready;
    return [document.fonts.check('16px "Source Sans 3"'), document.fonts.check('16px "IBM Plex Mono"')];
  })).toEqual([true, true]);
  // 200% zoom at 1280 is a 640 CSS px layout viewport; then WCAG 1.4.12 text-spacing overrides.
  await page.setViewportSize({ width: 640, height: 400 });
  expect(await noPageOverflow(page)).toBe(true);
  await page.addStyleTag({ content: "* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } p { margin-block-end: 2em !important; }" });
  expect(await noPageOverflow(page)).toBe(true);
  await page.getByRole("button", { name: "Export card" }).scrollIntoViewIfNeeded();
  await expect(page.getByRole("button", { name: "Export card" })).toBeInViewport();
  await page.setViewportSize({ width: 360, height: 740 });
  expect(await noPageOverflow(page)).toBe(true);
  expect(await auditContrast(page)).toEqual([]);
  expect(problems).toEqual([]);
  await context.close();
});
