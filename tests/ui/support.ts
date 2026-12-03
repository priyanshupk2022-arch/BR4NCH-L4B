/**
 * Shared helpers for the M4 browser suite: addresses, viewports, console watch, overflow,
 * rendered fonts through the Chromium DevTools protocol, and the in-page contrast audit.
 */
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { FIXTURES } from "../../fixtures/ui/index.ts";
import type { Fixture } from "../../fixtures/ui/index.ts";
import { routeFor } from "../../tools/qa/browser/shell-fixtures.ts";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const SITE = "/renamed-project-path/";
export const SHELL = "/renamed-qa-shell/";
/** Screenshots for founder review; outside every Playwright outputDir so later runs keep them. */
export const CAPTURES = join(ROOT, "visual-captures");
mkdirSync(CAPTURES, { recursive: true });

export { FIXTURES };
export type { Fixture };

export interface Viewport {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  /** 200 % browser zoom on a 1280×800 window gives a 640×400 CSS viewport at device scale 2. */
  readonly scale: number;
}

export const VIEWPORTS: readonly Viewport[] = [
  { name: "1440x900", width: 1440, height: 900, scale: 1 },
  { name: "1280x800", width: 1280, height: 800, scale: 1 },
  { name: "1024x768", width: 1024, height: 768, scale: 1 },
  { name: "390x844", width: 390, height: 844, scale: 1 },
  { name: "360x740", width: 360, height: 740, scale: 1 },
  { name: "1280x800-zoom200", width: 640, height: 400, scale: 2 },
];

export const WALKTHROUGH = FIXTURES.filter((f) => !f.stress);

export function fixture(id: string): Fixture {
  const f = FIXTURES.find((x) => x.id === id);
  if (f === undefined) throw new Error(`No fixture ${id}`);
  return f;
}

export function shellUrl(f: Fixture): string {
  return `${SHELL}${routeFor(f)}`;
}

/** Collect console errors, warnings and page errors. */
export function watch(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  return problems;
}

/** Load a fixture in a fresh document so no local screen state carries over. */
export async function open(page: Page, f: Fixture): Promise<void> {
  await page.goto("about:blank");
  await page.goto(shellUrl(f));
  await expect(page.locator("h1")).toHaveCount(1);
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

/** Swap the projection in place through the QA hook, without moving focus. */
export async function select(page: Page, id: string): Promise<void> {
  await page.evaluate((fixtureId) => {
    const hook = window.__branchlabQa;
    if (hook === undefined) throw new Error("QA hook missing");
    hook.select(fixtureId);
  }, id);
  await expect.poll(() => page.evaluate(() => window.__branchlabQa?.current() ?? "")).toBe(id);
}

/** Expand every disclosure in the main region, the widest state of each screen. */
/** Open every disclosure and reveal every tab panel, so audits cover all secondary content. */
export async function openAllDetails(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const d of document.querySelectorAll("main details")) if (d instanceof HTMLDetailsElement) d.open = true;
    for (const t of document.querySelectorAll("main [role=tabpanel][hidden]")) if (t instanceof HTMLElement) t.hidden = false;
  });
}

export async function expectNoOverflow(page: Page, label: string): Promise<void> {
  const [scroll, client] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(scroll, `${label}: scrollWidth ${String(scroll)} > clientWidth ${String(client)}`).toBeLessThanOrEqual(client);
}

/** Chromium's platform names for the two self-hosted faces. */
const FACE_NAMES: Readonly<Record<string, RegExp>> = { "Source Sans 3": /^Source ?Sans ?3/i, "IBM Plex Mono": /^IBM ?Plex ?Mono/i };

/**
 * The self-hosted faces Chromium actually used for the text directly inside `selector`, named
 * by family. A system or fallback face is reported by its own platform name.
 */
export async function renderedFonts(page: Page, selector: string): Promise<string[]> {
  const fonts = await platformFonts(page, selector);
  return fonts.map((f) => {
    const family = Object.entries(FACE_NAMES).find(([, pattern]) => pattern.test(f.familyName) || pattern.test(f.postScriptName))?.[0];
    return family !== undefined && f.isCustomFont ? family : `${f.familyName} (${f.isCustomFont ? "custom" : "system"})`;
  });
}

