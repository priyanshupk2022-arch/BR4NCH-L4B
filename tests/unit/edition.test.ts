import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { computeBuildId, sha256 } from "../../tools/edition/inventory.mjs";
import { assertSelfContained } from "../../tools/edition/portable.mjs";
import { OFL_LITERALS, PINNED_FONTS } from "../support/fonts.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dist = join(root, "dist");

/**
 * Literal strings embedded by React and DOM namespaces, plus the two URLs inside the verbatim
 * SIL OFL notice text that 06b §2 requires in the credits. They are never fetched.
 */
/**
 * M9 ships the BYOK Maker's single allowlisted provider origin (03 §7). It is a literal in the
 * lazily loaded Maker code that the browser contacts only after a held key and a confirmed submit;
 * the next test confines it to that chunk.
 */
const PROVIDER_ORIGIN = "https://generativelanguage.googleapis.com";
const ALLOWED_LITERALS = [
  PROVIDER_ORIGIN,
  "https://react.dev/errors/",
  "http://www.w3.org/1998/Math/MathML",
  "http://www.w3.org/1999/xlink",
  "http://www.w3.org/2000/svg",
  "http://www.w3.org/XML/1998/namespace",
  ...OFL_LITERALS,
];

describe("build inventory", () => {
  it("derives a stable 12 hex build ID from sources", () => {
    const first = computeBuildId(root);
    expect(first).toMatch(/^[0-9a-f]{12}$/);
    expect(computeBuildId(root)).toBe(first);
  });

  it("hashes with SHA-256", () => {
    expect(sha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});

describe("portable guard", () => {
  it("rejects external and relative resource references", () => {
    expect(() => assertSelfContained('<script src="https://cdn.example/x.js"></script>')).toThrow();
    expect(() => assertSelfContained('<link href="//cdn.example/x.css">')).toThrow();
    expect(() => assertSelfContained("<style>a{background:url(https://x.test/a.png)}</style>")).toThrow();
    expect(() => assertSelfContained('<script src="./assets/a.js"></script>')).toThrow();
    expect(() => assertSelfContained("<style>@font-face{src:url(./assets/f.woff2)}</style>")).toThrow();
    expect(() => assertSelfContained("<p>ok</p>")).not.toThrow();
  });
});

describe("built edition (runs the real build first)", () => {
  let manifest: { buildId: string; files: { path: string; sha256: string; bytes: number }[] };
  beforeAll(() => {
    execFileSync(process.execPath, [join(root, "tools", "edition", "build.mjs")], { cwd: root, stdio: "pipe" });
    manifest = JSON.parse(readFileSync(join(dist, "edition-manifest.json"), "utf8")) as typeof manifest;
  }, 180_000);

  it("uses one build ID in manifest, index and offline HTML", () => {
    const stamp = `name="branchlab-build-id" content="${manifest.buildId}"`;
    expect(manifest.buildId).toBe(computeBuildId(root));
    expect(readFileSync(join(dist, "index.html"), "utf8")).toContain(stamp);
    const offline = readFileSync(join(dist, "offline", "branchlab.html"), "utf8");
    expect(offline).toContain(stamp);
    expect(offline).toContain(JSON.stringify(manifest.buildId));
  });

  it("records matching digests for every output file", () => {
    expect(manifest.files.map((file) => file.path)).toContain("offline/branchlab.html");
    for (const file of manifest.files) {
      expect(sha256(readFileSync(join(dist, file.path)))).toBe(file.sha256);
    }
  });

  it("has no external resource references in the offline HTML", () => {
    const offline = readFileSync(join(dist, "offline", "branchlab.html"), "utf8");
    expect(() => assertSelfContained(offline)).not.toThrow();
    const urls = offline.match(/https?:\/\/[^\s"'`)\\<>]+/g) ?? [];
    for (const url of urls) {
      expect(ALLOWED_LITERALS.some((allowed) => url.startsWith(allowed))).toBe(true);
    }
  });

  it("serves both pinned fonts from relative content-hashed URLs and preloads them with crossorigin", () => {
    const index = readFileSync(join(dist, "index.html"), "utf8");
    for (const font of PINNED_FONTS) {
      const stem = font.file.replace(/\.woff2$/, "");
      const entry = manifest.files.find((f) => f.path.startsWith(`assets/${stem}-`) && f.path.endsWith(".woff2"));
      expect(entry, font.file).toBeDefined();
      expect(entry?.sha256).toBe(font.sha256);
      expect(entry?.bytes).toBe(font.bytes);
      expect(index).toMatch(new RegExp(`<link rel="preload" href="\\./${(entry?.path ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}" as="font" type="font/woff2" crossorigin`));
    }
  });

  it("embeds both pinned fonts as WOFF2 data in the offline HTML and drops the preload tags", () => {
    const offline = readFileSync(join(dist, "offline", "branchlab.html"), "utf8");
    const embedded = [...offline.matchAll(/url\("data:font\/woff2;base64,([A-Za-z0-9+/=]+)"\)/g)].map((m) => sha256(Buffer.from(m[1] ?? "", "base64")));
    expect(new Set(embedded)).toEqual(new Set(PINNED_FONTS.map((f) => f.sha256)));
    expect(offline).not.toMatch(/<link\b[^>]*\brel="preload"/);
    // Embedded faces are local, so they block for decode only; the site keeps optional + preload.
    expect(offline.match(/font-display:block/g)).toHaveLength(2);
    expect(offline).not.toMatch(/font-display:optional/);
  });

  it("ships the OFL notices in dist/licenses and in the offline credits", () => {
    const offline = readFileSync(join(dist, "offline", "branchlab.html"), "utf8");
    for (const [file, copyright] of [["OFL-SourceSans3.md", "Copyright 2010-2022 Adobe"], ["OFL-IBMPlexMono.txt", "IBM Corp. with Reserved Font Name"]] as const) {
      expect(readFileSync(join(dist, "licenses", file), "utf8")).toContain(copyright);
      expect(offline).toContain(copyright);
    }
    expect(offline).toContain("SIL OPEN FONT LICENSE Version 1.1");
  });

  it("keeps visual fixtures, the fixture switch and the QA hook out of the release editions", () => {
    const release = [readFileSync(join(dist, "offline", "branchlab.html"), "utf8"), ...manifest.files.filter((f) => f.path.endsWith(".js")).map((f) => readFileSync(join(dist, f.path), "utf8"))];
    for (const text of release) {
      for (const marker of ["Visual fixture", "recorded projection", "__branchlabQa", "QA shell", "ops-0000-entry", "talk-0430-receipt", "break-ops"]) {
        expect(text.includes(marker), marker).toBe(false);
      }
    }
  });

  it("confines the provider origin to the lazily loaded Maker chunk and keeps every hosted URL unconfigured", () => {
    const scripts = manifest.files.filter((f) => f.path.endsWith(".js"));
    const carrying = scripts.filter((f) => readFileSync(join(dist, f.path), "utf8").includes("generativelanguage.googleapis.com")).map((f) => f.path);
    expect(carrying).toHaveLength(1);
    expect(carrying[0]).toMatch(/^assets\/maker-[A-Za-z0-9_-]+\.js$/);
    const index = readFileSync(join(dist, "index.html"), "utf8");
    const entry = /<script type="module"[^>]*src="\.\/(assets\/index-[^"]+\.js)"/.exec(index)?.[1] ?? "";
    expect(entry).not.toBe("");
    expect(readFileSync(join(dist, entry), "utf8")).not.toContain("generativelanguage.googleapis.com");
    for (const f of scripts) {
      const text = readFileSync(join(dist, f.path), "utf8");
      expect(text, f.path).not.toMatch(/supabase\.co/);
      expect(text, f.path).not.toMatch(/\/functions\/v1\//);
    }
  });
});
