/**
 * V7 · hosted verification, anonymous cohorts and private handoff, against an ephemeral migrated
 * PostgreSQL and the actual Deno Edge functions (07 §4 V7, 03 §5). Every request goes over HTTP
 * through the browser adapters where one exists. Rows are inspected as the database superuser.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { Benchmarks, CapabilityBreaker, HostedShares, hostedLink, newPublishIdentity, parseHostedPayload } from "../../packages/branchlab-core/src/adapters/index.ts";
import type { FetchLike } from "../../packages/branchlab-core/src/adapters/index.ts";
import { cohortId, cohortTuple, officialStart, attemptStart } from "../../packages/branchlab-core/src/cloud/index.ts";
import { jcsBytes, sha256Hex } from "../../packages/branchlab-core/src/contracts/canonical.ts";
import { decodeMoment } from "../../packages/branchlab-core/src/local/return.ts";
import { PgError } from "../../supabase/functions/_shared/pg.ts";
import type { PgConnection } from "../../supabase/functions/_shared/pg.ts";
import { attempt, attemptBody, attemptMetrics, edition, installSecret, moment, today } from "./fixtures.ts";
import { connectPg, startStack } from "./stack.ts";
import type { Stack } from "./stack.ts";

const TABLES = ["shares", "cohorts", "attempts", "rate_buckets", "capacity"] as const;

function post(stack: Stack, fn: "share" | "benchmark" | "verify", body: string, secret: string, address = "203.0.113.7", extra: Record<string, string> = {}): Promise<Response> {
  return fetch(stack.urls[fn], { method: "POST", headers: { "content-type": "application/json", origin: stack.origin, "x-branchlab-install": secret, [stack.addressHeader]: address, ...extra }, body });
}

/** The browser adapters' fetch, with the trusted ingress address the deployment's proxy would add. */
function fetchFrom(stack: Stack, address: string): FetchLike {
  return (url, init) => fetch(url, { ...init, headers: { ...(init.headers as Record<string, string>), origin: stack.origin, [stack.addressHeader]: address } });
}

function shares(stack: Stack, secret: string, address = "198.51.100.9", now = () => Date.now()): HostedShares {
  return new HostedShares(new CapabilityBreaker("share", true, now), { url: stack.urls.share, publishableKey: null }, fetchFrom(stack, address), () => secret);
}

function benchmarks(stack: Stack, secret: string, address: string): Benchmarks {
  return new Benchmarks(new CapabilityBreaker("benchmark", true, () => Date.now()), new CapabilityBreaker("verify", true, () => Date.now()), { url: stack.urls.benchmark, publishableKey: null }, { url: stack.urls.verify, publishableKey: null }, fetchFrom(stack, address), () => secret);
}

async function denied(work: Promise<unknown>): Promise<string> {
  try {
    await work;
  } catch (error) {
    if (error instanceof PgError) return error.code;
    throw error;
  }
  throw new Error("expected the database to refuse");
}

async function count(db: PgConnection, sql: string): Promise<number> {
  const r = await db.query(sql);
  return Number(r.rows[0]?.[0]);
}

