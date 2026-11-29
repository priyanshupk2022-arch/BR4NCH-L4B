import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SCRIPT_TAG = /<script\b[^>]*\btype="module"[^>]*\bsrc="\.\/(assets\/[^"]+\.js)"[^>]*><\/script>\s*/g;
const STYLE_TAG = /<link\b[^>]*\brel="stylesheet"[^>]*\bhref="\.\/(assets\/[^"]+\.css)"[^>]*>\s*/g;

export class PortableBuildError extends Error {}

function takeSingle(html, pattern, label) {
  const matches = [...html.matchAll(pattern)];
  if (matches.length !== 1) {
    throw new PortableBuildError(
      `Expected exactly one ${label} in dist/index.html, found ${matches.length}. Check vite.config.ts build output settings.`,
    );
  }
  const match = matches[0];
  return { tag: match[0], file: match[1] };
}

/** Add the build ID meta tag to dist/index.html. */
export function stampIndex(distDir, buildId) {
  const path = join(distDir, "index.html");
  const html = readFileSync(path, "utf8");
  if (html.includes('name="branchlab-build-id"')) throw new PortableBuildError("dist/index.html is already stamped.");
  const stamped = html.replace("</head>", `    <meta name="branchlab-build-id" content="${buildId}" />\n  </head>`);
  if (stamped === html) throw new PortableBuildError("dist/index.html has no </head> to stamp.");
  writeFileSync(path, stamped);
}

/** Inline JS and CSS from dist/index.html into one file that opens from file://. */
export function makePortable(distDir) {
  let html = readFileSync(join(distDir, "index.html"), "utf8");
  const script = takeSingle(html, SCRIPT_TAG, "module script");
  const style = takeSingle(html, STYLE_TAG, "stylesheet link");
  const js = readFileSync(join(distDir, script.file), "utf8");
  const css = readFileSync(join(distDir, style.file), "utf8");
  if (/^\s*(import|export)\s/m.test(js)) {
    throw new PortableBuildError("Bundle uses ES module syntax and cannot run as a classic inline script.");
  }
  html = html.replace(script.tag, "").replace(style.tag, "");
  const inlineCss = css.replace(/<\/style/gi, "<\\/style");
  const inlineJs = js.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
  html = html.replace("</head>", () => `    <style>\n${inlineCss}\n    </style>\n  </head>`);
  html = html.replace("</body>", () => `    <script>\n${inlineJs}\n    </script>\n  </body>`);
  assertSelfContained(html);
  const outDir = join(distDir, "offline");
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "branchlab.html");
  writeFileSync(outPath, html);
  return outPath;
}

const EXTERNAL_PATTERNS = [
  [/\b(?:src|href|action|poster|data)\s*=\s*["']?(?:https?:)?\/\//i, "external src/href attribute"],
  [/url\(\s*["']?(?:https?:)?\/\//i, "external CSS url()"],
  [/@import\s+(?:url\()?\s*["']?(?:https?:)?\/\//i, "external CSS @import"],
  [/\b(?:src|href)\s*=\s*["']\.\.?\//i, "relative asset reference"],
];

/** Reject any resource reference that would not resolve inside the single file. */
export function assertSelfContained(html) {
  for (const [pattern, label] of EXTERNAL_PATTERNS) {
    if (pattern.test(html)) throw new PortableBuildError(`Offline HTML has an ${label}.`);
  }
}
