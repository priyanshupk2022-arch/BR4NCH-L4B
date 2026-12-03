/**
 * Browser helpers for the M5 Playwright suites. Storage failures are injected only at the
 * browser storage boundary: init scripts patch `IDBFactory.open` and `IDBObjectStore.put`
 * before any application code runs, and toggles are read from a page global.
 */
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect } from "@playwright/test";
import type { BrowserContext, Download, Locator, Page } from "@playwright/test";
import { showHistory } from "../ops/support.ts";

export const SITE = "/renamed-project-path/";
export const ROOT_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const DB = `branchlab:${SITE}:v1`;

export function watch(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  return problems;
}

/** Deny IndexedDB entirely, like a private window or blocked site data. */
export async function denyStorage(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    IDBFactory.prototype.open = function open(): IDBOpenDBRequest {
      throw new DOMException("The user denied permission to access the database.", "SecurityError");
    };
  });
}

/**
 * Arm write failures at the storage boundary. `globalThis.__failWrites` is `"quota"` (every later
 * branch-head put throws QuotaExceededError) or `"interrupt-once"` (the next branch-head put in a
 * transaction throws, after its decisions were queued). Also records every save label shown.
 */
export async function armStorageFaults(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const realPut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function put(this: IDBObjectStore, value: unknown, key?: IDBValidKey): IDBRequest<IDBValidKey> {
      const mode: unknown = Reflect.get(globalThis, "__failWrites");
      if (this.name === "branches" && mode === "quota") throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
      if (this.name === "branches" && mode === "interrupt-once") {
        Reflect.set(globalThis, "__failWrites", null);
        throw new DOMException("Injected interruption between journal and head.", "UnknownError");
      }
      return key === undefined ? realPut.call(this, value) : realPut.call(this, value, key);
    };
  });
}

/** Record every durability label the HUD shows, in order. */
export async function recordSaveLabels(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const seen: string[] = [];
    Reflect.set(globalThis, "__saveLabels", seen);
    new MutationObserver(() => {
      const text = document.querySelector(".bl-hud__save")?.textContent ?? "";
      if (text.length > 0 && seen[seen.length - 1] !== text) seen.push(text);
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
}

export async function saveLabels(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const v: unknown = Reflect.get(globalThis, "__saveLabels");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  });
}

export async function setFault(page: Page, mode: "quota" | "interrupt-once" | null): Promise<void> {
  await page.evaluate((m) => Reflect.set(globalThis, "__failWrites", m), mode);
}

