/**
 * Ephemeral local gateway stack for `npm run test:cloud` (07 §4 V7): a throwaway PostgreSQL
 * cluster with Supabase's built-in API roles, the reviewed migration applied as written, and the
 * three Edge functions running under the actual Deno runtime. Missing PostgreSQL or Deno binaries
 * fail the suite with the variable to set; nothing is skipped.
 */
import { spawn, spawnSync } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer, Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PgConnection } from "../../supabase/functions/_shared/pg.ts";
import type { Transport } from "../../supabase/functions/_shared/pg.ts";

export const root = join(import.meta.dirname, "..", "..");

function which(name: string): string | null {
  const r = spawnSync("sh", ["-c", `command -v ${name}`], { encoding: "utf8" });
  return r.status === 0 ? r.stdout.trim() : null;
}

export function postgresBin(): string {
  const env = process.env["BRANCHLAB_PG_BIN"];
  const candidates = [env, ...(existsSync("/usr/lib/postgresql") ? readdirSync("/usr/lib/postgresql").sort().reverse().map((v) => `/usr/lib/postgresql/${v}/bin`) : [])];
  const config = which("pg_config");
  if (config !== null) {
    const r = spawnSync(config, ["--bindir"], { encoding: "utf8" });
    if (r.status === 0) candidates.push(r.stdout.trim());
  }
  for (const c of candidates) if (c !== undefined && existsSync(join(c, "initdb")) && existsSync(join(c, "postgres"))) return c;
  throw new Error("test:cloud needs PostgreSQL server binaries: set BRANCHLAB_PG_BIN to the directory holding initdb, pg_ctl and postgres.");
}

export function denoBin(): string {
  const env = process.env["BRANCHLAB_DENO"];
  if (env !== undefined && existsSync(env)) return env;
  const found = which("deno");
  if (found !== null) return found;
  throw new Error("test:cloud runs the Edge functions under Deno: install Deno or set BRANCHLAB_DENO to its binary.");
}

export function nodeTransport(socket: Socket): Transport {
  const queue: Uint8Array[] = [];
  const waiters: ((chunk: Uint8Array | null) => void)[] = [];
  let ended = false;
  let failure: Error | null = null;
  socket.on("data", (chunk: Buffer) => {
    const bytes = new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength).slice();
    const w = waiters.shift();
    if (w !== undefined) w(bytes);
    else queue.push(bytes);
  });
  const finish = () => {
    ended = true;
    for (const w of waiters.splice(0)) w(null);
  };
  socket.on("end", finish);
  socket.on("close", finish);
  socket.on("error", (error) => {
    failure = error;
    finish();
  });
  return {
    write: (bytes) => new Promise((resolve, reject) => socket.write(bytes, (error) => (error === undefined || error === null ? resolve() : reject(error)))),
    read: () => {
      const next = queue.shift();
      if (next !== undefined) return Promise.resolve(next);
      if (failure !== null) return Promise.reject(failure);
      if (ended) return Promise.resolve(null);
      return new Promise((resolve) => waiters.push(resolve));
    },
    close: () => socket.destroy(),
  };
}

export async function connectPg(port: number, user: string, password: string, database = "postgres"): Promise<PgConnection> {
  const socket = new Socket();
  await new Promise<void>((resolve, reject) => {
    socket.once("error", reject);
    socket.connect(port, "127.0.0.1", () => {
      socket.off("error", reject);
      resolve();
    });
  });
  return PgConnection.open(nodeTransport(socket), { user, password, database });
}

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.once("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const address = s.address();
      const port = typeof address === "object" && address !== null ? address.port : 0;
      s.close(() => resolve(port));
    });
  });
}

export interface Stack {
  readonly pgPort: number;
  readonly superPassword: string;
  readonly passwords: Readonly<Record<"share" | "benchmark" | "verify", string>>;
  readonly urls: Readonly<Record<"share" | "benchmark" | "verify", string>>;
  readonly origin: string;
  readonly addressHeader: string;
  admin(): Promise<PgConnection>;
  stop(): Promise<void>;
  /** Everything the Edge functions wrote to stdout and stderr. */
  logs(): string;
}

const FUNCTIONS = ["share", "benchmark", "verify"] as const;

/** The Daily pair's content hashes, read from the shipped scenario files through the same compiler. */
async function pairHashes(): Promise<string[]> {
  const { compileBytes } = await import("../../packages/branchlab-core/src/content/index.ts");
  return ["checkout-meltdown", "customer-stakeholder-crisis"].map((name) => {
    const r = compileBytes(new Uint8Array(readFileSync(join(root, "scenarios", `${name}.scenario.json`))));
    if (!r.ok) throw new Error(`${name}: ${r.reason}`);
    return r.compiled.contentHash;
  });
}

export interface StackOptions {
  readonly reviewed?: boolean;
  /** Fixed function ports (the acceptance build bakes their URLs in); random free ports otherwise. */
  readonly ports?: Readonly<Record<"share" | "benchmark" | "verify", number>>;
  /** Browser origins allowed by the gateway, in addition to the harness origin. */
  readonly origins?: readonly string[];
}

