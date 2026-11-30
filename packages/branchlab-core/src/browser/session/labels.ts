/**
 * Small shared wording helpers for the session layer, kept free of the seat view models so the
 * store (entry chunk) and the lazily loaded debrief can both use them.
 */
import type { JournalRow } from "../../contracts/replay.ts";
import type { CompiledScenario } from "../../engine/model.ts";
import { splitCut } from "../../engine/replay.ts";

/** Readable words for a scenario identifier, e.g. `release-trigger` → "Release trigger". */
export function humanize(symbol: string): string {
  const words = symbol.split("-").join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** One accepted input in words: catalogue action label, wait length, read, diagnose or finish; a cut wait says so. */
export function rowLabel(c: CompiledScenario, row: JournalRow): string {
  const { clean, cut } = splitCut(row.args);
  const field = (name: string): unknown => (typeof clean === "object" && clean !== null && !Array.isArray(clean) ? (clean as Readonly<Record<string, unknown>>)[name] : null);
  let base: string;
  if (row.verb === "wait") {
    const ticks = field("ticks");
    base = typeof ticks === "number" ? `wait ${String(ticks * 30)}s` : "wait";
  } else if (row.verb === "read") base = "read evidence";
  else if (row.verb === "finish") {
    const intent = field("intent");
    base = `finish${typeof intent === "string" ? ` · ${intent}` : ""}`;
  } else if (row.verb === "diagnose") base = "submit diagnosis";
  else base = c.actions.get(row.verb)?.label ?? humanize(row.verb);
  return cut === null ? base : `${base} (cuts the previous wait after ${String(cut * 30)}s)`;
}
