/**
 * Repository-scoped service worker for "Make available offline" (03 §4 "Offline arrival", §8
 * "Delivery atomics"). Built as a classic script to `dist/sw.js`, so its scope is the
 * installation base. On an explicit request from the page it stages every file of the edition
 * manifest into a new cache namespace, checks each SHA-256, and only then switches one ready
 * marker. A failed or interrupted preparation deletes its own staging cache and leaves the
 * previous ready edition in use. Only same-scope static GETs are ever served from the cache.
 */

interface WaitEvent extends Event {
  waitUntil(promise: Promise<unknown>): void;
}
interface FetchRequestEvent extends WaitEvent {
  readonly request: Request;
  respondWith(response: Promise<Response> | Response): void;
}
interface PageMessageEvent extends WaitEvent {
  readonly data: unknown;
  readonly ports: readonly MessagePort[];
}
interface WorkerScope {
  readonly registration: { readonly scope: string };
  readonly clients: { claim(): Promise<void> };
  skipWaiting(): Promise<void>;
  addEventListener(type: "install" | "activate", listener: (event: WaitEvent) => void): void;
  addEventListener(type: "fetch", listener: (event: FetchRequestEvent) => void): void;
  addEventListener(type: "message", listener: (event: PageMessageEvent) => void): void;
}

export interface ManifestFile {
  readonly path: string;
  readonly bytes: number;
  readonly sha256: string;
}

export type PrepareReply =
  | { readonly ok: true; readonly buildId: string; readonly files: number; readonly bytes: number }
  | { readonly ok: false; readonly reason: string; readonly path: string | null };

export type StatusReply = { readonly ok: true; readonly ready: string | null };

const MARKER_KEY = "__branchlab_ready__";

function hex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function parseManifest(value: unknown): { buildId: string; files: ManifestFile[] } {
  if (typeof value !== "object" || value === null) throw new Error("edition manifest is not an object");
  const buildId: unknown = Reflect.get(value, "buildId");
  const files: unknown = Reflect.get(value, "files");
  if (typeof buildId !== "string" || !/^[0-9a-f]{12}$/.test(buildId)) throw new Error("edition manifest has no build ID");
  if (!Array.isArray(files) || files.length === 0) throw new Error("edition manifest lists no files");
  const list = files.map((f: unknown, i): ManifestFile => {
    const path: unknown = typeof f === "object" && f !== null ? Reflect.get(f, "path") : undefined;
    const bytes: unknown = typeof f === "object" && f !== null ? Reflect.get(f, "bytes") : undefined;
    const sha256: unknown = typeof f === "object" && f !== null ? Reflect.get(f, "sha256") : undefined;
    if (typeof path !== "string" || path.startsWith("/") || path.includes("..") || typeof bytes !== "number" || typeof sha256 !== "string" || !/^[0-9a-f]{64}$/.test(sha256)) {
      throw new Error(`edition manifest entry ${String(i)} is malformed`);
    }
    return { path, bytes, sha256 };
  });
  return { buildId, files: list };
}

