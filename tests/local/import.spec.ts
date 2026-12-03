/**
 * `npm run test:packs` (browser half): full-tree replay export/import across profiles, scenario
 * and pack export/import through the admission gate, and named rejection of corrupt,
 * unsupported, truncated and conflicting files with every local history left untouched.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { ROOT_DIR, SITE, act, exportReplay, head, importFile, saved, startSeat, storedHeads, trayTab, watch } from "./browser.ts";
import { showHistory } from "../ops/support.ts";

const CONTRIBUTOR = join(ROOT_DIR, "fixtures", "contributor", "partner-containment.scenario.json");

test("a two-branch tree exported in one profile imports in another with identical heads; a second import selects it", async ({ browser }) => {
  const one = await browser.newContext();
  const page = await one.newPage();
  const problems = watch(page);
  await startSeat(page, "opsarena");
  await act(page, /^Order flow \/ 30 s/);
  await act(page, /^Worker and pool sample/);
  await saved(page);
  const original = await head(page);
  await showHistory(page);
  await page.getByLabel("Branch from an earlier decision").selectOption("2");
  await page.getByRole("button", { name: "Create branch" }).click();
  await expect(page.locator(".bl-hud")).toContainText("Playing Branch B");
  await act(page, /^Checkout log slice/);
  await saved(page);
  const branch = await head(page);
  const file = await exportReplay(page);
  expect(problems).toEqual([]);
  await one.close();

  const two = await browser.newContext();
  const other = await two.newPage();
  await importFile(other, file.path);
  await expect(other.getByRole("heading", { name: "Imported and verified" })).toBeVisible();
  expect(Object.values(await storedHeads(other)).sort()).toEqual([original, branch].sort());
  await other.getByRole("link", { name: "Open the imported run" }).click();
  await expect(other.locator("#timeline")).toContainText("Branch B");
  await importFile(other, file.path);
  await expect(other.getByRole("heading", { name: "Already on this device" })).toBeVisible();
  expect(Object.keys(await storedHeads(other))).toHaveLength(2);
  await two.close();
});

test("pasted replay text imports the same way as the file", async ({ browser }) => {
  const one = await browser.newContext();
  const page = await one.newPage();
  await startSeat(page, "talktrack");
  await act(page, /^Wait/);
  await saved(page);
  const digest = await head(page);
  const file = await exportReplay(page);
  await one.close();
  const two = await browser.newContext();
  const other = await two.newPage();
  await other.goto(`${SITE}#/import`);
  await other.getByLabel("Or paste the file’s text").fill(`\n  ${file.bytes.toString("utf8")}  \n`);
  await other.getByRole("button", { name: "Check pasted text" }).click();
  await expect(other.getByText(/Replay tree · customer-stakeholder-crisis revision 1 · TalkTrack · Seed 0/)).toBeVisible();
  await other.getByRole("button", { name: "Import", exact: true }).click();
  await other.getByRole("link", { name: "Open the imported run" }).click();
  expect(await head(other)).toBe(digest);
  await two.close();
});

test("corrupt, unsupported, truncated and foreign files are refused by name and change nothing", async ({ page }, info) => {
  await startSeat(page, "opsarena");
  await act(page, /^Order flow \/ 30 s/);
  await saved(page);
  const file = await exportReplay(page);
  const before = await storedHeads(page);
  const env = JSON.parse(file.bytes.toString("utf8")) as Record<string, unknown>;
  const variants: [string, string, RegExp][] = [
    ["digest.json", JSON.stringify({ ...env, chunks: (env["chunks"] as Record<string, unknown>[]).map((c) => ({ ...c, digest: "0".repeat(64) })) }), /Replay file rejected \(sequence\)/],
    ["version.json", JSON.stringify({ ...env, envelopeVersion: 9 }), /envelope version 9 is not supported/],
    ["truncated.json", file.bytes.toString("utf8").slice(0, 400), /This is not a BranchLab file/],
    ["foreign.json", JSON.stringify({ hello: "world" }), /not a BranchLab replay, pack or scenario file/],
  ];
  for (const [name, body, message] of variants) {
    const path = info.outputPath(name);
    writeFileSync(path, body);
    await page.goto(`${SITE}#/import`);
    await page.locator('input[type="file"]').setInputFiles(path);
    await expect(page.getByRole("alert")).toContainText(message);
    await expect(page.getByRole("alert")).toContainText("Local runs were not changed.");
    expect(await storedHeads(page)).toEqual(before);
  }
});

test("a contributed scenario is admitted on this device, listed, playable, and a same-revision conflict keeps the installed copy", async ({ page }, info) => {
  test.setTimeout(180_000);
  await importFile(page, CONTRIBUTOR);
  await expect(page.getByText("Admitted partner-containment revision 1 · saved on device")).toBeVisible({ timeout: 120_000 });
  await page.goto(`${SITE}#/`);
  await trayTab(page, "Contributed cases");
  const entry = page.getByRole("link", { name: /partner-containment · OpsArena/ });
  await expect(entry).toBeVisible();
  await page.reload();
  await trayTab(page, "Contributed cases");
  await entry.click();
  await expect(page.locator(".bl-desk")).toBeVisible();
  await expect(page.locator("#task")).toContainText("+30s");
  await saved(page);

  const flagship = JSON.parse(readFileSync(join(ROOT_DIR, "scenarios", "checkout-meltdown.scenario.json"), "utf8")) as Record<string, unknown>;
  const changed = info.outputPath("checkout-meltdown.scenario.json");
  writeFileSync(changed, JSON.stringify({ ...flagship, author: "A different author" }));
  await importFile(page, changed);
  await expect(page.getByRole("alert")).toContainText("The installed copy is kept; give the changed file a new scenarioVersion.");
});

test("scenario and pack exports carry the exact bytes and re-import as already installed", async ({ page }) => {
  await startSeat(page, "opsarena");
  const [scenario] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export this scenario" }).click()]);
  expect(scenario.suggestedFilename()).toBe("checkout-meltdown.scenario.json");
  expect(readFileSync(await scenario.path(), "utf8")).toBe(readFileSync(join(ROOT_DIR, "scenarios", "checkout-meltdown.scenario.json"), "utf8"));
  const [pack] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export every case as a pack" }).click()]);
  const packPath = await pack.path();
  const parsed = JSON.parse(readFileSync(packPath, "utf8")) as { format: string; items: { scenarioId: string; license: string }[] };
  expect(parsed.format).toBe("branchlab-pack");
  expect(parsed.items.map((i) => i.scenarioId)).toEqual(["checkout-meltdown", "customer-stakeholder-crisis"]);
  expect(parsed.items.every((i) => i.license === "MIT")).toBe(true);
  await importFile(page, packPath);
  await expect(page.getByText("Already installed: checkout-meltdown revision 1")).toBeVisible();
  await expect(page.getByText("Already installed: customer-stakeholder-crisis revision 1")).toBeVisible();
});