describe("schema, RLS and privileges", () => {
  let stack: Stack;
  let admin: PgConnection;
  beforeAll(async () => {
    stack = await startStack();
    admin = await stack.admin();
  }, 120_000);
  afterAll(async () => {
    admin.close();
    await stack.stop();
  });

  test("all five tables force RLS in a non-exposed schema, owned by a NOLOGIN role", async () => {
    const r = await admin.query("select c.relname, c.relrowsecurity, c.relforcerowsecurity, pg_get_userbyid(c.relowner) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'branchlab' and c.relkind = 'r' order by 1");
    expect(r.rows.map((x) => x[0])).toEqual([...TABLES].sort());
    for (const row of r.rows) expect(row.slice(1)).toEqual(["t", "t", "branchlab_owner"]);
    const roles = await admin.query("select rolname, rolsuper, rolbypassrls, rolcanlogin from pg_roles where rolname like 'branchlab_%' order by 1");
    for (const row of roles.rows) {
      expect(row[1]).toBe("f");
      expect(row[2]).toBe("f");
      expect(row[3]).toBe(String(row[0]).startsWith("branchlab_edge_") ? "t" : "f");
    }
  });

  test("anon, authenticated, service_role and PUBLIC have no table or routine privilege", async () => {
    for (const role of ["anon", "authenticated", "service_role", "public"]) {
      for (const t of TABLES) {
        if (role === "public") continue;
        const r = await admin.query("select has_table_privilege($1, $2, 'select'), has_table_privilege($1, $2, 'insert'), has_table_privilege($1, $2, 'update'), has_table_privilege($1, $2, 'delete')", [role, `branchlab.${t}`]);
        expect(r.rows[0]).toEqual(["f", "f", "f", "f"]);
      }
    }
    const fns = await admin.query("select p.oid::regprocedure::text, p.proacl::text, p.prosecdef, p.proconfig::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'branchlab_api'");
    expect(fns.rows.length).toBeGreaterThanOrEqual(10);
    for (const [name, acl, definer, config] of fns.rows) {
      expect(acl ?? "", `${String(name)} must not grant PUBLIC (=X)`).not.toMatch(/(^|[{,])=X/);
      for (const role of ["anon", "authenticated", "service_role"]) {
        const r = await admin.query("select has_function_privilege($1, $2, 'execute')", [role, name ?? null]);
        expect(r.rows[0]?.[0], `${role} on ${String(name)}`).toBe("f");
      }
      expect(definer).toBe("t");
      expect(config).toContain("search_path=pg_catalog, pg_temp");
    }
  });

  test("blind reads and writes as the API roles are denied", async () => {
    await admin.script("set role anon");
    expect(await denied(admin.query("select * from branchlab.shares"))).toBe("42501");
    expect(await denied(admin.query("select branchlab_api.share_read(null, null, null)"))).toBe("42501");
    await admin.script("reset role; set role authenticated");
    expect(await denied(admin.query("insert into branchlab.attempts (id) values (gen_random_uuid())"))).toBe("42501");
    expect(await denied(admin.query("select branchlab_api.aggregate_read(null, null, null, 'ttr', null)"))).toBe("42501");
    await admin.script("reset role");
  });

  test("each Edge login can execute only its own routines and touches no table", async () => {
    const logins = { share: ["share_create", "share_read"], benchmark: ["aggregate_read"], verify: ["verify_budget", "attempt_commit", "aggregate_read"] } as const;
    const all = await admin.query("select p.oid::regprocedure::text, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'branchlab_api'");
    for (const [fn, allowed] of Object.entries(logins)) {
      for (const [sig, name] of all.rows) {
        const r = await admin.query("select has_function_privilege($1, $2, 'execute')", [`branchlab_edge_${fn}`, sig ?? null]);
        expect(r.rows[0]?.[0], `${fn} on ${String(name)}`).toBe((allowed as readonly string[]).includes(String(name)) ? "t" : "f");
      }
      const db = await connectPg(stack.pgPort, `branchlab_edge_${fn}`, stack.passwords[fn as "share"]);
      for (const t of TABLES) expect(await denied(db.query(`select 1 from branchlab.${t} limit 1`))).toBe("42501");
      expect(await denied(db.query("select branchlab_api.maintenance_run(10)"))).toBe("42501");
      db.close();
    }
  });

  test("Realtime publishes none of the relations", async () => {
    expect(await count(admin, "select count(*) from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'branchlab'")).toBe(0);
  });
});

describe("hosted share, read and return", () => {
  let stack: Stack;
  let admin: PgConnection;
  beforeAll(async () => {
    stack = await startStack();
    admin = await stack.admin();
  }, 120_000);
  afterAll(async () => {
    admin.close();
    await stack.stop();
  });

  test("publish → read by capability round-trips the exact bytes; the database keeps only digests and tags", async () => {
    const secret = installSecret();
    const client = shares(stack, secret);
    const rootId = randomUUID();
    const bytes = moment(rootId, "trap", 4, null);
    const identity = newPublishIdentity(randomUUID);
    const published = await client.publish(bytes, identity, null, true);
    expect(published.kind).toBe("ok");
    if (published.kind !== "ok") return;
    const expires = Date.parse(published.value.expiresAt);
    expect(expires - Date.now()).toBeGreaterThan(29.9 * 86400_000);
    expect(expires - Date.now()).toBeLessThanOrEqual(30 * 86400_000);
    const link = hostedLink("original", identity.capability, new Uint8Array([123, 125]));
    expect(parseHostedPayload(link.slice(4))?.capability).toBe(identity.capability);
    const read = await shares(stack, installSecret()).read(identity.capability, true);
    expect(read.kind).toBe("ok");
    if (read.kind !== "ok") return;
    expect(sha256Hex(read.value.momentBytes)).toBe(sha256Hex(bytes));
    expect(read.value.kind).toBe("original");
    const row = await admin.query("select encode(read_hash, 'hex'), encode(owner_tag, 'hex'), kind::text, root_id::text from branchlab.shares");
    expect(row.rows).toHaveLength(1);
    const capBytes = Buffer.from(identity.capability, "base64url");
    expect(row.rows[0]?.[0]).toBe(sha256Hex(new Uint8Array(capBytes)));
    expect(JSON.stringify(row.rows)).not.toContain(identity.capability);
    expect(JSON.stringify(row.rows)).not.toContain(secret);
    expect(stack.logs()).not.toContain(identity.capability);
    expect(stack.logs()).not.toContain(secret);
  });

  test("an exact publish retry returns the same receipt; reusing the publication ID for other content fails", async () => {
    const secret = installSecret();
    const client = shares(stack, secret);
    const bytes = moment(randomUUID(), "policyA", 3, null);
    const identity = newPublishIdentity(randomUUID);
    const first = await client.publish(bytes, identity, null, true);
    const again = await client.publish(bytes, identity, null, true);
    expect(first.kind === "ok" && again.kind === "ok" && first.value.shareId === again.value.shareId && again.value.replayed).toBe(true);
    const concurrent = await Promise.all([1, 2, 3].map(() => shares(stack, secret).publish(moment(randomUUID(), "policyB", 2, null), { publishId: identity.publishId, capability: identity.capability }, null, true)));
    for (const c of concurrent) expect(c.kind === "content" && c.status === 409).toBe(true);
    const other = await shares(stack, installSecret()).publish(bytes, newPublishIdentity(randomUUID), null, true);
    expect(other.kind).toBe("ok");
  });

  test("an unknown or wrong capability names the missing link and never trips the circuit", async () => {
    const client = shares(stack, installSecret());
    const r = await client.read(newPublishIdentity(randomUUID).capability, true);
    expect(r.kind === "content" && r.status === 404 && r.code === "missing").toBe(true);
    expect(client.breaker.state().kind).toBe("ready");
  });

  test("a return attaches once against its parent's verified prefix; a foreign prefix is detached; an expired parent needs a file", async () => {
    const owner = installSecret();
    const rootId = randomUUID();
    const parentBytes = moment(rootId, "trap", 5, null);
    const parentId = newPublishIdentity(randomUUID);
    expect((await shares(stack, owner).publish(parentBytes, parentId, null, true)).kind).toBe("ok");
    const parent = decodeMoment(parentBytes);
    const guest = installSecret();
    const childBytes = moment(rootId, "trap", 6, 3);
    const child = decodeMoment(childBytes);
    expect(child.prefixes.slice(0, 4)).toEqual(parent.prefixes.slice(0, 4));
    const childId = newPublishIdentity(randomUUID);
    const ret = await shares(stack, guest).publish(childBytes, childId, parentId.capability, true);
    expect(ret.kind).toBe("ok");
    const again = await shares(stack, guest).publish(childBytes, childId, parentId.capability, true);
    expect(again.kind === "ok" && again.value.replayed).toBe(true);
    const linked = await admin.query("select count(*) from branchlab.shares s join branchlab.shares p on s.parent_id = p.id where s.kind = 'return'");
    expect(Number(linked.rows[0]?.[0])).toBe(1);
    const foreign = moment(randomUUID(), "policyA", 4, 2);
    const detached = await shares(stack, guest).publish(foreign, newPublishIdentity(randomUUID), parentId.capability, true);
    expect(detached.kind === "content" && detached.status === 409 && detached.code === "detached").toBe(true);
    // Expired parent: the parent's record ages past its TTL; the return must go by file.
    await admin.query("update branchlab.shares set created_at = now() - interval '31 days', expires_at = now() - interval '1 day' where read_hash = decode($1, 'hex')", [sha256Hex(new Uint8Array(Buffer.from(parentId.capability, "base64url")))]);
    const late = await shares(stack, guest).publish(moment(rootId, "trap", 6, 2), newPublishIdentity(randomUUID), parentId.capability, true);
    expect(late.kind === "content" && late.status === 404 && late.code === "parent-missing").toBe(true);
    const expiredRead = await shares(stack, installSecret()).read(parentId.capability, true);
    expect(expiredRead.kind === "content" && expiredRead.code === "missing").toBe(true);
    // The returned prefix keeps its own expiry: maintenance deletes the expired parent, the return stays readable.
    await admin.script("set role branchlab_maintenance; select branchlab_api.maintenance_run(100); reset role;");
    const survivors = await admin.query("select kind::text, parent_id is null from branchlab.shares where kind = 'return'");
    expect(survivors.rows).toEqual([["return", "t"]]);
    const childRead = await shares(stack, installSecret()).read(childId.capability, true);
    expect(childRead.kind === "ok" && childRead.value.kind === "return").toBe(true);
  });

  test("oversized, malformed and cross-origin requests are refused before any database work", async () => {
    const big = `{"op":"read","capability":"${"A".repeat(90_000)}"}`;
    expect((await post(stack, "share", big, installSecret())).status).toBe(413);
    expect((await post(stack, "share", `{"op":"read","capability":"x","extra":1}`, installSecret())).status).toBe(400);
    expect((await post(stack, "share", `{"op":"read","op":"read"}`, installSecret())).status).toBe(400);
    expect((await fetch(stack.urls.share, { method: "POST", headers: { origin: "https://evil.example", "x-branchlab-install": installSecret() }, body: "{}" })).status).toBe(403);
    expect((await fetch(stack.urls.share, { method: "GET", headers: { origin: stack.origin } })).status).toBe(405);
    expect((await fetch(`${stack.urls.share}?capability=x`, { method: "POST", headers: { origin: stack.origin, "x-branchlab-install": installSecret() }, body: "{}" })).status).toBe(400);
    expect((await post(stack, "share", `{"op":"read","capability":"x"}`, "short")).status).toBe(400);
    const pre = await fetch(stack.urls.share, { method: "OPTIONS", headers: { origin: stack.origin } });
    expect(pre.headers.get("access-control-allow-origin")).toBe(stack.origin);
    expect(pre.headers.get("access-control-allow-credentials")).toBeNull();
  });
});

describe("budgets and capacity at the limit and one above", () => {
  let stack: Stack;
  let admin: PgConnection;
  beforeAll(async () => {
    stack = await startStack();
    admin = await stack.admin();
  }, 120_000);
  afterAll(async () => {
    admin.close();
    await stack.stop();
  });

  test("the shipped ceilings match 03 §5", async () => {
    const r = await admin.query("select resource::text, ceiling from branchlab.capacity order by 1");
    expect(Object.fromEntries(r.rows.map((x) => [x[0], Number(x[1])]))).toEqual({
      "share-count": 1000, "share-bytes": 48 * 1024 * 1024, "attempt-count": 20000, "cohort-count": 1000, "rate-rows": 12000, "db-bytes": 160 * 1024 * 1024,
    });
  });
  test("5 publishes per guest per hour, the 6th is limited with Retry-After of at least 60 s", async () => {
    const secret = installSecret();
    for (let i = 0; i < 5; i += 1) expect((await shares(stack, secret, "192.0.2.10").publish(moment(randomUUID(), "policyA", 2, null), newPublishIdentity(randomUUID), null, true)).kind).toBe("ok");
    const sixth = await post(stack, "share", JSON.stringify({ op: "publish", publishId: randomUUID(), capability: newPublishIdentity(randomUUID).capability, moment: JSON.parse(new TextDecoder().decode(moment(randomUUID(), "policyA", 2, null))) }), secret, "192.0.2.10");
    expect(sixth.status).toBe(429);
    expect(Number(sixth.headers.get("retry-after"))).toBeGreaterThanOrEqual(60);
    const client = shares(stack, secret, "192.0.2.10");
    const limited = await client.publish(moment(randomUUID(), "policyA", 2, null), newPublishIdentity(randomUUID), null, true);
    expect(limited.kind).toBe("limited");
    expect(client.breaker.state().kind).toBe("limited");
    const refused = await client.publish(moment(randomUUID(), "policyA", 2, null), newPublishIdentity(randomUUID), null, true);
    expect(refused.kind).toBe("refused");
  });

  test("30 publishes per network /24 per hour across guests, the 31st is limited", async () => {
    for (let i = 0; i < 30; i += 1) {
      const r = await shares(stack, installSecret(), `192.0.3.${String(i + 1)}`).publish(moment(randomUUID(), "policyA", 2, null), newPublishIdentity(randomUUID), null, true);
      expect(r.kind, `publish ${String(i + 1)}`).toBe("ok");
    }
    const over = await shares(stack, installSecret(), "192.0.3.200").publish(moment(randomUUID(), "policyA", 2, null), newPublishIdentity(randomUUID), null, true);
    expect(over.kind).toBe("limited");
  });

  test("live share count and bytes, rate rows and the database footprint refuse new work when full", async () => {
    await admin.query("update branchlab.capacity set used = ceiling - 1 where resource = 'share-count'");
    expect((await shares(stack, installSecret(), "192.0.4.1").publish(moment(randomUUID(), "policyA", 2, null), newPublishIdentity(randomUUID), null, true)).kind).toBe("ok");
    const full = await post(stack, "share", JSON.stringify({ op: "publish", publishId: randomUUID(), capability: newPublishIdentity(randomUUID).capability, moment: JSON.parse(new TextDecoder().decode(moment(randomUUID(), "policyA", 2, null))) }), installSecret(), "192.0.4.2");
    expect(full.status).toBe(503);
    await admin.query("update branchlab.capacity set used = 0 where resource = 'share-count'");
    await admin.query("update branchlab.capacity set used = ceiling - 10 where resource = 'share-bytes'");
    expect((await post(stack, "share", JSON.stringify({ op: "publish", publishId: randomUUID(), capability: newPublishIdentity(randomUUID).capability, moment: JSON.parse(new TextDecoder().decode(moment(randomUUID(), "policyA", 2, null))) }), installSecret(), "192.0.4.3")).status).toBe(503);
    await admin.query("update branchlab.capacity set used = 0 where resource = 'share-bytes'");
    await admin.query("update branchlab.capacity set used = ceiling where resource = 'rate-rows'");
    expect((await post(stack, "share", JSON.stringify({ op: "read", capability: newPublishIdentity(randomUUID).capability }), installSecret(), "192.0.4.4")).status).toBe(503);
    await admin.query("update branchlab.capacity set used = (select count(*) from branchlab.rate_buckets) where resource = 'rate-rows'");
    await admin.query("update branchlab.capacity set ceiling = 1024, checked_at = now() - interval '2 hours' where resource = 'db-bytes'");
    expect((await shares(stack, installSecret(), "192.0.4.5").publish(moment(randomUUID(), "policyA", 2, null), newPublishIdentity(randomUUID), null, true)).kind).toBe("unavailable");
    // The refusal rolled back with its transaction; the maintenance job records the measured footprint.
    await admin.script("set role branchlab_maintenance; select branchlab_api.maintenance_run(100); reset role;");
    const measured = await admin.query("select used > 1024 from branchlab.capacity where resource = 'db-bytes'");
    expect(measured.rows[0]?.[0]).toBe("t");
  });

});

describe("trusted from-zero verifier and aggregate-only reads", () => {
  let stack: Stack;
  let admin: PgConnection;
  const ed = edition();
  beforeAll(async () => {
    stack = await startStack();
    admin = await stack.admin();
  }, 120_000);
  afterAll(async () => {
    admin.close();
    await stack.stop();
  });

  test("a consented legal first attempt is replayed from zero and inserted once; the raw log is discarded", async () => {
    const secret = installSecret();
    const e = attempt(ed, { seat: "ops", trace: "policyA" });
    const b = benchmarks(stack, secret, "198.18.0.1");
    const r = await b.submit(new TextEncoder().encode(attemptBody(e)));
    expect(r.kind).toBe("ok");
    if (r.kind !== "ok") return;
    expect(r.value.receipt.metrics.ttrMs).toBe(attemptMetrics(ed, "ops", "policyA").ttrMs);
    expect(r.value.receipt.replayed).toBe(false);
    const retry = await b.submit(new TextEncoder().encode(attemptBody(e)));
    expect(retry.kind === "ok" && retry.value.receipt.replayed && retry.value.receipt.attemptId === r.value.receipt.attemptId).toBe(true);
    const second = await b.submit(new TextEncoder().encode(attemptBody(attempt(ed, { seat: "ops", trace: "policyB" }))));
    expect(second.kind === "content" && second.status === 409 && second.code === "duplicate").toBe(true);
    const cols = await admin.query("select column_name from information_schema.columns where table_schema = 'branchlab' and table_name = 'attempts'");
    expect(cols.rows.map((x) => x[0])).not.toContain("rows");
    expect(await count(admin, "select count(*) from branchlab.attempts")).toBe(1);
    expect(stack.logs()).not.toContain(secret);
  });

  test("concurrent identical retries produce one receipt and one row", async () => {
    const secret = installSecret();
    const body = attemptBody(attempt(ed, { seat: "talk", trace: "policyA" }));
    const all = await Promise.all([1, 2, 3].map(() => post(stack, "verify", body, secret, "198.18.1.1")));
    const bodies = await Promise.all(all.map((x) => x.json() as Promise<{ ok: boolean; receipt?: { attemptId: string } }>));
    expect(all.map((x) => x.status)).toEqual([200, 200, 200]);
    expect(new Set(bodies.map((x) => x.receipt?.attemptId)).size).toBe(1);
    expect(await count(admin, "select count(*) from branchlab.attempts where seat = 'talk'")).toBe(1);
  });

  test("tampered, forged, exposed, late, illegal and unfinished logs never enter a cohort", async () => {
    const cases: [string, string][] = [
      ["integrity", attemptBody(attempt(ed, { seat: "ops", trace: "policyB", claimed: "tampered" }))],
      ["boundary", attemptBody(attempt(ed, { seat: "ops", trace: "policyB", boundary: "forged" }))],
      ["ineligible", attemptBody(attempt(ed, { seat: "ops", trace: "policyB", exposure: ["fork"] }))],
      ["ineligible", attemptBody(attempt(ed, { seat: "ops", trace: "policyB", firstAttempt: false }))],
      ["start-mismatch", attemptBody({ ...attempt(ed, { seat: "ops", trace: "policyB" }), start: { ...attemptStart(officialStart(ed, "ops", today())), seed: "999" } })],
    ];
    const old = new Date(Date.now() - 3 * 86400_000).toISOString().slice(0, 10);
    cases.push(["late", attemptBody(attempt(ed, { seat: "ops", trace: "policyB", day: old }))]);
    const illegal = attempt(ed, { seat: "ops", trace: "policyB" });
    cases.push(["illegal", attemptBody({ ...illegal, rows: illegal.rows.map((r, i) => (i === 1 ? [r[0], r[1], "no-such-verb", r[3]] as const : r)) })]);
    const unfinished = attempt(ed, { seat: "ops", trace: "policyB" });
    cases.push(["boundary", attemptBody({ ...unfinished, rows: unfinished.rows.slice(0, -1) })]);
    let i = 0;
    for (const [code, body] of cases) {
      i += 1;
      const r = await post(stack, "verify", body, installSecret(), `198.19.${String(i)}.1`);
      const j = (await r.json()) as { error?: { code: string } };
      expect(j.error?.code, code).toBe(code);
      expect(r.status).toBe(422);
    }
    expect(await count(admin, "select count(*) from branchlab.attempts where seat = 'ops'")).toBe(1);
  });

  test("three verifier requests per guest, day and seat; the fourth is limited", async () => {
    const secret = installSecret();
    const statuses: number[] = [];
    for (let i = 0; i < 4; i += 1) statuses.push((await post(stack, "verify", attemptBody(attempt(ed, { seat: "ops", trace: "policyB", claimed: "tampered" })), secret, `198.20.${String(i)}.1`)).status);
    expect(statuses).toEqual([422, 422, 422, 429]);
  });

  test("29 non-null TTRs plus one unresolved show the count only; the 30th shows median, denominator and own percentile", async () => {
    const tuple = cohortTuple(attempt(ed, { seat: "ops", trace: "policyA" }).start);
    await admin.query("delete from branchlab.attempts");
    const a = attemptMetrics(ed, "ops", "policyA").ttrMs ?? -1;
    const b = attemptMetrics(ed, "ops", "policyB").ttrMs ?? -1;
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    const submit = async (trace: "policyA" | "policyB" | "baseline", n: number) => {
      const secret = installSecret();
      const r = await benchmarks(stack, secret, `10.${String(Math.floor(n / 250))}.${String(n % 250)}.1`).submit(new TextEncoder().encode(attemptBody(attempt(ed, { seat: "ops", trace }))));
      expect(r.kind, `${trace} ${String(n)}`).toBe("ok");
      return secret;
    };
    let n = 0;
    await submit("baseline", (n += 1));
    for (let i = 0; i < 15; i += 1) await submit("policyA", (n += 1));
    const mine: string[] = [];
    for (let i = 0; i < 14; i += 1) mine.push(await submit("policyB", (n += 1)));
    const reader = benchmarks(stack, installSecret(), "100.64.0.1");
    const at29 = await reader.aggregate(tuple, "ttr", false, true);
    expect(at29.kind).toBe("ok");
    if (at29.kind !== "ok") return;
    expect(at29.value).toMatchObject({ count: 29, sufficient: false, unresolved: 1, attempts: 30, median: null, own: null });
    const last = await submit("policyB", (n += 1));
    const own = benchmarks(stack, last, "100.64.0.2");
    const at30 = await own.aggregate(tuple, "ttr", true, true);
    expect(at30.kind).toBe("ok");
    if (at30.kind !== "ok") return;
    // Independent oracle: 15 × a and 15 × b, so the median is the midpoint and a verified b is ≥ exactly 15 of 30.
    expect(at30.value).toMatchObject({ count: 30, sufficient: true, unresolved: 1, attempts: 31, median: (a + b) / 2, window: today(), seat: "ops" });
    expect(at30.value.own).toEqual({ value: b, atLeast: 15 });
    const failedA = attemptMetrics(ed, "ops", "policyA").failedOrders;
    const failedB = attemptMetrics(ed, "ops", "policyB").failedOrders;
    expect(at30.value.companions).toEqual({ failedOrders: (failedA + failedB) / 2, featureLossMs: (attemptMetrics(ed, "ops", "policyA").featureLossMs + attemptMetrics(ed, "ops", "policyB").featureLossMs) / 2 });
    const pub = await reader.aggregate(tuple, "ttr", true, true);
    expect(pub.kind === "ok" && pub.value.own === null && pub.value.median === (a + b) / 2).toBe(true);
    // Every differing cohort field selects a different, empty cohort.
    for (let f = 0; f < tuple.length; f += 1) {
      if (f === 9) continue;
      const changed = tuple.map((x, i) => (i === f ? (i === 0 ? "2001-01-01" : /^[0-9a-f]{64}$/.test(x) ? "f".repeat(64) : `${x}x`) : x)) as unknown as typeof tuple;
      expect(cohortId(changed)).not.toBe(cohortId(tuple));
      const r = await reader.aggregate(changed, "ttr", false, true);
      expect(r.kind === "ok" && r.value.count === 0, `field ${String(f)}`).toBe(true);
    }
    const wrongMetric = await reader.aggregate(tuple, "first-update", false, true);
    expect(wrongMetric.kind === "content" && wrongMetric.status === 400).toBe(true);
    expect(jcsBytes(tuple as unknown as never).length).toBeGreaterThan(0);
  }, 120_000);
});

describe("an unreviewed edition has no official cohort", () => {
  let stack: Stack;
  beforeAll(async () => {
    stack = await startStack({ reviewed: false });
  }, 120_000);
  afterAll(async () => {
    await stack.stop();
  });
  test("the verifier refuses with unsupported", async () => {
    const r = await post(stack, "verify", attemptBody(attempt(edition(false), { seat: "ops", trace: "policyA" })), installSecret());
    expect(r.status).toBe(422);
    expect(((await r.json()) as { error: { code: string } }).error.code).toBe("unsupported");
  });
});
