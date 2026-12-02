/**
 * Accountless Edge gateway handlers (03 §5). Runtime-agnostic: each `index.ts` binds one handler
 * to `Deno.serve`, and the cloud test harness runs the same entry points under Deno. Each handler
 * validates its own method, origin, sizes, install secret and capability before calling one fixed
 * database routine as its execute-only login. Raw secrets, capabilities, IPs and bodies are
 * never logged or stored; only digests and purpose-separated HMAC tags reach the database.
 */
import type { Json } from "../../../packages/branchlab-core/src/contracts/canonical.ts";
import { CanonicalError, isJsonObject, jcsBytes, parseCanonicalJson, sha256, sha256Hex, toHex } from "../../../packages/branchlab-core/src/contracts/canonical.ts";
import { AttemptError, cohortId, decodeAttempt, verifyAttempt } from "../../../packages/branchlab-core/src/cloud/attempt.ts";
import type { CohortTuple, VerifierEdition } from "../../../packages/branchlab-core/src/cloud/attempt.ts";
import { isUtcDate } from "../../../packages/branchlab-core/src/cloud/daily.ts";
import { CAPABILITY_BYTES, INSTALL_HEADER, INSTALL_SECRET_BYTES, MAX_SHARE_EXPANDED, MAX_SHARE_STORED } from "../../../packages/branchlab-core/src/cloud/limits.ts";
import { decodeMoment } from "../../../packages/branchlab-core/src/local/return.ts";
import type { DecodedMoment } from "../../../packages/branchlab-core/src/local/return.ts";
import { PortableError } from "../../../packages/branchlab-core/src/local/portable.ts";
import { PgError, byteaOf, byteaParam } from "./pg.ts";
import type { PgConnection } from "./pg.ts";

export interface GatewayContext {
  /** Opens a connection as this function's execute-only login. */
  readonly connect: () => Promise<PgConnection>;
  /** Server-side HMAC material (deployment secret), at least 32 bytes. */
  readonly hmacKey: Uint8Array<ArrayBuffer>;
  /** Exact allowed browser origins for this deployment. */
  readonly origins: readonly string[];
  /** Name of a header the trusted ingress sets to the client address, or null when none is trusted. */
  readonly trustedAddressHeader: string | null;
  /** Server clock (ms since epoch). */
  readonly now: () => number;
}

export interface VerifyContext extends GatewayContext {
  readonly edition: VerifierEdition;
}

const MAX_BODY = MAX_SHARE_STORED + 16 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const B64URL = /^[A-Za-z0-9_-]+$/;
const enc = new TextEncoder();

class Refusal extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly retryAfter: number | null = null) {
    super(message);
    this.name = "Refusal";
  }
}

function fromB64url(value: string, bytes: number, what: string): Uint8Array<ArrayBuffer> {
  if (value.length !== Math.ceil((bytes * 4) / 3) || !B64URL.test(value)) throw new Refusal(400, "malformed", `${what} must be ${String(bytes)} bytes in base64url`);
  const raw = atob(value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (value.length % 4)) % 4));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  if (out.length !== bytes) throw new Refusal(400, "malformed", `${what} must be ${String(bytes)} bytes`);
  return out;
}

function fromB64(value: string): Uint8Array<ArrayBuffer> {
  const raw = atob(value);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

function hexBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

async function tag(key: Uint8Array<ArrayBuffer>, purpose: string, ...parts: (string | Uint8Array)[]): Promise<Uint8Array<ArrayBuffer>> {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const chunks = [enc.encode(`branchlab:${purpose}:v1`), ...parts.map((p) => (typeof p === "string" ? enc.encode(p) : p))];
  // Length-prefix each part so concatenations cannot collide.
  const total = chunks.reduce((n, c) => n + 4 + c.length, 0);
  const data = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    new DataView(data.buffer).setUint32(at, c.length);
    data.set(c, at + 4);
    at += 4 + c.length;
  }
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}

function cors(ctx: GatewayContext, origin: string | null): Headers {
  const h = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", vary: "Origin", "x-content-type-options": "nosniff" });
  if (origin !== null && ctx.origins.includes(origin)) {
    h.set("access-control-allow-origin", origin);
    h.set("access-control-allow-methods", "POST, OPTIONS");
    h.set("access-control-allow-headers", `content-type, ${INSTALL_HEADER}, apikey, authorization`);
    h.set("access-control-max-age", "600");
  }
  return h;
}

