/**
 * Trusted from-zero Daily verifier (03 §5 "Verifier protocol", AC-33). The pinned edition is
 * loaded from the scenario bytes deployed with this function and checked against its manifest
 * before the server accepts a request.
 */
import { verifierEdition } from "../../../packages/branchlab-core/src/cloud/edition.ts";
import type { EditionManifest } from "../../../packages/branchlab-core/src/cloud/edition.ts";
import { context, start } from "../_shared/deno.ts";
import { handleVerify } from "../_shared/gateway.ts";

const manifestUrl = new URL(Deno.env.get("BRANCHLAB_VERIFIER_MANIFEST") ?? "./edition.json", import.meta.url);
const manifest = JSON.parse(await Deno.readTextFile(manifestUrl)) as EditionManifest;
const files = await Promise.all(manifest.files.map((f) => Deno.readFile(new URL(f, manifestUrl))));
const ctx = { ...context(), edition: verifierEdition(files, manifest) };
start((request) => handleVerify(ctx, request));
