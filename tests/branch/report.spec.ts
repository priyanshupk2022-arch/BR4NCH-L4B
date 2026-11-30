/**
 * `npm run test:exports` (browser half) · export the card and the full report from the release
 * site and from the portable edition, then reopen both documents with the network off (AC-25,
 * AC-27, V5/V8). Every request is recorded; only file: and data: URLs may appear.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { BrowserContext, Download, Page } from "@playwright/test";
import { ROOT_DIR } from "../local/browser.ts";
import { openWarRoom, probe, ready } from "../ops/support.ts";
import { forkHere, inspectNode, noPageOverflow, openDebrief, playRollback, tree } from "./browser.ts";

const CAPTURES = join(ROOT_DIR, "visual-captures");

async function exportBoth(page: Page): Promise<{ card: Download; report: Download }> {
  const c = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export card" }).click();
  const card = await c;
  const r = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export full report" }).click();
  const report = await r;
  return { card, report };
}

let saved = 0;
async function reopenOffline(context: BrowserContext, file: Download): Promise<{ page: Page; requests: string[] }> {
  await context.setOffline(true);
  const dir = join(ROOT_DIR, "test-results", "branch-exports");
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `${String((saved += 1))}-${file.suggestedFilename()}`);
  await file.saveAs(path);
  const page = await context.newPage();
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.goto(`file://${path}`);
  return { page, requests };
}

test("from the site: separate card and report documents reopen offline with zero network requests", async ({ browser }) => {
  mkdirSync(CAPTURES, { recursive: true });
  const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  await openWarRoom(page);
  await playRollback(page);
  await openDebrief(page);
  const { card, report } = await exportBoth(page);
  expect(card.suggestedFilename()).toMatch(/\.card\.html$/);
  expect(report.suggestedFilename()).toMatch(/\.report\.html$/);

  const opened = await reopenOffline(context, card);
  const board = opened.page.locator(".card-board");
  await expect(board).toBeVisible();
  const box = await board.boundingBox();
  expect(Math.abs((box?.width ?? 0) / (box?.height ?? 1) - 4 / 3)).toBeLessThan(0.01);
  const clipped = await opened.page.locator(".card-zone").evaluateAll((zones) => zones.filter((z) => z.scrollHeight > z.clientHeight + 1).length);
  expect(clipped).toBe(0);
  await expect(opened.page.locator(".card-text")).toContainText("Time to restore 4:00");
  await expect(opened.page.locator(".card-text")).toContainText("21 distinct failed orders × $10.00 · $210.00 estimated contribution lost");
  await expect(opened.page.locator(".card-text")).toContainText("Open with companion replay file");
  const fonts = await opened.page.evaluate(async () => {
    await document.fonts.ready;
    return [document.fonts.check('16px "Source Sans 3"'), document.fonts.check('16px "IBM Plex Mono"')];
  });
  expect(fonts).toEqual([true, true]);
  await opened.page.screenshot({ path: join(CAPTURES, "m8-card-1280.png"), fullPage: true });
  await opened.page.setViewportSize({ width: 360, height: 740 });
  expect(await noPageOverflow(opened.page)).toBe(true);
  expect(opened.requests.filter((u) => !u.startsWith("file:") && !u.startsWith("data:"))).toEqual([]);

  const doc = await reopenOffline(context, report);
  await expect(doc.page.getByRole("heading", { level: 2 })).toHaveCount(10);
  await expect(doc.page.locator("h1")).toContainText("OpsArena postmortem");
  await doc.page.setViewportSize({ width: 360, height: 740 });
  expect(await noPageOverflow(doc.page)).toBe(true);
  expect(doc.requests.filter((u) => !u.startsWith("file:") && !u.startsWith("data:"))).toEqual([]);
  await context.close();
});

test("the portable branchlab.html, network off: play, debrief, fork, compare and both exports with zero non-file requests", async ({ browser }) => {
  const context = await browser.newContext({ acceptDownloads: true });
  await context.setOffline(true);
  const page = await context.newPage();
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.goto(`file://${join(ROOT_DIR, "dist", "offline", "branchlab.html")}#/seat/opsarena`);
  await ready(page);
  await probe(page, "status checkout", "0:30");
  await probe(page, "inspect pressure", "1:00");
  await openDebrief(page);
  await inspectNode(page, /^Original · Before decision 2 · 0:30/);
  await forkHere(page, "Branch B");
  await ready(page);
  await expect(page.locator(".bl-hud")).toContainText("Playing Branch B");
  await probe(page, "logs checkout", "1:00");
  await openDebrief(page);
  await expect(page.locator("#evidence")).toContainText("Compare Original with Branch B");
  await expect(page.locator("#evidence")).toContainText(/First changed decision · Decision 2 at 0:30/);
  await expect(tree(page).getByRole("treeitem")).not.toHaveCount(0);
  const { card, report } = await exportBoth(page);
  for (const file of [card, report]) {
    const opened = await reopenOffline(context, file);
    await expect(opened.page.locator("h1")).toBeVisible();
    expect(opened.requests.filter((u) => !u.startsWith("file:") && !u.startsWith("data:"))).toEqual([]);
  }
  await expect(page.locator(".bl-hud")).toContainText("1:00");
  expect(requests.filter((u) => !u.startsWith("file:") && !u.startsWith("data:") && !u.startsWith("blob:"))).toEqual([]);
  expect(problems).toEqual([]);
  await context.close();
});
