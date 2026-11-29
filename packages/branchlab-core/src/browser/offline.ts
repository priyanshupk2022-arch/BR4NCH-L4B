/**
 * Page side of "Make available offline" (03 §4 "Offline arrival", 06a S1 "Make available
 * offline shows Ready only after all base assets pass checks"). Registers the repository-scoped
 * service worker only on an explicit request, and reports Ready only when the worker has
 * verified every file of this build. The portable single file never registers a worker.
 */
import type { PrepareReply, StatusReply } from "./sw.ts";

export type OfflineState =
  | { readonly state: "portable" }
  | { readonly state: "unsupported"; readonly detail: string }
  | { readonly state: "available"; readonly detail: string | null }
  | { readonly state: "preparing" }
  | { readonly state: "ready"; readonly buildId: string }
  | { readonly state: "failed"; readonly detail: string };

const REPLY_TIMEOUT_MS = 120_000;

export function offlineSupport(): "portable" | "unsupported" | "service-worker" {
  if (location.protocol === "file:") return "portable";
  if (!("serviceWorker" in navigator) || !isSecureContext) return "unsupported";
  return "service-worker";
}

function ask<T>(worker: ServiceWorker, message: { readonly op: "status" | "prepare" }): Promise<T> {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => reject(new Error("the offline worker did not answer")), REPLY_TIMEOUT_MS);
    channel.port1.onmessage = (event: MessageEvent<T>) => {
      clearTimeout(timer);
      resolve(event.data);
    };
    worker.postMessage(message, [channel.port2]);
  });
}

/** Current offline status for this build, without registering anything. */
export async function offlineStatus(buildId: string): Promise<OfflineState> {
  const support = offlineSupport();
  if (support === "portable") return { state: "portable" };
  if (support === "unsupported") return { state: "unsupported", detail: "this browser cannot keep a verified offline copy; download the offline edition instead" };
  const registration = await navigator.serviceWorker.getRegistration("./");
  const worker = registration?.active ?? null;
  if (worker === null) return { state: "available", detail: null };
  const reply = await ask<StatusReply>(worker, { op: "status" });
  if (reply.ready === buildId) return { state: "ready", buildId };
  if (reply.ready === null) return { state: "available", detail: null };
  return { state: "available", detail: `an older build (${reply.ready}) is ready offline; prepare again to update` };
}

/** Register the worker, stage and verify the whole edition, and report the result. */
export async function prepareOffline(buildId: string): Promise<OfflineState> {
  const support = offlineSupport();
  if (support !== "service-worker") return offlineStatus(buildId);
  try {
    await navigator.serviceWorker.register("./sw.js", { scope: "./" });
    const registration = await navigator.serviceWorker.ready;
    const worker = registration.active;
    if (worker === null) return { state: "failed", detail: "the offline worker did not start" };
    const reply = await ask<PrepareReply>(worker, { op: "prepare" });
    if (!reply.ok) return { state: "failed", detail: `${reply.path === null ? "" : `${reply.path} `}${reply.reason}; the previous offline copy, if any, is unchanged` };
    if (reply.buildId !== buildId) return { state: "available", detail: `the server now has build ${reply.buildId}; reload to use it` };
    return { state: "ready", buildId: reply.buildId };
  } catch (error) {
    return { state: "failed", detail: error instanceof Error ? error.message : String(error) };
  }
}
