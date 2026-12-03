/**
 * Browser helpers for the M6 war-room suites (`npm run test:ops`, `npm run test:frames`). Every
 * step drives the release build under a renamed project path through its normal controls; the
 * only reads below the pixels are the run element's data attributes and IndexedDB counts.
 */
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

export const SITE = "/renamed-project-path/";

export function watch(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  return problems;
}

/** Open a fresh OpsArena root and wait until the war room holds a complete projection. */
export async function openWarRoom(page: Page, hash = "#/seat/opsarena"): Promise<void> {
  await page.goto(`${SITE}${hash}`);
  await ready(page);
  await expect(page).toHaveURL(/#\/run\/[A-Za-z0-9-]+\/\d+$/);
}

export async function ready(page: Page): Promise<void> {
  await expect(page.locator('.ops-run[data-feed="ready"]')).toBeVisible();
  await expect(page.locator("#page-title")).toBeVisible();
}

export function run(page: Page): Locator {
  return page.locator(".ops-run");
}

export async function head(page: Page): Promise<string> {
  return (await run(page).getAttribute("data-head")) ?? "";
}

export async function decisionIndex(page: Page): Promise<number> {
  return Number((await run(page).getAttribute("data-index")) ?? "-1");
}

/** Elapsed incident time shown in the HUD clock word, e.g. "1:30". */
export async function clock(page: Page): Promise<string> {
  return (await page.locator(".bl-hud__clock .bl-clock .bl-state__word").innerText()).trim();
}

export async function expectClock(page: Page, value: string): Promise<void> {
  await expect(page.locator(".bl-hud__clock .bl-clock .bl-state__word")).toHaveText(value);
  await ready(page);
}

export function chip(page: Page, command: string): Locator {
  return page.getByRole("toolbar", { name: "Probes" }).getByRole("button", { name: new RegExp(`^Run ${command.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")} · `) });
}

/** Run a probe chip and wait for its receipt at the next boundary. */
export async function probe(page: Page, command: string, after: string): Promise<void> {
  await investigate(page);
  await chip(page, command).click();
  await expectClock(page, after);
}

export async function investigate(page: Page): Promise<void> {
  await page.getByRole("group", { name: "Active deck" }).getByRole("button", { name: "Investigate" }).click();
}

export async function changeDeck(page: Page): Promise<void> {
  await page.getByRole("group", { name: "Active deck" }).getByRole("button", { name: "Change the service" }).click();
}

/** Type a command and press Enter in the terminal. */
export async function typeCommand(page: Page, text: string): Promise<void> {
  const terminal = page.locator("#terminal");
  await terminal.fill(text);
  await terminal.press("Enter");
}

export async function group(page: Page, name: string): Promise<void> {
  await page.getByRole("group", { name: "Change groups" }).getByRole("button", { name: new RegExp(`^${name} · `) }).click();
}

/** The seed-0 reference evidence for a compatible rollback: status, pressure, revision comparison. */
export async function evidenceForRollback(page: Page): Promise<void> {
  await probe(page, "status checkout", "0:30");
  await probe(page, "inspect pressure", "1:00");
  await typeCommand(page, "diff rev-c81f2a");
  await expectClock(page, "1:30");
}

export async function reviewRollback(page: Page): Promise<Locator> {
  await changeDeck(page);
  await group(page, "Regional release controller");
  await page.getByRole("button", { name: "Review rollback checkout rev-b79a11" }).click();
  const apply = page.getByRole("button", { name: "Apply rollback checkout rev-b79a11 to Regional release controller · +30s" });
  await expect(apply).toBeVisible();
  return apply;
}

export async function waitSeconds(page: Page, seconds: 30 | 60, after: string): Promise<void> {
  await changeDeck(page);
  await page.getByRole("group", { name: "Wait" }).getByRole("button", { name: new RegExp(`^Wait ${String(seconds)}s · `) }).click();
  await expectClock(page, after);
}

export async function noPageOverflow(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
}

export async function storedDecisions(page: Page): Promise<number> {
  return page.evaluate(async (name) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open(name);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error ?? new Error("open failed"));
    });
    const n = await new Promise<number>((resolve, reject) => {
      const r = db.transaction("decisions").objectStore("decisions").count();
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error ?? new Error("count failed"));
    });
    db.close();
    return n;
  }, `branchlab:${SITE}:v1`);
}

/**
 * The war room's right-hand dock holds two tabs (PR #12): "Live feed" (room, samples, path) and
 * "Timeline & debrief" (branches, fork, export, debrief link). Select the second before using its
 * controls. A seat without the dock (TalkTrack) shows its history directly, so this is a no-op.
 */
export async function showHistory(page: Page): Promise<void> {
  const tab = page.getByRole("tab", { name: "Timeline & debrief" });
  if ((await tab.count()) === 0) return;
  if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click();
  await expect(tab).toHaveAttribute("aria-selected", "true");
}
