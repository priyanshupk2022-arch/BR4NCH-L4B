/**
 * Dedicated-worker entry: binds the pure handler to the worker global scope.
 */
import { installWorker } from "./engine.ts";
import type { WorkerRequest, WorkerResponse } from "./engine.ts";

installWorker(globalThis as unknown as { onmessage: ((event: { data: WorkerRequest }) => void) | null; postMessage(message: WorkerResponse): void });
