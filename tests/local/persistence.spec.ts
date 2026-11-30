/**
 * `npm run test:storage` (browser half, 07 M5 and V5 step 3 at M5 depth): real IndexedDB in
 * Chromium under a renamed project path. Asserts normal save, reload resume, denied launch,
 * quota mid-run, an interrupted transaction, a two-tab race, a corrupted latest generation,
 * a cleared store, the space warning and focus/Back. Failures are injected only at the
 * browser storage boundary.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import {
  DB, SITE, act, armStorageFaults, clockText, denyStorage, exportReplay, head, importFile, index, recordSaveLabels, saveLabels, saved, setFault, startSeat,
  storedDecisionCount, storedHeads, watch, ROOT_DIR,
} from "./browser.ts";

/** Same folder as the M4 captures, uploaded by CI as the `visual-captures` artifact. */
const CAPTURES = join(ROOT_DIR, "visual-captures");
mkdirSync(CAPTURES, { recursive: true });

test.describe("normal save and reload", () => {
  test("Saved on device appears only after the transaction commits, and reload resumes the exact head", async ({ context, page }) => {
    const problems = watch(page);
    await recordSaveLabels(context);
    await startSeat(page, "opsarena");
    await saved(page);
    await act(page, /^Order flow \/ 30 s/);
    await saved(page);
    await act(page, /^Worker and pool sample/);
    await saved(page);
    await act(page, /^Bypass regional recommendations/);
    await saved(page);
    const labels = await saveLabels(page);
    const firstSaving = labels.findIndex((l) => l.startsWith("In memory · saving"));
    const firstSaved = labels.findIndex((l) => l.startsWith("Saved on device"));
    expect(firstSaving).toBeGreaterThanOrEqual(0);
    expect(firstSaved).toBeGreaterThan(firstSaving);
    const digest = await head(page);
    expect(Object.values(await storedHeads(page))).toContain(digest);
    expect(await page.locator(".bl-hud__save").innerText()).toContain(digest.slice(0, 6));
    const clock = await clockText(page);
    const evidence = await page.locator("#evidence").innerText();
    await expect(page).toHaveURL(new RegExp(`#/run/[A-Za-z0-9-]+/3$`));

    await page.reload();
    await expect(page.locator(".bl-desk")).toBeVisible();
    expect(await head(page)).toBe(digest);
    expect(await index(page)).toBe(3);
    expect(await clockText(page)).toBe(clock);
    expect(await page.locator("#evidence").innerText()).toBe(evidence);
    await saved(page);

    await page.goto(`${SITE}#/`);
    await expect(page.getByRole("link", { name: /Resume Original · 1:30/ })).toBeVisible();
    expect(problems).toEqual([]);
  });

  test("a second root on the same seed in the other seat is a fresh run at 0:00", async ({ page }) => {
    await startSeat(page, "opsarena");
    await act(page, /^Order flow \/ 30 s/);
    await saved(page);
    await page.getByRole("link", { name: /Same seed in TalkTrack/ }).click();
    await expect(page.locator("h1")).toHaveText("Checkout application incident · customer updates");
    await expect(page.locator(".bl-hud")).toContainText("Seed 0");
    await expect(page.locator(".bl-hud__clock")).toContainText("0:00");
    await expect(page.locator(".bl-hud")).toContainText("Playing Original");
    await saved(page);
    await page.goto(`${SITE}#/`);
    await page.getByText(/Runs on this device \(2\)/).click();
    await expect(page.locator(".bl-managed")).toHaveCount(2);
  });

  test("route changes focus the heading and Back returns to the launcher", async ({ page }) => {
    await page.goto(`${SITE}#/`);
    await page.getByRole("link", { name: /Restore checkout/ }).click();
    await expect(page.locator(".bl-desk")).toBeVisible();
    await expect(page.locator("h1")).toBeFocused();
    await expect(page).toHaveTitle(/^OpsArena · Original · Playing · BranchLab$/);
    await page.goBack();
    await expect(page.locator("h1")).toHaveText("Shoppers can’t finish checkout.");
    await expect(page.locator("h1")).toBeFocused();
  });
});

