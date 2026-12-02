/**
 * Minimal PostgreSQL v3 wire client for the Edge gateway (03 §5 "execute-only logins"). It speaks
 * startup, SCRAM-SHA-256 authentication, the simple query protocol (migrations and test setup) and
 * the extended protocol with text parameters (fixed routine calls). No dependency: the same file
 * runs in Deno (Supabase Edge) and Node (the cloud test harness) through a byte transport.
 * Every value is sent as a bound parameter, never interpolated into SQL.
 */

export interface Transport {
  write(bytes: Uint8Array): Promise<void>;
  /** Next chunk from the server, or null at end of stream. */
  read(): Promise<Uint8Array | null>;
  close(): void;
}

export interface ConnectOptions {
  readonly user: string;
  readonly password: string;
  readonly database: string;
}

export class PgError extends Error {
  readonly code: string;
  readonly detail: string | null;
  readonly severity: string;
  constructor(fields: ReadonlyMap<string, string>) {
    super(fields.get("M") ?? "PostgreSQL error");
    this.name = "PgError";
    this.code = fields.get("C") ?? "XX000";
    this.detail = fields.get("D") ?? null;
    this.severity = fields.get("S") ?? "ERROR";
  }
}

export class PgProtocolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PgProtocolError";
  }
}

export type PgValue = string | null;
export interface PgResult {
  readonly columns: readonly string[];
  readonly rows: readonly (readonly PgValue[])[];
  readonly command: string;
}

const enc = new TextEncoder();
const dec = new TextDecoder("utf-8", { fatal: true });

class Writer {
  private parts: Uint8Array[] = [];
  private size = 0;
  byte(b: number): this {
    return this.raw(Uint8Array.of(b));
  }
  int32(n: number): this {
    const b = new Uint8Array(4);
    new DataView(b.buffer).setInt32(0, n);
    return this.raw(b);
  }
  int16(n: number): this {
    const b = new Uint8Array(2);
    new DataView(b.buffer).setInt16(0, n);
    return this.raw(b);
  }
  cstr(s: string): this {
    if (s.includes("\u0000")) throw new PgProtocolError("a protocol string cannot contain NUL");
    this.raw(enc.encode(s));
    return this.byte(0);
  }
  raw(b: Uint8Array): this {
    this.parts.push(b);
    this.size += b.length;
    return this;
  }
  bytes(): Uint8Array {
    const out = new Uint8Array(this.size);
    let at = 0;
    for (const p of this.parts) {
      out.set(p, at);
      at += p.length;
    }
    return out;
  }
}

function message(type: string | null, body: Uint8Array): Uint8Array {
  const w = new Writer();
  if (type !== null) w.byte(type.charCodeAt(0));
  w.int32(body.length + 4).raw(body);
  return w.bytes();
}

interface Incoming {
  readonly type: string;
  readonly body: Uint8Array;
}

class Reader {
  private buffer = new Uint8Array(0);
  constructor(private readonly transport: Transport) {}
  async next(): Promise<Incoming> {
    for (;;) {
      if (this.buffer.length >= 5) {
        const len = new DataView(this.buffer.buffer, this.buffer.byteOffset, this.buffer.byteLength).getInt32(1);
        if (len < 4 || len > 64 * 1024 * 1024) throw new PgProtocolError(`invalid message length ${String(len)}`);
        if (this.buffer.length >= len + 1) {
          const type = String.fromCharCode(this.buffer[0] ?? 0);
          const body = this.buffer.slice(5, len + 1);
          this.buffer = this.buffer.slice(len + 1);
          return { type, body };
        }
      }
      const chunk = await this.transport.read();
      if (chunk === null) throw new PgProtocolError("the server closed the connection");
      const merged = new Uint8Array(this.buffer.length + chunk.length);
      merged.set(this.buffer);
      merged.set(chunk, this.buffer.length);
      this.buffer = merged;
    }
  }
}

function fieldsOf(body: Uint8Array): Map<string, string> {
  const out = new Map<string, string>();
  let at = 0;
  while (at < body.length && body[at] !== 0) {
    const code = String.fromCharCode(body[at] ?? 0);
    const end = body.indexOf(0, at + 1);
    out.set(code, dec.decode(body.subarray(at + 1, end)));
    at = end + 1;
  }
  return out;
}

