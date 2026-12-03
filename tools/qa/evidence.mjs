/** Release evidence validation shared by check:release and test:first-use (07 V4, M9). */
export const OBSERVATIONS = ["first-use-ops", "first-use-talk", "practitioner-review", "outside-contributor", "founder-screens", "screen-reader", "live-byok"];
const RESULTS = ["pass", "fail", "timeout", "assisted"];

export function validateEvidence(record, name) {
  const problems = [];
  const p = (m) => problems.push(`${name}: ${m}`);
  if (typeof record !== "object" || record === null) return [`${name}: not a JSON object`];
  for (const k of ["observation", "commit", "buildId", "date", "role", "outcome", "runs"]) if (!(k in record)) p(`missing ${k}`);
  if (!OBSERVATIONS.includes(record.observation)) p(`unknown observation ${String(record.observation)}`);
  if (typeof record.commit !== "string" || !/^[0-9a-f]{40}$/.test(record.commit)) p("commit must be a 40-hex SHA");
  if (typeof record.buildId !== "string" || !/^[0-9a-f]{12}$/.test(record.buildId)) p("buildId must be the 12-hex build ID");
  if (typeof record.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(record.date)) p("date must be YYYY-MM-DD");
  if (typeof record.role !== "string" || record.role.length === 0 || record.role.length > 64) p("role must name a role, not a person");
  if (record.outcome !== "pass" && record.outcome !== "fail") p("outcome must be pass or fail");
  if (!Array.isArray(record.runs)) p("runs must be an array (every run, including unsuccessful ones)");
  else {
    for (const r of record.runs) if (typeof r !== "object" || r === null || typeof r.trial !== "string" || !RESULTS.includes(r.result)) p("each run has a trial ID and a result");
    if (typeof record.observation === "string" && record.observation.startsWith("first-use-")) {
      if (record.runs.length !== 3) p("a first-use trial records exactly three runs");
      const ok = record.runs.filter((r) => r.result === "pass" && typeof r.seconds === "number" && r.seconds <= 15).length;
      if (record.outcome === "pass" && ok < 2) p("a pass needs at least 2 of 3 unassisted runs within 15 s");
    }
  }
  return problems;
}
