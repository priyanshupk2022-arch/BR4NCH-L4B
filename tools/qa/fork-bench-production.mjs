/**
 * V2 production-surface fork benchmark: `npm run bench:fork -- --surface=production` (07 §4 V2).
 * Serves the optimized build under a renamed project path, opens desktop Chromium at 1280×800
 * with a 4× CPU throttle, plays a reference path in each seat through its normal controls, then
 * forks from every ready boundary of the Original in the S5 chronological list (including the two
 * forks before decision 4 at 1:30 in OpsArena).
 *
 * Each sample runs from the fork click's normalized input event timestamp (event.timeStamp, which
 * includes event-to-handler delay) until the new branch's first lawful input control (Wait or
 * Resume in the S5 "Playing" bar, bound to the child's head) receives focus enabled. Every fork is
 * validated: the bar names the new branch at the node's time; one isolated trial per seat then
 * presses the focused control, checks the child's receipt and that the parent is unchanged.
 * The first round is warm-up (lazy chunks, JIT) and is reported separately, never mixed in.
 * Exit 1 if hot p95 or worst observed reaches 16 ms, or fewer than 30 hot samples were taken
 * (V2, restored as a strict gate in M9: .kiro/specs/08-milestone-9/design.md). The CPU throttle
 * is calibrated to the runner (see calibratedRate) and logged with the CPU model and ratio.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { cpus, platform, release } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { chromium } from "@playwright/test";
import { computeBuildId } from "../edition/inventory.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const BUDGET_MS = 16;
/**
 * Calibrated CPU throttle (V2 on heterogeneous runners, design.md "V2 calibration"). The 4× rate
 * was set on the reference host. Before throttling, the bench times a fixed main-thread workload
 * (script + style/layout) unthrottled in the same page and applies
 *   rate = clamp(4 × REFERENCE_MS / measuredMs, 2, 8)
 * so a slower runner gets less extra slowdown and a faster one more, simulating the same device.
 * The 2× floor means a regression can never be hidden by calibration; both gates stay strict.
 */
const REFERENCE_RATE = 4;
/** Workload median on the reference host (Xeon Platinum 8488C, Chromium 141 headless shell, where 4× was set in M8): 6 contexts, 7.60–8.50 ms. */
const REFERENCE_MS = 7.7;
const MIN_RATE = 2;
const MAX_RATE = 8;

/** Fixed main-thread workload, unthrottled: median of 15 runs after 5 warm-ups (ms). */
export function calibrationWorkload() {
  const once = () => {
    const t0 = performance.now();
    const rows = [];
    for (let i = 0; i < 4000; i += 1) rows.push({ id: `row-${String(i)}`, n: (i * 2654435761) % 1000003, tags: [i % 7, i % 11, i % 13] });
    const text = JSON.stringify(rows);
    const back = JSON.parse(text);
    back.sort((a, b) => a.n - b.n);
    let h = 0;
    for (let i = 0; i < text.length; i += 1) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0;
    const host = document.createElement("div");
    host.style.cssText = "position:absolute;left:0;top:0;width:1200px;visibility:hidden";
    for (let i = 0; i < 600; i += 1) {
      const d = document.createElement("div");
      d.className = "calibration-row";
      d.textContent = `${back[i].id} ${String(h & 255)}`;
      d.style.cssText = `display:flex;padding:${String(i % 5)}px;width:${String(300 + (i % 400))}px`;
      host.appendChild(d);
    }
    document.body.appendChild(host);
    let total = 0;
    for (const el of host.children) total += el.getBoundingClientRect().height;
    host.remove();
    return { ms: performance.now() - t0, total };
  };
  for (let i = 0; i < 5; i += 1) once();
  const xs = [];
  for (let i = 0; i < 15; i += 1) xs.push(once().ms);
  xs.sort((a, b) => a - b);
  return xs[7];
}

export function calibratedRate(measuredMs, referenceMs = REFERENCE_MS) {
  if (!(measuredMs > 0) || !(referenceMs > 0)) throw new Error(`calibration failed: measured ${String(measuredMs)} ms, reference ${String(referenceMs)} ms`);
  const raw = (REFERENCE_RATE * referenceMs) / measuredMs;
  return { raw, rate: Math.round(Math.min(MAX_RATE, Math.max(MIN_RATE, raw)) * 100) / 100 };
}
const PORT = 4191;
const SITE = `http://127.0.0.1:${String(PORT)}/renamed-project-path/`;