function b64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function unb64(s: string): Uint8Array<ArrayBuffer> {
  const raw = atob(s);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

async function hmac(key: Uint8Array<ArrayBuffer>, data: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}

async function scram(password: string, clientFirstBare: string, serverFirst: string): Promise<{ readonly final: string; readonly serverSignature: Uint8Array }> {
  const attrs = new Map(serverFirst.split(",").map((p) => [p.slice(0, 1), p.slice(2)] as const));
  const nonce = attrs.get("r");
  const salt = attrs.get("s");
  const iterations = Number(attrs.get("i"));
  if (nonce === undefined || salt === undefined || !Number.isSafeInteger(iterations) || iterations < 4096) throw new PgProtocolError("invalid SCRAM server-first message");
  const base = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const salted = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: unb64(salt), iterations }, base, 256));
  const clientKey = await hmac(salted, enc.encode("Client Key"));
  const storedKey = new Uint8Array(await crypto.subtle.digest("SHA-256", clientKey));
  const withoutProof = `c=biws,r=${nonce}`;
  const auth = enc.encode(`${clientFirstBare},${serverFirst},${withoutProof}`);
  const signature = await hmac(storedKey, auth);
  const proof = clientKey.map((b, i) => b ^ (signature[i] ?? 0));
  const serverKey = await hmac(salted, enc.encode("Server Key"));
  return { final: `${withoutProof},p=${b64(proof)}`, serverSignature: await hmac(serverKey, auth) };
}

export class PgConnection {
  private readonly reader: Reader;
  private busy: Promise<unknown> = Promise.resolve();
  private closed = false;

  private constructor(private readonly transport: Transport) {
    this.reader = new Reader(transport);
  }

  static async open(transport: Transport, options: ConnectOptions): Promise<PgConnection> {
    const c = new PgConnection(transport);
    try {
      await c.startup(options);
    } catch (error) {
      transport.close();
      throw error;
    }
    return c;
  }

  private async startup(o: ConnectOptions): Promise<void> {
    const body = new Writer().int32(196608).cstr("user").cstr(o.user).cstr("database").cstr(o.database).cstr("client_encoding").cstr("UTF8").byte(0).bytes();
    await this.transport.write(message(null, body));
    let expected: Uint8Array | null = null;
    let clientFirstBare = "";
    for (;;) {
      const m = await this.reader.next();
      if (m.type === "E") throw new PgError(fieldsOf(m.body));
      if (m.type === "R") {
        const kind = new DataView(m.body.buffer, m.body.byteOffset, m.body.byteLength).getInt32(0);
        if (kind === 0) continue;
        if (kind === 10) {
          const mechanisms = dec.decode(m.body.subarray(4)).split("\u0000").filter((x) => x.length > 0);
          if (!mechanisms.includes("SCRAM-SHA-256")) throw new PgProtocolError(`unsupported SASL mechanisms: ${mechanisms.join(", ")}`);
          const nonce = b64(crypto.getRandomValues(new Uint8Array(18)));
          clientFirstBare = `n=,r=${nonce}`;
          const first = enc.encode(`n,,${clientFirstBare}`);
          await this.transport.write(message("p", new Writer().cstr("SCRAM-SHA-256").int32(first.length).raw(first).bytes()));
          continue;
        }
        if (kind === 11) {
          const s = await scram(o.password, clientFirstBare, dec.decode(m.body.subarray(4)));
          expected = s.serverSignature;
          await this.transport.write(message("p", enc.encode(s.final)));
          continue;
        }
        if (kind === 12) {
          const final = dec.decode(m.body.subarray(4));
          const v = final.startsWith("v=") ? unb64(final.slice(2)) : null;
          if (expected === null || v === null || v.length !== expected.length || v.some((b, i) => b !== expected?.[i])) throw new PgProtocolError("the server's SCRAM signature does not verify");
          continue;
        }
        throw new PgProtocolError(`unsupported authentication request ${String(kind)}; configure scram-sha-256`);
      }
      if (m.type === "Z") return;
      if (m.type === "S" || m.type === "K" || m.type === "N") continue;
      throw new PgProtocolError(`unexpected message ${m.type} during startup`);
    }
  }