test.describe("session-only fallback", () => {
  test("denied launch warns at the first write, plays in memory, exports, and reimports with the same clock", async ({ browser }) => {
    const denied = await browser.newContext();
    await denyStorage(denied);
    const page = await denied.newPage();
    const problems = watch(page);
    await startSeat(page, "opsarena");
    await expect(page.locator(".bl-notice")).toContainText("Session only · export before closing");
    await expect(page.locator(".bl-hud__save")).toContainText("Session only · export before closing");
    await act(page, /^Order flow \/ 30 s/);
    await act(page, /^Worker and pool sample/);
    const digest = await head(page);
    const clock = await clockText(page);
    const file = await exportReplay(page, page.locator(".bl-notice").getByRole("button", { name: "Export replay" }));
    expect(file.name).toMatch(/^checkout-meltdown-opsarena-seed0-.+\.branchlab-replay\.json$/);
    expect(problems).toEqual([]);
    await denied.close();

    const writable = await browser.newContext();
    const other = await writable.newPage();
    await importFile(other, file.path);
    await other.getByRole("link", { name: "Open the imported run" }).click();
    await expect(other.locator(".bl-desk")).toBeVisible();
    expect(await head(other)).toBe(digest);
    expect(await clockText(other)).toBe(clock);
    await saved(other);
    await other.reload();
    await expect(other.locator(".bl-desk")).toBeVisible();
    expect(await head(other)).toBe(digest);
    await writable.close();
  });

  test("quota mid-run announces once, keeps the tree in memory with export, and reload opens the last committed head", async ({ context, page }) => {
    await armStorageFaults(context);
    await startSeat(page, "opsarena");
    await act(page, /^Order flow \/ 30 s/);
    await saved(page);
    const durable = await head(page);
    await setFault(page, "quota");
    await act(page, /^Worker and pool sample/);
    await expect(page.locator(".bl-notice")).toContainText("Session only · export before closing");
    await expect(page.locator(".bl-status")).toHaveText("Saving stopped. Session only · export before closing.");
    await act(page, /^Wait/);
    await expect(page.locator(".bl-hud__save")).toContainText("Session only");
    expect(Object.values(await storedHeads(page))).toEqual([durable]);
    const file = await exportReplay(page, page.locator(".bl-notice").getByRole("button", { name: "Export replay" }));
    const tree = JSON.parse(file.bytes.toString("utf8")) as { branches: { boundary: { index: number } }[] };
    expect(tree.branches[0]?.boundary.index).toBe(3);

    await setFault(page, null);
    await page.locator(".bl-notice").getByRole("button", { name: "Retry saving" }).click();
    await saved(page);
    const after = await head(page);
    expect(Object.values(await storedHeads(page))).toEqual([after]);
    await page.reload();
    await expect(page.locator(".bl-desk")).toBeVisible();
    expect(await head(page)).toBe(after);
  });

  test("an interrupted transaction between journal and head leaves the previous generation whole", async ({ context, page }) => {
    await armStorageFaults(context);
    await startSeat(page, "opsarena");
    await act(page, /^Order flow \/ 30 s/);
    await saved(page);
    const durable = await head(page);
    const decisions = await storedDecisionCount(page);
    await setFault(page, "interrupt-once");
    await act(page, /^Worker and pool sample/);
    await expect(page.locator(".bl-notice")).toContainText("Session only");
    expect(await storedDecisionCount(page)).toBe(decisions);
    expect(Object.values(await storedHeads(page))).toEqual([durable]);
    await page.reload();
    await expect(page.locator(".bl-desk")).toBeVisible();
    expect(await head(page)).toBe(durable);
    await saved(page);
  });
});

