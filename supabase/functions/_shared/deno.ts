/**
 * Deno (Supabase Edge) binding: environment, TCP/TLS transport and server start. Only this file
 * and the three `index.ts` entries touch `Deno`. Secrets come from deployment environment
 * variables and are never logged.
 */
import { PgConnection } from "./pg.ts";
import type { Transport } from "./pg.ts";
import { secretFrom } from "./gateway.ts";
import type { GatewayContext } from "./gateway.ts";

function env(name: string): string {
  const v = Deno.env.get(name);
  if (v === undefined || v.length === 0) throw new Error(`${name} is not configured`);
  return v;
}

function transportOf(conn: Deno.Conn): Transport {
  const buffer = new Uint8Array(64 * 1024);
  return {
    async write(bytes) {
      let at = 0;
      while (at < bytes.length) at += await conn.write(bytes.subarray(at));
    },
    async read() {
      const n = await conn.read(buffer);
      return n === null ? null : buffer.slice(0, n);
    },
    close() {
      try {
        conn.close();
      } catch (error) {
        if (!(error instanceof Deno.errors.BadResource)) throw error;
      }
    },
  };
}

/** Opens a connection as this function's execute-only login; TLS when BRANCHLAB_DB_TLS=require. */
async function connect(): Promise<PgConnection> {
  const hostname = env("BRANCHLAB_DB_HOST");
  const port = Number(env("BRANCHLAB_DB_PORT"));
  let conn: Deno.Conn = await Deno.connect({ hostname, port });
  if (Deno.env.get("BRANCHLAB_DB_TLS") === "require") {
    const request = new Uint8Array(8);
    new DataView(request.buffer).setInt32(0, 8);
    new DataView(request.buffer).setInt32(4, 80877103);
    await conn.write(request);
    const answer = new Uint8Array(1);
    if ((await conn.read(answer)) !== 1 || answer[0] !== 0x53) {
      conn.close();
      throw new Error("the database refused TLS");
    }
    conn = await Deno.startTls(conn as Deno.TcpConn, { hostname });
  }
  return PgConnection.open(transportOf(conn), { user: env("BRANCHLAB_DB_USER"), password: env("BRANCHLAB_DB_PASSWORD"), database: env("BRANCHLAB_DB_NAME") });
}

export function context(): GatewayContext {
  const origins = env("BRANCHLAB_ALLOWED_ORIGINS").split(",").map((o) => o.trim()).filter((o) => o.length > 0);
  const header = Deno.env.get("BRANCHLAB_TRUSTED_ADDRESS_HEADER");
  return {
    connect,
    hmacKey: secretFrom(Deno.env.get("BRANCHLAB_HMAC_KEY"), "BRANCHLAB_HMAC_KEY"),
    origins,
    trustedAddressHeader: header === undefined || header.length === 0 ? null : header.toLowerCase(),
    now: () => Date.now(),
  };
}

export function start(handler: (request: Request) => Promise<Response>): void {
  const port = Deno.env.get("PORT");
  if (port === undefined) Deno.serve(handler);
  else Deno.serve({ port: Number(port), hostname: "127.0.0.1", onListen: () => undefined }, handler);
}
