/**
 * `npm run test:offline` (07 M5, V5 step 2 at M5 depth): "Make available offline" stages and
 * hash-checks the whole edition before Ready; with the network cut the launcher and both seats
 * load from that cache and a run starts and saves; an interrupted update keeps the last ready
 * edition and offers the portable file; the portable file registers no worker and makes zero
 * non-file requests while play, save fallback and export still work.
 */
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, normalize } from "node:path";
import { expect, test } from "@playwright/test";
import { ROOT_DIR, SITE, act, exportReplay, saved, trayTab, watch } from "./browser.ts";

const DIST = join(ROOT_DIR, "dist");
const manifest = JSON.parse(readFileSync(join(DIST, "edition-manifest.json"), "utf8")) as { buildId: string; files: { path: string }[] };

test.describe.configure({ timeout: 120_000 });

test("prepared edition: Ready only after every file verifies; offline reload serves both seats and play saves", async ({ context, page }) => {
  const problems = watch(page);
  await page.goto(`${SITE}#/`);
  await trayTab(page, "Offline & files");
  await page.getByRole("button", { name: "Make available offline" }).click();
  await expect(page.getByText("Ready offline")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(`build ${manifest.buildId}`)).toBeVisible();
  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    const edition = names.find((n) => n.includes(":edition:"));
    if (edition === undefined) return [];
    const cache = await caches.open(edition);
    return (await cache.keys()).map((r) => new URL(r.url).pathname);
  });
  for (const f of manifest.files) if (f.path !== "sw.js") expect(cached).toContain(`${SITE}${f.path}`);

  await context.setOffline(true);
  const served: boolean[] = [];
  page.on("response", (r) => served.push(r.fromServiceWorker()));
  await page.reload();
  await expect(page.locator("h1")).toHaveText("Shoppers can’t finish checkout.");
  await trayTab(page, "Offline & files");
  await expect(page.getByText("Ready offline")).toBeVisible();
  expect(served.length).toBeGreaterThan(0);
  expect(served.every(Boolean)).toBe(true);
  for (const seat of ["opsarena", "talktrack"] as const) {
    await page.goto(`${SITE}#/seat/${seat}`);
    await expect(page.locator(".bl-desk")).toBeVisible();
    await act(page, /^Wait/);
    await saved(page);
  }
  await page.goto(`${SITE}#/`);
  await page.reload();
  await expect(page.getByRole("link", { name: /^Resume Original/ })).toHaveCount(2);
  expect(problems).toEqual([]);
});

/** A disposable copy of dist/ served from its own origin, so a test can change files on the "server". */
async function copySite(): Promise<{ dir: string; url: string; close: () => Promise<void> }> {
  const dir = mkdtempSync(join(tmpdir(), "branchlab-site-"));
  cpSync(DIST, dir, { recursive: true });
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? "/", "http://x").pathname.replace(/^\/edition\//, "");
    const target = normalize(join(dir, path === "" ? "index.html" : path));
    if (!target.startsWith(dir) || !existsSync(target)) {
      response.writeHead(404).end();
      return;
    }
    const type = target.endsWith(".html") ? "text/html" : target.endsWith(".js") ? "text/javascript" : target.endsWith(".css") ? "text/css" : target.endsWith(".json") ? "application/json" : "application/octet-stream";
    response.writeHead(200, { "content-type": type }).end(readFileSync(target));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const port = typeof address === "object" && address !== null ? address.port : 0;
  return { dir, url: `http://127.0.0.1:${String(port)}/edition/`, close: () => new Promise((resolve) => server.close(() => resolve())) };
}

const NOTICE = "licenses/OFL-IBMPlexMono.txt";