test.describe("races, damage and clearing", () => {
  test("two tabs at one expected head: the losing tab keeps its proposal and saves it as a new branch", async ({ context }) => {
    const a = await context.newPage();
    await startSeat(a, "opsarena");
    await saved(a);
    const url = a.url();
    const b = await context.newPage();
    await b.goto(url);
    await expect(b.locator(".bl-desk")).toBeVisible();
    await act(a, /^Order flow \/ 30 s/);
    await saved(a);
    await act(b, /^Worker and pool sample/);
    await expect(b.locator(".bl-notice")).toContainText("This branch moved in another tab");
    await expect(b.locator(".bl-hud")).toContainText("Last accepted · Worker and pool sample");
    await b.getByRole("button", { name: "Keep mine as a new branch" }).click();
    await expect(b.locator(".bl-hud")).toContainText("Playing Branch B");
    await saved(b);
    await a.reload();
    await expect(a.locator(".bl-desk")).toBeVisible();
    await expect(a.locator("#timeline")).toContainText("Branch B");
    await expect(a.locator(".bl-hud")).toContainText("Last accepted · Order flow / 30 s");
    expect(Object.keys(await storedHeads(a))).toHaveLength(2);
  });

  test("a corrupted latest generation opens the last intact save and names the lost decision", async ({ page }) => {
    await startSeat(page, "opsarena");
    await act(page, /^Order flow \/ 30 s/);
    await saved(page);
    const intact = await head(page);
    await act(page, /^Worker and pool sample/);
    await saved(page);
    await page.evaluate(async (name) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open(name);
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error ?? new Error("open failed"));
      });
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("decisions", "readwrite");
        const store = tx.objectStore("decisions");
        const all = store.getAll();
        all.onsuccess = () => {
          for (const row of all.result as Record<string, unknown>[]) {
            if (row["index"] === 2) store.put({ ...row, issueTick: Number(row["issueTick"]) + 3 });
          }
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error("write failed"));
      });
      db.close();
    }, DB);
    await page.reload();
    await expect(page.locator(".bl-desk")).toBeVisible();
    await expect(page.locator(".bl-notice")).toContainText("Decision 2 could not be verified");
    await expect(page.locator(".bl-hud__save")).toContainText("Last intact save");
    expect(await head(page)).toBe(intact);
  });

  test("a cleared store opens the empty launcher; the old pointer offers import and seats; the file restores the run", async ({ page }) => {
    await startSeat(page, "talktrack");
    await act(page, /^Wait/);
    await saved(page);
    const digest = await head(page);
    const url = page.url();
    const file = await exportReplay(page);
    await page.evaluate(async (name) => {
      await new Promise<void>((resolve, reject) => {
        const r = indexedDB.deleteDatabase(name);
        r.onsuccess = () => resolve();
        r.onerror = () => reject(r.error ?? new Error("delete failed"));
      });
    }, DB);
    await page.goto(`${SITE}#/`);
    await page.reload();
    await expect(page.getByText("No runs saved on this device.")).toBeVisible();
    await page.goto(url);
    await page.reload();
    await expect(page.locator("h1")).toHaveText("This run can’t be opened here");
    await expect(page.getByRole("link", { name: "Import a replay or scenario file" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Start OpsArena at 0:00" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Start TalkTrack at 0:00" })).toBeVisible();
    await importFile(page, file.path);
    await page.getByRole("link", { name: "Open the imported run" }).click();
    expect(await head(page)).toBe(digest);
  });

  test("the space warning offers export before an armed delete; nothing is deleted automatically", async ({ context, page }) => {
    await context.addInitScript(() => {
      Object.defineProperty(navigator.storage, "estimate", { value: () => Promise.resolve({ usage: 85, quota: 100 }) });
    });
    await startSeat(page, "opsarena");
    await act(page, /^Order flow \/ 30 s/);
    await expect(page.locator(".bl-notice")).toContainText("almost full");
    await page.goto(`${SITE}#/`);
    await expect(page.getByText("Storage almost full · export before deleting")).toBeVisible();
    await page.getByText(/Runs on this device \(1\)/).click();
    await expect(page.locator(".bl-managed").getByRole("button", { name: "Export replay" })).toBeVisible();
    expect(Object.keys(await storedHeads(page))).toHaveLength(1);
    await page.getByRole("button", { name: "Delete from device…" }).click();
    await page.getByRole("button", { name: "Delete run" }).click();
    await expect(page.getByText("No runs saved on this device.")).toBeVisible();
    expect(Object.keys(await storedHeads(page))).toHaveLength(0);
  });
});

test.describe("rendered captures for founder review", () => {
  for (const [name, width, height] of [["1280x800", 1280, 800], ["360x740", 360, 740]] as const) {
    test(`launcher, run desk, session-only and import at ${name} fit without page overflow`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width, height } });
      const page = await context.newPage();
      const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
      await startSeat(page, "opsarena");
      await act(page, /^Order flow \/ 30 s/);
      await saved(page);
      expect(await fits()).toBe(true);
      await page.screenshot({ path: join(CAPTURES, `m5-ops-desk-saved-${name}.png`), fullPage: true });
      await page.goto(`${SITE}#/`);
      await expect(page.getByRole("link", { name: /^Resume Original/ })).toBeVisible();
      expect(await fits()).toBe(true);
      await page.screenshot({ path: join(CAPTURES, `m5-launcher-returning-${name}.png`), fullPage: true });
      await page.goto(`${SITE}#/import`);
      expect(await fits()).toBe(true);
      await page.screenshot({ path: join(CAPTURES, `m5-import-${name}.png`), fullPage: true });
      await context.close();

      const denied = await browser.newContext({ viewport: { width, height } });
      await denyStorage(denied);
      const other = await denied.newPage();
      await startSeat(other, "talktrack");
      await act(other, /^Wait/);
      await expect(other.locator(".bl-notice")).toContainText("Session only · export before closing");
      expect(await other.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      await other.screenshot({ path: join(CAPTURES, `m5-talk-desk-session-only-${name}.png`), fullPage: true });
      await denied.close();
    });
  }
});
