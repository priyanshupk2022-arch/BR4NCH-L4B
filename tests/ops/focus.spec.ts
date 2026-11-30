/**
 * Keyboard paths, focus across interrupts, contrast, reflow and reduced motion on the wired war
 * room (07 M6 `tests/ops/focus.spec.ts`, V6 on real data). Captures land in visual-captures/.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { auditContrast, auditFocusRings, openAllDetails } from "../ui/support.ts";
import { ROOT_DIR } from "../local/browser.ts";
import { chip, evidenceForRollback, expectClock, noPageOverflow, openWarRoom, probe, reviewRollback, waitSeconds } from "./support.ts";

const CAPTURES = join(ROOT_DIR, "visual-captures");

test("first Tab exposes skip links; skipping to the terminal focuses the named input", async ({ page }) => {
  await openWarRoom(page);
  await page.locator("body").focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to current task" }).first()).toBeFocused();
  const skip = page.getByRole("navigation", { name: "Skip links" }).getByRole("link", { name: "Skip to terminal" });
  await skip.focus();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("combobox", { name: /^Command · / })).toBeFocused();
});

test("the probe toolbar is one tab stop with roving arrows; Enter on a chip issues and focus stays on a chip", async ({ page }) => {
  await openWarRoom(page);
  const toolbar = page.getByRole("toolbar", { name: "Probes" });
  await chip(page, "status checkout").focus();
  await page.keyboard.press("ArrowRight");
  await expect(chip(page, "inspect pressure")).toBeFocused();
  await page.keyboard.press("End");
  await expect(chip(page, "logs checkout")).toBeFocused();
  await page.keyboard.press("Home");
  await expect(chip(page, "status checkout")).toBeFocused();
  await expect(toolbar.locator('button[tabindex="0"]')).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expectClock(page, "0:30");
  await expect(toolbar.getByRole("button").filter({ has: page.locator(":focus") }).or(toolbar.locator("button:focus"))).toHaveCount(1);
});

test("typing in the terminal survives the arrival of a receipt; the caret stays and nothing is stolen", async ({ page }) => {
  await openWarRoom(page);
  const terminal = page.locator("#terminal");
  await terminal.fill("status checkout");
  await terminal.press("Enter");
  await expectClock(page, "0:30");
  await expect(terminal).toBeFocused();
  await terminal.pressSequentially("logs ch");
  await expect(terminal).toHaveValue("logs ch");
  expect(await terminal.evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(7);
  await expect(page.locator("[role=status]").first()).toHaveText("Sample received at 0:30 · status checkout · Checkout application.");
  await expect(page.locator("[role=status]")).toHaveCount(1);
});

test("a keyboard wait keeps focus on the wait control after the clock moves", async ({ page }) => {
  await openWarRoom(page);
  await page.getByRole("group", { name: "Active deck" }).getByRole("button", { name: "Change the service" }).click();
  const wait = page.locator("#wait-1");
  await wait.focus();
  await page.keyboard.press("Enter");
  await expectClock(page, "0:30");
  await expect(page.locator("#wait-1")).toBeFocused();
});

test("reduced motion: an applied rollback shows its final pose with no running animation", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await openWarRoom(page);
  await evidenceForRollback(page);
  const apply = await reviewRollback(page);
  await apply.click();
  await expectClock(page, "2:00");
  await expect(page.locator(".ops-change")).toContainText("Effective at 2:00");
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length)).toBe(0);
  await context.close();
});

test("1280 and 360: no page overflow, ≥7:1 text, ≥3:1 controls and focus on the wired war room", async ({ page }) => {
  mkdirSync(CAPTURES, { recursive: true });
  for (const [width, height] of [[1280, 800], [360, 740]] as const) {
    await page.setViewportSize({ width, height });
    await openWarRoom(page);
    expect(await noPageOverflow(page), `${String(width)} entry`).toBe(true);
    await page.screenshot({ path: join(CAPTURES, `m6-ops-entry-${String(width)}.png`), fullPage: true });
    await evidenceForRollback(page);
    await reviewRollback(page);
    expect(await noPageOverflow(page), `${String(width)} armed`).toBe(true);
    expect(await auditContrast(page, ".bl-armed"), `${String(width)} armed preview`).toEqual([]);
    await page.screenshot({ path: join(CAPTURES, `m6-ops-armed-${String(width)}.png`), fullPage: true });
    await page.getByRole("button", { name: /^Apply rollback/ }).click();
    await expectClock(page, "2:00");
    await probe(page, "status checkout", "2:30");
    await waitSeconds(page, 60, "3:30");
    await waitSeconds(page, 30, "4:00");
    await openAllDetails(page);
    expect(await noPageOverflow(page), `${String(width)} drained`).toBe(true);
    expect(await auditContrast(page), `${String(width)} war room`).toEqual([]);
    // Keyboard modality, as a keyboard user reaches each control, so :focus-visible applies.
    await page.keyboard.press("Shift");
    expect(await auditFocusRings(page), `${String(width)} focus rings`).toEqual([]);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(".ops-run button, .ops-run input, .ops-run summary")]
        .filter((el) => el.offsetParent !== null)
        // A radio's hit target is its whole label row.
        .map((el) => (el instanceof HTMLInputElement && el.type === "radio" ? el.closest("label") ?? el : el))
        .map((el) => ({ name: el.getAttribute("aria-label") ?? el.textContent?.trim().slice(0, 40) ?? "", h: el.getBoundingClientRect().height }))
        .filter((x) => x.h < 44),
    );
    expect(small, `${String(width)} touch targets`).toEqual([]);
    await page.screenshot({ path: join(CAPTURES, `m6-ops-restored-${String(width)}.png`), fullPage: true });
  }
});

test("200% zoom with WCAG text spacing keeps the full play path reachable without page overflow", async ({ page }) => {
  // 1280×800 at 200% zoom is a 640×400 CSS-pixel viewport.
  await page.setViewportSize({ width: 640, height: 400 });
  await openWarRoom(page);
  await page.addStyleTag({ content: "* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } p { margin-block-end: 2em !important; }" });
  expect(await noPageOverflow(page)).toBe(true);
  await evidenceForRollback(page);
  const apply = await reviewRollback(page);
  await apply.scrollIntoViewIfNeeded();
  expect(await noPageOverflow(page)).toBe(true);
  await apply.click();
  await expectClock(page, "2:00");
});

test("semantics: named controls only, fonts loaded, and play works with Element.animate removed", async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(Element.prototype, "animate");
  });
  await openWarRoom(page);
  const unnamed = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("main button, main input, main select, main a[href], main summary")]
      .filter((el) => el.offsetParent !== null)
      .filter((el) => {
        const labelled = el.getAttribute("aria-label") ?? (el.id === "" ? null : document.querySelector(`label[for="${el.id}"]`)?.textContent) ?? el.closest("label")?.textContent ?? el.textContent;
        return (labelled ?? "").trim() === "";
      })
      .map((el) => el.outerHTML.slice(0, 80)),
  );
  expect(unnamed).toEqual([]);
  await expect(page.locator("main")).toHaveCount(1);
  expect(await page.evaluate(async () => {
    await document.fonts.ready;
    return [document.fonts.check('16px "Source Sans 3"'), document.fonts.check('16px "IBM Plex Mono"')];
  })).toEqual([true, true]);
  await evidenceForRollback(page);
  const apply = await reviewRollback(page);
  await apply.click();
  await expectClock(page, "2:00");
  await expect(page.locator(".ops-change")).toContainText("Effective at 2:00");
});