async function platformFonts(page: Page, selector: string): Promise<{ familyName: string; postScriptName: string; isCustomFont: boolean }[]> {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
    if (nodeId === 0) throw new Error(`No node for ${selector}`);
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
    return fonts.map((f) => ({ familyName: f.familyName, postScriptName: f.postScriptName ?? "", isCustomFont: f.isCustomFont }));
  } finally {
    await cdp.detach();
  }
}

export interface ContrastFailure {
  readonly kind: "text" | "control" | "mark" | "focus";
  readonly what: string;
  readonly ratio: number;
  readonly fg: string;
  readonly bg: string;
}

/**
 * Walk the rendered page and compute WCAG ratios from computed styles with alpha compositing
 * over every ancestor background. Text needs 7:1; control boundaries, focus rings and state
 * marks need 3:1. Runs inside the page, so it is self-contained.
 */
export async function auditContrast(page: Page, scope = "body"): Promise<ContrastFailure[]> {
  return page.evaluate((scopeSelector) => {
    type Rgba = [number, number, number, number];
    const parse = (value: string): Rgba | null => {
      const m = /rgba?\(([^)]+)\)/.exec(value);
      if (m === null || m[1] === undefined) return null;
      const parts = m[1].split(/[\s,/]+/).filter((p) => p !== "").map(Number);
      return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1];
    };
    const over = (top: Rgba, under: Rgba): Rgba => [
      top[0] * top[3] + under[0] * (1 - top[3]),
      top[1] * top[3] + under[1] * (1 - top[3]),
      top[2] * top[3] + under[2] * (1 - top[3]),
      1,
    ];
    const ch = (c: number) => {
      const s = c / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    const lum = (c: Rgba) => 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2]);
    const ratio = (a: Rgba, b: Rgba) => {
      const la = lum(a);
      const lb = lum(b);
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    };
    const bgBehind = (el: Element | null): Rgba => {
      const chain: Element[] = [];
      for (let e = el; e !== null; e = e.parentElement) chain.push(e);
      let base: Rgba = [255, 255, 255, 1];
      for (let i = chain.length - 1; i >= 0; i -= 1) {
        const node = chain[i];
        if (node === undefined) continue;
        const c = parse(getComputedStyle(node).backgroundColor);
        if (c !== null && c[3] > 0) base = over(c, base);
      }
      return base;
    };
    const fmt = (c: Rgba) => `rgb(${c.slice(0, 3).map((v) => Math.round(v)).join(",")})`;
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return false;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.opacity === "0") return false;
      return el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    };
    const failures: { kind: "text" | "control" | "mark" | "focus"; what: string; ratio: number; fg: string; bg: string }[] = [];
    const scopeEl = document.querySelector(scopeSelector) ?? document.body;
    const seen = new Set<Element>();
    const walker = document.createTreeWalker(scopeEl, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n !== null; n = walker.nextNode()) {
      if ((n.textContent ?? "").trim() === "") continue;
      const el = n.parentElement;
      if (el === null || seen.has(el) || el.closest("option, script, style, [aria-hidden='true']") !== null) continue;
      seen.add(el);
      if (!visible(el)) continue;
      const style = getComputedStyle(el);
      const fg = parse(el instanceof SVGElement ? style.fill : style.color);
      if (fg === null) continue;
      const bg = bgBehind(el);
      const value = ratio(over(fg, bg), bg);
      if (value < 7) failures.push({ kind: "text", what: `${el.tagName.toLowerCase()}.${el.className.toString()} “${(n.textContent ?? "").trim().slice(0, 40)}”`, ratio: value, fg: fmt(fg), bg: fmt(bg) });
    }
    for (const el of scopeEl.querySelectorAll("input:not([type=checkbox]):not([type=radio]), textarea, select")) {
      if (!visible(el)) continue;
      const style = getComputedStyle(el);
      const fg = parse(style.color);
      const bg = bgBehind(el);
      if (fg !== null && ratio(fg, bg) < 7) failures.push({ kind: "text", what: `${el.tagName.toLowerCase()} value`, ratio: ratio(fg, bg), fg: fmt(fg), bg: fmt(bg) });
    }
    for (const el of scopeEl.querySelectorAll("button, input:not([type=checkbox]):not([type=radio]), select, textarea")) {
      if (!visible(el)) continue;
      const style = getComputedStyle(el);
      const outside = bgBehind(el.parentElement);
      const border = parse(style.borderTopColor);
      const width = Number.parseFloat(style.borderTopWidth);
      const fill = parse(style.backgroundColor);
      let value: number | null = null;
      let fg: Rgba | null = null;
      if (border !== null && border[3] > 0 && width > 0) {
        fg = over(border, outside);
        value = ratio(fg, outside);
      }
      if (fill !== null && fill[3] > 0) {
        const filled = over(fill, outside);
        const fillRatio = ratio(filled, outside);
        if (value === null || fillRatio > value) {
          value = fillRatio;
          fg = filled;
        }
      }
      if (value !== null && fg !== null && value < 3) failures.push({ kind: "control", what: `${el.tagName.toLowerCase()} “${(el.textContent ?? "").trim().slice(0, 40)}”`, ratio: value, fg: fmt(fg), bg: fmt(outside) });
    }
    for (const el of scopeEl.querySelectorAll(".bl-state__mark, .bl-mark")) {
      if (!visible(el)) continue;
      const fg = parse(getComputedStyle(el).color);
      const bg = bgBehind(el);
      if (fg !== null && ratio(fg, bg) < 3) failures.push({ kind: "mark", what: el.className.toString(), ratio: ratio(fg, bg), fg: fmt(fg), bg: fmt(bg) });
    }
    return failures;
  }, scope);
}

