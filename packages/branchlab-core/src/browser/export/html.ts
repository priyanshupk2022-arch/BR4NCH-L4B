/**
 * Escaping for the standalone export documents. Every value is text: nothing a scenario, a
 * branch name or a player supplies can open a tag, an attribute or a URL scheme.
 */
const ENTITIES: Readonly<Record<string, string>> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function esc(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => ENTITIES[ch] ?? ch);
}

/** A link only for same-document fragments or this site's own `#/r/` and `#/p/` handoffs over http(s) or file. */
export function safeHref(value: string): string | null {
  if (/^#\//.test(value)) return value;
  if (/^(https?:|file:)\/\/[^\s"'<>]*#\/(r|p)\/[A-Za-z0-9_-]+$/.test(value)) return value;
  return null;
}

/** Wrap a body in one standalone document: inline style, no script, no external resource. */
export function documentHtml(title: string, css: string, body: string): string {
  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:">`,
    '<meta name="referrer" content="no-referrer">',
    `<title>${esc(title)}</title>`,
    `<style>\n${css.replace(/<\/style/gi, "<\\/style")}\n</style>`,
    "</head>",
    `<body>\n${body}\n</body>`,
    "</html>",
    "",
  ].join("\n");
}
