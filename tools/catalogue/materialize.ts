/**
 * Materialize the Edition-1 flagship documents from the four labelled JSON blocks in
 * `blueprint/05-scenarios-and-seeds.md` §1 (`wire:common`, `wire:variation`, `wire:ops`,
 * `wire:talk`). Each output takes the 13 `header` members of its seat block, then `common`,
 * `variation` and that block's `witnesses`: exactly 16 top-level members.
 *
 * The blueprint is read-only. This module only reads it; `--write` lays the two files out in
 * `scenarios/` as compact one-record-per-line UTF-8 and `--check` proves the files on disk
 * carry exactly the blueprint's canonical content.
 *
 *   node tools/catalogue/materialize.ts --check
 *   node tools/catalogue/materialize.ts --write
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { hashJson, jcs, parseCanonicalText } from "../../packages/branchlab-core/src/contracts/canonical.ts";
import type { Json, JsonObject } from "../../packages/branchlab-core/src/contracts/canonical.ts";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const BLUEPRINT = join(ROOT, "blueprint", "05-scenarios-and-seeds.md");
export type WireBlock = "common" | "variation" | "ops" | "talk";
export type FlagshipSeat = "ops" | "talk";

/** Header member order of 05 §1 (13 members). */
export const HEADER_MEMBERS = [
  "formatVersion", "scenarioId", "scenarioVersion", "incidentId", "seat", "engineCompatibility", "generatorVersion",
  "rubricVersion", "author", "license", "licenseNotice", "fictionalSourceNote", "objective",
] as const;

export class MaterializeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MaterializeError";
  }
}

function asObject(value: Json, label: string): JsonObject {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new MaterializeError(`${label} is not a JSON object`);
  return value as JsonObject;
}

/** Extract one labelled block. Exactly one occurrence must exist. */
export function wireBlock(markdown: string, name: WireBlock): Json {
  const marker = `<!-- wire:${name} -->\n\`\`\`json\n`;
  const first = markdown.indexOf(marker);
  if (first < 0) throw new MaterializeError(`blueprint block wire:${name} not found`);
  if (markdown.indexOf(marker, first + marker.length) >= 0) throw new MaterializeError(`blueprint block wire:${name} occurs twice`);
  const start = first + marker.length;
  const end = markdown.indexOf("\n```", start);
  if (end < 0) throw new MaterializeError(`blueprint block wire:${name} is not closed`);
  return parseCanonicalText(markdown.slice(start, end));
}

/** Assemble one seat document as a plain JSON object (16 members, header first). */
export function assembleFlagship(markdown: string, seat: FlagshipSeat): JsonObject {
  const block = asObject(wireBlock(markdown, seat), `wire:${seat}`);
  const keys = Object.keys(block).sort();
  if (keys.join(",") !== "header,witnesses") throw new MaterializeError(`wire:${seat} must hold exactly header and witnesses, found ${keys.join(",")}`);
  const header = asObject(block["header"] ?? null, `wire:${seat}.header`);
  const headerKeys = Object.keys(header);
  if (headerKeys.length !== HEADER_MEMBERS.length || HEADER_MEMBERS.some((k) => !headerKeys.includes(k))) {
    throw new MaterializeError(`wire:${seat}.header must hold exactly the 13 header members`);
  }
  const doc: Record<string, Json> = {};
  for (const k of HEADER_MEMBERS) doc[k] = header[k] ?? null;
  doc["common"] = wireBlock(markdown, "common");
  doc["variation"] = wireBlock(markdown, "variation");
  doc["witnesses"] = block["witnesses"] ?? null;
  return doc;
}

/**
 * Compact one-record-per-line layout: objects that are not array elements are expanded one
 * member per line; arrays holding objects put one element per line. A record (an object
 * inside an array) stays on one line, except a top-level witness set, whose traces expand so
 * that every input and check is its own line. Key order follows the source block.
 */
export function formatScenario(doc: Json): string {
  const compact = (v: Json): string => JSON.stringify(v);
  const render = (v: Json, indent: string, inArray: boolean, depth: number): string => {
    const inner = `${indent}  `;
    if (Array.isArray(v)) {
      const items = v as readonly Json[];
      if (!items.some((x) => typeof x === "object" && x !== null)) return compact(v);
      return `[\n${items.map((x) => `${inner}${render(x, inner, true, depth + 1)}`).join(",\n")}\n${indent}]`;
    }
    if (typeof v === "object" && v !== null && (!inArray || depth <= 2)) {
      const entries = Object.entries(v as JsonObject);
      return `{\n${entries.map(([k, x]) => `${inner}${JSON.stringify(k)}: ${render(x ?? null, inner, false, depth + 1)}`).join(",\n")}\n${indent}}`;
    }
    return compact(v);
  };
  return `${render(doc, "", false, 0)}\n`;
}

export function flagshipPath(doc: JsonObject): string {
  const id = doc["scenarioId"];
  if (typeof id !== "string") throw new MaterializeError("scenarioId is not a string");
  return join(ROOT, "scenarios", `${id}.scenario.json`);
}

/** The canonical-input table and the two shared digests published at the end of 05 §8. */
export interface PublishedDigests {
  readonly content: Readonly<Record<FlagshipSeat, { readonly bytes: number; readonly sha256: string }>>;
  readonly common: string;
  readonly pair: string;
}

export function publishedDigests(markdown: string): PublishedDigests {
  const row = (seat: FlagshipSeat): { bytes: number; sha256: string } => {
    const m = new RegExp(`^\\| ${seat} \\| (\\d+) \\| \`([0-9a-f]{64})\` \\|$`, "m").exec(markdown);
    if (m === null) throw new MaterializeError(`published canonical-input row for ${seat} not found`);
    return { bytes: Number(m[1]), sha256: m[2] ?? "" };
  };
  const common = /Shared common digest `([0-9a-f]{64})`/.exec(markdown)?.[1];
  const pair = /Connected pair digest `([0-9a-f]{64})`/.exec(markdown)?.[1];
  if (common === undefined || pair === undefined) throw new MaterializeError("published common or pair digest not found");
  return { content: { ops: row("ops"), talk: row("talk") }, common, pair };
}

export function readBlueprint(): string {
  return readFileSync(BLUEPRINT, "utf8");
}

function main(mode: string | undefined): number {
  const md = readBlueprint();
  const published = publishedDigests(md);
  let failed = false;
  for (const seat of ["ops", "talk"] as const) {
    const doc = assembleFlagship(md, seat);
    const canonical = jcs(doc);
    const bytes = new TextEncoder().encode(canonical).length;
    const sha = hashJson(doc);
    const expected = published.content[seat];
    if (bytes !== expected.bytes || sha !== expected.sha256) {
      console.error(`${seat}: assembled canonical input ${String(bytes)} bytes ${sha} differs from the published ${String(expected.bytes)} ${expected.sha256}`);
      failed = true;
      continue;
    }
    const path = flagshipPath(doc);
    if (mode === "--write") {
      writeFileSync(path, formatScenario(doc), "utf8");
      console.log(`wrote ${path} (${String(bytes)} canonical bytes, ${sha})`);
    } else {
      const onDisk = hashJson(parseCanonicalText(readFileSync(path, "utf8")));
      if (onDisk !== sha) {
        console.error(`${path}: canonical content ${onDisk} differs from blueprint ${sha}`);
        failed = true;
      } else console.log(`OK ${path} matches blueprint canonical content ${sha}`);
    }
  }
  return failed ? 1 : 0;
}

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exitCode = main(process.argv[2]);
}
