/**
 * `npm run test:maker` (Node half) · the replaceable generation port and the direct Gemini adapter
 * (03 §7, 07 V8, AC-37/38/41). A capped stand-in provider swaps in through the same
 * `generateDraft(topic, schemaRevision, model, signal)` port and its replies go through the same
 * admission gate as build and import. The direct adapter sends exactly one HTTPS request with the
 * key only in `x-goog-api-key`, rejects redirects, omits cookies and referrer, never retries.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { GEMINI_ORIGIN, SCHEMA_REVISION, createGeminiAdapter, generationPrompt, replyProblem } from "../../packages/branchlab-core/src/adapters/index.ts";
import type { DraftReply, GenerationPort } from "../../packages/branchlab-core/src/adapters/index.ts";
import { admitWithRows } from "../../packages/branchlab-core/src/browser/workers/admission.ts";
import type { AdmissionMessage } from "../../packages/branchlab-core/src/browser/workers/admission.ts";
import { compileBytes } from "../../packages/branchlab-core/src/content/index.ts";

const root = join(import.meta.dirname, "..", "..");
const VALID = new Uint8Array(readFileSync(join(root, "fixtures", "contributor", "partner-containment.scenario.json")));
const KEY = "MARKER-KEY-4f1c9e2d7a";
const TOPIC = "MARKER-TOPIC a fictional ferry desk drops confirmations";

/** Capped stand-in provider: a fixed allowance, then 429-equivalent exhaustion. */
function cappedProvider(replies: readonly Uint8Array[], cap: number): GenerationPort & { calls: number } {
  let calls = 0;
  return {
    destination: { provider: "Capped test provider", origin: "https://capped.test", models: ["capped-1"], allowance: `${String(cap)} drafts` },
    ready: () => true,
    get calls() {
      return calls;
    },
    async generateDraft(_topic: string, schemaRevision: string, model: string, signal: AbortSignal): Promise<DraftReply> {
      expect(schemaRevision).toBe(SCHEMA_REVISION);
      expect(model).toBe("capped-1");
      if (signal.aborted) return { kind: "cancelled" };
      calls += 1;
      if (calls > cap) return { kind: "allowance", message: "capped" };
      const r = replies[(calls - 1) % replies.length];
      return r === undefined ? { kind: "rejected-output", message: "none" } : { kind: "candidate", bytes: r };
    },
  };
}

async function gate(bytes: Uint8Array): Promise<{ rows: number[]; done: AdmissionMessage }> {
  const rows: number[] = [];
  const done = await admitWithRows(1, bytes, (m) => {
    if (m.kind === "row") rows.push(m.row);
  });
  return { rows, done };
}

describe("capped stand-in through the same port and gate", () => {
  test("valid, invalid and exhausted replies; the gate is unchanged by the adapter", async () => {
    const invalid = new TextEncoder().encode(new TextDecoder().decode(VALID).replace('"formatVersion": 1', '"formatVersion": 1, "script": "alert(1)"'));
    const port = cappedProvider([VALID, invalid], 2);
    const signal = new AbortController().signal;
    const first = await port.generateDraft(TOPIC, SCHEMA_REVISION, "capped-1", signal);
    expect(first.kind).toBe("candidate");
    if (first.kind !== "candidate") return;
    const ok = await gate(first.bytes);
    expect(ok.done.kind === "done" && ok.done.result.status).toBe("admitted");
    expect(ok.rows[0]).toBe(1);
    expect(new Set(ok.rows)).toEqual(new Set([1, 2, 3, 4]));
    const compiled = compileBytes(VALID);
    expect(compiled.ok && ok.done.kind === "done" && ok.done.result.status === "admitted" && ok.done.result.contentHash === compiled.compiled.contentHash).toBe(true);
    const second = await port.generateDraft(TOPIC, SCHEMA_REVISION, "capped-1", signal);
    if (second.kind !== "candidate") throw new Error(second.kind);
    const bad = await gate(second.bytes);
    expect(bad.done.kind === "done" && bad.done.result.status).toBe("rejected");
    expect(bad.done.kind === "done" && bad.done.result.status === "rejected" && bad.done.result.row).toBe(1);
    const third = await port.generateDraft(TOPIC, SCHEMA_REVISION, "capped-1", signal);
    expect(third).toEqual({ kind: "allowance", message: "capped" });
    expect(replyProblem({ kind: "allowance", message: "capped" })).toMatch(/Allowance or rate limit reached/);
    expect(port.calls).toBe(3);
  });

  test("a candidate nested beyond depth 32 is rejected at the read row before any engine work", async () => {
    const broken = new TextEncoder().encode(`${'{"a":'.repeat(40)}1${"}".repeat(40)}`);
    const r = await gate(broken);
    expect(r.rows).toEqual([1]);
    expect(r.done.kind === "done" && r.done.result.status === "rejected" && r.done.result.row).toBe(1);
  });
});

