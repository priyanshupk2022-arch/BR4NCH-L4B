/**
 * `npm run test:break-ui` (06b §5 break-ui table, V6 break-ui bullet): synthetic extremes enter
 * through the same view contract and must keep the page in bounds, the full values accessible,
 * the reader and caret in place, and the targets usable.
 */
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { LONG_ID, LONG_LOG, LONG_TITLE } from "../../fixtures/ui/break-ui.ts";
import { CAPTURES, VIEWPORTS, expectNoOverflow, fixture, open, openAllDetails, select } from "./support.ts";

const STRESS = ["break-ops", "break-talk", "break-postmortem"] as const;

test.describe("layout stays in bounds at every viewport and with text spacing", () => {
  for (const vp of VIEWPORTS) {
    test(`stress fixtures at ${vp.name}`, async ({ browser }) => {
      test.setTimeout(180_000);
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.scale });
      const page = await context.newPage();
      for (const id of STRESS) {
        await open(page, fixture(id));
        await openAllDetails(page);
        await expectNoOverflow(page, `${id} @ ${vp.name}`);
        const panes = await page.evaluate(() =>
          [...document.querySelectorAll(".bl-screen section, .bl-screen .talk-rail")]
            .filter((el) => el.scrollWidth > el.clientWidth + 1)
            .map((el) => `${el.className} ${String(el.scrollWidth)}>${String(el.clientWidth)}`),
        );
        expect(panes, `${id} panes @ ${vp.name}`).toEqual([]);
        await page.addStyleTag({ content: "* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } p { margin-block-end: 2em !important; }" });
        await expectNoOverflow(page, `${id} text spacing @ ${vp.name}`);
        await page.screenshot({ path: join(CAPTURES, `${id}--${vp.name}.png`), fullPage: true });
      }
      await context.close();
    });
  }
});

test.describe("break-ops", () => {
  test("96-char ID, 9,999, observed 0, Unknown, $12,345.67 and the 107-char log stay whole in a 296 px rail", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, fixture("break-ops"));
    expect(LONG_ID).toHaveLength(96);
    expect(LONG_LOG).toHaveLength(107);
    const text = await page.locator("main").innerText();
    expect(text.replace(/\s+/g, "")).toContain(LONG_ID);
    await expect(page.locator(".ops-measure__value data", { hasText: "9,999" })).toBeVisible();
    await expect(page.locator(".ops-measure__value data", { hasText: "$12,345.67" })).toBeVisible();
    await expect(page.locator(".ops-measure", { hasText: "Payment timeouts" }).locator(".bl-unknown")).toHaveText("— Unknown");
    await expect(page.locator(".ops-measure", { hasText: "Failed originals" }).locator("data")).toHaveText("0");
    await expect(page.locator(".ops-log__line", { hasText: "reason=upstream_deadline" }).first()).toHaveText(LONG_LOG);
    const rail = await page.locator(".ops-room").evaluate((el) => ({ width: Math.round(el.getBoundingClientRect().width), fits: el.scrollWidth <= el.clientWidth }));
    expect(rail.fits).toBe(true);
    expect(Math.abs(rail.width - 308)).toBeLessThanOrEqual(16);
    await page.getByText(/^Earlier messages \(\d+\)$/).click();
    const burst = page.locator(".ops-room li[id^='msg-burst-']");
    await expect(burst).toHaveCount(50);
    expect(await burst.nth(0).locator(".room__text").evaluate((el) => (el instanceof HTMLElement ? el.innerText.split("\n").length : 0))).toBeGreaterThanOrEqual(3);
  });

  test("the terminal caret and a mid-log reading position survive 50 arrivals", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, fixture("ops-0330-one-window"));
    const terminal = page.getByRole("combobox", { name: /Command/ });
    await terminal.fill("inspect pressure");
    await terminal.evaluate((el) => {
      if (el instanceof HTMLInputElement) el.setSelectionRange(4, 4);
    });
    const before = await page.evaluate(() => window.scrollY);
    await select(page, "break-ops");
    const state = await page.evaluate(() => {
      const el = document.activeElement;
      return el instanceof HTMLInputElement ? [el.id, el.value, el.selectionStart] : ["", "", -1];
    });
    expect(state).toEqual(["terminal", "inspect pressure", 4]);
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
  });
});

