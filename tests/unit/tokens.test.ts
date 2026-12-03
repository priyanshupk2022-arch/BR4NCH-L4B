/**
 * 06b §2 tokens, the 172-alias projection-to-presentation registry and the contrast ledger,
 * recomputed from the token file with unrounded ratios.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { EASE, MOTION_MS } from "../../packages/branchlab-core/src/ui/motion.ts";
import { FAMILIES, REGISTRY, STATE_ROLES, aliasProperty, aliasValue, stateEntry } from "../../packages/branchlab-core/src/ui/states.ts";
import { GRAPHIC_INKS, PUBLISHED, SUBSTRATES, TEXT_INKS, contrast, hexToRgb } from "../support/contrast.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ui = join(root, "packages", "branchlab-core", "src", "ui");
const tokensCss = readFileSync(join(ui, "tokens.css"), "utf8");
const rootBlock = /:root\s*\{([^}]*)\}/.exec(tokensCss)?.[1] ?? "";
const tokens = new Map([...rootBlock.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1] ?? "", (m[2] ?? "").trim()]));

function resolve(name: string, depth = 0): string {
  const value = tokens.get(name);
  if (value === undefined) throw new RangeError(`token ${name} is not declared`);
  const ref = /^var\((--[a-z0-9-]+)\)$/.exec(value);
  if (ref?.[1] !== undefined && depth < 8) return resolve(ref[1], depth + 1);
  return value;
}

/**
 * Exact palette and sizing values. The colours are the founder-approved vibrant tactile palette
 * (PR #11, .kiro/steering/warm-ivory-ui.md), evolved from 06b §2 with the same roles, the same
 * contrast floors and the same target and focus sizes.
 */
const EXACT_TOKENS: Readonly<Record<string, string>> = {
  "--canvas": "#F8F5EE",
  "--sheet": "#FFFEFA",
  "--well": "#F1EDE3",
  "--float": "#FFFFFF",
  "--selection": "#EEEBFF",
  "--arming-surface": "#FFF0DA",
  "--ink": "#151A33",
  "--ink-secondary": "#2F3555",
  "--ink-caption": "#393F5F",
  "--spruce": "#03543A",
  "--ochre": "#733A00",
  "--oxide": "#8A0E2B",
  "--blue": "#3322A0",
  "--slate": "#3F4660",
  "--control-edge": "#6A7093",
  "--focus": "#4F46E5",
  "--action-hover": "#3730A3",
  "--action-down": "#2E2785",
  "--target": "2.75rem",
  "--focus-line": "3px",
  "--time-gutter": "7ch",
};

/** Vivid graphic colours carry rails, meters and edges, so each must clear 3:1 on every substrate. */
const VIVID = ["--emerald", "--teal", "--indigo", "--violet", "--amber", "--crimson"] as const;
/** Deep fills carry white text; tints sit behind text, so every text ink must clear 7:1 on each. */
const DEEP = ["--emerald-deep", "--indigo-deep", "--violet-deep", "--crimson-deep"] as const;
const TINTS = ["--emerald-tint", "--teal-tint", "--indigo-tint", "--violet-tint", "--amber-tint", "--crimson-tint"] as const;

describe("design tokens", () => {
  it.each(Object.entries(EXACT_TOKENS))("%s has the exact palette value", (name, value) => {
    expect(tokens.get(name)).toBe(value);
  });

  it("declares the sixteen state roles", () => {
    expect(STATE_ROLES).toHaveLength(16);
    for (const role of STATE_ROLES) expect(tokens.has(`--state-${role}`)).toBe(true);
  });

  it("keeps the motion runtime constants equal to the motion tokens", () => {
    for (const [key, ms] of Object.entries(MOTION_MS)) expect(tokens.get(`--motion-${key}`)).toBe(`${String(ms)}ms`);
    for (const [key, curve] of Object.entries(EASE)) expect(tokens.get(`--ease-${key}`)).toBe(curve);
  });

  it("has a forced-colours and a print rendering", () => {
    expect(tokensCss).toMatch(/@media \(forced-colors: active\)/);
    expect(tokensCss).toMatch(/@media print/);
  });
});

