/** Hosted share, read and return gateway (03 §5, AC-30/31/36). */
import { context, start } from "../_shared/deno.ts";
import { handleShare } from "../_shared/gateway.ts";

const ctx = context();
start((request) => handleShare(ctx, request));
