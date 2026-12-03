import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

/** Hex SHA-256 of a byte buffer or string. */
export function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

/** Recursively list files under dir as sorted POSIX-style relative paths (byte order). */
export function listFiles(root, dir = root) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(root, full));
    else if (entry.isFile()) out.push(relative(root, full).split(sep).join("/"));
  }
  return out.sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
}

const SOURCE_ROOT_FILES = [
  "LICENSE",
  "THIRD-PARTY-NOTICES.md",
  "index.html",
  "package.json",
  "package-lock.json",
  "tsconfig.base.json",
  "tsconfig.json",
  "vite.config.ts",
  "vite.sw.config.ts",
];
const SOURCE_TREES = ["apps", "packages", "scenarios", "tools/edition"];

function isSource(path) {
  if (path.includes("/node_modules/")) return false;
  return !/(^|\/)\.gitkeep$/.test(path);
}

/** Source inventory: every file that determines the build, with its digest. */
export function sourceInventory(root) {
  const paths = SOURCE_ROOT_FILES.filter((file) => {
    try {
      return statSync(join(root, file)).isFile();
    } catch (error) {
      if (error && error.code === "ENOENT") return false;
      throw error;
    }
  });
  for (const tree of SOURCE_TREES) {
    for (const path of listFiles(root, join(root, tree))) {
      if (isSource(`/${path}`)) paths.push(path);
    }
  }
  paths.sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
  return paths.map((path) => ({ path, sha256: sha256(readFileSync(join(root, path))) }));
}

/** Build ID: first 12 hex chars of the SHA-256 over the source inventory. */
export function computeBuildId(root) {
  const lines = sourceInventory(root).map((item) => `${item.sha256}  ${item.path}\n`);
  return sha256(lines.join("")).slice(0, 12);
}

/** Digest inventory of a built directory, excluding listed relative paths. */
export function outputInventory(distDir, exclude = []) {
  return listFiles(distDir)
    .filter((path) => !exclude.includes(path))
    .map((path) => {
      const bytes = readFileSync(join(distDir, path));
      return { path, bytes: bytes.length, sha256: sha256(bytes) };
    });
}