export function installServiceWorker(scope: WorkerScope): void {
  const base = scope.registration.scope;
  const scopePath = new URL(base).pathname;
  const prefix = `branchlab:${scopePath}:`;
  const markerCache = `${prefix}ready`;
  const markerUrl = new URL(MARKER_KEY, base).href;

  async function readMarker(): Promise<{ readonly cache: string; readonly buildId: string } | null> {
    const cache = await caches.open(markerCache);
    const hit = await cache.match(markerUrl);
    if (hit === undefined) return null;
    const value: unknown = await hit.json();
    const name: unknown = typeof value === "object" && value !== null ? Reflect.get(value, "cache") : undefined;
    const buildId: unknown = typeof value === "object" && value !== null ? Reflect.get(value, "buildId") : undefined;
    if (typeof name !== "string" || typeof buildId !== "string") return null;
    return { cache: name, buildId };
  }

  async function prepare(): Promise<PrepareReply> {
    const manifestUrl = new URL("edition-manifest.json", base).href;
    const response = await fetch(manifestUrl, { cache: "no-store" });
    if (!response.ok) return { ok: false, reason: `the edition manifest answered ${String(response.status)}`, path: "edition-manifest.json" };
    const manifestBytes = await response.arrayBuffer();
    const manifest = parseManifest(JSON.parse(new TextDecoder().decode(manifestBytes)));
    const name = `${prefix}edition:${manifest.buildId}:${String(Date.now())}`;
    const staging = await caches.open(name);
    let total = 0;
    try {
      await staging.put(manifestUrl, new Response(manifestBytes, { headers: { "content-type": "application/json" } }));
      for (const file of manifest.files) {
        if (file.path === "sw.js") continue;
        const url = new URL(file.path, base).href;
        const r = await fetch(url, { cache: "reload" });
        if (!r.ok) throw Object.assign(new Error(`answered ${String(r.status)}`), { path: file.path });
        const body = await r.arrayBuffer();
        if (body.byteLength !== file.bytes) throw Object.assign(new Error(`has ${String(body.byteLength)} bytes, the manifest says ${String(file.bytes)}`), { path: file.path });
        const digest = hex(await crypto.subtle.digest("SHA-256", body));
        if (digest !== file.sha256) throw Object.assign(new Error("does not match its SHA-256 in the manifest"), { path: file.path });
        const headers = { "content-type": r.headers.get("content-type") ?? "application/octet-stream" };
        await staging.put(url, new Response(body, { headers }));
        if (file.path === "index.html") await staging.put(base, new Response(body, { headers }));
        total += body.byteLength;
      }
    } catch (error) {
      await caches.delete(name);
      const path: unknown = typeof error === "object" && error !== null ? Reflect.get(error, "path") : undefined;
      return { ok: false, reason: error instanceof Error ? error.message : String(error), path: typeof path === "string" ? path : null };
    }
    // One write switches the ready edition; nothing before this line is visible to fetches.
    const marker = await caches.open(markerCache);
    await marker.put(markerUrl, new Response(JSON.stringify({ cache: name, buildId: manifest.buildId }), { headers: { "content-type": "application/json" } }));
    for (const key of await caches.keys()) {
      if (key.startsWith(`${prefix}edition:`) && key !== name) await caches.delete(key);
    }
    return { ok: true, buildId: manifest.buildId, files: manifest.files.length, bytes: total };
  }

  scope.addEventListener("install", (event) => {
    event.waitUntil(scope.skipWaiting());
  });
  scope.addEventListener("activate", (event) => {
    event.waitUntil(scope.clients.claim());
  });

  scope.addEventListener("message", (event) => {
    const port = event.ports[0];
    const op: unknown = typeof event.data === "object" && event.data !== null ? Reflect.get(event.data, "op") : undefined;
    if (port === undefined) return;
    if (op === "status") {
      event.waitUntil(readMarker().then((m) => port.postMessage({ ok: true, ready: m?.buildId ?? null } satisfies StatusReply)));
      return;
    }
    if (op === "prepare") {
      event.waitUntil(
        prepare().then(
          (reply) => port.postMessage(reply),
          (error: unknown) => port.postMessage({ ok: false, reason: error instanceof Error ? error.message : String(error), path: null } satisfies PrepareReply),
        ),
      );
    }
  });

  scope.addEventListener("fetch", (event) => {
    const request = event.request;
    if (request.method !== "GET") return;
    const url = new URL(request.url);
    if (!url.href.startsWith(base) || url.pathname.endsWith("/sw.js")) return;
    event.respondWith(
      (async () => {
        const marker = await readMarker();
        if (marker === null) return fetch(request);
        const cache = await caches.open(marker.cache);
        // Fragments never reach the network and queries are not part of a static asset's identity.
        const hit = await cache.match(`${url.origin}${url.pathname}`);
        return hit ?? fetch(request);
      })(),
    );
  });
}
