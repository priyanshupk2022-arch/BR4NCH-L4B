/**
 * Incident Postmortem Card export (04 §6 Postmortem, 06b "Fixed-ratio card"). One standalone,
 * escaped HTML document: the 1200×900 (4:3) artboard and its reflowing, selectable text view with
 * every field and the full link or companion-file action. Spoiler-safe by construction: the
 * projection it renders carries no cause, decisive input or later evidence.
 */
import tokens from "../../ui/tokens.css?raw";
import { FONT_CREDITS } from "../../ui/credits.tsx";
import type { CardView } from "../../ui/view.ts";
import css from "./export.css?raw";
import { fontFaces } from "./fonts.ts";
import { documentHtml, esc, safeHref } from "./html.ts";

export interface CardExport {
  readonly card: CardView;
  /** File name of the companion replay offered when no link exists. */
  readonly companion: string;
}

function linkHtml(link: string | null, companion: string): string {
  const href = link === null ? null : safeHref(link);
  if (href === null) return `Open with companion replay file <span class="mono">${esc(companion)}</span>`;
  return `<a href="${esc(href)}">${esc(href)}</a>`;
}

export function credits(): string {
  return `<details class="credits"><summary>Font licenses</summary><p>BranchLab is MIT licensed. The two typefaces are separate works under the SIL Open Font License 1.1, embedded unmodified.</p>${FONT_CREDITS.map((c) => `<h3>${esc(c.face)} · ${esc(c.release)}</h3><pre>${esc(c.notice)}</pre>`).join("")}</details>`;
}

export function cardHtml({ card, companion }: CardExport): string {
  const duties = card.openDuties.length <= 1 ? card.openDuties : [card.openDuties[0] ?? "", `and ${String(card.openDuties.length - 1)} open items`];
  const title = card.incident.length > 64 ? card.caseId : card.incident;
  const board = [
    '<figure class="card-board" aria-label="Incident Postmortem Card, 1200 by 900">',
    '<div class="card-inner">',
    `<div class="card-zone"><p class="card-incident">${esc(title)}</p><p class="card-meta">${esc(card.seatTitle)} · Seed ${esc(String(card.seed))} · ${esc(card.edition)}</p></div>`,
    `<div class="card-zone"><p class="card-outcome">${esc(card.outcome)}</p><p class="card-time">${esc(card.time)}</p></div>`,
    `<div class="card-zone"><p class="card-metric">${esc(card.blast)}</p><p class="card-metric">${esc(card.cost)}</p></div>`,
    `<div class="card-zone">${duties.map((d) => `<p class="card-duty">${esc(d)}</p>`).join("")}</div>`,
    `<div class="card-zone"><p class="card-footer">Replay <span class="mono">${esc(card.replayId)}</span> · ${linkHtml(card.link, companion)}</p></div>`,
    "</div>",
    "</figure>",
  ].join("\n");
  const text = [
    '<section class="card-text" aria-labelledby="card-text-title">',
    '<h2 id="card-text-title">Card text</h2>',
    "<dl>",
    `<dt>Incident</dt><dd>${esc(card.incident)} · <span class="mono">${esc(card.caseId)}</span></dd>`,
    `<dt>Seat</dt><dd>${esc(card.seatTitle)} · Seed ${esc(String(card.seed))} · ${esc(card.edition)}</dd>`,
    `<dt>Outcome</dt><dd>${esc(card.outcome)} · ${esc(card.time)}</dd>`,
    `<dt>Blast radius</dt><dd>${esc(card.blast)}</dd>`,
    `<dt>Observed cost</dt><dd>${esc(card.cost)}</dd>`,
    `<dt>Open work</dt><dd><ul>${card.openDuties.map((d) => `<li>${esc(d)}</li>`).join("")}</ul></dd>`,
    `<dt>Replay</dt><dd><span class="mono">${esc(card.replayId)}</span> · ${linkHtml(card.link, companion)}</dd>`,
    "</dl>",
    "</section>",
  ].join("\n");
  const body = `<main>\n<h1>Incident Postmortem Card · ${esc(card.incident)}</h1>\n<p class="meta">Spoiler-safe summary. The cause, the decisive decisions and later evidence are not in this file.</p>\n${board}\n${text}\n${credits()}\n</main>`;
  return documentHtml(`Incident Postmortem Card · ${card.incident}`, `${fontFaces()}\n${tokens}\n${css}`, body);
}
