/**
 * `npm run test:visual` (with motion.spec.ts): the seven-screen QA shell and the release
 * editions in real Chromium (07 M4, 06b §§5–6, V6). Captures every walkthrough state at the
 * 06b viewports into test-results/visual/ for founder review.
 */
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { CAPTURES, ROOT, SHELL, SITE, VIEWPORTS, WALKTHROUGH, expectNoOverflow, fixture, open, renderedFonts, select, watch } from "./support.ts";

const KEY = ["launcher-first-visit", "ops-0000-entry", "ops-0330-one-window", "talk-0000-entry", "talk-0430-receipt", "verify-draft", "postmortem-compare", "shared-verified", "maker-no-key"];

async function landmarks(page: Page, label: string): Promise<void> {
  await expect(page.locator("h1"), label).toHaveCount(1);
  await expect(page.locator("main"), label).toHaveCount(1);
  await expect(page.getByRole("banner"), label).toHaveCount(1);
  await expect(page.getByRole("contentinfo"), label).toHaveCount(1);
  await expect(page.getByRole("navigation", { name: "Seats and tools" }), label).toHaveCount(1);
  const unnamed = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of document.querySelectorAll("button, a[href], input, select, textarea, [role=treeitem], [role=option]")) {
      const text = (el.textContent ?? "").trim();
      const aria = el.getAttribute("aria-label") ?? "";
      const labelled = el.getAttribute("aria-labelledby");
      const labels = el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement ? el.labels?.length ?? 0 : 0;
      if (text === "" && aria === "" && labelled === null && labels === 0) out.push(el.outerHTML.slice(0, 80));
    }
    for (const el of document.querySelectorAll("table")) if (el.querySelector("caption") === null) out.push("table without caption");
    for (const el of document.querySelectorAll("div[role=button], span[role=button], div[onclick], span[onclick]")) out.push(`fake button ${el.outerHTML.slice(0, 60)}`);
    return out;
  });
  expect(unnamed, label).toEqual([]);
}

test.describe("seven screens at the 06b viewports", () => {
  for (const vp of VIEWPORTS) {
    test(`renders walkthrough states at ${vp.name} without overflow, with landmarks and no console errors`, async ({ browser }) => {
      test.setTimeout(300_000);
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.scale });
      const page = await context.newPage();
      const problems = watch(page);
      const list = vp.name === "1280x800" || vp.name === "360x740" ? WALKTHROUGH : WALKTHROUGH.filter((f) => KEY.includes(f.id));
      expect(list.length).toBeGreaterThanOrEqual(KEY.length);
      for (const f of list) {
        await open(page, f);
        await landmarks(page, `${f.id} @ ${vp.name}`);
        await expectNoOverflow(page, `${f.id} @ ${vp.name}`);
        await page.screenshot({ path: join(CAPTURES, `${f.id}--${vp.name}.png`), fullPage: true });
      }
      expect(problems).toEqual([]);
      await context.close();
    });
  }
});

test.describe("fonts", () => {
  test("Chromium renders Source Sans 3 and IBM Plex Mono in the QA shell and the site, from relative same-origin URLs only", async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (r) => requests.push(r.url()));
    await open(page, fixture("ops-0000-entry"));
    expect(await renderedFonts(page, "h1")).toEqual(["Source Sans 3"]);
    expect(await renderedFonts(page, ".bl-chip__verb")).toEqual(["IBM Plex Mono"]);
    await page.goto(`${SITE}#/seat/opsarena`);
    // M5: the seat entry briefly shows "Opening a new run", then is replaced by the run desk. Measure the settled page.
    await expect(page.locator(".bl-desk")).toBeVisible();
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    expect(await renderedFonts(page, "h1")).toEqual(["Source Sans 3"]);
    expect(await renderedFonts(page, "footer code")).toEqual(["IBM Plex Mono"]);
    const fonts = requests.filter((u) => u.endsWith(".woff2"));
    expect(fonts.length).toBeGreaterThanOrEqual(2);
    for (const url of requests) expect(new URL(url).origin).toBe("http://127.0.0.1:4175");
  });

  test("zero font-attributable layout shift, and blocked fonts keep header and control heights", async ({ browser }) => {
    const measure = async (block: boolean) => {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      if (block) await page.route("**/*.woff2", (route) => route.abort());
      await page.addInitScript(() => {
        const shifts: number[] = [];
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) shifts.push((entry as PerformanceEntry & { value: number }).value);
        }).observe({ type: "layout-shift", buffered: true });
        Reflect.set(window, "__shifts", shifts);
      });
      await page.goto(`${SHELL}#/seat/opsarena?fixture=ops-0000-entry`);
      await expect(page.locator("h1")).toHaveCount(1);
      await page.waitForTimeout(600);
      const result = await page.evaluate(() => {
        const recorded: unknown = Reflect.get(window, "__shifts");
        const shifts = Array.isArray(recorded) ? recorded.filter((v): v is number => typeof v === "number") : [Number.NaN];
        const h = (sel: string) => document.querySelector(sel)?.getBoundingClientRect().height ?? -1;
        return { shift: shifts.reduce((a, b) => a + b, 0), header: h(".bl-header"), chip: h(".bl-chip"), hud: h(".bl-hud"), terminal: h("#terminal") };
      });
      const sans = block ? null : await renderedFonts(page, "h1");
      await context.close();
      return { ...result, sans };
    };
    const loaded = await measure(false);
    const blocked = await measure(true);
    expect(loaded.sans).toEqual(["Source Sans 3"]);
    expect(loaded.shift).toBe(0);
    expect(blocked.shift).toBe(0);
    expect(Math.abs(loaded.header - blocked.header)).toBeLessThanOrEqual(1);
    expect(Math.abs(loaded.chip - blocked.chip)).toBeLessThanOrEqual(1);
    expect(Math.abs(loaded.terminal - blocked.terminal)).toBeLessThanOrEqual(1);
  });
});

