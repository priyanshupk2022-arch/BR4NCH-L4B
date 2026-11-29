/**
 * Principle #20 in the running product (06b §3, V6 motion bullet): Zone A is silent, Zone B/C
 * recipes run on inert overlays with the registered timing, reduced motion holds from load and
 * mid-animation, a missing Element.animate still gives the final state, and no animation ever
 * gates input or focus. Slowed playback through the DevTools protocol makes timing observable.
 */
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { fixture, open, select, watch } from "./support.ts";

interface Running {
  readonly target: string;
  readonly duration: number;
  readonly easing: string;
  readonly delay: number;
  readonly kind: string;
}

async function running(page: Page): Promise<Running[]> {
  return page.evaluate(() =>
    document.getAnimations().map((a) => {
      const effect = a.effect;
      const timing = effect?.getComputedTiming();
      const target = effect instanceof KeyframeEffect ? effect.target : null;
      return {
        target: target === null ? "" : `${target.tagName.toLowerCase()}.${target.getAttribute("class") ?? ""}`,
        duration: Number(timing?.duration ?? 0),
        easing: effect?.getTiming().easing ?? "",
        delay: Number(effect?.getTiming().delay ?? 0),
        kind: a.constructor.name,
      };
    }),
  );
}

async function slowDown(page: Page): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.02 });
}

test.describe("Zone A · routine cockpit work has zero motion", () => {
  test("50 chip, terminal, deck and log operations run without a single animation or transition", async ({ page }) => {
    const problems = watch(page);
    await slowDown(page);
    await open(page, fixture("ops-0000-entry"));
    await page.waitForTimeout(50);
    await page.keyboard.press("Tab");
    const settle = async () => page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
    await settle();
    await page.getByRole("button", { name: "Run status checkout · East · +30s" }).click();
    expect(await running(page)).toEqual([]);
    const terminal = page.getByRole("combobox", { name: /Command/ });
    for (let i = 0; i < 50; i += 1) {
      await terminal.fill(i % 2 === 0 ? "inspect pressure" : "logs checkout");
      if (i % 5 === 0) await page.getByRole("button", { name: i % 10 === 0 ? "Change the service" : "Investigate" }).click();
      if (i % 7 === 0) await page.getByText(/^View data · /).first().click();
      expect(await running(page), `operation ${String(i)}`).toEqual([]);
    }
    expect(await page.evaluate(() => window.__branchlabQa?.liveHandles())).toBe(0);
    expect(problems).toEqual([]);
  });
});