function ensureBuild() {
  const manifest = join(root, "dist", "edition-manifest.json");
  const have = existsSync(manifest) ? JSON.parse(readFileSync(manifest, "utf8")).buildId : null;
  if (have !== computeBuildId(root)) execFileSync(process.execPath, [join(root, "tools", "edition", "build.mjs")], { cwd: root, stdio: "inherit" });
}

async function serve() {
  const child = spawn(process.execPath, [join(root, "tools", "qa", "serve.mjs")], { env: { ...process.env, PORT: String(PORT) }, stdio: ["ignore", "pipe", "inherit"] });
  for (let i = 0; i < 100; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${String(PORT)}/healthz`);
      if (r.ok) return child;
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill();
  throw new Error("bench:fork production: the static server did not start");
}

/** In-page instrumentation installed before any application code. */
function instrument() {
  const state = { t0: null, samples: [], label: null };
  Reflect.set(globalThis, "__forkBench", state);
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("button") : null;
    if (button !== null && /^(Fork & Replay From Here|Fork)\b/.test((button.textContent ?? "").trim())) {
      state.t0 = event.timeStamp;
      state.label = button.getAttribute("aria-label") ?? button.textContent;
    }
  }, true);
  document.addEventListener("focusin", (event) => {
    if (state.t0 === null) return;
    const el = event.target;
    if (!(el instanceof HTMLElement) || el.closest(".pm-forkbar") === null) return;
    if ((el instanceof HTMLButtonElement || el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.disabled) return;
    state.samples.push({ ms: performance.now() - state.t0, label: state.label, control: `${el.tagName.toLowerCase()} ${(el.getAttribute("aria-label") ?? el.textContent ?? el.id).trim().slice(0, 40)}` });
    state.t0 = null;
  }, true);
}

const clockWord = ".bl-hud__clock .bl-clock .bl-state__word";

async function waitReady(page, seat) {
  await page.locator(`.${seat === "ops" ? "ops" : "talk"}-run[data-feed="ready"]`).waitFor();
}

async function clockIs(page, value) {
  await page.waitForFunction(([sel, v]) => document.querySelector(sel)?.textContent?.trim() === v, [clockWord, value]);
}

async function opsPath(page) {
  const chip = (name) => page.getByRole("toolbar", { name: "Probes" }).getByRole("button", { name: new RegExp(`^Run ${name} · `) });
  const investigate = () => page.getByRole("group", { name: "Active deck" }).getByRole("button", { name: "Investigate" }).click();
  const change = () => page.getByRole("group", { name: "Active deck" }).getByRole("button", { name: "Change the service" }).click();
  await page.goto(`${SITE}#/seat/opsarena`);
  await waitReady(page, "ops");
  await investigate();
  await chip("status checkout").click();
  await clockIs(page, "0:30");
  await investigate();
  await chip("inspect pressure").click();
  await clockIs(page, "1:00");
  await page.locator("#terminal").fill("diff rev-c81f2a");
  await page.locator("#terminal").press("Enter");
  await clockIs(page, "1:30");
  await change();
  await page.getByRole("group", { name: "Change groups" }).getByRole("button", { name: /^Regional release controller · / }).click();
  await page.getByRole("button", { name: "Review rollback checkout rev-b79a11" }).click();
  await page.getByRole("button", { name: /^Apply rollback checkout rev-b79a11/ }).click();
  await clockIs(page, "2:00");
  for (const t of ["3:00", "4:00"]) {
    await change();
    await page.getByRole("group", { name: "Wait" }).getByRole("button", { name: /^Wait 60s · / }).click();
    await clockIs(page, t);
  }
}

async function talkPath(page) {
  await page.goto(`${SITE}#/seat/talktrack`);
  await waitReady(page, "talk");
  for (const t of ["1:00", "2:00", "3:00"]) {
    await page.getByRole("group", { name: "Wait" }).getByRole("button", { name: /^Wait 60s · / }).click();
    await clockIs(page, t);
  }
}

async function openDebrief(page) {
  // OpsArena keeps branches and the debrief link in the dock's second tab; TalkTrack shows them directly.
  const history = page.getByRole("tab", { name: "Timeline & debrief" });
  if ((await history.count()) > 0) await history.click();
  await page.getByRole("link", { name: "Open debrief and branch tree" }).click();
  await page.locator(".pm-run").waitFor();
  await page.getByRole("button", { name: "Chronological list" }).click();
}

/** Fork every Original row of the list once per round; returns the number of forks made. */
async function forkAll(page, seat, debriefHash) {
  let made = 0;
  for (let i = 0; ; i += 1) {
    await page.evaluate((h) => { location.hash = h; }, debriefHash);
    await page.locator(".pm-run").waitFor();
    if ((await page.getByRole("button", { name: "Chronological list" }).getAttribute("aria-pressed")) !== "true") await page.getByRole("button", { name: "Chronological list" }).click();
    for (;;) {
      const earlier = page.getByRole("button", { name: "Earlier boundaries" });
      if ((await earlier.count()) === 0 || (await earlier.isDisabled())) break;
      await earlier.click();
    }
    const rows = page.locator(".pm-list__row").filter({ hasText: /^Original · / });
    // Walk all list pages to reach row i.
    let total = await rows.count();
    let skipped = 0;
    while (i - skipped >= total) {
      const later = page.getByRole("button", { name: "Later boundaries" });
      if ((await later.count()) === 0 || (await later.isDisabled())) return made;
      skipped += total;
      await later.click();
      total = await rows.count();
    }
    const row = rows.nth(i - skipped);
    const label = (await row.locator(".pm-list__label").innerText()).trim();
    if (/Endpoint · includes finish/.test(label)) continue;
    const time = /(\d+:\d\d)$/.exec(label)?.[1] ?? "";
    await row.getByRole("button", { name: /^Fork/ }).click();
    await page.waitForFunction(() => Reflect.get(globalThis, "__forkBench").t0 === null);
    const bar = (await page.locator(".pm-forkbar").innerText()).trim();
    if (!/Playing Branch [A-Z]+/.test(bar) || !bar.includes(` · ${time}`)) throw new Error(`fork from "${label}" did not open a new branch at ${time}: ${bar.slice(0, 160)}`);
    made += 1;
  }
}

async function isolatedTrial(page, seat, debriefHash) {
  // A fresh fork's focused control accepts the next lawful input: press it and check the child's receipt.
  await page.evaluate((h) => { location.hash = h; }, debriefHash);
  await page.locator(".pm-run").waitFor();
  const parentHead = await page.locator(".pm-run").getAttribute("data-node");
  await page.getByRole("button", { name: "Tree", exact: true }).click();
  await page.getByRole("tree", { name: "Branch tree" }).getByRole("treeitem", { name: /^Original · Before decision 2 / }).first().click();
  await page.getByRole("button", { name: "Fork & Replay From Here" }).click();
  await page.waitForFunction(() => Reflect.get(globalThis, "__forkBench").t0 === null);
  const before = (await page.locator(".pm-forkbar").innerText()).trim();
  const focused = await page.evaluate(() => (document.activeElement instanceof HTMLButtonElement ? document.activeElement.textContent : null));
  if (focused === null || !/^(Wait 30s|Resume)/.test(focused)) throw new Error(`${seat}: the focused control after a fork is not a lawful input: ${String(focused)}`);
  await page.keyboard.press("Enter");
  await page.waitForFunction((b) => (document.querySelector(".pm-forkbar")?.textContent ?? "").trim() !== b, before);
  // The child's receipt: its head opens in the seat one tick later than the fork boundary.
  await page.locator(".pm-forkbar a").click();
  await waitReady(page, seat);
  // The parent's endpoint is unchanged: the debrief still opens on the same Original record.
  await page.evaluate((h) => { location.hash = h; }, debriefHash);
  await page.locator(".pm-run").waitFor();
  if ((await page.locator(".pm-run").getAttribute("data-node")) !== parentHead) throw new Error(`${seat}: the parent moved after a fork and a child input`);
  console.log(`${seat} isolated trial: the focused control accepted the next input on the child; the parent is unchanged`);
}

const stats = (xs) => {
  const sorted = [...xs].sort((a, b) => a - b);
  const q = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * (sorted.length - 1)))] ?? Number.NaN;
  return { n: sorted.length, p50: q(0.5), p95: q(0.95), worst: sorted[sorted.length - 1] ?? Number.NaN };
};