test.describe("offline single files from file:// with networking disabled", () => {
  for (const [label, file, routes] of [
    ["release edition", join(ROOT, "dist", "offline", "branchlab.html"), ["#/", "#/seat/opsarena", "#/seat/talktrack"]],
    ["portable QA test edition", join(ROOT, "dist-shell", "offline", "branchlab-shell.html"), ["#/", "#/seat/opsarena", "#/seat/talktrack", "#/verify", "#/postmortem", "#/shared", "#/maker"]],
  ] as const) {
    test(`${label} renders with embedded fonts and makes zero non-file requests`, async ({ context, page }) => {
      const problems = watch(page);
      const requests: string[] = [];
      page.on("request", (r) => requests.push(r.url()));
      await context.route(/^https?:/, (route) => route.abort());
      await context.setOffline(true);
      for (const hash of routes) {
        await page.goto(`file://${file}${hash}`);
        if (label === "release edition" && hash.startsWith("#/seat/")) await expect(page.locator(".bl-desk")).toBeVisible();
        await expect(page.locator("h1")).toHaveCount(1);
        await page.evaluate(async () => {
          await document.fonts.ready;
        });
        expect(await renderedFonts(page, "h1"), hash).toEqual(["Source Sans 3"]);
        await expectNoOverflow(page, `${label} ${hash}`);
      }
      expect(await renderedFonts(page, "footer code")).toEqual(["IBM Plex Mono"]);
      await page.getByText("Font licenses").click();
      await expect(page.getByText("SIL OPEN FONT LICENSE Version 1.1").first()).toBeVisible();
      expect(requests.filter((u) => !u.startsWith("file:") && !u.startsWith("data:"))).toEqual([]);
      expect(problems).toEqual([]);
    });
  }
});

test.describe("release site keeps M3 behaviour on the new design system", () => {
  test("seat routes show the live run desk, the engine-backed reference plays, credits and no overflow at 360 px", async ({ page }) => {
    const problems = watch(page);
    await page.setViewportSize({ width: 360, height: 740 });
    for (const hash of ["#/", "#/seat/opsarena", "#/seat/talktrack", "#/import"]) {
      await page.goto(`${SITE}${hash}`);
      if (hash.startsWith("#/seat/")) await expect(page.locator(".bl-desk")).toBeVisible();
      await expect(page.locator("h1")).toHaveCount(1);
      await expectNoOverflow(page, `site ${hash}`);
    }
    await page.goto(`${SITE}#/seat/opsarena`);
    await expect(page.locator(".bl-desk")).toBeVisible();
    await expectNoOverflow(page, "site run desk");
    await page.getByText("Reference plays · reveals a solution").click();
    await page.getByRole("button", { name: "Run checked witness" }).click();
    await expect(page.getByRole("table").filter({ hasText: "Time to restore" })).toBeVisible();
    await page.getByText("Font licenses").click();
    await expect(page.getByText("Copyright 2010-2022 Adobe")).toBeVisible();
    await expect(page.getByText("IBM Corp. with Reserved Font Name")).toBeVisible();
    expect(problems).toEqual([]);
  });
});