  /** Serialize calls on one connection. */
  private exclusive<T>(work: () => Promise<T>): Promise<T> {
    if (this.closed) return Promise.reject(new PgProtocolError("the connection is closed"));
    const run = this.busy.then(work, work);
    this.busy = run.then(() => undefined, () => undefined);
    return run;
  }

  /** Simple protocol: one or more statements without parameters (migrations, harness setup). */
  script(sql: string): Promise<readonly PgResult[]> {
    return this.exclusive(async () => {
      await this.transport.write(message("Q", new Writer().cstr(sql).bytes()));
      return this.collect();
    });
  }

  /** Extended protocol: one statement with text parameters. */
  query(sql: string, params: readonly PgValue[] = []): Promise<PgResult> {
    return this.exclusive(async () => {
      const bind = new Writer().cstr("").cstr("").int16(0).int16(params.length);
      for (const p of params) {
        if (p === null) bind.int32(-1);
        else {
          const b = enc.encode(p);
          bind.int32(b.length).raw(b);
        }
      }
      bind.int16(0);
      const out = new Writer()
        .raw(message("P", new Writer().cstr("").cstr(sql).int16(0).bytes()))
        .raw(message("B", bind.bytes()))
        .raw(message("D", new Writer().byte("P".charCodeAt(0)).cstr("").bytes()))
        .raw(message("E", new Writer().cstr("").int32(0).bytes()))
        .raw(message("S", new Uint8Array(0)));
      await this.transport.write(out.bytes());
      const results = await this.collect();
      const r = results[0];
      if (r === undefined) throw new PgProtocolError("no result");
      return r;
    });
  }

  private async collect(): Promise<PgResult[]> {
    const results: PgResult[] = [];
    let columns: string[] = [];
    let rows: PgValue[][] = [];
    let failure: PgError | null = null;
    for (;;) {
      const m = await this.reader.next();
      const view = new DataView(m.body.buffer, m.body.byteOffset, m.body.byteLength);
      switch (m.type) {
        case "T": {
          const n = view.getInt16(0);
          columns = [];
          let at = 2;
          for (let i = 0; i < n; i += 1) {
            const end = m.body.indexOf(0, at);
            columns.push(dec.decode(m.body.subarray(at, end)));
            at = end + 1 + 18;
          }
          rows = [];
          break;
        }
        case "D": {
          const n = view.getInt16(0);
          const row: PgValue[] = [];
          let at = 2;
          for (let i = 0; i < n; i += 1) {
            const len = view.getInt32(at);
            at += 4;
            if (len < 0) row.push(null);
            else {
              row.push(dec.decode(m.body.subarray(at, at + len)));
              at += len;
            }
          }
          rows.push(row);
          break;
        }
        case "C":
          results.push({ columns, rows, command: dec.decode(m.body.subarray(0, m.body.length - 1)) });
          columns = [];
          rows = [];
          break;
        case "I":
          results.push({ columns: [], rows: [], command: "" });
          break;
        case "E":
          failure = new PgError(fieldsOf(m.body));
          break;
        case "Z":
          if (failure !== null) throw failure;
          return results;
        case "1": case "2": case "n": case "N": case "S": case "s":
          break;
        default:
          throw new PgProtocolError(`unexpected message ${m.type}`);
      }
    }
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    // Terminate politely, then close the socket whether or not the farewell was written.
    this.transport.write(message("X", new Uint8Array(0))).then(() => this.transport.close(), () => this.transport.close());
  }
}

/** bytea text output (`\x…` hex) to bytes. */
export function byteaOf(value: PgValue): Uint8Array {
  if (value === null || !value.startsWith("\\x")) throw new PgProtocolError("expected a bytea value in hex output");
  const hex = value.slice(2);
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/** Bytes as a bytea text parameter. */
export function byteaParam(bytes: Uint8Array): string {
  let s = "\\x";
  for (const b of bytes) s += b.toString(16).padStart(2, "0");
  return s;
}
