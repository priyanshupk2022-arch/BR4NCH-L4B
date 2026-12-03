import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
/** Serve each build under an arbitrary renamed subdirectory to prove the relative base. */
export const MOUNT = "/renamed-project-path/";
export const SHELL_MOUNT = "/renamed-qa-shell/";
/** Local acceptance deployment (07 M9): the same site built with the optional adapters pointed at the local gateway. */
export const HOSTED_MOUNT = "/hosted-acceptance/";
const MOUNTS = [
  [MOUNT, join(repo, "dist")],
  [SHELL_MOUNT, join(repo, "dist-shell")],
  [HOSTED_MOUNT, join(repo, "dist-hosted")],
];
const port = Number(process.env["PORT"] ?? 4173);
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  if (url.pathname === "/healthz") {
    response.writeHead(200).end("ok");
    return;
  }
  const mount = MOUNTS.find(([prefix]) => url.pathname.startsWith(prefix));
  if (mount === undefined) {
    response.writeHead(404).end("Not found");
    return;
  }
  const [prefix, root] = mount;
  const rel = decodeURIComponent(url.pathname.slice(prefix.length)) || "index.html";
  const target = normalize(join(root, rel.endsWith("/") ? `${rel}index.html` : rel));
  if (target !== root && !target.startsWith(root + sep)) {
    response.writeHead(403).end("Forbidden");
    return;
  }
  try {
    const body = await readFile(target);
    response.writeHead(200, { "content-type": TYPES[extname(target)] ?? "application/octet-stream" }).end(body);
  } catch (error) {
    if (error && error.code === "ENOENT") {
      response.writeHead(404).end("Not found");
      return;
    }
    console.error(error);
    response.writeHead(500).end("Server error");
  }
}).listen(port, "127.0.0.1", () => console.log(`serving dist at http://127.0.0.1:${String(port)}${MOUNT} and dist-shell at ${SHELL_MOUNT}`));