test.describe("founder walkthrough with real controls", () => {
  test("S1 → S2: take a seat, buy a reading, stage, cancel and apply rollback, then reach two windows and finish", async ({ page }) => {
    const problems = watch(page);
    await open(page, fixture("launcher-first-visit"));
    await page.getByRole("link", { name: /Restore checkout/ }).click();
    await expect(page.locator("h1")).toHaveText("East checkout paged");
    await expect(page.locator("h1")).toBeFocused();
    await expect(page).toHaveTitle("OpsArena · ops-0000-entry · BranchLab QA shell");
    await expect(page.getByText("incident time · holds while you read")).toBeVisible();

    const chip = page.getByRole("button", { name: "Run status checkout · East · +30s" });
    await chip.click();
    await expect.poll(() => page.evaluate(() => window.__branchlabQa?.current())).toBe("ops-0030-status");
    await expect(page.locator(".bl-hud")).toContainText("0:30");
    await expect(page.locator(".ops-receipts")).toContainText("status checkout");
    await expect(page.locator(".ops-receipts")).toContainText("22");

    await select(page, "ops-0130-compare");
    await page.getByRole("button", { name: "Change the service" }).click();
    const review = page.getByRole("button", { name: "Review rollback checkout" });
    await review.click();
    // M6: Apply names the change's own target; finishing is review → Finish run.
    const apply = page.getByRole("button", { name: "Apply rollback checkout to checkout-east · +30s" });
    await expect(apply).toBeVisible();
    await expect(page.locator(".bl-armed")).toContainText("Earliest effect");
    await expect(page.locator(".bl-hud")).toContainText("1:30");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Escape");
    await expect(apply).toHaveCount(0);
    await expect(review).toBeFocused();
    await review.click();
    await apply.dblclick();
    await expect.poll(() => page.evaluate(() => window.__branchlabQa?.current())).toBe("ops-0130-rollback-accepted");
    await expect(page.locator(".qa-bar__message")).toHaveText("Recorded continuation: ops-0130-compare → ops-0130-rollback-accepted.");
    await expect(page.getByRole("button", { name: /^Apply rollback checkout/ })).toHaveCount(0);
    await expect(page.locator(".ops-change")).toContainText("Pending 1:30 → 2:00");

    await page.getByRole("button", { name: "Next recorded state" }).click();
    await expect(page.locator(".ops-change")).toContainText("Effective at 2:00");
    await expect(page.locator(".ops-change")).toContainText("Old orders still waiting");
    await page.getByRole("button", { name: "Change the service" }).click();
    await page.getByRole("button", { name: "Wait 30s" }).click();
    await expect.poll(() => page.evaluate(() => window.__branchlabQa?.current())).toBe("ops-0230-draining");
    await page.getByRole("button", { name: "Wait 60s" }).click();
    await expect(page.locator(".ops-change__count")).toHaveText("1 of 2 qualifying windows");
    await page.getByRole("button", { name: "Wait 30s" }).click();
    await expect(page.locator(".ops-change__count")).toHaveText("2 of 2 qualifying windows");
    await expect(page.getByRole("heading", { name: "East checkout restored at 4:00" })).toBeVisible();
    await page.getByRole("button", { name: "Review and finish" }).click();
    await page.getByRole("button", { name: "Finish run · Close the incident" }).click();
    await expect(page.locator("h1")).toHaveText("East checkout restored at 4:00 · billing audit still open");
    await expect(page.locator("h1")).toBeFocused();
    expect(problems).toEqual([]);
  });

  test("S2 keyboard: one toolbar tab stop with arrows, forgiving terminal, history and 0s rejection", async ({ page }) => {
    await open(page, fixture("ops-0000-entry"));
    const toolbar = page.getByRole("toolbar", { name: "Probes" });
    await expect(toolbar.locator("button[tabindex='0']")).toHaveCount(1);
    await toolbar.getByRole("button", { name: "Run status checkout · East · +30s" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(toolbar.getByRole("button", { name: "Run inspect pressure · East · +30s" })).toBeFocused();
    await page.keyboard.press("End");
    await expect(toolbar.getByRole("button", { name: "Run logs checkout · East · +30s" })).toBeFocused();
    await page.keyboard.press("Home");
    await expect(toolbar.getByRole("button", { name: "Run status checkout · East · +30s" })).toBeFocused();

    const terminal = page.getByRole("combobox", { name: /Command/ });
    await terminal.fill("frobnicate");
    await terminal.press("Enter");
    await expect(page.locator(".ops-terminal__preview")).toContainText("not a supported command");
    await expect(page.locator(".ops-terminal__preview")).toContainText("Time used 0s");
    await expect(terminal).toHaveValue("frobnicate");
    await expect.poll(() => page.evaluate(() => window.__branchlabQa?.current())).toBe("ops-0000-entry");

    await terminal.fill("statuz checkout");
    await expect(page.getByRole("listbox", { name: "Suggestions" })).toBeVisible();
    await expect(page.getByRole("listbox", { name: "Suggestions" }).getByRole("option").first()).toContainText("status checkout");
    await terminal.press("ArrowDown");
    await expect(terminal).toHaveAttribute("aria-activedescendant", /opt-0/);
    await terminal.press("Enter");
    await expect(terminal).toHaveValue("status checkout");
    await expect(page.locator(".ops-terminal__preview")).toContainText("Run status checkout · East · +30s");
    await terminal.press("Enter");
    await expect.poll(() => page.evaluate(() => window.__branchlabQa?.current())).toBe("ops-0030-status");
    await expect(terminal).toBeFocused();
    await terminal.press("ArrowUp");
    await expect(terminal).toHaveValue("status checkout");
  });

  test("S3: pin, choose a recipient, review, edit disarms, review again and send once", async ({ page }) => {
    const problems = watch(page);
    await open(page, fixture("talk-0000-entry"));
    await expect(page.getByText("Next contact to Sales due at 3:00")).toBeVisible();
    const pin = page.getByRole("button", { name: "Pin East report to draft · 0s" });
    await pin.click();
    await expect(page.locator(".talk-incoming")).toContainText("Pinned to draft");
    await expect(page.getByRole("button", { name: /Claim, certainty and evidence/ })).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("group", { name: "Clause 1" })).toBeVisible();
    await page.getByRole("button", { name: /Recipients and origin/ }).click();
    await page.getByRole("checkbox", { name: "Sales" }).check();
    await page.getByRole("button", { name: "Review dispatch" }).click();
    await expect(page.getByRole("button", { name: "Send to Sales" })).toBeVisible();
    await expect(page.locator(".talk-preview")).toContainText("Confirmed · Observed impact on East checkout · East buyers · citing Pager 6 of 100 East sample · 0:00");
    await page.getByRole("checkbox", { name: "Support" }).check();
    await expect(page.getByRole("button", { name: /^Send to/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Review dispatch" }).click();
    const send = page.getByRole("button", { name: "Send to Sales, Support" });
    await send.dblclick();
    await expect.poll(() => page.evaluate(() => window.__branchlabQa?.current())).toBe("talk-0000-sent");
    await expect(page.locator(".talk-delivered")).toContainText("Delivered to Enterprise desk, Public status page, Support, VP");
    await expect(page.getByRole("button", { name: /^Send to/ })).toHaveCount(0);
    expect(problems).toEqual([]);
  });

  test("S3: an interrupt keeps focus, caret and draft and only raises the unread count", async ({ page }) => {
    await open(page, fixture("talk-0000-sent"));
    const note = page.locator("#private-note");
    await note.fill("Holding line for Sales until Billing answers");
    await note.evaluate((el) => {
      if (el instanceof HTMLTextAreaElement) el.setSelectionRange(7, 7);
    });
    await select(page, "talk-0030-vp");
    const state = await page.evaluate(() => {
      const el = document.activeElement;
      return el instanceof HTMLTextAreaElement ? { id: el.id, value: el.value, caret: el.selectionStart } : { id: el?.id ?? "", value: "", caret: -1 };
    });
    expect(state).toEqual({ id: "private-note", value: "Holding line for Sales until Billing answers", caret: 7 });
    await expect(page.getByRole("button", { name: "New messages (1)" })).toBeVisible();
    await expect(page.locator(".talk-incoming")).toContainText("If we post this outside East");
  });

  test("S3 at 4:00 shows only the delivered frontier; 4:30 shows both times, two orders and the open region", async ({ page }) => {
    await open(page, fixture("talk-0400-awaiting"));
    await expect(page.getByText("East checkout · awaiting engineering confirmation")).toBeVisible();
    expect(await page.locator("body").innerText()).not.toMatch(/restored at 4:00/i);
    expect(await page.locator("body").ariaSnapshot()).not.toMatch(/restored at 4:00/i);
    await open(page, fixture("talk-0430-receipt"));
    await expect(page.getByText("East checkout restored at 4:00 · confirmation received 4:30")).toBeVisible();
    await expect(page.locator(".talk-receipt")).toContainText("Verified by Engineering");
    await expect(page.locator(".talk-receipt")).toContainText("Received in TalkTrack");
    await expect(page.locator(".talk-receipt__times dd").nth(0)).toHaveText("4:00");
    await expect(page.locator(".talk-receipt__times dd").nth(1)).toHaveText("4:30");
    await expect(page.getByText("Two reviewed orders · one capture each at the cutoff")).toBeVisible();
    await expect(page.getByText("Regional settlement · still under review")).toBeVisible();
  });

  test("S5: fork twice at 1:30, name Playing, Inspecting and Compare with separately, use the tree by keyboard", async ({ page }) => {
    await open(page, fixture("postmortem-original"));
    const fork = page.getByRole("button", { name: "Fork & Replay From Here" });
    await fork.click();
    await expect.poll(() => page.evaluate(() => window.__branchlabQa?.current())).toBe("postmortem-one-fork");
    await expect(fork).toBeFocused();
    await fork.click();
    await expect.poll(() => page.evaluate(() => window.__branchlabQa?.current())).toBe("postmortem-two-forks");
    await expect(page.locator(".bl-hud")).toContainText("Playing Branch C");
    await expect(page.locator(".bl-hud")).toContainText("from Original, before decision 4 at 1:30");
    const tree = page.getByRole("tree", { name: "Branch tree" });
    await expect(tree.getByRole("treeitem", { name: /Branch B · Before decision 4 · 1:30/ })).toBeVisible();
    await expect(tree.getByRole("treeitem", { name: /Branch C · Before decision 4 · 1:30/ })).toBeVisible();
    await expect(tree.locator("[role=treeitem][tabindex='0']")).toHaveCount(1);
    await tree.locator("[role=treeitem][tabindex='0']").focus();
    await page.keyboard.press("Home");
    await expect(tree.getByRole("treeitem").first()).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.locator(".pm-identities")).toContainText("Original · Before decision 1 · 0:00");
    await expect(page.locator(".bl-hud")).toContainText("Playing Branch C");
    await page.getByRole("button", { name: "Chronological list" }).click();
    await expect(page.getByRole("list", { name: /Chronological boundaries/ }).getByRole("button", { name: /^Fork/ }).first()).toBeVisible();
  });

  test("S5: the 4:00 comparison and the fixed 4:3 card with its text view", async ({ page }) => {
    await open(page, fixture("postmortem-compare"));
    const table = page.locator(".pm-diff__table");
    for (const text of ["0", "21", "$250.00", "$210.00", "−$40.00", "+8.00 pp", "+1:00 later"]) await expect(table).toContainText(text);
    await page.getByRole("button", { name: "Preview card" }).click();
    const board = page.locator(".pm-card__board");
    const box = await board.boundingBox();
    expect(box).not.toBeNull();
    expect(Math.abs((box?.width ?? 0) / (box?.height ?? 1) - 4 / 3)).toBeLessThan(0.01);
    const clipped = await page.locator(".pm-card__zone").evaluateAll((zones) => zones.filter((z) => z.scrollHeight > z.clientHeight + 1).length);
    expect(clipped).toBe(0);
    await expect(page.locator(".pm-card__text")).toContainText("500 offers without recommendations × $0.50 · $250.00 estimated contribution lost");
    await expect(page.locator(".pm-card__text")).toContainText("Open with companion replay file");
  });

  test("S6 at 390 px: summary, pending duty and the primary action come before the chronology", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, fixture("shared-verified"));
    const y = async (locator: ReturnType<Page["locator"]>) => (await locator.boundingBox())?.y ?? Number.NaN;
    const heading = await y(page.locator("h1"));
    const pending = await y(page.getByRole("heading", { name: "Pending work at this boundary" }));
    const play = await y(page.getByRole("button", { name: "Play a copy" }));
    const chronology = await y(page.getByRole("heading", { name: "Decisions in this copy" }));
    expect(heading).toBeLessThan(pending);
    expect(pending).toBeLessThan(play);
    expect(play).toBeLessThan(chronology);
    await open(page, fixture("shared-retired"));
    await expect(page.getByText("Read-only postmortem · edition retired")).toBeVisible();
    await expect(page.getByRole("button", { name: "Play on latest version (fresh start) · OpsArena · 0:00" })).toBeVisible();
    await open(page, fixture("shared-expired"));
    await expect(page.getByText("Link missing or expired")).toBeVisible();
    await expect(page.getByRole("button", { name: "Import replay" })).toBeVisible();
  });

  test("S7: the destination is visible before key entry, the key stays in memory, and nothing reaches the network", async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (r) => requests.push(r.url()));
    await open(page, fixture("maker-no-key"));
    await expect(page.getByText("Your browser sends this topic and key directly to Google Gemini.")).toBeVisible();
    await expect(page.getByText("https://generativelanguage.googleapis.com")).toBeVisible();
    await expect(page.getByRole("button", { name: "Review request" })).toBeDisabled();
    await expect(page.getByText("Review needs a key and a fictional topic.")).toBeVisible();
    const key = page.getByLabel("API key · masked, never saved");
    await expect(key).toHaveAttribute("type", "password");
    await key.fill("test-marker-key-0000");
    await page.getByRole("button", { name: "Use key" }).click();
    await expect(key).toHaveValue("");
    await expect(page.getByText("Key held in memory for this visit.")).toBeVisible();
    await page.getByLabel("Fictional topic").fill("A fictional lighthouse logbook loses entries after a sync change.");
    await page.getByRole("button", { name: "Review request" }).click();
    await expect(page.getByRole("button", { name: "Generate with gemini-2.5-flash" })).toBeVisible();
    expect(await page.content()).not.toContain("test-marker-key-0000");
    expect(await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + location.href)).not.toContain("test-marker-key-0000");
    expect(requests.filter((u) => !u.startsWith("http://127.0.0.1:4175/"))).toEqual([]);
  });

  test("route changes update the title and focus the heading; skip links come first", async ({ page }) => {
    await open(page, fixture("ops-0000-entry"));
    await page.getByRole("navigation", { name: "Seats and tools" }).getByRole("link", { name: "TalkTrack" }).click();
    await expect(page.locator("h1")).toBeFocused();
    await expect(page).toHaveTitle(/^TalkTrack · talk-0000-entry · BranchLab QA shell$/);
    await page.goto(`${SHELL}#/seat/opsarena?fixture=ops-0000-entry`);
    await page.reload();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to current task" }).first()).toBeFocused();
    await expect(page.getByRole("navigation", { name: "Skip links" }).getByRole("link")).toHaveText(["Skip to current task", "Skip to terminal", "Skip to evidence", "Skip to room and history"]);
    await page.getByRole("navigation", { name: "Skip links" }).getByRole("link", { name: "Skip to terminal" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#terminal")).toBeFocused();
  });
});

