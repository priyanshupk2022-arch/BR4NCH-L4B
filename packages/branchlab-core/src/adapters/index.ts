/**
 * Optional adapters (03 §§4–7). Browser-only network code, kept out of the engine subpaths. Every
 * hosted adapter is disabled unless the deployment configures its URL; the BYOK Maker sends
 * nothing until a person holds a key in memory and confirms one request.
 */
export * from "./benchmark.ts";
export * from "./breaker.ts";
export * from "./config.ts";
export * from "./gemini.ts";
export * from "./generate.ts";
export * from "./http.ts";
export * from "./share.ts";