describe("projection-to-presentation registry", () => {
  it("lists exactly 172 aliases across nine families", () => {
    expect(REGISTRY).toHaveLength(172);
    expect(FAMILIES).toEqual(["shell", "time", "evidence", "people", "grade", "branch", "save", "practice", "maker"]);
    const counts = Object.fromEntries(FAMILIES.map((f) => [f, REGISTRY.filter((e) => e.family === f).length]));
    expect(counts).toEqual({ shell: 22, time: 20, evidence: 22, people: 18, grade: 14, branch: 20, save: 25, practice: 17, maker: 14 });
    expect(new Set(REGISTRY.map(aliasProperty)).size).toBe(172);
  });

  it("declares every alias in tokens.css with the same role, and no others", () => {
    for (const entry of REGISTRY) expect(tokens.get(aliasProperty(entry)), aliasProperty(entry)).toBe(aliasValue(entry.role));
    const registryBlock = rootBlock.slice(rootBlock.indexOf("Projection-to-presentation registry"));
    const declared = [...registryBlock.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1] ?? "");
    expect(declared.sort()).toEqual(REGISTRY.map(aliasProperty).sort());
  });

  it("gives every alias a mark and a label, and resolves each to a real colour", () => {
    for (const entry of REGISTRY) {
      expect(entry.label.length).toBeGreaterThan(4);
      expect(resolve(aliasProperty(entry))).toMatch(/^#[0-9A-F]{6}$/i);
    }
    expect(stateEntry("branch-predecision").role).toBe("fork-active");
    expect(() => stateEntry("branch-not-a-state")).toThrow(RangeError);
  });

  it("uses one mark shape per role so no state relies on colour alone", () => {
    const shapes = new Set(STATE_ROLES.map((role) => REGISTRY.find((e) => e.role === role)?.mark));
    expect(shapes.size).toBe(16);
  });
});

describe("contrast ledger (WCAG sRGB, unrounded)", () => {
  const rgb = (name: string) => hexToRgb(resolve(name));

  it("clears 7:1 for all 48 text-ink pairs and matches the published ratios", () => {
    let pairs = 0;
    for (const ink of TEXT_INKS) {
      SUBSTRATES.forEach((surface, i) => {
        const ratio = contrast(rgb(ink), rgb(surface));
        expect(ratio, `${ink} on ${surface}`).toBeGreaterThanOrEqual(7);
        expect(Math.abs(ratio - (PUBLISHED[ink]?.[i] ?? 0)), `${ink} on ${surface} = ${ratio.toFixed(4)}`).toBeLessThan(0.011);
        pairs += 1;
      });
    }
    expect(pairs).toBe(48);
  });

  it("clears 3:1 for the 12 control-edge and focus pairs", () => {
    let pairs = 0;
    for (const ink of GRAPHIC_INKS) {
      SUBSTRATES.forEach((surface, i) => {
        const ratio = contrast(rgb(ink), rgb(surface));
        expect(ratio, `${ink} on ${surface}`).toBeGreaterThanOrEqual(3);
        expect(Math.abs(ratio - (PUBLISHED[ink]?.[i] ?? 0)), `${ink} on ${surface} = ${ratio.toFixed(4)}`).toBeLessThan(0.011);
        pairs += 1;
      });
    }
    expect(pairs).toBe(12);
  });

  it("keeps the action label above 7:1 at rest, hover and pressed", () => {
    const label = rgb("--action-ink");
    expect(contrast(label, rgb("--action-fill"))).toBeCloseTo(7.9, 1);
    expect(contrast(label, rgb("--action-hover"))).toBeCloseTo(9.93, 1);
    expect(contrast(label, rgb("--action-down"))).toBeCloseTo(12.03, 1);
    for (const fill of ["--action-fill", "--action-hover", "--action-down"]) expect(contrast(label, rgb(fill))).toBeGreaterThanOrEqual(7);
  });

  it("clears 3:1 for every vivid graphic colour on every substrate and tint", () => {
    for (const vivid of VIVID) {
      for (const surface of [...SUBSTRATES, ...TINTS]) expect(contrast(rgb(vivid), rgb(surface)), `${vivid} on ${surface}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("clears 7:1 for every text ink on every tint, and for white text on every deep fill", () => {
    for (const ink of TEXT_INKS) {
      for (const tint of TINTS) expect(contrast(rgb(ink), rgb(tint)), `${ink} on ${tint}`).toBeGreaterThanOrEqual(7);
    }
    for (const deep of DEEP) expect(contrast(rgb("--float"), rgb(deep)), `white on ${deep}`).toBeGreaterThanOrEqual(7);
  });
});

describe("no hardcoded colours outside tokens.css", () => {
  const HEX = /#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?(?:[0-9a-fA-F]{2})?\b/;
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(css|tsx)$/.test(name) && name !== "tokens.css") files.push(full);
    }
  };
  walk(ui);
  walk(join(root, "apps"));
  walk(join(root, "tools", "qa", "browser"));

  it("finds the component and stylesheet sources", () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it.each(files.map((f) => [f.slice(root.length + 1), f]))("%s has no hex colour literal", (_label, file) => {
    const text = readFileSync(file, "utf8").replace(/href="#[^"]*"/g, "").replace(/`#[^`]*`/g, "");
    expect(text.match(HEX)?.[0] ?? null).toBeNull();
  });

  it("bans rgb()/hsl() literals in components and stylesheets", () => {
    for (const file of files) expect(readFileSync(file, "utf8"), file).not.toMatch(/\b(?:rgb|rgba|hsl|hsla)\(/);
  });
});