function json(ctx: GatewayContext, origin: string | null, status: number, body: Json, retryAfter: number | null = null): Response {
  const headers = cors(ctx, origin);
  if (retryAfter !== null) headers.set("retry-after", String(retryAfter));
  // Responses are not hashed, so plain JSON (medians may be midpoints such as 210000.5).
  return new Response(JSON.stringify(body), { status, headers });
}

/** Read at most `limit` bytes from the body stream, even without Content-Length. */
async function boundedBody(request: Request, limit: number): Promise<Uint8Array> {
  const declared = request.headers.get("content-length");
  if (declared !== null && (!/^[0-9]{1,9}$/.test(declared) || Number(declared) > limit)) throw new Refusal(413, "too-large", `the request body is limited to ${String(limit)} bytes`);
  if (request.body === null) return new Uint8Array(0);
  const reader = request.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new Refusal(413, "too-large", `the request body is limited to ${String(limit)} bytes`);
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

function parseBody(bytes: Uint8Array): Json {
  try {
    return parseCanonicalJson(bytes, { maxBytes: MAX_BODY, maxDepth: 24 });
  } catch (error) {
    if (error instanceof CanonicalError) throw new Refusal(400, "malformed", error.message);
    throw error;
  }
}

function field(value: Json, name: string): Json {
  if (!isJsonObject(value)) throw new Refusal(400, "malformed", "expected a JSON object");
  const v = value[name];
  if (v === undefined) throw new Refusal(400, "malformed", `missing ${name}`);
  return v;
}

function str(value: Json, name: string): string {
  const v = field(value, name);
  if (typeof v !== "string") throw new Refusal(400, "malformed", `${name} must be a string`);
  return v;
}

function onlyKeys(value: Json, keys: readonly string[]): void {
  if (!isJsonObject(value)) throw new Refusal(400, "malformed", "expected a JSON object");
  for (const k of Object.keys(value)) if (!keys.includes(k)) throw new Refusal(400, "malformed", `unknown field ${k}`);
}

interface Caller {
  readonly secret: Uint8Array<ArrayBuffer>;
  readonly guest: Uint8Array<ArrayBuffer>;
  readonly network: Uint8Array<ArrayBuffer> | null;
  readonly origin: string | null;
}

/** Rate subjects are shared across functions, so share and aggregate reads draw on one guest budget. */
async function caller(ctx: GatewayContext, request: Request): Promise<Caller> {
  const origin = request.headers.get("origin");
  if (origin !== null && !ctx.origins.includes(origin)) throw new Refusal(403, "origin", "this origin is not allowed");
  const raw = request.headers.get(INSTALL_HEADER);
  if (raw === null) throw new Refusal(401, "install", "missing installation secret");
  const secret = fromB64url(raw, INSTALL_SECRET_BYTES, "the installation secret");
  const guest = await tag(ctx.hmacKey, "guest-rate", secret);
  let network: Uint8Array<ArrayBuffer> | null = null;
  if (ctx.trustedAddressHeader !== null) {
    const address = (request.headers.get(ctx.trustedAddressHeader) ?? "").split(",")[0]?.trim() ?? "";
    const prefix = networkPrefix(address);
    if (prefix !== null) network = await tag(ctx.hmacKey, "network-rate", prefix, new Date(ctx.now()).toISOString().slice(0, 10));
  }
  return { secret, guest, network, origin };
}

/** IPv4 /24 or IPv6 /56 of a trusted ingress address; null when it cannot be parsed. */
export function networkPrefix(address: string): string | null {
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(address);
  if (v4 !== null) return `${v4[1] ?? ""}.${v4[2] ?? ""}.${v4[3] ?? ""}.0/24`;
  if (address.includes(":")) {
    const [head] = address.split("::");
    const groups = (head ?? "").split(":").filter((g) => g.length > 0);
    while (groups.length < 4) groups.push("0");
    const g = groups.slice(0, 4).map((x) => parseInt(x, 16));
    if (g.some((x) => !Number.isInteger(x) || x < 0 || x > 0xffff)) return null;
    return `${g.slice(0, 3).map((x) => x.toString(16)).join(":")}:${((g[3] ?? 0) & 0xff00).toString(16)}::/56`;
  }
  return null;
}

function refusalOf(error: unknown): Refusal {
  if (error instanceof Refusal) return error;
  if (error instanceof PgError) {
    if (error.code === "P0001") {
      switch (error.message) {
        case "limit": {
          const until = error.detail === null ? NaN : Date.parse(error.detail);
          const seconds = Number.isFinite(until) ? Math.max(60, Math.ceil((until - Date.now()) / 1000)) : 60;
          return new Refusal(429, "limit", "Limit reached", seconds);
        }
        case "capacity": return new Refusal(503, "capacity", "The service is at capacity");
        case "missing": return new Refusal(404, "missing", "Link missing or expired");
        case "parent-missing": return new Refusal(404, "parent-missing", error.detail ?? "The parent link is missing or expired");
        case "conflict": return new Refusal(409, "conflict", error.detail ?? "Conflicting reuse");
        case "duplicate": return new Refusal(409, "duplicate", error.detail ?? "Already submitted");
        case "malformed": return new Refusal(400, "malformed", error.detail ?? "Malformed request");
        default: return new Refusal(500, "unavailable", "Service unavailable");
      }
    }
    return new Refusal(503, "unavailable", "Service unavailable");
  }
  if (error instanceof AttemptError) return new Refusal(error.code === "too-large" ? 413 : 422, error.code, error.message);
  if (error instanceof PortableError) return new Refusal(error.code === "too-large" ? 413 : 400, "malformed", error.message);
  return new Refusal(503, "unavailable", "Service unavailable");
}

async function serve(ctx: GatewayContext, request: Request, work: (body: Json, who: Caller) => Promise<Json>, purpose: string): Promise<Response> {
  const origin = request.headers.get("origin");
  if (request.method === "OPTIONS") {
    if (origin === null || !ctx.origins.includes(origin)) return json(ctx, null, 403, { ok: false, error: { code: "origin", message: "this origin is not allowed" } });
    return new Response(null, { status: 204, headers: cors(ctx, origin) });
  }
  if (request.method !== "POST") return json(ctx, origin, 405, { ok: false, error: { code: "method", message: "POST only" } });
  if (new URL(request.url).search !== "") return json(ctx, origin, 400, { ok: false, error: { code: "malformed", message: "query strings are not accepted" } });
  try {
    const who = await caller(ctx, request);
    const body = parseBody(await boundedBody(request, MAX_BODY));
    const out = await work(body, who);
    return json(ctx, origin, 200, { ok: true, ...(isJsonObject(out) ? out : { value: out }) });
  } catch (error) {
    const r = refusalOf(error);
    // Only the error class is logged: never a body, header, capability or secret.
    if (r.status >= 500) console.error(`gateway ${purpose}: ${r.code} (${error instanceof Error ? error.name : "unknown"})`);
    return json(ctx, origin, r.status, { ok: false, error: { code: r.code, message: r.message } }, r.retryAfter);
  }
}

async function withDb<T>(ctx: GatewayContext, work: (db: PgConnection) => Promise<T>): Promise<T> {
  const db = await ctx.connect();
  try {
    return await work(db);
  } finally {
    db.close();
  }
}

function momentOf(value: Json): { readonly bytes: Uint8Array; readonly moment: DecodedMoment } {
  const bytes = jcsBytes(value);
  if (bytes.length > MAX_SHARE_STORED) throw new Refusal(413, "too-large", `a hosted share stores at most ${String(MAX_SHARE_STORED)} bytes; share the replay file instead`);
  const moment = decodeMoment(bytes);
  const expanded = moment.rows.reduce((n, r) => n + jcsBytes([r.index, r.issueTick, r.parentPrefix, r.verb, r.args]).length, 0);
  if (expanded > MAX_SHARE_EXPANDED) throw new Refusal(413, "too-large", `a hosted share expands to at most ${String(MAX_SHARE_EXPANDED)} bytes`);
  if (!UUID.test(moment.rootId)) throw new Refusal(400, "malformed", "the root ID must be a UUID");
  return { bytes, moment };
}

const capsuleJson = (m: DecodedMoment): string => new TextDecoder().decode(jcsBytes(m.capsule as unknown as Json));

// ---------------------------------------------------------------- share

export function handleShare(ctx: GatewayContext, request: Request): Promise<Response> {
  return serve(ctx, request, async (body, who) => {
    const op = str(body, "op");
    if (op === "read") {
      onlyKeys(body, ["op", "capability"]);
      const cap = fromB64url(str(body, "capability"), CAPABILITY_BYTES, "the read capability");
      return withDb(ctx, async (db) => {
        const r = await db.query("select kind, root_id, payload, capsule, created_at, expires_at, has_parent from branchlab_api.share_read($1, $2, $3)", [byteaParam(who.guest), who.network === null ? null : byteaParam(who.network), byteaParam(sha256(cap))]);
        const row = r.rows[0];
        if (row === undefined) throw new Refusal(404, "missing", "Link missing or expired");
        const payload = byteaOf(row[2] ?? null);
        return { kind: row[0] ?? "", moment: parseCanonicalJson(payload, { maxBytes: MAX_SHARE_STORED, maxDepth: 24 }), capsule: JSON.parse(row[3] ?? "null") as Json, createdAt: new Date(row[4] ?? "").toISOString(), expiresAt: new Date(row[5] ?? "").toISOString() };
      });
    }
    if (op === "publish" || op === "return") {
      onlyKeys(body, op === "publish" ? ["op", "publishId", "capability", "moment"] : ["op", "publishId", "capability", "parentCapability", "moment"]);
      const publishId = str(body, "publishId");
      if (!UUID.test(publishId)) throw new Refusal(400, "malformed", "publishId must be a lowercase UUID");
      const cap = fromB64url(str(body, "capability"), CAPABILITY_BYTES, "the read capability");
      const { bytes, moment } = momentOf(field(body, "moment"));
      if (moment.kind !== (op === "publish" ? "original" : "return")) throw new Refusal(400, "malformed", op === "publish" ? "publish an original moment" : "return a return moment");
      const owner = await tag(ctx.hmacKey, "owner", who.secret);
      return withDb(ctx, async (db) => {
        let parentHash: Uint8Array | null = null;
        if (op === "return") {
          const parentCap = fromB64url(str(body, "parentCapability"), CAPABILITY_BYTES, "the parent capability");
          parentHash = sha256(parentCap);
          const read = await db.query("select kind, root_id, payload from branchlab_api.share_read($1, $2, $3)", [byteaParam(who.guest), who.network === null ? null : byteaParam(who.network), byteaParam(parentHash)]).catch((error: unknown) => {
            if (error instanceof PgError && error.code === "P0001" && error.message === "missing") throw new Refusal(404, "parent-missing", "The parent link is missing or expired; return by file instead");
            throw error;
          });
          const row = read.rows[0];
          if (row === undefined) throw new Refusal(404, "parent-missing", "The parent link is missing or expired; return by file instead");
          const parent = decodeMoment(byteaOf(row[2] ?? null));
          verifyCommonPrefix(parent, moment);
        }
        const r = await db.query(
          "select share_id, expires_at, replayed from branchlab_api.share_create($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::jsonb)",
          [
            byteaParam(who.guest), who.network === null ? null : byteaParam(who.network), byteaParam(sha256(cap)), byteaParam(owner), publishId, moment.kind,
            parentHash === null ? null : byteaParam(parentHash), moment.rootId, byteaParam(hexBytes(moment.boundary.digest)), byteaParam(hexBytes(moment.start[2])),
            byteaParam(sha256(bytes)), byteaParam(bytes), capsuleJson(moment),
          ],
        );
        const row = r.rows[0];
        if (row === undefined) throw new Refusal(503, "unavailable", "Service unavailable");
        return { receipt: { shareId: row[0] ?? "", expiresAt: new Date(row[1] ?? "").toISOString(), replayed: row[2] === "t", contentDigest: sha256Hex(bytes) } };
      });
    }
    throw new Refusal(400, "malformed", "unknown op");
  }, "share");
}

/** A return must carry exactly the parent's prefix through its declared ancestor (03 §5 "validate root/ancestor"). */
export function verifyCommonPrefix(parent: DecodedMoment, child: DecodedMoment): void {
  if (parent.rootId !== child.rootId) throw new Refusal(409, "detached", "the return belongs to a different root");
  if (child.ancestor === null) throw new Refusal(400, "malformed", "a return names its common ancestor");
  if (parent.start.some((x, i) => x !== child.start[i])) throw new Refusal(409, "detached", "the return starts from a different pinned start");
  const k = child.ancestor.index;
  if (k > parent.boundary.index) throw new Refusal(409, "detached", "the common ancestor lies after the shared boundary");
  for (let i = 0; i <= k; i += 1) {
    if (parent.prefixes[i] !== child.prefixes[i]) throw new Refusal(409, "detached", `the return differs from the shared prefix at decision ${String(i)}`);
  }
}

// ---------------------------------------------------------------- benchmark (aggregate reads)

const METRICS = ["ttr", "first-update"] as const;

function cohortOf(value: Json): CohortTuple {
  if (!Array.isArray(value) || value.length !== 12 || !value.every((x) => typeof x === "string" && x.length > 0 && enc.encode(x).length <= 96)) throw new Refusal(400, "malformed", "cohort must be the 12-field cohort tuple");
  const t = value as readonly string[];
  if (!isUtcDate(t[0] ?? "") || (t[9] !== "ops" && t[9] !== "talk")) throw new Refusal(400, "malformed", "cohort day or seat");
  return t as unknown as CohortTuple;
}

export function handleBenchmark(ctx: GatewayContext, request: Request): Promise<Response> {
  return serve(ctx, request, async (body, who) => {
    onlyKeys(body, ["op", "cohort", "metric", "own"]);
    if (str(body, "op") !== "aggregate") throw new Refusal(400, "malformed", "unknown op");
    const cohort = cohortOf(field(body, "cohort"));
    const metric = str(body, "metric");
    if (!(METRICS as readonly string[]).includes(metric)) throw new Refusal(400, "malformed", "metric");
    const own = field(body, "own") === true;
    const dayTag = own ? await tag(ctx.hmacKey, "guest-day", cohort[0], cohort[9], who.secret) : null;
    return withDb(ctx, async (db) => {
      const r = await db.query("select branchlab_api.aggregate_read($1, $2, $3, $4, $5)", [
        byteaParam(who.guest), who.network === null ? null : byteaParam(who.network), byteaParam(hexBytes(cohortId(cohort))), metric, dayTag === null ? null : byteaParam(dayTag),
      ]);
      return { aggregate: JSON.parse(r.rows[0]?.[0] ?? "null") as Json };
    });
  }, "benchmark");
}

// ---------------------------------------------------------------- verify

export function handleVerify(ctx: VerifyContext, request: Request): Promise<Response> {
  return serve(ctx, request, async (body, who) => {
    const bytes = jcsBytes(body);
    const envelope = decodeAttempt(bytes);
    // Reserve the per-seat guest, network and global verifier budget before the replay, including for rejected submissions.
    const seatGuest = await tag(ctx.hmacKey, "guest-verify", envelope.start.seat, who.secret);
    await withDb(ctx, (db) => db.query("select branchlab_api.verify_budget($1, $2, $3)", [byteaParam(seatGuest), who.network === null ? null : byteaParam(who.network), String(bytes.length)]));
    const serverDay = new Date(ctx.now()).toISOString().slice(0, 10);
    const started = performance.now();
    const verified = verifyAttempt(ctx.edition, envelope, serverDay);
    const cpuMs = performance.now() - started;
    const c = verified.cohort;
    const dayTag = await tag(ctx.hmacKey, "guest-day", c[0], c[9], who.secret);
    const m = verified.metrics;
    return withDb(ctx, async (db) => {
      const r = await db.query(
        "select attempt_id, cohort_id, replayed, verified_at from branchlab_api.attempt_commit($1, $2, $3, $4, $5, $6::date, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25)",
        [
          byteaParam(who.guest), who.network === null ? null : byteaParam(who.network), byteaParam(dayTag), envelope.requestId, byteaParam(hexBytes(cohortId(c))),
          c[0], byteaParam(hexBytes(c[1])), c[2], c[3], byteaParam(hexBytes(c[4])), c[5], c[6], c[7], c[8], c[9], c[10], c[11],
          byteaParam(hexBytes(verified.replayDigest)), m.outcome, m.ttrMs === null ? null : String(m.ttrMs), m.firstUpdateMs === null ? null : String(m.firstUpdateMs),
          String(m.failedOrders), String(m.featureLossMs), String(m.kept), String(m.missed),
        ],
      );
      const row = r.rows[0];
      if (row === undefined) throw new Refusal(503, "unavailable", "Service unavailable");
      const metric = c[9] === "ops" ? "ttr" : "first-update";
      const agg = await db.query("select branchlab_api.aggregate_read($1, $2, $3, $4, $5)", [byteaParam(who.guest), who.network === null ? null : byteaParam(who.network), byteaParam(hexBytes(cohortId(c))), metric, byteaParam(dayTag)]);
      return {
        receipt: {
          attemptId: row[0] ?? "", cohortId: toHex(byteaOf(row[1] ?? null)), replayed: row[2] === "t", verifiedAt: new Date(row[3] ?? "").toISOString(),
          replayDigest: verified.replayDigest, metrics: { ...m }, decisions: verified.decisions, events: verified.events, fuel: verified.fuel, cpuMs: Math.round(cpuMs * 1000) / 1000,
        },
        aggregate: JSON.parse(agg.rows[0]?.[0] ?? "null") as Json,
      };
    });
  }, "verify");
}

/** Decode a base64 secret from the deployment environment. */
export function secretFrom(value: string | undefined, name: string): Uint8Array<ArrayBuffer> {
  if (value === undefined || value.length === 0) throw new Error(`${name} is not configured`);
  const bytes = fromB64(value);
  if (bytes.length < 32) throw new Error(`${name} must hold at least 32 bytes`);
  return bytes;
}
