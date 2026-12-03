/**
 * `npm run check:release` (07 M9, V8 "check:release verifies notices, immutable package/edition
 * manifests, all 46 ID receipts and manual evidence against the tested commit").
 *
 * Machine checks (always, exit nonzero on any failure): MIT LICENSE, README/CONTRIBUTING/scenario
 * format docs, up-to-date THIRD-PARTY-NOTICES.md, OFL notices and pinned font digests, a current
 * build whose edition and archive manifests agree and ship every notice, the verifier's pinned
 * edition, `.kiro/` and `blueprint/` tracked, `.env` ignored, no credential patterns in tracked
 * files, the AC registry, and `npm run test:first-use`.
 *
 * Human evidence (07 V3/V4/V6/V8): each record in evidence/release/ is validated; missing
 * observations are listed. `--tag` (the v1 tag gate) additionally fails unless every required
 * observation has a passing record bound to the tested commit.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OBSERVATIONS, validateEvidence } from "./evidence.mjs";
import { computeBuildId } from "../edition/inventory.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const tag = process.argv.includes("--tag");
const failures = [];
const fail = (m) => failures.push(m);
const read = (p) => readFileSync(join(root, p), "utf8");
const run = (cmd, args) => spawnSync(cmd, args, { cwd: root, stdio: "inherit" }).status === 0;
const git = (args) => spawnSync("git", args, { cwd: root, encoding: "utf8" });

// Licenses and documents
if (!existsSync(join(root, "LICENSE")) || !/^MIT License/.test(read("LICENSE"))) fail("LICENSE must be the MIT License");
for (const doc of ["README.md", "CONTRIBUTING.md", "THIRD-PARTY-NOTICES.md", "docs/scenario-format.md", "evidence/release/README.md"]) if (!existsSync(join(root, doc))) fail(`${doc} is missing`);
if (!run(process.execPath, ["tools/edition/notices.mjs", "--check"])) fail("THIRD-PARTY-NOTICES.md is stale");
if (!run(process.execPath, ["tools/edition/verifier-edition.ts", "--check"])) fail("the verifier edition manifest is stale");
const FONTS = [
  ["packages/branchlab-core/assets/fonts/SourceSans3VF-Upright.ttf.woff2", "5f16566f7a40d39b339ad26be151fa5a1ab1f0c2574c7a2e619765584a1acbd8"],
  ["packages/branchlab-core/assets/fonts/IBMPlexMono-Regular.woff2", "ba204497f16b6d334cee9d1e963a831b73e3a56e1d6300a8489d18df7214b350"],
];
for (const [path, digest] of FONTS) {
  const got = createHash("sha256").update(readFileSync(join(root, path))).digest("hex");
  if (got !== digest) fail(`${path} has SHA-256 ${got}, pinned ${digest}`);
}
for (const notice of ["OFL-SourceSans3.md", "OFL-IBMPlexMono.txt"]) if (!/SIL OPEN FONT LICENSE/i.test(read(`packages/branchlab-core/assets/fonts/${notice}`))) fail(`${notice} is not the SIL OFL notice`);

// Build and manifests
const dist = join(root, "dist");
const manifestPath = join(dist, "edition-manifest.json");
if (!existsSync(manifestPath)) fail("dist/ is not built: run npm run build");
else {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const archive = JSON.parse(readFileSync(join(dist, "archive-manifest.json"), "utf8"));
  if (manifest.buildId !== computeBuildId(root)) fail(`dist/ is build ${manifest.buildId}, sources are ${computeBuildId(root)}: rebuild`);
  if (archive.editions[0]?.buildId !== manifest.buildId) fail("archive and edition manifests name different builds");
  if (!(archive.usedBytes <= archive.budgetBytes)) fail("the compatibility archive is over budget");
  for (const f of ["licenses/LICENSE.txt", "licenses/THIRD-PARTY-NOTICES.md", "licenses/OFL-SourceSans3.md", "licenses/OFL-IBMPlexMono.txt", "offline/branchlab.html"]) {
    if (!existsSync(join(dist, f))) fail(`dist/${f} is missing`);
  }
  for (const f of manifest.files) {
    const got = createHash("sha256").update(readFileSync(join(dist, f.path))).digest("hex");
    if (got !== f.sha256) fail(`dist/${f.path} does not match its manifest digest`);
  }
}

// Repository hygiene
const ignore = read(".gitignore");
if (!/^\.env$/m.test(ignore)) fail(".env must be ignored");
for (const keep of [".kiro", "blueprint"]) {
  if (git(["check-ignore", "-q", keep]).status === 0) fail(`${keep}/ must stay tracked, never ignored`);
  if ((git(["ls-files", keep]).stdout ?? "").trim() === "") fail(`${keep}/ has no tracked files`);
}
const tracked = (git(["ls-files"]).stdout ?? "").split("\n").filter((f) => f.length > 0 && existsSync(join(root, f)) && !/\.(woff2|png|jpg|ico)$/.test(f) && !f.endsWith("package-lock.json"));
const SECRET = [/AIza[0-9A-Za-z_-]{35}/, /\bsk-[A-Za-z0-9]{20,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, /\bghp_[A-Za-z0-9]{36}\b/, /\bsb_secret_[A-Za-z0-9_-]{10,}/];
for (const f of tracked) {
  const text = readFileSync(join(root, f), "utf8");
  for (const p of SECRET) if (p.test(text)) fail(`${f} contains a credential-like value (${p.source.slice(0, 16)}…)`);
}
if (tracked.some((f) => /(^|\/)\.env(\.|$)/.test(f))) fail("an .env file is tracked");

// Acceptance registry and the automated first-use suite
if (!run(process.execPath, ["tools/qa/ac.mjs"])) fail("the AC registry is invalid");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
if (!run(npm, ["run", "test:first-use"])) fail("test:first-use failed");

// Human evidence
const head = (git(["rev-parse", "HEAD"]).stdout ?? "").trim();
const dir = join(root, "evidence", "release");
const records = readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "schema.json").map((f) => ({ f, r: JSON.parse(readFileSync(join(dir, f), "utf8")) }));
for (const { f, r } of records) for (const p of validateEvidence(r, f)) fail(p);
const missing = [];
for (const o of OBSERVATIONS) {
  const ok = records.find(({ r }) => r.observation === o && r.outcome === "pass" && (!tag || r.commit === head));
  if (ok === undefined) missing.push(o);
}

if (failures.length > 0) {
  for (const m of failures) console.error(`check:release: ${m}`);
  process.exit(1);
}
console.log("check:release machine checks passed: MIT license, notices, fonts, manifests, archive, verifier edition, hygiene, AC registry, first-use.");
if (missing.length > 0) {
  console.log(`check:release: v1 tag blocked, human evidence missing for ${missing.join(", ")} (evidence/release/README.md).`);
  if (tag) process.exit(1);
} else console.log("check:release: every human observation has a passing record.");