export async function startStack(options: StackOptions = {}): Promise<Stack> {
  const bin = postgresBin();
  const deno = denoBin();
  const dir = mkdtempSync(join(tmpdir(), "branchlab-cloud-"));
  chmodSync(dir, 0o777);
  const asRoot = typeof process.getuid === "function" && process.getuid() === 0;
  // initdb and postgres refuse to run as root; drop to nobody inside the sandbox.
  const run = (cmd: string, args: string[]) => (asRoot ? spawnSync("setpriv", ["--reuid=65534", "--regid=65534", "--clear-groups", cmd, ...args], { encoding: "utf8" }) : spawnSync(cmd, args, { encoding: "utf8" }));
  const superPassword = randomBytes(18).toString("base64url");
  writeFileSync(join(dir, "pw"), superPassword);
  chmodSync(join(dir, "pw"), 0o644);
  const init = run(join(bin, "initdb"), ["-D", join(dir, "data"), "-U", "postgres", "--auth=scram-sha-256", `--pwfile=${join(dir, "pw")}`, "--encoding=UTF8", "--locale=C"]);
  if (init.status !== 0) throw new Error(`initdb failed: ${init.stderr}`);
  const pgPort = await freePort();
  const start = run(join(bin, "pg_ctl"), ["-D", join(dir, "data"), "-l", join(dir, "log"), "-w", "-o", `-p ${String(pgPort)} -k ${dir} -c listen_addresses=127.0.0.1 -c fsync=off`, "start"]);
  if (start.status !== 0) throw new Error(`postgres did not start: ${start.stderr}\n${existsSync(join(dir, "log")) ? readFileSync(join(dir, "log"), "utf8") : ""}`);
  const children: ChildProcess[] = [];
  const logs: string[] = [];
  const stop = async () => {
    for (const c of children) c.kill("SIGTERM");
    run(join(bin, "pg_ctl"), ["-D", join(dir, "data"), "-m", "immediate", "stop"]);
    rmSync(dir, { recursive: true, force: true });
  };
  try {
    const admin = () => connectPg(pgPort, "postgres", superPassword);
    const a = await admin();
    await a.script(readFileSync(join(root, "tests", "cloud", "supabase-roles.sql"), "utf8"));
    await a.script(readFileSync(join(root, "supabase", "migrations", "0001_gateway.sql"), "utf8"));
    const passwords = { share: randomBytes(18).toString("base64url"), benchmark: randomBytes(18).toString("base64url"), verify: randomBytes(18).toString("base64url") };
    for (const f of FUNCTIONS) await a.query(`select set_config('branchlab.tmp', $1, false)`, [passwords[f]]).then(() => a.script(`do $$ begin execute format('alter role branchlab_edge_${f} password %L', current_setting('branchlab.tmp')); end $$;`));
    a.close();
    const hashes = await pairHashes();
    const manifest = {
      format: "branchlab-verifier-edition", version: 1, files: ["checkout-meltdown.scenario.json", "customer-stakeholder-crisis.scenario.json"].map((f) => join(root, "scenarios", f)),
      contentHashes: hashes, reviewed: options.reviewed ?? true, label: "isolated test cohort",
    };
    const manifestPath = join(dir, "edition.json");
    writeFileSync(manifestPath, JSON.stringify(manifest));
    const origin = "http://127.0.0.1:4192";
    const addressHeader = "x-test-client-address";
    const hmacKey = randomBytes(32).toString("base64");
    const urls = {} as Record<(typeof FUNCTIONS)[number], string>;
    for (const f of FUNCTIONS) {
      const port = options.ports?.[f] ?? (await freePort());
      urls[f] = `http://127.0.0.1:${String(port)}/`;
      const child = spawn(deno, ["run", "--quiet", "--allow-net=127.0.0.1", "--allow-env", "--allow-read", "--config", join(root, "supabase", "functions", "deno.json"), join(root, "supabase", "functions", f, "index.ts")], {
        cwd: join(root, "supabase", "functions"),
        env: {
          PATH: process.env["PATH"] ?? "", HOME: process.env["HOME"] ?? dir, DENO_DIR: process.env["DENO_DIR"] ?? join(root, "node_modules", ".cache", "deno"), PORT: String(port),
          BRANCHLAB_DB_HOST: "127.0.0.1", BRANCHLAB_DB_PORT: String(pgPort), BRANCHLAB_DB_NAME: "postgres", BRANCHLAB_DB_USER: `branchlab_edge_${f}`, BRANCHLAB_DB_PASSWORD: passwords[f],
          BRANCHLAB_HMAC_KEY: hmacKey, BRANCHLAB_ALLOWED_ORIGINS: [origin, ...(options.origins ?? [])].join(","), BRANCHLAB_TRUSTED_ADDRESS_HEADER: addressHeader, BRANCHLAB_VERIFIER_MANIFEST: `file://${manifestPath}`,
        },
        stdio: ["ignore", "pipe", "pipe"],
      });
      child.stdout.on("data", (b: Buffer) => logs.push(b.toString("utf8")));
      child.stderr.on("data", (b: Buffer) => logs.push(b.toString("utf8")));
      children.push(child);
    }
    for (const f of FUNCTIONS) {
      let up = false;
      for (let i = 0; i < 600 && !up; i += 1) {
        try {
          const r = await fetch(urls[f], { method: "OPTIONS", headers: { origin } });
          up = r.status === 204;
        } catch (error) {
          if (!(error instanceof TypeError)) throw error;
          await new Promise((r) => setTimeout(r, 100));
        }
      }
      if (!up) throw new Error(`the ${f} Edge function did not start`);
    }
    return { pgPort, superPassword, passwords, urls, origin, addressHeader, admin, stop, logs: () => logs.join("") };
  } catch (error) {
    await stop();
    throw error;
  }
}
