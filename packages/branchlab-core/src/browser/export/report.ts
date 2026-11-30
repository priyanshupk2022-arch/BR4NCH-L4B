/**
 * Full postmortem report export (04 §6 Postmortem, 06b "full report"). A separate standalone,
 * escaped HTML document with ten groups: seat and physical outcomes, assessment horizon, four
 * independent axes, reason references and units, chronology, submitted diagnosis, customer and
 * feature cost, billing scope, open owners/checks/contacts and the selected equal-horizon diff.
 * Unobserved facts read "unavailable". Page breaks separate groups; table headers repeat in print.
 */
import tokens from "../../ui/tokens.css?raw";
import type { ReportDoc } from "../session/postmortem.ts";
import { credits } from "./card.ts";
import css from "./export.css?raw";
import { fontFaces } from "./fonts.ts";
import { documentHtml, esc, safeHref } from "./html.ts";

function section(id: string, heading: string, inner: string): string {
  return `<section aria-labelledby="${id}"><h2 id="${id}">${esc(heading)}</h2>\n${inner}\n</section>`;
}

function list(items: readonly string[]): string {
  return items.length === 0 ? "<p>Unavailable</p>" : `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
}

export function reportHtml(doc: ReportDoc, companion: string): string {
  const href = doc.link === null ? null : safeHref(doc.link);
  const groups = [
    section("g1", "1 · Seat and physical outcomes", `<p>${esc(doc.outcomes.seat)}</p><p>${esc(doc.outcomes.physical)}</p>`),
    section("g2", "2 · Assessment horizon", `<p>${esc(doc.horizon)}</p>`),
    section("g3", "3 · Four independent axes", `<table><caption>No combined score. Each axis stands on its own.</caption><thead><tr><th scope="col">Axis</th><th scope="col">Result</th><th scope="col" class="num">Score</th><th scope="col">Earned against possible</th><th scope="col">Reason</th></tr></thead><tbody>${doc.axes.map((a) => `<tr><th scope="row">${esc(a.name)}</th><td>${esc(a.result)}</td><td class="num">${esc(a.score)}</td><td>${esc(a.basis)}</td><td>${esc(a.reason)}</td></tr>`).join("")}</tbody></table>`),
    section("g4", "4 · Reason references and units", doc.reasons.length === 0 ? "<p>No assessed criterion · unavailable</p>" : `<table><caption>Each assessed criterion, its scored actor, time and the facts available then</caption><thead><tr><th scope="col">Axis · criterion</th><th scope="col" class="num">Earned / possible</th><th scope="col">Actor · time</th><th scope="col">Reason and facts then</th></tr></thead><tbody>${doc.reasons.map((r) => `<tr><th scope="row">${esc(r.axis)} · ${esc(r.criterion)}</th><td class="num">${esc(r.earned)}</td><td>${esc(r.actor)} · ${esc(r.time)}</td><td>${esc(r.reason)}${r.facts.length === 0 ? "" : list(r.facts)}</td></tr>`).join("")}</tbody></table>`),
    section("g5", "5 · Chronology", doc.chronology.length === 0 ? "<p>No decision on this branch yet</p>" : `<table><caption>Accepted decisions on this branch, in order</caption><thead><tr><th scope="col" class="num">Time</th><th scope="col">Decision</th></tr></thead><tbody>${doc.chronology.map((c) => `<tr><td class="num">${esc(c.time)}</td><td>${esc(c.label)}</td></tr>`).join("")}</tbody></table>`),
    section("g6", "6 · Submitted diagnosis", `<p>${esc(doc.diagnosis)}</p>`),
    section("g7", "7 · Customer and feature cost", `<table><caption>Totals through the assessment horizon</caption><thead><tr><th scope="col">Measure</th><th scope="col" class="num">Value</th></tr></thead><tbody>${doc.costs.map((c) => `<tr><th scope="row">${esc(c.label)}</th><td class="num">${esc(c.value)}</td></tr>`).join("")}</tbody></table>`),
    section("g8", "8 · Billing scope", list(doc.billing)),
    section("g9", "9 · Open owners, checks and contacts", list(doc.open)),
    section("g10", "10 · Selected equal-horizon comparison", doc.diff === null ? "<p>No comparison selected · unavailable</p>" : `<p>${esc(doc.diff.heading)}</p>${list(doc.diff.facts)}<table><caption>${esc(doc.diff.heading)}</caption><thead><tr><th scope="col">Measure</th><th scope="col" class="num">A</th><th scope="col" class="num">B</th><th scope="col" class="num">B minus A</th></tr></thead><tbody>${doc.diff.rows.map((r) => `<tr><th scope="row">${esc(r.measure)}<br><span class="meta">${esc(r.unit)}</span></th><td class="num">${esc(r.a)}</td><td class="num">${esc(r.b)}</td><td class="num">${esc(r.delta)}</td></tr>`).join("")}</tbody></table>${doc.diff.uncovered === null ? "" : `<p>Uncovered interval · ${esc(doc.diff.uncovered)}</p>`}`),
  ];
  const replay = href === null ? `Open with companion replay file <span class="mono">${esc(companion)}</span>` : `<a href="${esc(href)}">${esc(href)}</a>`;
  const body = `<main class="report">\n<h1>${esc(doc.title)}</h1>\n<p class="meta">${esc(doc.identity)}</p>\n<p class="meta">Replay <span class="mono">${esc(doc.replayId)}</span> · ${replay}</p>\n${groups.join("\n")}\n${credits()}\n</main>`;
  return documentHtml(doc.title, `${fontFaces()}\n${tokens}\n${css}`, body);
}
