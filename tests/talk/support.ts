/**
 * Browser helpers for the M7 studio suites (`npm run test:talk`, `npm run test:diagnosis`). Every
 * step drives the release build under a renamed project path through the studio's own controls;
 * the only reads below the pixels are the run element's data attributes and IndexedDB counts.
 */
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

export const SITE = "/renamed-project-path/";
export const HEADING = "Checkout application incident · customer updates";
export const PIN = "Pin Checkout customer monitor sample to draft · 0s";

export function watch(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  return problems;
}

/** Open a fresh TalkTrack root and wait until the studio holds a complete projection. */
export async function openStudio(page: Page, hash = "#/seat/talktrack"): Promise<void> {
  await page.goto(`${SITE}${hash}`);
  await ready(page);
  await expect(page).toHaveURL(/#\/run\/[A-Za-z0-9-]+\/\d+$/);
}

export async function ready(page: Page): Promise<void> {
  await expect(page.locator('.talk-run[data-feed="ready"]')).toBeVisible();
  await expect(page.locator("#page-title")).toBeVisible();
}

export function run(page: Page): Locator {
  return page.locator(".talk-run");
}

export async function head(page: Page): Promise<string> {
  return (await run(page).getAttribute("data-head")) ?? "";
}

export async function decisionIndex(page: Page): Promise<number> {
  return Number((await run(page).getAttribute("data-index")) ?? "-1");
}

export async function clock(page: Page): Promise<string> {
  return (await page.locator(".bl-hud__clock .bl-clock .bl-state__word").innerText()).trim();
}

export async function expectClock(page: Page, value: string): Promise<void> {
  await expect(page.locator(".bl-hud__clock .bl-clock .bl-state__word")).toHaveText(value);
  await ready(page);
}

/** Advance incident time by the named 30 s or 60 s wait. */
export async function waitSeconds(page: Page, seconds: 30 | 60, after: string): Promise<void> {
  await page.getByRole("group", { name: "Wait" }).getByRole("button", { name: new RegExp(`^Wait ${String(seconds)}s · `) }).click();
  await expectClock(page, after);
}

/** Advance in 60 s steps (and one 30 s step for an odd remainder) until the clock reads `target`. */
export async function advanceTo(page: Page, target: string): Promise<void> {
  const toTicks = (t: string) => {
    const [m, s] = t.split(":");
    return Number(m) * 2 + (s === "30" ? 1 : 0);
  };
  const label = (ticks: number) => `${String(Math.floor(ticks / 2))}:${ticks % 2 === 0 ? "00" : "30"}`;
  let now = toTicks(await clock(page));
  const goal = toTicks(target);
  while (goal - now >= 2) {
    now += 2;
    await waitSeconds(page, 60, label(now));
  }
  if (goal - now === 1) await waitSeconds(page, 30, target);
}

export function composer(page: Page): Locator {
  return page.locator("#composer");
}

export async function openGroup(page: Page, title: string): Promise<void> {
  const toggle = composer(page).getByRole("button", { name: new RegExp(`^${title}`) });
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
}

/** Tick audience checkboxes by label, paging through the recipient picker (≤4 per page). */
export async function chooseRecipients(page: Page, labels: readonly string[]): Promise<void> {
  await openGroup(page, "Recipients and origin");
  const group = composer(page).getByRole("group", { name: "Send from incident lead (you) to" });
  for (const name of labels) {
    for (let turn = 0; turn < 3; turn += 1) {
      const box = group.getByRole("checkbox", { name, exact: true });
      if ((await box.count()) > 0) {
        await box.check();
        break;
      }
      await group.getByRole("button", { name: /^More audiences/ }).click();
    }
  }
}

/** Add one commitment for `recipient` due at `due` with the given kind. */
export async function addCommitment(page: Page, recipient: string, due: string, kind: "contact" | "outcome" = "contact"): Promise<void> {
  await openGroup(page, "Contact or outcome commitment");
  await composer(page).getByRole("button", { name: "Add commitment" }).click();
  const item = composer(page).getByRole("group", { name: /^Commitment \d$/ }).last();
  await item.getByLabel("Kind").selectOption(kind);
  await item.getByLabel("Recipient").selectOption({ label: recipient });
  await item.getByLabel("Due (inclusive)").selectOption({ label: due });
}

/** Pin the handover sample and add an Unknown cause clause: the honest first update's claims. */
export async function honestClaims(page: Page): Promise<void> {
  await page.getByRole("button", { name: PIN }).click();
  await openGroup(page, "Claim, certainty and evidence");
  await composer(page).getByRole("button", { name: "Add clause" }).click();
  const second = composer(page).getByRole("group", { name: "Clause 2" });
  await second.getByLabel("Claim").selectOption({ label: "Cause · East checkout buyers · open question" });
  await second.getByLabel("Certainty").selectOption("unknown");
}

export async function review(page: Page): Promise<void> {
  await composer(page).getByRole("button", { name: "Review dispatch" }).click();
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

export async function saved(page: Page): Promise<void> {
  await expect(page.locator(".bl-hud__save")).toContainText("Saved on device");
}