test.describe("Zone B/C · named recipes on inert overlays", () => {
  test("an effective change lands with one 120 ms receipt tick that never blocks the next input", async ({ page }) => {
    await slowDown(page);
    await open(page, fixture("ops-0130-rollback-accepted"));
    await page.evaluate(() => window.__branchlabQa?.resetMotion());
    await select(page, "ops-0200-effective");
    const anims = (await running(page)).filter((a) => a.kind === "Animation");
    expect(anims).toHaveLength(1);
    expect(anims[0]).toMatchObject({ target: "span.bl-receipt-tick", duration: 120, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
    const tick = page.locator(".ops-change .bl-receipt-tick");
    await expect(tick).toHaveAttribute("aria-hidden", "true");
    expect(await tick.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
    await expect(page.getByText("Effective at 2:00", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Change the service" }).click();
    const wait = page.getByRole("button", { name: "Wait 30s" });
    await expect(wait).toBeEnabled();
    await wait.click();
    await expect.poll(() => page.evaluate(() => window.__branchlabQa?.current())).toBe("ops-0230-draining");
    expect(await page.evaluate(() => window.__branchlabQa?.liveHandles())).toBeLessThanOrEqual(1);
  });

  test("a repeated arrival of the same identity stays quiet and handles never accumulate", async ({ page }) => {
    await slowDown(page);
    await open(page, fixture("ops-0130-rollback-accepted"));
    for (let i = 0; i < 25; i += 1) {
      await select(page, "ops-0200-effective");
      await select(page, "ops-0130-rollback-accepted");
      expect(await page.evaluate(() => window.__branchlabQa?.liveHandles())).toBeLessThanOrEqual(1);
    }
    await select(page, "ops-0200-effective");
    expect((await running(page)).filter((a) => a.kind === "Animation")).toHaveLength(0);
  });

  test("the first landing draws one alignment rule and any key settles it", async ({ page }) => {
    await slowDown(page);
    await open(page, fixture("launcher-first-visit"));
    const anims = (await running(page)).filter((a) => a.kind === "Animation");
    expect(anims).toHaveLength(1);
    expect(anims[0]).toMatchObject({ target: "span.bl-launch__rule", duration: 200 });
    await expect(page.getByRole("link", { name: /Restore checkout/ })).toBeVisible();
    await page.keyboard.press("Shift");
    await expect.poll(async () => (await running(page)).filter((a) => a.kind === "Animation").length).toBe(0);
  });

  test("the first fork plays one 180 ms connector while focus stays on Fork", async ({ page }) => {
    await slowDown(page);
    await open(page, fixture("postmortem-original"));
    const fork = page.getByRole("button", { name: "Fork & Replay From Here" });
    await fork.click();
    await expect.poll(() => page.evaluate(() => window.__branchlabQa?.current())).toBe("postmortem-one-fork");
    const anims = (await running(page)).filter((a) => a.kind === "Animation");
    expect(anims).toHaveLength(1);
    expect(anims[0]).toMatchObject({ target: "circle.bl-mark__fill", duration: 180, easing: "cubic-bezier(0.4, 0, 0.2, 1)" });
    await expect(fork).toBeFocused();
  });

  test("the first card preview plays the page edge and its accent once", async ({ page }) => {
    await slowDown(page);
    await open(page, fixture("postmortem-compare"));
    await page.getByRole("button", { name: "Preview card" }).click();
    const anims = (await running(page)).filter((a) => a.kind === "Animation").map((a) => [a.target, a.duration, a.delay]);
    expect(anims).toEqual(expect.arrayContaining([["span.pm-card__edge", 220, 0], ["span.pm-card__accent", 100, 120]]));
    await expect(page.locator(".pm-card__text")).toContainText("Time to restore 3:00");
  });

  test("pointer press moves only the inner plate and arming uses the 100 ms accent", async ({ page }) => {
    await open(page, fixture("ops-0130-compare"));
    await page.getByRole("button", { name: "Change the service" }).click();
    await page.getByRole("button", { name: "Review rollback checkout" }).click();
    const accent = page.locator(".bl-armed__accent");
    expect(await accent.evaluate((el) => [getComputedStyle(el).animationName, getComputedStyle(el).animationDuration, getComputedStyle(el).pointerEvents])).toEqual(["bl-arm-accent", "0.1s", "none"]);
    const apply = page.getByRole("button", { name: /^Apply rollback checkout/ });
    await apply.scrollIntoViewIfNeeded();
    const before = await apply.boundingBox();
    const box = before ?? { x: 0, y: 0, width: 0, height: 0 };
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await expect(apply).toHaveAttribute("data-pressed");
    expect(await apply.locator(".bl-commit__plate").evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0.06s");
    expect(await apply.boundingBox()).toEqual(before);
    await page.mouse.move(0, 0);
    await page.mouse.up();
    await expect.poll(() => page.evaluate(() => window.__branchlabQa?.current())).toBe("ops-0130-compare");
  });
});

test.describe("reduced motion and missing Web Animations", () => {
  test("reduced motion from load gives final poses with no animation and no transition time", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await slowDown(page);
    await open(page, fixture("launcher-first-visit"));
    expect((await running(page)).filter((a) => a.kind === "Animation")).toEqual([]);
    await open(page, fixture("ops-0130-rollback-accepted"));
    await select(page, "ops-0200-effective");
    expect((await running(page)).filter((a) => a.kind === "Animation")).toEqual([]);
    await expect(page.getByText("Effective at 2:00", { exact: true })).toBeVisible();
    await open(page, fixture("ops-0130-compare"));
    await page.getByRole("button", { name: "Change the service" }).click();
    await page.getByRole("button", { name: "Review rollback checkout" }).click();
    const durations = await page.locator(".bl-commit__plate").first().evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(durations).toBe("0s");
    await context.close();
  });

  test("switching to reduced motion mid-animation cancels every handle in the same turn", async ({ page }) => {
    await slowDown(page);
    await open(page, fixture("ops-0130-rollback-accepted"));
    await page.evaluate(() => window.__branchlabQa?.resetMotion());
    await select(page, "ops-0200-effective");
    expect((await running(page)).filter((a) => a.kind === "Animation")).toHaveLength(1);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(async () => (await running(page)).filter((a) => a.kind === "Animation").length).toBe(0);
    expect(await page.evaluate(() => window.__branchlabQa?.liveHandles())).toBe(0);
    await expect(page.getByText("Effective at 2:00", { exact: true })).toBeVisible();
  });

  test("without Element.animate every screen still reaches its final state with no error", async ({ page }) => {
    const problems = watch(page);
    await page.addInitScript(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });
    await open(page, fixture("launcher-first-visit"));
    await open(page, fixture("ops-0130-rollback-accepted"));
    await select(page, "ops-0200-effective");
    await expect(page.getByText("Effective at 2:00", { exact: true })).toBeVisible();
    await open(page, fixture("postmortem-original"));
    await page.getByRole("button", { name: "Fork & Replay From Here" }).click();
    await expect.poll(() => page.evaluate(() => window.__branchlabQa?.current())).toBe("postmortem-one-fork");
    await open(page, fixture("postmortem-compare"));
    await page.getByRole("button", { name: "Preview card" }).click();
    await expect(page.locator(".pm-card__board")).toBeVisible();
    expect(await page.evaluate(() => typeof Element.prototype.animate)).toBe("undefined");
    expect(problems).toEqual([]);
  });
});