/** Every focusable control shows a ≥3px ring at ≥3:1 against its surroundings when focused by keyboard. */
export async function auditFocusRings(page: Page): Promise<ContrastFailure[]> {
  const failures: ContrastFailure[] = [];
  const focusable = page.locator("main :is(a[href], button, input, select, textarea, summary, [tabindex='0']):not(:disabled)");
  const count = await focusable.count();
  for (let i = 0; i < Math.min(count, 60); i += 1) {
    const handle = focusable.nth(i);
    if (!(await handle.isVisible())) continue;
    await handle.focus();
    const result = await handle.evaluate((el) => {
      const style = getComputedStyle(el);
      const parse = (value: string) => {
        const m = /rgba?\(([^)]+)\)/.exec(value);
        if (m === null || m[1] === undefined) return null;
        const p = m[1].split(/[\s,/]+/).filter((x) => x !== "").map(Number);
        return [p[0] ?? 0, p[1] ?? 0, p[2] ?? 0] as const;
      };
      const ch = (c: number) => {
        const s = c / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      const lum = (c: readonly [number, number, number]) => 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2]);
      let bg: readonly [number, number, number] = [255, 255, 255];
      for (let e: Element | null = el.parentElement; e !== null; e = e.parentElement) {
        const c = parse(getComputedStyle(e).backgroundColor);
        const alpha = /rgba\([^)]*,\s*0\)/.test(getComputedStyle(e).backgroundColor);
        if (c !== null && !alpha) {
          bg = c;
          break;
        }
      }
      const ring = parse(style.outlineColor);
      const width = Number.parseFloat(style.outlineWidth);
      const value = ring === null ? 0 : (Math.max(lum(ring), lum(bg)) + 0.05) / (Math.min(lum(ring), lum(bg)) + 0.05);
      return { style: style.outlineStyle, width, value, fg: style.outlineColor, bg: `rgb(${bg.join(",")})`, what: `${el.tagName.toLowerCase()} “${(el.textContent ?? "").trim().slice(0, 30)}”` };
    });
    if (result.style === "none" || result.width < 3 || result.value < 3) failures.push({ kind: "focus", what: `${result.what} outline ${result.style} ${String(result.width)}px`, ratio: result.value, fg: result.fg, bg: result.bg });
  }
  return failures;
}
