/**
 * 06b §2 "Typography, files and stable first paint": the two pinned WOFF2 files, their OFL
 * notices and the @font-face descriptors.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { sha256 } from "../../tools/edition/inventory.mjs";
import { PINNED_FONTS } from "../support/fonts.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const fonts = join(root, "packages", "branchlab-core", "assets", "fonts");


function faces(css: string): Map<string, string>[] {
  return [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => {
    const body = m[1] ?? "";
    return new Map([...body.matchAll(/([a-z-]+)\s*:\s*([^;]+);/g)].map((d) => [d[1] ?? "", (d[2] ?? "").trim()]));
  });
}

describe("pinned font files", () => {
  it.each(PINNED_FONTS)("$file has the exact upstream size and SHA-256", ({ file, bytes, sha256: digest }) => {
    const data = readFileSync(join(fonts, file));
    expect(data.length).toBe(bytes);
    expect(sha256(data)).toBe(digest);
    expect(data.subarray(0, 4).toString("latin1")).toBe("wOF2");
  });

  it("totals 219,436 bytes as budgeted", () => {
    expect(PINNED_FONTS.reduce((sum, f) => sum + f.bytes, 0)).toBe(219436);
  });

  it("records the same digests in the provenance note", () => {
    const readme = readFileSync(join(fonts, "README.md"), "utf8");
    for (const f of PINNED_FONTS) expect(readme).toContain(f.sha256);
  });
});

describe("OFL notices", () => {
  it.each([
    ["OFL-SourceSans3.md", "Copyright 2010-2022 Adobe"],
    ["OFL-IBMPlexMono.txt", "Copyright © 2017 IBM Corp."],
  ])("%s carries the upstream copyright and the SIL OFL 1.1 text", (file, copyright) => {
    const text = readFileSync(join(fonts, file), "utf8");
    expect(text).toContain(copyright);
    expect(text).toContain("SIL OPEN FONT LICENSE Version 1.1");
    expect(text).toContain("PERMISSION & CONDITIONS");
  });
});

describe("fonts.css descriptors", () => {
  const css = readFileSync(join(root, "packages", "branchlab-core", "src", "ui", "fonts.css"), "utf8");
  const all = faces(css);
  const byFamily = (family: string) => all.filter((f) => f.get("font-family") === `"${family}"`);

  it("declares no remote source", () => {
    expect(css).not.toMatch(/https?:|\/\/fonts\.|@import/);
  });

  it("binds Source Sans 3 to the pinned file with weight 200–900, optional display and 06b metrics", () => {
    const [face] = byFamily("Source Sans 3");
    expect(face?.get("src")).toBe('url("../../assets/fonts/SourceSans3VF-Upright.ttf.woff2") format("woff2")');
    expect(face?.get("font-weight")).toBe("200 900");
    expect(face?.get("font-display")).toBe("optional");
    expect([face?.get("size-adjust"), face?.get("ascent-override"), face?.get("descent-override"), face?.get("line-gap-override")]).toEqual(["100%", "100%", "32.6%", "0%"]);
  });

  it("binds IBM Plex Mono Regular at 400 with optional display and 06b metrics", () => {
    const [face] = byFamily("IBM Plex Mono");
    expect(face?.get("src")).toBe('url("../../assets/fonts/IBMPlexMono-Regular.woff2") format("woff2")');
    expect(face?.get("font-weight")).toBe("400");
    expect(face?.get("font-display")).toBe("optional");
    expect([face?.get("size-adjust"), face?.get("ascent-override"), face?.get("descent-override"), face?.get("line-gap-override")]).toEqual(["100%", "102.5%", "27.5%", "0%"]);
  });

  it("defines two metric-adjusted Arial fallbacks and one Courier fallback from local sources", () => {
    const arial = byFamily("BranchLab Arial");
    expect(arial.map((f) => f.get("font-weight"))).toEqual(["200 549", "550 900"]);
    expect(arial.map((f) => f.get("src"))).toEqual(['local("Arial"), local("ArialMT")', 'local("Arial Bold"), local("Arial-BoldMT")']);
    for (const f of arial) {
      expect([f.get("size-adjust"), f.get("ascent-override"), f.get("descent-override"), f.get("line-gap-override")]).toEqual(["92%", "108.69565%", "35.43478%", "0%"]);
    }
    const [courier] = byFamily("BranchLab Courier");
    expect(courier?.get("src")).toBe('local("Courier New"), local("CourierNewPSMT")');
    expect([courier?.get("font-weight"), courier?.get("ascent-override"), courier?.get("descent-override")]).toEqual(["400", "102.5%", "27.5%"]);
  });

  it("uses the fallbacks in the token stacks", () => {
    const tokens = readFileSync(join(root, "packages", "branchlab-core", "src", "ui", "tokens.css"), "utf8");
    expect(tokens).toContain('--type-ui: "Source Sans 3", "BranchLab Arial", Arial, sans-serif;');
    expect(tokens).toContain('--type-data: "IBM Plex Mono", "BranchLab Courier", "Courier New", monospace;');
  });
});