describe("direct Gemini adapter", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function reply(text: string, status = 200): Response {
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status, headers: { "content-type": "application/json" } });
  }

  test("sends nothing without a held key; one request with the key only in x-goog-api-key", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const a = createGeminiAdapter({ fetchImpl: (url, init) => { calls.push({ url, init }); return Promise.resolve(reply(new TextDecoder().decode(VALID))); }, offline: () => false });
    expect(a.ready()).toBe(false);
    expect((await a.generateDraft(TOPIC, SCHEMA_REVISION, "gemini-2.5-flash", new AbortController().signal)).kind).toBe("credential");
    expect(calls).toHaveLength(0);
    a.holdKey(`  ${KEY}  `);
    const r = await a.generateDraft(TOPIC, SCHEMA_REVISION, "gemini-2.5-flash", new AbortController().signal);
    expect(r.kind).toBe("candidate");
    expect(calls).toHaveLength(1);
    const c = calls[0];
    if (c === undefined) return;
    expect(c.url).toBe(`${GEMINI_ORIGIN}/v1beta/models/gemini-2.5-flash:generateContent`);
    expect(c.url).not.toContain(KEY);
    expect(c.init).toMatchObject({ method: "POST", credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", cache: "no-store", mode: "cors" });
    expect((c.init.headers as Record<string, string>)["x-goog-api-key"]).toBe(KEY);
    const body = String(c.init.body);
    expect(body).not.toContain(KEY);
    expect(JSON.parse(body)).toEqual({ contents: [{ role: "user", parts: [{ text: generationPrompt(TOPIC, SCHEMA_REVISION) }] }], generationConfig: { responseMimeType: "application/json", maxOutputTokens: 32768, candidateCount: 1 } });
    a.clearKey();
    expect(a.ready()).toBe(false);
  });

  test("401/403, 429, 5xx, transport, offline, timeout, cancel and a key echo are typed, with no retry", async () => {
    const statuses: [number, DraftReply["kind"]][] = [[401, "credential"], [403, "credential"], [429, "allowance"], [500, "unreachable"], [400, "invalid-request"]];
    for (const [status, kind] of statuses) {
      const fetchImpl = vi.fn(() => Promise.resolve(new Response("{}", { status })));
      const a = createGeminiAdapter({ fetchImpl, offline: () => false });
      a.holdKey(KEY);
      expect((await a.generateDraft(TOPIC, SCHEMA_REVISION, "gemini-2.5-flash", new AbortController().signal)).kind).toBe(kind);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
    const transport = createGeminiAdapter({ fetchImpl: () => Promise.reject(new TypeError("Failed to fetch")), offline: () => false });
    transport.holdKey(KEY);
    expect(await transport.generateDraft(TOPIC, SCHEMA_REVISION, "gemini-2.5-flash", new AbortController().signal)).toEqual({ kind: "unreachable", offline: false, message: "transport" });
    expect(replyProblem({ kind: "unreachable", offline: false, message: "x" })).toBe("Provider unreachable or browser access blocked.");
    const offline = vi.fn(() => Promise.resolve(reply("{}")));
    const off = createGeminiAdapter({ fetchImpl: offline, offline: () => true });
    off.holdKey(KEY);
    expect((await off.generateDraft(TOPIC, SCHEMA_REVISION, "gemini-2.5-flash", new AbortController().signal)).kind).toBe("unreachable");
    expect(offline).not.toHaveBeenCalled();
    const echo = createGeminiAdapter({ fetchImpl: () => Promise.resolve(reply(`{"author":"${KEY}"}`)), offline: () => false });
    echo.holdKey(KEY);
    expect(await echo.generateDraft(TOPIC, SCHEMA_REVISION, "gemini-2.5-flash", new AbortController().signal)).toEqual({ kind: "rejected-output", message: "the reply contained the credential" });
    vi.useFakeTimers();
    const hang = createGeminiAdapter({ fetchImpl: (_u, init) => new Promise((_, reject) => init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")))), offline: () => false });
    hang.holdKey(KEY);
    const pending = hang.generateDraft(TOPIC, SCHEMA_REVISION, "gemini-2.5-flash", new AbortController().signal);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(await pending).toEqual({ kind: "timeout" });
    const user = new AbortController();
    const cancelled = hang.generateDraft(TOPIC, SCHEMA_REVISION, "gemini-2.5-flash", user.signal);
    user.abort();
    expect(await cancelled).toEqual({ kind: "cancelled" });
  });

  test("an unsupported model or a malformed key is refused before any request", async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(reply("{}")));
    const a = createGeminiAdapter({ fetchImpl, offline: () => false });
    expect(() => a.holdKey("two words")).toThrow(RangeError);
    a.holdKey(KEY);
    expect((await a.generateDraft(TOPIC, SCHEMA_REVISION, "../../evil", new AbortController().signal)).kind).toBe("invalid-request");
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
