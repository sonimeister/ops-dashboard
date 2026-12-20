import type { Row } from "./types";

export type QualityIssue = { date: string; service: string; reason: string };

function isRow(value: unknown): value is Row {
  if (!value || typeof value !== "object") return false;
  const r = value as Record<string, unknown>;
  if (typeof r.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(r.date))
    return false;
  const time = Date.parse(r.date);
  if (
    !Number.isFinite(time) ||
    new Date(time).toISOString().slice(0, 10) !== r.date
  )
    return false;
  return (
    typeof r.service === "string" &&
    r.service.trim().length > 0 &&
    typeof r.region === "string" &&
    r.region.trim().length > 0 &&
    Number.isSafeInteger(r.requests) &&
    (r.requests as number) >= 0 &&
    Number.isSafeInteger(r.errors) &&
    (r.errors as number) >= 0 &&
    (r.errors as number) <= (r.requests as number) &&
    (r.p95_ms === null ||
      (typeof r.p95_ms === "number" &&
        Number.isFinite(r.p95_ms) &&
        r.p95_ms >= 0)) &&
    (r.cost_usd === null ||
      (typeof r.cost_usd === "number" && Number.isFinite(r.cost_usd)))
  );
}

// Explicit fields make identity independent of property order and extra metadata.
const fingerprint = (r: Row) =>
  JSON.stringify([
    r.date,
    r.service,
    r.region,
    r.requests,
    r.errors,
    r.p95_ms,
    r.cost_usd,
  ]);
const issueOrder = (a: QualityIssue, b: QualityIssue) =>
  a.date.localeCompare(b.date) ||
  a.service.localeCompare(b.service) ||
  a.reason.localeCompare(b.reason);

export function cleanUsageData(input: unknown) {
  if (!Array.isArray(input))
    throw new TypeError("Usage dataset must be an array");
  const quarantined: QualityIssue[] = [];
  const issues: QualityIssue[] = [];
  const valid: Row[] = [];
  let invalidRows = 0,
    duplicatesRemoved = 0,
    negativeCostRows = 0,
    nullLatencyRows = 0;
  for (const value of input) {
    if (isRow(value)) valid.push(value);
    else {
      invalidRows++;
      quarantined.push({
        date: typeof value?.date === "string" ? value.date : "Unknown",
        service: typeof value?.service === "string" ? value.service : "Unknown",
        reason: "Invalid row schema",
      });
    }
  }
  const names = new Set(valid.map((r) => r.service));
  const groups = new Map<string, Row[]>();
  for (const row of valid) {
    // Never merge aliases into the canonical service or guess the source service.
    if (
      row.service !== row.service.toLowerCase() &&
      names.has(row.service.toLowerCase())
    ) {
      quarantined.push({
        date: row.date,
        service: row.service,
        reason: "Case collision",
      });
      continue;
    }
    const key = JSON.stringify([row.date, row.service]);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const rows: Row[] = [];
  for (const group of groups.values()) {
    // Ambiguous same-key values have no authoritative winner. Quarantine all.
    if (new Set(group.map(fingerprint)).size > 1) {
      quarantined.push(
        ...group.map(({ date, service }) => ({
          date,
          service,
          reason: "Conflicting values",
        })),
      );
      continue;
    }
    duplicatesRemoved += group.length - 1;
    for (let i = 1; i < group.length; i++)
      issues.push({
        date: group[i].date,
        service: group[i].service,
        reason: "Exact duplicate removed",
      });
    const source = group[0];
    const row = { ...source };
    if (row.p95_ms === null) {
      nullLatencyRows++;
      issues.push({
        date: row.date,
        service: row.service,
        reason: "Missing latency excluded from average",
      });
    }
    if (row.cost_usd !== null && row.cost_usd < 0) {
      negativeCostRows++;
      row.cost_usd = null;
      issues.push({
        date: row.date,
        service: row.service,
        reason: "Negative cost excluded from total",
      });
    }
    rows.push(row);
  }
  rows.sort(
    (a, b) =>
      a.date.localeCompare(b.date) || a.service.localeCompare(b.service),
  );
  quarantined.sort(issueOrder);
  issues.push(...quarantined);
  issues.sort(issueOrder);
  // Completeness uses the valid source date span, even when a whole day is quarantined.
  const dates = valid.map((r) => r.date).sort();
  const days = dates.length
    ? 1 + (Date.parse(dates.at(-1)!) - Date.parse(dates[0])) / 86400000
    : 0;
  const canonicalNames = new Set(
    valid
      .filter(
        (r) =>
          r.service === r.service.toLowerCase() ||
          !names.has(r.service.toLowerCase()),
      )
      .map((r) => r.service),
  );
  return {
    rows,
    dataQuality: {
      totalRows: input.length,
      cleanRows: rows.length,
      duplicatesRemoved,
      invalidRows,
      negativeCostRows,
      nullLatencyRows,
      caseCollisions: quarantined.filter((q) => q.reason === "Case collision")
        .length,
      quarantinedRows: quarantined.length,
      quarantined,
      issues,
      sortedAscending: true,
      missingServiceDays: days * canonicalNames.size - rows.length,
    },
  };
}
