/**
 * Direct BYOK adapter for the Gemini Developer API (03 §7 "Key boundary", 07 §4 V8). The key
 * lives only in this closure: `holdKey` captures it, `clearKey` drops it. It is sent only in the
 * `x-goog-api-key` header of one HTTPS `generateContent` request to the allowlisted origin, with
 * redirects rejected, no cookies, no referrer, no cache, no retries and no model discovery. A
 * reply that echoes the key is discarded. Nothing here logs, stores or serializes the key.
 */
import type { DraftReply, GenerationPort } from "./generate.ts";
import { MAX_CANDIDATE_BYTES, PROVIDER_TIMEOUT_MS, generationPrompt } from "./generate.ts";
import type { FetchLike } from "./http.ts";

export const GEMINI_ORIGIN = "https://generativelanguage.googleapis.com";
export const GEMINI_MODELS: readonly string[] = ["gemini-2.5-flash", "gemini-2.5-flash-lite"];
const MODEL = /^[a-z0-9][a-z0-9.-]{0,63}$/;
const MAX_REPLY_BYTES = 2 * 1024 * 1024;

export interface KeyHolder {
  holdKey(key: string): void;
  clearKey(): void;
  hasKey(): boolean;
}

export interface GeminiAdapter extends GenerationPort, KeyHolder {}

export interface GeminiOptions {
  readonly fetchImpl: FetchLike;
  /** `navigator.onLine === false` when known offline. */
  readonly offline: () => boolean;
  readonly timeoutMs?: number;
}

async function boundedJson(response: Response): Promise<unknown> {
  if (response.body === null) return null;
  const reader = response.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_REPLY_BYTES) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(out)) as unknown;
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) return null;
    throw error;
  }
}

function candidateText(body: unknown): string | null {
  if (typeof body !== "object" || body === null || !("candidates" in body) || !Array.isArray(body.candidates)) return null;
  const first: unknown = body.candidates[0];
  if (typeof first !== "object" || first === null || !("content" in first)) return null;
  const content: unknown = first.content;
  if (typeof content !== "object" || content === null || !("parts" in content) || !Array.isArray(content.parts)) return null;
  let text = "";
  for (const part of content.parts as unknown[]) {
    if (typeof part === "object" && part !== null && "text" in part && typeof part.text === "string") text += part.text;
  }
  return text;
}

export function createGeminiAdapter(options: GeminiOptions): GeminiAdapter {
  let key: string | null = null;
  const timeoutMs = options.timeoutMs ?? PROVIDER_TIMEOUT_MS;
  return {
    destination: { provider: "Google Gemini", origin: GEMINI_ORIGIN, models: GEMINI_MODELS, allowance: "Your own Gemini API project and its free-tier allowance" },
    holdKey(value: string) {
      const trimmed = value.trim();
      if (trimmed.length === 0 || trimmed.length > 256 || !/^[\x21-\x7e]+$/.test(trimmed)) throw new RangeError("the key must be one line of printable characters");
      key = trimmed;
    },
    clearKey() {
      key = null;
    },
    hasKey: () => key !== null,
    ready: () => key !== null,
    async generateDraft(topic: string, schemaRevision: string, model: string, signal: AbortSignal): Promise<DraftReply> {
      const held = key;
      if (held === null) return { kind: "credential", message: "no key held" };
      if (!MODEL.test(model) || !GEMINI_MODELS.includes(model)) return { kind: "invalid-request", message: `unsupported model ${model}` };
      if (options.offline()) return { kind: "unreachable", offline: true, message: "offline" };
      if (signal.aborted) return { kind: "cancelled" };
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);
      const cancel = () => controller.abort();
      signal.addEventListener("abort", cancel, { once: true });
      try {
        let response: Response;
        try {
          response = await options.fetchImpl(`${GEMINI_ORIGIN}/v1beta/models/${model}:generateContent`, {
            method: "POST",
            headers: { "content-type": "application/json", "x-goog-api-key": held },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: generationPrompt(topic, schemaRevision) }] }],
              generationConfig: { responseMimeType: "application/json", maxOutputTokens: 32768, candidateCount: 1 },
            }),
            signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", cache: "no-store", mode: "cors", keepalive: false,
          });
        } catch (error) {
          if (!(error instanceof Error)) throw error;
          if (signal.aborted) return { kind: "cancelled" };
          if (timedOut) return { kind: "timeout" };
          return { kind: "unreachable", offline: options.offline(), message: "transport" };
        }
        if (response.status === 401 || response.status === 403) return { kind: "credential", message: String(response.status) };
        if (response.status === 429) return { kind: "allowance", message: "429" };
        if (response.status === 400 || response.status === 404) return { kind: "invalid-request", message: String(response.status) };
        if (response.status !== 200) return { kind: "unreachable", offline: false, message: String(response.status) };
        let body: unknown;
        try {
          body = await boundedJson(response);
        } catch (error) {
          if (!(error instanceof Error)) throw error;
          if (signal.aborted) return { kind: "cancelled" };
          if (timedOut) return { kind: "timeout" };
          return { kind: "unreachable", offline: options.offline(), message: "transport" };
        }
        if (signal.aborted) return { kind: "cancelled" };
        const text = candidateText(body);
        if (text === null) return { kind: "rejected-output", message: "the reply carried no candidate text" };
        if (text.includes(held)) return { kind: "rejected-output", message: "the reply contained the credential" };
        const bytes = new TextEncoder().encode(text.trim());
        if (bytes.length === 0 || bytes.length > MAX_CANDIDATE_BYTES) return { kind: "rejected-output", message: `the scenario must be 1 to ${String(MAX_CANDIDATE_BYTES)} bytes` };
        return { kind: "candidate", bytes };
      } finally {
        clearTimeout(timer);
        signal.removeEventListener("abort", cancel);
      }
    },
  };
}
