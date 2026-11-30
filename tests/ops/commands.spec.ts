/**
 * AC-10 typed operations and chips on the wired war room (07 M6 `tests/ops/commands.spec.ts`).
 * Type/chip parity, keyboard history and completion, bounded suggestions, unsupported input at
 * zero charge, double submission deduplicated, and the six dated log lines kept whole.
 */
import { expect, test } from "@playwright/test";
import { chip, clock, decisionIndex, expectClock, head, openWarRoom, probe, storedDecisions, typeCommand, watch } from "./support.ts";

async function firstReceipt(page: import("@playwright/test").Page): Promise<string> {
  const text = await page.locator(".ops-receipt").first().innerText();
  return text.replace(/request [0-9a-f-]+/, "request <id>");
}

test("a typed command and its chip give the same target, cost, sample window and values", async ({ page }) => {
  const problems = watch(page);
  await openWarRoom(page);
  await expect(chip(page, "status checkout")).toHaveAccessibleName("Run status checkout · Checkout application · +30s");
  await chip(page, "status checkout").click();
  await expectClock(page, "0:30");
  const byChip = await firstReceipt(page);
  const headByChip = await head(page);

  await openWarRoom(page);
  await typeCommand(page, "  STATUS   checkout ");
  await expectClock(page, "0:30");
  const byTyping = await firstReceipt(page);
  expect(byTyping).toBe(byChip);
  expect(byChip).toContain("issued 0:00 · sample 0:00 → 0:30");
  expect(byChip).toContain("queue.close orders");
  expect(byChip).toContain("22");
  expect(await head(page)).toBe(headByChip);
  expect(problems).toEqual([]);
});

test("completion suggests at most three supported commands and fills only on explicit choice", async ({ page }) => {
  await openWarRoom(page);
  const terminal = page.locator("#terminal");
  await terminal.fill("statuz checkout");
  const list = page.getByRole("listbox", { name: "Suggestions" });
  await expect(list).toBeVisible();
  await expect(list.getByRole("option")).toHaveCount(1);
  await expect(page.getByText("Did you mean status checkout · +30s?")).toBeVisible();
  await expect(terminal).toHaveAttribute("aria-expanded", "true");
  await terminal.press("ArrowDown");
  await expect(terminal).toHaveAttribute("aria-activedescendant", /opt-0$/);
  await terminal.press("Enter");
  await expect(terminal).toHaveValue("status checkout");
  expect(await clock(page)).toBe("0:00");
  await terminal.press("Enter");
  await expectClock(page, "0:30");
  await expect(terminal).toHaveValue("");

  await terminal.fill("s");
  expect(await list.getByRole("option").count()).toBeLessThanOrEqual(3);
  await terminal.press("Escape");
  await expect(list).toBeHidden();
  await terminal.fill("add servers");
  await expect(list.getByRole("option").first()).toContainText("scale checkout up");
  expect(await clock(page)).toBe("0:30");
});

test("Up and Down browse local history and restore the unsent buffer", async ({ page }) => {
  await openWarRoom(page);
  const terminal = page.locator("#terminal");
  await typeCommand(page, "status checkout");
  await expectClock(page, "0:30");
  await typeCommand(page, "inspect pressure");
  await expectClock(page, "1:00");
  await terminal.fill("logs");
  await terminal.press("Escape");
  await terminal.press("ArrowUp");
  await expect(terminal).toHaveValue("inspect pressure");
  await terminal.press("ArrowUp");
  await expect(terminal).toHaveValue("status checkout");
  await terminal.press("ArrowDown");
  await terminal.press("ArrowDown");
  await expect(terminal).toHaveValue("logs");
  expect(await clock(page)).toBe("1:00");
});

test("unsupported input keeps the buffer, names an example and charges zero time or writes", async ({ page }) => {
  await openWarRoom(page);
  const before = await head(page);
  const terminal = page.locator("#terminal");
  await typeCommand(page, "reboot everything");
  await expect(page.getByText("“reboot everything” is not a supported command. Try status checkout. Time used 0s.")).toBeVisible();
  await expect(terminal).toHaveValue("reboot everything");
  expect(await clock(page)).toBe("0:00");
  expect(await head(page)).toBe(before);
  expect(await decisionIndex(page)).toBe(0);
  expect(await storedDecisions(page)).toBe(0);
  // An unavailable command is refused the same way: the revision filter for another tag.
  await typeCommand(page, "diff rev-e4b690");
  await expect(page.getByText(/diff rev-e4b690 is not available now: .* Time used 0s\./)).toBeVisible();
  expect(await decisionIndex(page)).toBe(0);
});

test("a double activation of a chip is one decision, one charge and one receipt", async ({ page }) => {
  await openWarRoom(page);
  await chip(page, "status checkout").dblclick();
  await expectClock(page, "0:30");
  await expect.poll(() => decisionIndex(page)).toBe(1);
  await expect(page.locator(".ops-receipt")).toHaveCount(1);
  await page.waitForTimeout(300);
  expect(await decisionIndex(page)).toBe(1);
  expect(await clock(page)).toBe("0:30");
  await expect.poll(() => storedDecisions(page)).toBe(1);
});

test("logs checkout keeps six dated lines whole; the error slice isolates the single 503", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openWarRoom(page);
  await probe(page, "logs checkout", "0:30");
  const lines = page.getByRole("list", { name: "logs checkout lines" }).getByRole("listitem");
  await expect(lines).toHaveText([
    "13:59:41Z INFO edge GET /assets/basket.css 304 cache=hit rt_ms=2",
    "13:59:43Z INFO batch inventory.cursor saved shard=east-02 duration_ms=11",
    "13:59:45Z INFO pay auth.read status=200 trace_id=441da7966fa7442db9aa2be03d72133a",
    "13:59:50Z WARN checkout POST /orders 503 reason=upstream_deadline trace_id=142fe191dcfc42cda32fb25145d6ecfa",
    "13:59:54Z INFO edge GET /ready 200 rt_ms=1 peer=checkout",
    "13:59:57Z INFO collector export=ok spans=128 dropped=0",
  ]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await typeCommand(page, "logs checkout errors");
  await expectClock(page, "1:00");
  await expect(page.getByRole("list", { name: "logs checkout errors lines" }).getByRole("listitem")).toHaveText([
    "13:59:50Z WARN checkout POST /orders 503 reason=upstream_deadline trace_id=142fe191dcfc42cda32fb25145d6ecfa",
  ]);
});
