/**
 * `npm run test:e2e` · end-to-end against the local acceptance deployment (07 M9, V5 §4, V7,
 * AC-30/31/33/34/36). Guest A publishes a hosted link; a fresh guest B opens it, plays a copy and
 * returns a changed decision by hosted link; A attaches it once and again selects the same branch.
 * A Daily attempt is previewed, consented and verified by replay on the gateway. Silent and
 * refused services fall back visibly within five seconds and the local exits stay usable. The
 * default build makes no request outside its own origin.
 */
import { expect, test } from "@playwright/test";
import type { Browser, Page } from "@playwright/test";
import { evidenceForRollback, expectClock, ready, reviewRollback, showHistory } from "../ops/support.ts";
import { debriefReady, openDebrief } from "../branch/browser.ts";
import { FUNCTION_PORTS } from "./global-setup.ts";

const HOSTED = "/hosted-acceptance/";
const DEFAULT = "/renamed-project-path/";
const FUNCTIONS = Object.values(FUNCTION_PORTS).map((p) => `http://127.0.0.1:${String(p)}/`);

async function fresh(browser: Browser): Promise<{ page: Page; requests: string[] }> {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  return { page, requests };
}

async function publishHosted(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Review hosted link" }).click();
  const review = page.locator(".pm-hosted .bl-armed");
  await expect(review).toContainText("30 days after publishing");
  await expect(review).toContainText("Anyone with this link can forward it.");
  await page.getByRole("button", { name: "Publish hosted link" }).click();
  const link = page.getByRole("link", { name: "Open the hosted link" });
  await expect(link).toBeVisible();
  return (await link.getAttribute("href")) ?? "";
}

