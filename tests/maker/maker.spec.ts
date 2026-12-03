/**
 * `npm run test:maker` (browser half) · 07 V8 with a disposable marker credential at an
 * intercepted provider destination. Opening, typing and cancelling send nothing; one confirmed
 * submit sends exactly one direct HTTPS generateContent request with the key only in
 * x-goog-api-key; four local rows follow observed gate work; the admitted private case plays and
 * exports; markers never reach storage, URLs, exports or any BranchLab request.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { BrowserContext, Page, Request } from "@playwright/test";

const SITE = "/renamed-project-path/";
const PROVIDER = "https://generativelanguage.googleapis.com";
const root = join(import.meta.dirname, "..", "..");
const VALID = readFileSync(join(root, "fixtures", "contributor", "partner-containment.scenario.json"), "utf8");
const KEY = "MARKERKEY-8c1f0d5e9b7a";
const TOPIC = "MARKERTOPIC a fictional ferry desk drops booking confirmations";
const NOTE = "MARKERNOTE private observation";
const DRAFT = "MARKERDRAFT status checkout";

interface Seen { readonly url: string; readonly headers: Record<string, string>; readonly body: string }

async function intercept(context: BrowserContext, answer: (seen: Seen) => { status: number; body: string } | "hang"): Promise<Seen[]> {
  const seen: Seen[] = [];
  await context.route(`${PROVIDER}/**`, async (route) => {
    const r = route.request();
    const s = { url: r.url(), headers: r.headers(), body: r.postData() ?? "" };
    seen.push(s);
    const a = answer(s);
    if (a === "hang") return;
    await route.fulfill({ status: a.status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: a.body });
  });
  return seen;
}

const candidate = (text: string) => JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] });

async function openMaker(page: Page): Promise<void> {
  await page.goto(`${SITE}#/maker`);
  await expect(page.getByRole("heading", { name: "Scenario Maker" })).toBeVisible();
}

async function holdKeyAndTopic(page: Page): Promise<void> {
  await page.getByLabel("Fictional topic").fill(TOPIC);
  const key = page.getByLabel("API key · masked, never saved");
  await expect(key).toHaveAttribute("type", "password");
  await key.fill(KEY);
  await page.getByRole("button", { name: "Use key" }).click();
  await expect(page.getByText("Key held in memory for this visit.").first()).toBeVisible();
  await expect(key).toHaveValue("");
}

async function everythingStored(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const out: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i) ?? "";
      out.push(k, localStorage.getItem(k) ?? "");
    }
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const k = sessionStorage.key(i) ?? "";
      out.push(k, sessionStorage.getItem(k) ?? "");
    }
    for (const info of await indexedDB.databases()) {
      if (info.name === undefined) continue;
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open(info.name ?? "");
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      for (const name of Array.from(db.objectStoreNames)) {
        const all = await new Promise<unknown[]>((resolve, reject) => {
          const r = db.transaction(name).objectStore(name).getAll();
          r.onsuccess = () => resolve(r.result as unknown[]);
          r.onerror = () => reject(r.error);
        });
        out.push(JSON.stringify(all));
      }
      db.close();
    }
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const req of await cache.keys()) out.push(req.url);
    }
    return out.join("\n");
  });
}

test("one confirmed submit, one provider request, four local rows, private play and export; no marker leaks", async ({ browser }) => {
  const context = await browser.newContext({ acceptDownloads: true });
  const seen = await intercept(context, () => ({ status: 200, body: candidate(VALID) }));
  const page = await context.newPage();
  const requests: Request[] = [];
  page.on("request", (r) => requests.push(r));

  await page.goto(`${SITE}#/seat/talktrack`);
  await expect(page.locator(".talk-run")).toBeVisible();
  await page.getByLabel(/^Private note/).fill(NOTE);
  await page.goto(`${SITE}#/seat/opsarena`);
  await expect(page.locator('.ops-run[data-feed="ready"]')).toBeVisible();
  await page.locator("#terminal").fill(DRAFT);

  await openMaker(page);
  await expect(page.locator(".maker-destination")).toContainText(PROVIDER);
  await expect(page.locator(".maker-destination")).toContainText("Your browser sends this topic and key directly to Google Gemini.");
  await holdKeyAndTopic(page);
  await page.getByRole("button", { name: "Review request" }).click();
  await expect(page.locator(".bl-armed")).toContainText(TOPIC);
  await page.getByRole("button", { name: "Cancel" }).click();
  expect(seen).toHaveLength(0);

  await page.getByRole("button", { name: "Review request" }).click();
  await page.getByRole("button", { name: "Generate with gemini-2.5-flash" }).click();
  await expect(page.getByText(/^Playable locally · Seed/)).toBeVisible();
  await expect(page.locator(".maker-step")).toHaveCount(4);
  for (let i = 0; i < 4; i += 1) await expect(page.locator(".maker-step").nth(i)).toContainText("Passed");
  await expect(page.getByText("Private · unranked")).toBeVisible();

  expect(seen).toHaveLength(1);
  const call = seen[0];
  if (call === undefined) return;
  expect(call.url).toBe(`${PROVIDER}/v1beta/models/gemini-2.5-flash:generateContent`);
  expect(call.headers["x-goog-api-key"]).toBe(KEY);
  expect(call.headers["cookie"]).toBeUndefined();
  expect(call.headers["referer"]).toBeUndefined();
  expect(call.body).toContain(TOPIC);
  for (const m of [KEY, NOTE, DRAFT]) expect(call.body).not.toContain(m);

  const exported = page.waitForEvent("download");
  await expect(page.getByRole("button", { name: "Export scenario" })).toBeDisabled();
  await page.getByRole("checkbox", { name: /I wrote this fictional topic/ }).check();
  await page.getByRole("button", { name: "Export scenario" }).click();
  const file = await exported;
  const text = readFileSync(await file.path(), "utf8");
  // The exact admitted bytes: the reply text without surrounding whitespace.
  expect(text).toBe(VALID.trim());
  expect(text).toContain('"license": "MIT"');
  for (const m of [KEY, NOTE, DRAFT, TOPIC]) expect(text).not.toContain(m);

  await page.getByRole("button", { name: "Play locally" }).click();
  await expect(page).toHaveURL(/#\/run\/[A-Za-z0-9-]+\/\d+$/);
  await expect(page.locator(".bl-desk")).toBeVisible();

  const stored = await everythingStored(page);
  expect(stored).not.toContain(KEY);
  expect(stored).not.toContain(TOPIC);
  expect(await page.content()).not.toContain(KEY);
  for (const r of requests) {
    expect(r.url()).not.toContain(KEY);
    if (!r.url().startsWith(PROVIDER)) {
      expect(new URL(r.url()).origin === new URL(page.url()).origin || r.url().startsWith("blob:") || r.url().startsWith("data:"), r.url()).toBe(true);
      expect(r.postData() ?? "").not.toContain(KEY);
    }
  }
  await openMaker(page);
  await expect(page.getByText("No key held.")).toBeVisible();
  await context.close();
});

test("a fresh installation imports the exported scenario without any provider call", async ({ browser }) => {
  const context = await browser.newContext();
  const seen = await intercept(context, () => ({ status: 500, body: "{}" }));
  const page = await context.newPage();
  await page.goto(`${SITE}#/import`);
  await page.getByLabel("Replay, pack or scenario file").setInputFiles({ name: "partner-containment.scenario.json", mimeType: "application/json", buffer: Buffer.from(VALID) });
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await expect(page.getByText(/Admitted partner-containment|partner-containment revision/).first()).toBeVisible();
  expect(seen).toHaveLength(0);
  await context.close();
});

for (const [status, words] of [[401, "denied this key"], [403, "denied this key"], [429, "Allowance or rate limit reached"]] as const) {
  test(`provider ${String(status)} keeps the topic editable and offers built-in play`, async ({ browser }) => {
    const context = await browser.newContext();
    const seen = await intercept(context, () => ({ status, body: "{}" }));
    const page = await context.newPage();
    await openMaker(page);
    await holdKeyAndTopic(page);
    await page.getByRole("button", { name: "Review request" }).click();
    await page.getByRole("button", { name: "Generate with gemini-2.5-flash" }).click();
    await expect(page.locator(".maker-provider")).toContainText(words);
    expect(seen).toHaveLength(1);
    await expect(page.getByLabel("Fictional topic")).toHaveValue(TOPIC);
    await expect(page.getByRole("button", { name: "Play a built-in seed" })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Review request" })).toBeEnabled();
    await context.close();
  });
}

test("a reply that copies the private topic into a provenance field is discarded before checking", async ({ browser }) => {
  const context = await browser.newContext();
  await intercept(context, () => ({ status: 200, body: candidate(VALID.replace(/"author": "[^"]*"/, `"author": "${TOPIC}"`)) }));
  const page = await context.newPage();
  await openMaker(page);
  await holdKeyAndTopic(page);
  await page.getByRole("button", { name: "Review request" }).click();
  await page.getByRole("button", { name: "Generate with gemini-2.5-flash" }).click();
  await expect(page.locator(".maker-provider")).toContainText("copies your private topic");
  await expect(page.locator(".maker-step").first()).toContainText("Not started");
  await context.close();
});

test("offline is named without contacting the provider; a silent provider ends at 20 seconds", async ({ browser }) => {
  const context = await browser.newContext();
  const seen = await intercept(context, () => "hang");
  const page = await context.newPage();
  await page.clock.install();
  await openMaker(page);
  await holdKeyAndTopic(page);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Review request" }).click();
  await page.getByRole("button", { name: "Generate with gemini-2.5-flash" }).click();
  await expect(page.locator(".maker-provider")).toContainText("You are offline. The provider was not contacted.");
  expect(seen).toHaveLength(0);
  await context.setOffline(false);
  await page.getByRole("button", { name: "Review request" }).click();
  await page.getByRole("button", { name: "Generate with gemini-2.5-flash" }).click();
  await expect(page.getByText("Generating with Google Gemini").first()).toBeVisible();
  await page.clock.runFor(20_000);
  await expect(page.locator(".maker-provider")).toContainText("did not answer within 20 seconds");
  expect(seen).toHaveLength(1);
  await context.close();
});
