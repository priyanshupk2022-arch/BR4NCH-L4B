/**
 * QA shell fixture switch (07 M4 `tools/qa/browser/shell-fixtures.ts`). Development and test
 * only: the production entry never imports this file, `fixtures/ui/` or the test hook below.
 *
 * Routes mirror the product fragments where they exist and add one per remaining screen:
 *   #/  #/seat/opsarena  #/seat/talktrack  #/verify  #/postmortem  #/shared  #/maker
 * each with an optional `?fixture=<id>`. Screen intents map to the next recorded fixture.
 */
import { FIXTURES, fixtureById, fixturesFor } from "../../../fixtures/ui/index.ts";
import type { Fixture, ScreenId } from "../../../fixtures/ui/index.ts";

export const SCREEN_ROUTES: readonly (readonly [ScreenId, string, string])[] = [
  ["launcher", "#/", "Launcher"],
  ["ops", "#/seat/opsarena", "OpsArena"],
  ["talk", "#/seat/talktrack", "TalkTrack"],
  ["verify", "#/verify", "Verification"],
  ["postmortem", "#/postmortem", "Postmortem"],
  ["shared", "#/shared", "Shared"],
  ["maker", "#/maker", "Maker"],
];

const DEFAULTS: Readonly<Record<ScreenId, string>> = {
  launcher: "launcher-first-visit",
  ops: "ops-0000-entry",
  talk: "talk-0000-entry",
  verify: "verify-draft",
  postmortem: "postmortem-original",
  shared: "shared-verified",
  maker: "maker-no-key",
};

export type QaRoute = { readonly kind: "screen"; readonly fixture: Fixture } | { readonly kind: "not-found"; readonly hash: string };

/** Parse a QA hash into a screen and fixture. Pure and total. */
export function parseQaHash(hash: string): QaRoute {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  const [path = "", query = ""] = raw.split("?");
  const route = `#${path === "" ? "/" : path}`;
  const entry = SCREEN_ROUTES.find(([, r]) => r === route || `${r}/` === route);
  if (entry === undefined) return { kind: "not-found", hash };
  const screen = entry[0];
  const wanted = new URLSearchParams(query).get("fixture");
  const fixture = fixtureById(wanted ?? DEFAULTS[screen]);
  if (fixture === undefined || fixture.screen !== screen) return { kind: "not-found", hash };
  return { kind: "screen", fixture };
}

export function routeFor(fixture: Fixture): string {
  const entry = SCREEN_ROUTES.find(([s]) => s === fixture.screen);
  if (entry === undefined) throw new RangeError(`No QA route for screen ${fixture.screen}.`);
  return `${entry[1]}?fixture=${encodeURIComponent(fixture.id)}`;
}

export function titleForScreen(screen: ScreenId): string {
  return SCREEN_ROUTES.find(([s]) => s === screen)?.[2] ?? "QA shell";
}

export interface Transition {
  readonly next: Fixture | null;
  readonly message: string;
}

/** Resolve a screen intent against the fixture's recorded continuations. */
export function transition(from: Fixture, key: string): Transition {
  const targetId = from.next[key];
  if (targetId === undefined) {
    const recorded = Object.keys(from.next);
    return {
      next: null,
      message:
        recorded.length === 0
          ? `“${key}” has no recorded continuation from ${from.id}. Nothing changed and no time was used.`
          : `“${key}” has no recorded continuation from ${from.id}. Recorded: ${recorded.join(", ")}. Nothing changed and no time was used.`,
    };
  }
  const next = fixtureById(targetId);
  if (next === undefined) throw new RangeError(`Fixture ${from.id} points at missing fixture ${targetId}.`);
  return { next, message: `Recorded continuation: ${from.id} → ${next.id}.` };
}

export { FIXTURES, fixtureById, fixturesFor };
export type { Fixture, ScreenId };