test.describe("touch and pointer targets", () => {
  for (const [vp, min] of [
    [{ width: 390, height: 844 }, 44],
    [{ width: 1280, height: 800 }, 24],
  ] as const) {
    test(`interactive targets are at least ${String(min)} px at ${String(vp.width)} px`, async ({ page }) => {
      await page.setViewportSize(vp);
      for (const id of KEY) {
        await open(page, fixture(id));
        const small = await page.evaluate((limit) => {
          const out: string[] = [];
          for (const el of document.querySelectorAll("main button, main a[href], main input:not([type=checkbox]):not([type=radio]), main select, main textarea, main summary, header a, [role=treeitem], .bl-chip")) {
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0 || !el.checkVisibility() || el.closest(".bl-skips, .bl-skip") !== null) continue;
            if (r.height < limit - 0.5 || r.width < limit - 0.5) out.push(`${el.tagName.toLowerCase()} “${(el.textContent ?? "").trim().slice(0, 30)}” ${r.width.toFixed(0)}×${r.height.toFixed(0)}`);
          }
          return out;
        }, min);
        expect(small, id).toEqual([]);
      }
    });
  }
});

test.describe("WCAG text-spacing overrides", () => {
  for (const width of [1280, 360]) {
    test(`nothing is clipped and the page does not overflow at ${String(width)} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const id of KEY) {
        await open(page, fixture(id));
        await page.addStyleTag({ content: "* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } p { margin-block-end: 2em !important; }" });
        await expectNoOverflow(page, `${id} text spacing @ ${String(width)}`);
        const clipped = await page.evaluate(() =>
          [...document.querySelectorAll("button, .bl-chip, summary")]
            .filter((el) => el.checkVisibility() && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1))
            .map((el) => (el.textContent ?? "").trim().slice(0, 40)),
        );
        expect(clipped, id).toEqual([]);
      }
    });
  }
});
