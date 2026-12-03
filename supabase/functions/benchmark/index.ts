/** Aggregate-only community comparison reads (03 §5 "Read contract", AC-34). */
import { context, start } from "../_shared/deno.ts";
import { handleBenchmark } from "../_shared/gateway.ts";

const ctx = context();
start((request) => handleBenchmark(ctx, request));