export async function startSeat(page: Page, seat: "opsarena" | "talktrack"): Promise<void> {
  await page.goto(`${SITE}#/seat/${seat}`);
  await expect(page.locator(".bl-desk")).toBeVisible();
  await expect(page).toHaveURL(/#\/run\/[A-Za-z0-9-]+\/0$/);
}

/**
 * M6: the OpsArena seat is the wired war room, so a named catalogue action is taken through its
 * own controls: a probe by its literal terminal command, a change by review then Apply, a wait by
 * the 30 s wait. The action labels below are the scenario's own labels for those commands.
 */
const WAR_ROOM: readonly (readonly [string, string, "probe" | "change" | "wait"])[] = [
  ["Order flow / 30 s", "status checkout", "probe"],
  ["Worker and pool sample", "inspect pressure", "probe"],
  ["Checkout log slice", "logs checkout", "probe"],
  ["Bypass regional recommendations", "bypass recommendations", "change"],
  ["Wait", "", "wait"],
];

export async function act(page: Page, name: RegExp): Promise<void> {
  const before = await head(page);
  if ((await page.locator(".talk-run").count()) > 0) {
    // M7: the TalkTrack seat is the wired studio; its wait is the named "Wait 30s" control.
    if (!name.test("Wait")) throw new Error(`No studio route for ${String(name)}`);
    await expect(page.locator('.talk-run[data-feed="ready"]')).toBeVisible();
    await page.getByRole("group", { name: "Wait" }).getByRole("button", { name: /^Wait 30s · / }).click();
  } else if ((await page.locator(".ops-run").count()) > 0) {
    const entry = WAR_ROOM.find(([label]) => name.test(label));
    if (entry === undefined) throw new Error(`No war-room route for ${String(name)}`);
    const [, command, kind] = entry;
    await expect(page.locator('.ops-run[data-feed="ready"]')).toBeVisible();
    if (kind === "wait") {
      await page.getByRole("group", { name: "Active deck" }).getByRole("button", { name: "Change the service" }).click();
      await page.getByRole("group", { name: "Wait" }).getByRole("button", { name: /^Wait 30s · / }).click();
    } else {
      await page.locator("#terminal").fill(command);
      await page.locator("#terminal").press("Enter");
      if (kind === "change") await page.getByRole("button", { name: new RegExp(`^Apply ${command} `) }).click();
    }
  } else {
    await page.getByRole("button", { name }).first().click();
  }
  await expect.poll(() => head(page)).not.toBe(before);
}

export async function head(page: Page): Promise<string> {
  return (await page.locator(".bl-desk").getAttribute("data-head")) ?? "";
}

export async function index(page: Page): Promise<number> {
  return Number((await page.locator(".bl-desk").getAttribute("data-index")) ?? "-1");
}

export async function clockText(page: Page): Promise<string> {
  return (await page.locator(".bl-hud__clock").innerText()).trim();
}

export async function saved(page: Page): Promise<void> {
  await expect(page.locator(".bl-hud__save")).toContainText("Saved on device");
}

/** The stored head digest of every branch, read directly from IndexedDB. */
export async function storedHeads(page: Page): Promise<Record<string, string>> {
  return page.evaluate(async (name) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open(name);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error ?? new Error("open failed"));
    });
    const rows = await new Promise<unknown[]>((resolve, reject) => {
      const r = db.transaction("branches").objectStore("branches").getAll();
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error ?? new Error("read failed"));
    });
    db.close();
    const out: Record<string, string> = {};
    for (const row of rows) {
      const id: unknown = Reflect.get(row as object, "branchId");
      const h: unknown = Reflect.get(Reflect.get(row as object, "head") as object, "digest");
      if (typeof id === "string" && typeof h === "string") out[id] = h;
    }
    return out;
  }, DB);
}

export async function storedDecisionCount(page: Page): Promise<number> {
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
  }, DB);
}

export async function exportReplay(page: Page, button?: Locator): Promise<{ path: string; bytes: Buffer; name: string }> {
  if (button === undefined) await showHistory(page);
  const target = button ?? page.locator("#timeline").getByRole("button", { name: "Export replay" });
  const [file]: [Download, void] = await Promise.all([page.waitForEvent("download"), target.click()]);
  // Keep the file after its browser context closes, as a person keeps a downloaded replay.
  const path = join(mkdtempSync(join(tmpdir(), "branchlab-export-")), file.suggestedFilename());
  await file.saveAs(path);
  return { path, bytes: readFileSync(path), name: file.suggestedFilename() };
}

export async function importFile(page: Page, path: string): Promise<void> {
  await page.goto(`${SITE}#/import`);
  await page.locator('input[type="file"]').setInputFiles(path);
  await expect(page.getByText("Found")).toBeVisible();
  await page.getByRole("button", { name: "Import", exact: true }).click();
}

/**
 * The launcher keeps saved runs, Daily and practice, and offline and files in one tabbed tray
 * (PR #12); only one panel is visible. Select a tab before using its entries.
 */
export async function trayTab(page: Page, name: "Saved runs" | "Daily & practice" | "Contributed cases" | "Offline & files"): Promise<void> {
  const tab = page.getByRole("tablist", { name: "Runs, practice and files" }).getByRole("tab", { name: new RegExp(`^${name}`) });
  await tab.click();
  await expect(tab).toHaveAttribute("aria-selected", "true");
}
