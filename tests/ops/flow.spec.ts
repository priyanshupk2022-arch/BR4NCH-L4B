/**
 * AC-09 one source for the war room, the reading pause, persistence, forks at equal time and the
 * portable edition (07 M6 `tests/ops/flow.spec.ts`).
 */
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { ROOT_DIR } from "../local/browser.ts";
import {
  SITE, changeDeck, clock, decisionIndex, evidenceForRollback, expectClock, group, head, noPageOverflow, openWarRoom, probe, ready, reviewRollback,
  storedDecisions, typeCommand, waitSeconds, watch, showHistory,
} from "./support.ts";

test("entry: one expanded alert with the 6/100 pager sample, a scoped briefing, one lead and three +30s probes", async ({ page }) => {
  const problems = watch(page);
  await openWarRoom(page);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText("Checkout application paged");
  await expect(page).toHaveTitle("OpsArena · Original · Playing · BranchLab");
  const alert = page.locator(".ops-alert");
  await expect(alert.locator(".ops-alert__cell")).toHaveCount(2);
  await expect(alert).toContainText("6 of 100 original orders failed in the preceding 30 s.");
  await expect(alert).toContainText("Checkout customer monitor · East checkout buyers · 14:00Z East checkout monitor");
  await expect(alert).toContainText("briefing · two fresh 30 s windows · failures below 2.00% · pool below 80.00%");
  await expect(alert.locator(".ops-alert__lead")).toContainText("Regional release controller");
  await expect(alert.locator(".ops-alert__lead")).toContainText("rev-c81f2a");
  const chips = page.getByRole("toolbar", { name: "Probes" }).getByRole("button");
  await expect(chips).toHaveText(["status checkout+30s", "inspect pressure+30s", "logs checkout+30s"]);
  await expect(page.locator(".bl-hud__clock")).toContainText("0:00 incident time · holds while you read");
  await expect(page.locator(".bl-hud__clock")).toContainText("Acquire next sample · status checkout · 0:00 → 0:30");
  await expect(page.getByText("Unknown · no sample yet")).toBeVisible();
  await expect(page.locator(".bl-hud__save")).toContainText("Saved on device");
  expect(problems).toEqual([]);
});

test("a real minute of reading, typing and opening panels holds incident time and writes nothing", async ({ page }) => {
  await page.clock.install();
  await openWarRoom(page);
  await probe(page, "status checkout", "0:30");
  const before = await head(page);
  const stored = await storedDecisions(page);
  await page.getByText(/^View data · queue\.close orders/).click();
  await page.getByText(/^Command catalogue/).click();
  await page.locator("#terminal").fill("inspect pre");
  await page.clock.runFor(60_000);
  await page.mouse.wheel(0, 400);
  await page.clock.runFor(5_000);
  expect(await clock(page)).toBe("0:30");
  expect(await head(page)).toBe(before);
  expect(await decisionIndex(page)).toBe(1);
  expect(await storedDecisions(page)).toBe(stored);
  await expect(page.locator(".bl-hud__clock")).toContainText("holds while you read");
});

test("samples carry unit, window, source and time; the dated room follows engine order; Unknown stays Unknown", async ({ page }) => {
  await openWarRoom(page);
  await evidenceForRollback(page);
  const apply = await reviewRollback(page);
  await apply.click();
  await expectClock(page, "2:00");
  await probe(page, "status checkout", "2:30");
  await probe(page, "status checkout", "3:00");
  const queue = page.locator('li[data-measure="queue-read"]');
  await expect(queue).toContainText("East checkout buyers · Checkout admission queue · closing reading");
  await expect(queue).toContainText("Sampled 3:00");
  await queue.getByText(/^View data/).click();
  await expect(queue.getByRole("table")).toContainText("0:30");
  const rows = queue.getByRole("table").getByRole("row");
  await expect(rows).toHaveText(["Sample endValue", "0:3022", "2:30130", "3:0080"]);
  const pool = page.locator('li[data-measure="pool-read"]');
  await expect(pool).toContainText("30 s window · of Orders connection pool connections");
  await expect(pool).toContainText("Stale · sampled 1:00 · inspect pressure for a current reading · +30s");
  await expect(page.getByRole("list", { name: "Affected path, source to target" })).toContainText("Unknown · no reading for Payments adapter");
  // 05 §3 reactive room: Support at 2:00, the release controller at 2:30 after the first stage.
  const room = page.locator("#timeline");
  await room.getByText(/^Earlier messages/).click();
  const support = room.getByRole("listitem").filter({ hasText: "I have orders with no response yet." });
  await expect(support.locator(".bl-gutter")).toHaveText("2:00");
  const release = room.getByRole("listitem").filter({ hasText: "Previous cohort is taking traffic." });
  await expect(release.locator(".bl-gutter")).toHaveText("2:30");
  await expect(release).toContainText("Regional release controller");
});