test("A publishes a hosted moment, B plays a copy and returns it by hosted link, A attaches it once", async ({ browser }) => {
  const a = await fresh(browser);
  await a.page.goto(`${HOSTED}#/seat/opsarena`);
  await ready(a.page);
  await evidenceForRollback(a.page);
  await showHistory(a.page);
  await a.page.getByRole("link", { name: "Open debrief and branch tree" }).click();
  await debriefReady(a.page);
  expect(a.requests.filter((u) => FUNCTIONS.some((f) => u.startsWith(f)))).toEqual([]);
  const href = await publishHosted(a.page);
  expect(href).toMatch(/#\/s\/[A-Za-z0-9_-]{43}\/[A-Za-z0-9_-]+$/);
  await expect(a.page.locator(".pm-hosted")).toContainText(/Published.*expires \d{4}-\d{2}-\d{2}/);
  const publishes = a.requests.filter((u) => u.startsWith(FUNCTIONS[0] ?? "")).length;
  expect(publishes).toBeGreaterThanOrEqual(1);

  const b = await fresh(browser);
  await b.page.goto(href);
  await expect(b.page.getByText("Sender’s summary")).toBeVisible();
  await expect(b.page.getByText("Verified", { exact: false }).first()).toBeVisible();
  await b.page.getByRole("button", { name: "Play a copy" }).click();
  await ready(b.page);
  await expect(b.page.locator(".bl-hud")).toContainText("Playing Your copy");
  await expectClock(b.page, "1:30");
  const apply = await reviewRollback(b.page);
  await apply.click();
  await expectClock(b.page, "2:00");
  await openDebrief(b.page);
  const back = await publishHosted(b.page);
  expect(back).toMatch(/#\/r\/[A-Za-z0-9_-]{43}\/[A-Za-z0-9_-]+$/);

  await a.page.goto(back);
  await expect(a.page.getByRole("button", { name: "Attach the returned fork" })).toBeVisible();
  await a.page.getByRole("button", { name: "Attach the returned fork" }).click();
  await ready(a.page);
  await expect(a.page.locator(".bl-hud")).toContainText(/Playing Return · Branch B/);
  await expectClock(a.page, "2:00");
  await a.page.goto(back);
  await a.page.getByRole("button", { name: "Attach the returned fork" }).click();
  await ready(a.page);
  await expect(a.page.locator(".bl-hud")).toContainText(/Playing Return · Branch B/);
  await openDebrief(a.page);
  await expect(a.page.getByRole("combobox", { name: "Compare with" }).getByRole("option")).toHaveCount(2);
  // Capabilities travel only in fragments and bodies, never in a request URL.
  const capability = href.split("/")[href.split("/").length - 2] ?? "";
  for (const u of [...a.requests, ...b.requests]) expect(u).not.toContain(capability);
});

test("a Daily attempt is previewed, consented, replayed by the verifier and shown with the community count", async ({ browser }) => {
  const { page, requests } = await fresh(browser);
  await page.goto(`${HOSTED}#/daily/opsarena`);
  await ready(page);
  await page.getByRole("radio", { name: "End unresolved" }).check();
  await page.getByRole("button", { name: "Review and finish" }).click();
  await page.getByRole("button", { name: "Finish run · End unresolved" }).click();
  await showHistory(page);
  await page.getByRole("link", { name: "Open debrief and branch tree" }).click();
  await debriefReady(page);
  const panel = page.locator(".pm-community");
  await expect(panel).toContainText("Daily community comparison");
  const before = requests.length;
  await page.getByRole("button", { name: "Preview anonymous submission" }).click();
  await expect(panel).toContainText("Exactly this leaves the device");
  const replay = await panel.getByRole("region", { name: /Review/ }).locator("pre").innerText();
  expect(JSON.parse(replay)).toMatchObject({ format: "branchlab-attempt", facts: { firstAttempt: true, exposure: [] } });
  expect(requests.length).toBe(before);
  await page.getByRole("button", { name: "Submit for verification" }).click();
  await expect(panel).toContainText("Verified attempt");
  await expect(panel).toContainText("Community comparison needs 30 verified attempts · 0 available");
  await expect(panel).toContainText("1 unresolved");
  await expect(panel.getByRole("link", { name: "Make a comparison branch" })).toBeVisible();
});

test("a silent share service falls back within five seconds; a refused read names the missing link", async ({ browser }) => {
  const { page } = await fresh(browser);
  await page.goto(`${HOSTED}#/seat/opsarena`);
  await ready(page);
  await evidenceForRollback(page);
  await showHistory(page);
  await page.getByRole("link", { name: "Open debrief and branch tree" }).click();
  await debriefReady(page);
  await page.route(`${FUNCTIONS[0] ?? ""}**`, () => undefined);
  await page.getByRole("button", { name: "Review hosted link" }).click();
  const started = Date.now();
  await page.getByRole("button", { name: "Publish hosted link" }).click();
  await expect(page.locator(".pm-hosted")).toContainText("Share service unavailable", { timeout: 5000 });
  expect(Date.now() - started).toBeLessThan(5000);
  await expect(page.getByRole("button", { name: "Export the replay file instead" })).toBeVisible();
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export the replay file instead" }).click();
  expect((await file).suggestedFilename()).toMatch(/\.branchlab-replay\.json$/);
  await page.unroute(`${FUNCTIONS[0] ?? ""}**`);

  const missing = `${HOSTED}#/s/${"A".repeat(43)}/${"e30"}`;
  const reader = await fresh(browser);
  await reader.page.goto(missing);
  await expect(reader.page.locator("body")).toContainText(/damaged|Link missing or expired/);
  await expect(reader.page.getByRole("link", { name: /Start OpsArena at 0:00/ })).toBeVisible();
});

test("the default build has every hosted adapter unconfigured and makes no request outside its origin", async ({ browser }) => {
  const { page, requests } = await fresh(browser);
  await page.goto(`${DEFAULT}#/seat/opsarena`);
  await ready(page);
  await evidenceForRollback(page);
  await showHistory(page);
  await page.getByRole("link", { name: "Open debrief and branch tree" }).click();
  await debriefReady(page);
  await expect(page.locator(".pm-hosted")).toContainText("Hosted sharing unconfigured");
  await page.goto(`${DEFAULT}#/s/${"A".repeat(43)}/e30`);
  await expect(page.locator("body")).toContainText(/damaged|not configured/);
  await page.goto(`${DEFAULT}#/s/not-a-hosted-link`);
  await expect(page.getByRole("heading", { name: "Shared link unavailable" })).toBeVisible();
  await page.goto(`${DEFAULT}#/maker`);
  await expect(page.getByRole("heading", { name: "Scenario Maker" })).toBeVisible();
  const origin = new URL(page.url()).origin;
  expect(requests.filter((u) => !u.startsWith(origin) && !u.startsWith("data:") && !u.startsWith("blob:"))).toEqual([]);
});