test.describe("break-talk", () => {
  test("8 recipients, 8 clauses and 8 commitments survive edits, review and resize, and an edit disarms Send", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, fixture("break-talk"));
    await page.getByRole("button", { name: /Claim, certainty and evidence/ }).click();
    await expect(page.getByRole("group", { name: /^Clause \d$/ })).toHaveCount(8);
    await expect(page.getByRole("button", { name: "Add clause" })).toBeDisabled();
    await page.getByRole("button", { name: /Contact or outcome commitment/ }).click();
    await expect(page.getByRole("group", { name: /^Commitment \d$/ })).toHaveCount(8);
    await page.getByRole("button", { name: /Recipients and origin/ }).click();
    await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(4);
    await page.getByRole("button", { name: /More audiences/ }).click();
    await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(4);
    await page.setViewportSize({ width: 360, height: 740 });
    await expectNoOverflow(page, "break-talk 360 before review");
    await page.getByRole("button", { name: "Review dispatch" }).click();
    const preview = page.locator(".talk-preview li");
    await expect(preview).toHaveCount(8 + 1 + 8 + 1);
    const send = page.getByRole("button", { name: /^Send to / });
    await expect(send).toBeVisible();
    expect((await send.innerText()).split(",").length).toBe(8);
    await expectNoOverflow(page, "break-talk 360 armed");
    await page.getByRole("button", { name: /Accountability/ }).click();
    await page.getByLabel("Owner").selectOption("billing-owner");
    await expect(page.getByRole("button", { name: /^Send to / })).toHaveCount(0);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole("button", { name: /Claim, certainty and evidence/ }).click();
    await expect(page.getByRole("group", { name: /^Clause \d$/ })).toHaveCount(8);
  });
});

test.describe("break-postmortem", () => {
  test("160-char sibling titles at 1:30 keep unique suffixes, 4,096 inputs page, depth caps indentation", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, fixture("break-postmortem"));
    expect(LONG_TITLE).toHaveLength(160);
    const tree = page.getByRole("tree", { name: "Branch tree" });
    await expect(tree.getByRole("treeitem", { name: new RegExp(`${LONG_TITLE.slice(0, 40)}.* · b-3c9e`) })).toHaveCount(1);
    await expect(tree.getByRole("treeitem", { name: new RegExp(`${LONG_TITLE.slice(0, 40)}.* · b-8f1a`) }).first()).toBeVisible();
    const indents = await tree.locator("[role=treeitem]").evaluateAll((items) => Math.max(...items.map((el) => Number.parseFloat(getComputedStyle(el).paddingInlineStart))));
    expect(indents).toBeLessThanOrEqual(12 + 4 * 16 + 0.5);
    await expect(tree.getByRole("treeitem", { name: /depth 64/ })).toHaveCount(1);
    await expect(page.locator(".pm-identities")).toContainText(LONG_TITLE);
    await page.getByRole("button", { name: "Chronological list" }).click();
    await expect(page.getByText(/Page 1 of \d+ · 4,?163 boundaries|Page 1 of \d+ · \d+ boundaries/)).toBeVisible();
    await expect(page.locator(".pm-list__row")).toHaveCount(40);
    await page.getByRole("button", { name: "Later boundaries" }).click();
    await expect(page.getByText(/Page 2 of/)).toBeVisible();
  });

  for (const width of [1200, 2400]) {
    test(`the 4:3 card preview fits at ${String(width)} px wide with no tiny fallback type`, async ({ page }) => {
      await page.setViewportSize({ width: width + 400, height: 1200 });
      await open(page, fixture("break-postmortem"));
      await page.getByRole("button", { name: "Preview card" }).click();
      await page.locator(".pm-card__board").evaluate((el, w) => {
        if (el instanceof HTMLElement) el.style.inlineSize = `${String(w)}px`;
      }, width);
      const result = await page.locator(".pm-card__board").evaluate((board) => ({
        ratio: board.getBoundingClientRect().width / board.getBoundingClientRect().height,
        clipped: [...board.querySelectorAll(".pm-card__zone")].filter((z) => z.scrollHeight > z.clientHeight + 1).length,
        smallest: Math.min(...[...board.querySelectorAll("p")].map((p) => Number.parseFloat(getComputedStyle(p).fontSize))),
      }));
      expect(Math.abs(result.ratio - 4 / 3)).toBeLessThan(0.01);
      expect(result.clipped).toBe(0);
      expect(result.smallest).toBeGreaterThanOrEqual((20 * width) / 1200 - 0.5);
      await expect(page.locator(".pm-card__text")).toContainText("Cost unavailable · no priced measure recorded on this branch");
      await expect(page.locator(".pm-card__text li")).toHaveCount(5);
      await expect(page.locator(".pm-card__incident")).toHaveText("checkout-meltdown@1");
    });
  }
});