test("an interrupted update keeps the last ready edition and offers the portable download", async ({ context, page }) => {
  const site = await copySite();
  try {
    await page.goto(`${site.url}#/`);
    await trayTab(page, "Offline & files");
    await page.getByRole("button", { name: "Make available offline" }).click();
    await expect(page.getByText("Ready offline")).toBeVisible({ timeout: 60_000 });

    // A newer build appears on the server and one of its files arrives damaged.
    const m = JSON.parse(readFileSync(join(site.dir, "edition-manifest.json"), "utf8")) as Record<string, unknown>;
    writeFileSync(join(site.dir, "edition-manifest.json"), JSON.stringify({ ...m, buildId: "ffffffffffff" }));
    writeFileSync(join(site.dir, NOTICE), "damaged in transit");
    const reply = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      const worker = registration.active;
      if (worker === null) throw new Error("no active worker");
      return new Promise<{ ok: boolean; path: string | null; reason: string }>((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = (event: MessageEvent<{ ok: boolean; path: string | null; reason: string }>) => resolve(event.data);
        worker.postMessage({ op: "prepare" }, [channel.port2]);
      });
    });
    expect(reply).toMatchObject({ ok: false, path: NOTICE });
    expect(reply.reason).toMatch(/bytes, the manifest says|SHA-256/);
    const names = await page.evaluate(() => caches.keys());
    expect(names.filter((n) => n.includes(":edition:"))).toHaveLength(1);
    expect(names.some((n) => n.includes(":edition:ffffffffffff"))).toBe(false);

    await context.setOffline(true);
    await page.reload();
    await expect(page.locator("h1")).toHaveText("Shoppers can’t finish checkout.");
    await trayTab(page, "Offline & files");
    await expect(page.getByText(`build ${manifest.buildId}`)).toBeVisible();
    await expect(page.getByRole("link", { name: /Download the offline edition/ })).toHaveAttribute("href", "./offline/branchlab.html");
  } finally {
    await site.close();
  }
});

test("a failed first preparation names the file, marks nothing ready and offers the portable file", async ({ page }) => {
  const site = await copySite();
  try {
    writeFileSync(join(site.dir, NOTICE), "damaged in transit");
    await page.goto(`${site.url}#/`);
    await trayTab(page, "Offline & files");
    await page.getByRole("button", { name: "Make available offline" }).click();
    await expect(page.getByText("Offline preparation stopped")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText(new RegExp(`${NOTICE} has \\d+ bytes, the manifest says \\d+; the previous offline copy, if any, is unchanged`))).toBeVisible();
    await expect(page.getByRole("button", { name: "Retry offline preparation" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Download the offline edition/ })).toBeVisible();
    const names = await page.evaluate(() => caches.keys());
    expect(names.filter((n) => n.includes(":edition:"))).toEqual([]);
    await page.reload();
    await trayTab(page, "Offline & files");
    await expect(page.getByRole("button", { name: "Make available offline" })).toBeVisible();
  } finally {
    await site.close();
  }
});

test("the portable file plays, falls back or saves, and exports with zero non-file requests and no worker", async ({ context, page }) => {
  const problems = watch(page);
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await context.route(/^https?:/, (route) => route.abort());
  await context.setOffline(true);
  const file = `file://${join(DIST, "offline", "branchlab.html")}`;
  await page.goto(`${file}#/`);
  await trayTab(page, "Offline & files");
  await expect(page.getByText("Portable edition")).toBeVisible();
  await expect(page.getByRole("button", { name: "Make available offline" })).toHaveCount(0);
  await page.goto(`${file}#/seat/opsarena`);
  await expect(page.locator(".bl-desk")).toBeVisible();
  await act(page, /^Order flow \/ 30 s/);
  await expect(page.locator(".bl-hud__save")).toContainText(/Saved on device|Session only · export before closing/);
  const exported = await exportReplay(page);
  expect(exported.name).toMatch(/\.branchlab-replay\.json$/);
  expect(await page.evaluate(() => !("serviceWorker" in navigator) || navigator.serviceWorker.controller === null)).toBe(true);
  expect(requests.filter((u) => !u.startsWith("file:") && !u.startsWith("data:") && !u.startsWith("blob:"))).toEqual([]);
  expect(problems).toEqual([]);
});
