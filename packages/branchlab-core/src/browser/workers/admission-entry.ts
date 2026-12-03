/**
 * Dedicated admission worker entry (03 §7 "a cancellable dedicated worker with no network port").
 * Network constructors are removed from this worker's global scope before any candidate byte
 * is read, so admitted content cannot reach the network from here.
 */
import { installAdmissionWorker } from "./admission.ts";
import type { AdmissionMessage, AdmissionRequest } from "./admission.ts";

for (const name of ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "importScripts", "WebTransport"]) {
  Object.defineProperty(globalThis, name, { value: undefined, configurable: false, writable: false });
}
installAdmissionWorker(globalThis as unknown as { onmessage: ((event: { data: AdmissionRequest }) => void) | null; postMessage(message: AdmissionMessage): void });
