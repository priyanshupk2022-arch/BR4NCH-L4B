/**
 * Browser helpers for the M8 suites. Every step drives the release build through its normal
 * controls: the war room's chips, typed commands and Apply, the debrief's tree, list and exports.
 */
import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import type { Download, Locator, Page } from "@playwright/test";
import { changeDeck, expectClock, probe, reviewRollback, showHistory, typeCommand, waitSeconds } from "../ops/support.ts";

export { SITE, watch, noPageOverflow } from "../ops/support.ts";

/** Seed 0 rollback route to 4:00: status, pressure, diff, rollback at 1:30, then four 30 s ticks. */
export async function playRollback(page: Page): Promise<void> {
  await probe(page, "status checkout", "0:30");
  await probe(page, "inspect pressure", "1:00");
  await typeCommand(page, "diff rev-c81f2a");
  await expectClock(page, "1:30");
  const apply = await reviewRollback(page);
  await apply.click();
  await expectClock(page, "2:00");
  await waitSeconds(page, 60, "3:00");
  await waitSeconds(page, 60, "4:00");
}

/** Bypass recommendations with bounded lookups from the current boundary (one +30s change). */
export async function applyBypass(page: Page, after: string): Promise<void> {
  await changeDeck(page);
  await typeCommand(page, "bypass recommendations");
  const apply = page.getByRole("button", { name: /^Apply bypass recommendations/ });
  await expect(apply).toBeVisible();
  await apply.click();
  await expectClock(page, after);
}

export async function openDebrief(page: Page): Promise<void> {
  await showHistory(page);
  await page.getByRole("link", { name: "Open debrief and branch tree" }).click();
  await debriefReady(page);
}

export async function debriefReady(page: Page): Promise<void> {
  await expect(page.locator(".pm-run")).toBeVisible();
  await expect(page.getByRole("table", { name: /Four independent axes/ })).toBeVisible();
}

export function tree(page: Page): Locator {
  return page.getByRole("tree", { name: "Branch tree" });
}

/** Inspect a tree record by its accessible name and wait for the debrief to follow it. */
export async function inspectNode(page: Page, name: RegExp): Promise<void> {
  await tree(page).getByRole("treeitem", { name }).first().click();
  await expect(page.locator(".pm-identities")).toContainText(new RegExp(name.source.replace(/^\^/, "")));
}

export async function text(download: Download): Promise<string> {
  const path = await download.path();
  return readFileSync(path, "utf8");
}

/**
 * Fork from the selected boundary: Playing switches in place with focus on the new branch's first
 * lawful input, then "Continue … in <seat>" opens the seat workspace on that branch.
 */
export async function forkHere(page: Page, name: string, seat: "OpsArena" | "TalkTrack" = "OpsArena"): Promise<void> {
  await page.getByRole("button", { name: "Fork & Replay From Here" }).click();
  const bar = page.getByRole("region", { name: `Playing ${name}` });
  await expect(bar).toBeVisible();
  await expect(bar.getByRole("button").first()).toBeFocused();
  await bar.getByRole("link", { name: `Continue ${name} in ${seat}` }).click();
}