test("reload resumes the exact head, clock, receipts and pending work from the device", async ({ page }) => {
  await openWarRoom(page);
  await evidenceForRollback(page);
  const apply = await reviewRollback(page);
  await apply.click();
  await expectClock(page, "2:00");
  await expect(page.locator(".bl-hud__save")).toContainText("Saved on device");
  const at = await head(page);
  const url = page.url();
  await page.reload();
  await ready(page);
  expect(page.url()).toBe(url);
  expect(await head(page)).toBe(at);
  expect(await clock(page)).toBe("2:00");
  await expect(page.locator(".ops-receipt")).toHaveCount(3);
  await expect(page.locator(".ops-change")).toContainText("Effective at 2:00 · rev-b79a11");
});

test("fork the pre-scale node twice: equal-time branches keep their own consequences and Original keeps its history", async ({ page }) => {
  await openWarRoom(page);
  await probe(page, "status checkout", "0:30");
  await probe(page, "inspect pressure", "1:00");
  await changeDeck(page);
  await group(page, "Checkout application");
  await page.getByRole("button", { name: "Review scale checkout up" }).click();
  await page.getByRole("button", { name: /^Apply scale checkout up/ }).click();
  await expectClock(page, "1:30");
  await waitSeconds(page, 60, "2:30");
  const originalUrl = page.url();
  const timeline = page.locator("#timeline");
  await expect(timeline).toContainText("Payments is seeing more waits.");

  for (const name of ["Branch B", "Branch C"]) {
    await page.goto(`${originalUrl.split("#")[0] ?? ""}#${originalUrl.split("#")[1] ?? ""}`);
    await ready(page);
    await showHistory(page);
    await page.getByLabel("Branch from an earlier decision").selectOption("3");
    await page.getByRole("button", { name: "Create branch" }).click();
    await ready(page);
    await expect(page.locator(".bl-hud")).toContainText(`Playing ${name}`);
    await expect(page.locator(".bl-hud")).toContainText("from Original, before decision 3 at 1:00");
    expect(await clock(page)).toBe("1:00");
    // After an explicit fork, focus lands on the already-usable first control.
    await expect(page.getByRole("toolbar", { name: "Probes" }).locator('button[tabindex="0"]')).toBeFocused();
    await waitSeconds(page, 60, "2:00");
    await waitSeconds(page, 30, "2:30");
    await expect(page.locator("#timeline")).not.toContainText("Payments is seeing more waits.");
  }
  await page.goto(originalUrl);
  await ready(page);
  expect(await clock(page)).toBe("2:30");
  expect(await decisionIndex(page)).toBe(4);
  await showHistory(page);
  await expect(page.locator("#timeline").getByRole("listitem").filter({ hasText: /^(Branch B|Branch C)/ })).toHaveCount(2);
});

test("the portable branchlab.html plays the war room offline with zero non-file requests", async ({ page, context }) => {
  const problems = watch(page);
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await context.setOffline(true);
  await page.goto(`file://${join(ROOT_DIR, "dist", "offline", "branchlab.html")}#/seat/opsarena`);
  await ready(page);
  await evidenceForRollback(page);
  const apply = await reviewRollback(page);
  await apply.click();
  await expectClock(page, "2:00");
  await typeCommand(page, "status checkout");
  await expectClock(page, "2:30");
  await showHistory(page);
  await page.getByLabel("Branch from an earlier decision").selectOption("4");
  await page.getByRole("button", { name: "Create branch" }).click();
  // The fork opens its branch through the hash route; wait for that branch, not the prior view.
  await expect(page.locator(".bl-hud")).toContainText("Playing Branch B");
  await expectClock(page, "1:30");
  await showHistory(page);
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator("#timeline").getByRole("button", { name: "Export replay" }).click()]);
  expect(file.suggestedFilename()).toMatch(/\.branchlab-replay\.json$/);
  expect(await noPageOverflow(page)).toBe(true);
  expect(requests.filter((u) => !u.startsWith("file:") && !u.startsWith("data:") && !u.startsWith("blob:"))).toEqual([]);
  expect(problems).toEqual([]);
  expect(SITE).toBe("/renamed-project-path/");
});
