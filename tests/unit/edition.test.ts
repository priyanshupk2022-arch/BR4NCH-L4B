import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { computeBuildId, sha256 } from "../../tools/edition/inventory.mjs";
import { assertSelfContained } from "../../tools/edition/portable.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dist = join(root, "dist");

/** Literal strings embedded by React and DOM namespaces. They are never fetched. */
const ALLOWED_LITERALS = [
  "https://react.dev/errors/",
  "http://www.w3.org/1998/Math/MathML",
  "http://www.w3.org/1999/xlink",
  "http://www.w3.org/2000/svg",
  "http://www.w3.org/XML/1998/namespace",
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
});
