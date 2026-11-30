/**
 * `npm run test:branch` · handoff and return between two fresh browsers (AC-28–AC-31, AC-36,
 * V5 "two guest file round trips"). Guest A shares a moment by file; guest B plays a copy, changes
 * one decision and returns it; A attaches it once and a repeat import selects the same branch.
 * A compact `#/r/` link opens the S6 reader, verified by replay before Play a copy.
 */
import { expect, test } from "@playwright/test";
import type { Browser, Page } from "@playwright/test";
import { evidenceForRollback, expectClock, openWarRoom, ready, reviewRollback } from "../ops/support.ts";
import { ready as talkReady, waitSeconds as talkWait } from "../talk/support.ts";
import { SITE, debriefReady, inspectNode, openDebrief, text } from "./browser.ts";

async function importFile(page: Page, path: string, heading: RegExp): Promise<void> {
  await page.goto(`${SITE}#/import`);
  await page.getByLabel("Replay, pack or scenario file").setInputFiles(path);
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await expect(page.getByRole("heading", { name: heading })).toBeVisible();
}

async function fresh(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ acceptDownloads: true });
  return context.newPage();
}

test("OpsArena: A shares 1:30, B plays a copy and returns a rollback, A attaches it once", async ({ browser }) => {
  const a = await fresh(browser);
  const requests: string[] = [];
  a.on("request", (r) => requests.push(r.url()));
  await openWarRoom(a);
  await evidenceForRollback(a);
  await openDebrief(a);
  const shared = a.waitForEvent("download");
  await a.getByRole("button", { name: "Share this moment · replay file" }).click();
  const momentFile = await shared;
  expect(momentFile.suggestedFilename()).toMatch(/-moment-[0-9a-f]{8}\.branchlab-replay\.json$/);
  const moment = await text(momentFile);
  expect(moment).toContain('"kind":"original"');
  expect(moment).not.toContain("restore-rev-b79a11");

  const b = await fresh(browser);
  await importFile(b, await momentFile.path(), /^Imported and verified$/);
  await b.getByRole("link", { name: "Open the imported run" }).click();
  await ready(b);
  await expect(b.locator(".bl-hud")).toContainText("Playing Your copy");
  await expectClock(b, "1:30");
  const apply = await reviewRollback(b);
  await apply.click();
  await expectClock(b, "2:00");
  await openDebrief(b);
  const back = b.waitForEvent("download");
  await b.getByRole("button", { name: "Return fork" }).click();
  const returnFile = await back;
  expect(await text(returnFile)).toContain('"kind":"return"');

  await importFile(a, await returnFile.path(), /^Imported and verified$/);
  await a.getByRole("link", { name: "Open the imported run" }).click();
  await ready(a);
  await expect(a.locator(".bl-hud")).toContainText(/Playing Return · Branch B/);
  await expectClock(a, "2:00");
  await importFile(a, await returnFile.path(), /^Already on this device$/);
  await a.getByRole("link", { name: "Open the imported run" }).click();
  await ready(a);
  await expect(a.locator(".bl-hud")).toContainText(/Playing Return · Branch B/);
  await openDebrief(a);
  await expect(a.locator("#evidence")).toContainText("Compare Original with Return · Branch B");
  await expect(a.locator("#evidence")).toContainText(/First changed decision · Decision 4 at 1:30/);
  // The run tree has exactly the Original and one returned branch.
  await expect(a.getByRole("combobox", { name: "Compare with" }).getByRole("option")).toHaveCount(2);
  expect(requests.filter((u) => !u.includes("127.0.0.1"))).toEqual([]);
});

test("TalkTrack: a second file round trip from 1:00 returns a later decision and attaches once", async ({ browser }) => {
  const a = await fresh(browser);
  await a.goto(`${SITE}#/seat/talktrack`);
  await talkReady(a);
  await talkWait(a, 60, "1:00");
  await openDebrief(a);
  const shared = a.waitForEvent("download");
  await a.getByRole("button", { name: "Share this moment · replay file" }).click();
  const momentFile = await shared;

  const b = await fresh(browser);
  await importFile(b, await momentFile.path(), /^Imported and verified$/);
  await b.getByRole("link", { name: "Open the imported run" }).click();
  await talkReady(b);
  await talkWait(b, 30, "1:30");
  await openDebrief(b);
  const back = b.waitForEvent("download");
  await b.getByRole("button", { name: "Return fork" }).click();
  const returnFile = await back;

  await importFile(a, await returnFile.path(), /^Imported and verified$/);
  await importFile(a, await returnFile.path(), /^Already on this device$/);
  await a.getByRole("link", { name: "Open the imported run" }).click();
  await talkReady(a);
  await openDebrief(a);
  await expect(a.locator("#evidence")).toContainText(/Compare Original with Return · Branch B/);
  await expect(a.getByRole("combobox", { name: "Compare with" }).getByRole("option")).toHaveCount(2);
});

test("a compact #/r/ link opens the sender's summary, verifies by replay and plays a copy; a foreign return is detached", async ({ browser }) => {
  const a = await fresh(browser);
  await openWarRoom(a);
  await evidenceForRollback(a);
  await openDebrief(a);
  await inspectNode(a, /^Original · Before decision 3 · 1:00/);
  await a.getByRole("button", { name: "Make a link to this moment" }).click();
  const link = a.locator(".pm-link a");
  await expect(link).toBeVisible();
  const href = (await link.getAttribute("href")) ?? "";
  expect(href).toMatch(/#\/r\/[A-Za-z0-9_-]+$/);
  expect(new TextEncoder().encode(href).length).toBeLessThanOrEqual(6000);

  const b = await fresh(browser);
  await b.goto(href);
  await expect(b.locator("h1")).toHaveText("Original · before decision 3 at 1:00 · OpsArena");
  await expect(b.getByText("Sender’s summary")).toBeVisible();
  await expect(b.getByText("Verified")).toBeVisible();
  await expect(b.getByRole("heading", { name: "Decisions in this copy" })).toBeVisible();
  await b.getByRole("button", { name: "Play a copy" }).click();
  await ready(b);
  await expect(b.locator(".bl-hud")).toContainText("Playing Your copy");
  await expectClock(b, "1:00");
  // A copy's return opened where the root is unknown imports as a detached history.
  await openDebrief(b);
  const back = b.waitForEvent("download");
  await b.getByRole("button", { name: "Return fork" }).click();
  const returnFile = await back;
  const c = await fresh(browser);
  await importFile(c, await returnFile.path(), /^Imported and verified$/);
  await c.getByRole("link", { name: "Open the imported run" }).click();
  await ready(c);
  await expect(c.locator(".bl-hud")).toContainText("Playing Detached return");
  // A damaged link names the problem and keeps import and both seats.
  await c.goto(`${SITE}#/r/AAAA`);
  await expect(c.locator("h1")).toHaveText("Link missing or expired");
  await expect(c.getByRole("link", { name: "Import a replay file" })).toBeVisible();
  await expect(c.getByRole("link", { name: "Start OpsArena at 0:00" })).toBeVisible();
  await debriefReady(a);
});