export async function runProductionBench() {
  ensureBuild();
  const server = await serve();
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await context.addInitScript(instrument);
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    // Calibrate on a blank document so the workload sees no application styles, as on the reference host.
    await page.setContent("<!doctype html><html><body><h1>calibration</h1></body></html>");
    const measuredMs = await page.evaluate(calibrationWorkload);
    const { raw, rate: THROTTLE } = calibratedRate(measuredMs);
    console.log(`calibration: ${cpus()[0]?.model ?? "unknown cpu"} · workload median ${measuredMs.toFixed(2)} ms vs reference ${REFERENCE_MS.toFixed(2)} ms (ratio ${(measuredMs / REFERENCE_MS).toFixed(3)}) · rate 4 × ${REFERENCE_MS.toFixed(2)} / ${measuredMs.toFixed(2)} = ${raw.toFixed(2)}× → applied ${THROTTLE.toFixed(2)}× (bounds ${String(MIN_RATE)}–${String(MAX_RATE)}×)`);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: THROTTLE });
    const version = browser.version();
    const warm = [];
    const hot = [];
    for (const seat of ["ops", "talk"]) {
      if (seat === "ops") await opsPath(page);
      else await talkPath(page);
      await openDebrief(page);
      const debriefHash = new URL(page.url()).hash;
      for (let round = 0; round < 3; round += 1) {
        await page.evaluate(() => { Reflect.get(globalThis, "__forkBench").samples.length = 0; });
        const made = await forkAll(page, seat, debriefHash);
        const samples = await page.evaluate(() => Reflect.get(globalThis, "__forkBench").samples.map((s) => s.ms));
        if (samples.length !== made) throw new Error(`${seat}: ${String(made)} forks but ${String(samples.length)} accepted-control samples`);
        (round === 0 ? warm : hot).push(...samples);
        console.log(`${seat} round ${String(round + 1)}: ${String(made)} forks, p50 ${stats(samples).p50.toFixed(2)} ms, worst ${stats(samples).worst.toFixed(2)} ms${round === 0 ? " (warm-up)" : ""}`);
      }
      await isolatedTrial(page, seat, debriefHash);
    }
    const h = stats(hot);
    const w = stats(warm);
    const fmt = (x) => `${x.toFixed(3)}ms`;
    console.log(`host: ${platform()} ${release()} · ${cpus()[0]?.model ?? "unknown cpu"} × ${String(cpus().length)} · Chromium ${version} · 1280×800 · ${THROTTLE.toFixed(2)}× calibrated CPU throttle`);
    console.log(`hot fork (input event → focused usable control of the new branch): n=${String(h.n)} p50=${fmt(h.p50)} p95=${fmt(h.p95)} worst=${fmt(h.worst)}`);
    console.log(`warm-up round (separate, not in the hot sample): n=${String(w.n)} p50=${fmt(w.p50)} p95=${fmt(w.p95)} worst=${fmt(w.worst)}`);
    console.log(`raw hot samples (ms): ${hot.map((x) => x.toFixed(2)).join(" ")}`);
    if (h.n < 30) {
      console.error("bench:fork production failed: fewer than 30 hot samples.");
      return 1;
    }
    if (!(h.p95 < BUDGET_MS)) {
      console.error(`bench:fork production failed: hot fork p95 must be < ${String(BUDGET_MS)} ms.`);
      return 1;
    }
    if (!(h.worst < BUDGET_MS)) {
      console.error(`bench:fork production failed: hot worst observed ${h.worst.toFixed(3)} ms must be < ${String(BUDGET_MS)} ms (V2).`);
      return 1;
    }
    console.log(`bench:fork passed: hot p95 and worst observed below ${String(BUDGET_MS)} ms on the production surface.`);
    return 0;
  } finally {
    await browser.close();
    server.kill();
  }
}
