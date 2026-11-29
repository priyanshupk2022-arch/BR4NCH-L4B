import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, join, normalize, sep } from "node:path";

const SCRIPT_TAG = /<script\b[^>]*\btype="module"[^>]*\bsrc="\.\/(assets\/[^"]+\.js)"[^>]*><\/script>\s*/g;
const STYLE_TAG = /<link\b[^>]*\brel="stylesheet"[^>]*\bhref="\.\/(assets\/[^"]+\.css)"[^>]*>\s*/g;
const FONT_PRELOAD = /<link\b(?=[^>]*\brel="preload")(?=[^>]*\bas="font")[^>]*>\s*/g;
const CSS_URL = /url\(\s*(["']?)([^"')]+)\1\s*\)/g;
const FONT_TYPES = { ".woff2": "font/woff2" };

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

/**
 * Replace every relative url(...) in the stylesheet that names a font with WOFF2 data, so the
 * single file needs no sibling assets. Returns the CSS and the embedded font list.
 */
export function embedFonts(css, cssDir, distDir) {
  const embedded = [];
  const inlined = css.replace(CSS_URL, (whole, _quote, ref) => {
    if (ref.startsWith("data:") || ref.startsWith("#")) return whole;
    const type = FONT_TYPES[extname(ref.split(/[?#]/)[0] ?? "")];
    if (type === undefined) return whole;
    const target = normalize(join(cssDir, ref));
    if (target !== distDir && !target.startsWith(distDir + sep)) {
      throw new PortableBuildError(`Stylesheet font ${ref} resolves outside the build directory.`);
    }
    const bytes = readFileSync(target);
    embedded.push({ ref, bytes: bytes.length });
    return `url("data:${type};base64,${bytes.toString("base64")}")`;
  });
  // An embedded face is already local: only WOFF2 decode separates it from first layout. The
  // block period covers that decode, so the face is used on first paint and never swaps late.
  // A downloadable face on the site keeps font-display: optional with preload.
  const out = embedded.length === 0 ? inlined : inlined.replace(/@font-face\{([^}]*url\("data:font\/woff2[^}]*)\}/g, (face) => face.replace(/font-display:\s*optional/, "font-display:block"));
  return { css: out, embedded };
}

/** Inline JS, CSS and fonts from dist/index.html into one file that opens from file://. */
export function makePortable(distDir, fileName = "branchlab.html") {
  let html = readFileSync(join(distDir, "index.html"), "utf8");
  const script = takeSingle(html, SCRIPT_TAG, "module script");
  const style = takeSingle(html, STYLE_TAG, "stylesheet link");
  const js = readFileSync(join(distDir, script.file), "utf8");
  const cssPath = join(distDir, style.file);
  const { css, embedded } = embedFonts(readFileSync(cssPath, "utf8"), dirname(cssPath), normalize(distDir));
  if (embedded.length === 0) throw new PortableBuildError("No self-hosted font was embedded. Check that fonts.css is imported by the entry.");
  if (/^\s*(import|export)\s/m.test(js)) {
    throw new PortableBuildError("Bundle uses ES module syntax and cannot run as a classic inline script.");
  }
  html = html.replace(script.tag, "").replace(style.tag, "").replace(FONT_PRELOAD, "");
  const inlineCss = css.replace(/<\/style/gi, "<\\/style");
  const inlineJs = js.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
  html = html.replace("</head>", () => `    <style>\n${inlineCss}\n    </style>\n  </head>`);
  html = html.replace("</body>", () => `    <script>\n${inlineJs}\n    </script>\n  </body>`);
  assertSelfContained(html);
  const outDir = join(distDir, "offline");
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, fileName);
  writeFileSync(outPath, html);
  return outPath;
}

const EXTERNAL_PATTERNS = [
  [/\b(?:src|href|action|poster|data)\s*=\s*["']?(?:https?:)?\/\//i, "external src/href attribute"],
  [/url\(\s*["']?(?:https?:)?\/\//i, "external CSS url()"],
  [/@import\s+(?:url\()?\s*["']?(?:https?:)?\/\//i, "external CSS @import"],
  [/\b(?:src|href)\s*=\s*["']\.\.?\//i, "relative asset reference"],
  [/url\(\s*["']?\.\.?\//i, "relative CSS url()"],
];

/** Reject any resource reference that would not resolve inside the single file. */
export function assertSelfContained(html) {
  for (const [pattern, label] of EXTERNAL_PATTERNS) {
    if (pattern.test(html)) throw new PortableBuildError(`Offline HTML has an ${label}.`);
  }
}
