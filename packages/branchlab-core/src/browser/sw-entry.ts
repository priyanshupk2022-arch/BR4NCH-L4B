/**
 * Service-worker entry: binds the offline preparation worker to its global scope. Built to
 * `dist/sw.js` by `tools/edition/build.mjs`.
 */
import { installServiceWorker } from "./sw.ts";

installServiceWorker(globalThis as unknown as Parameters<typeof installServiceWorker>[0]);
