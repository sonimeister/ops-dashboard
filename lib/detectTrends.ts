import { aggregate, offset } from "./aggregateUsage";
import type { Row } from "./types";

export const ALERT_THRESHOLDS = {
  relativeIncrease: 0.5,
  errorPercentagePoints: 0.5,
  latencyMs: 100,
} as const;
function rises(before: number | null, after: number | null, min: number) {
  return (
    before !== null &&
    after !== null &&
    after >= before * (1 + ALERT_THRESHOLDS.relativeIncrease) &&
    after >= before + min
  );
}
export function detectTrends(rows: Row[], end: string) {
  const start = offset(end, -13),
    split = offset(end, -6);
  const prior = rows.filter((r) => r.date >= start && r.date < split);
  const latest = rows.filter((r) => r.date >= split && r.date <= end);
  const before = aggregate(prior),
    after = aggregate(latest);
  const complete = [prior, latest].every(
    (window) =>
      window.length === 7 && new Set(window.map((r) => r.date)).size === 7,
  );
  const errorComparable =
    complete && before.errorRate !== null && after.errorRate !== null;
  // All seven daily P95 observations are needed for a confident latency comparison.
  const latencyComparable =
    complete && [...prior, ...latest].every((r) => r.p95_ms !== null);
  const errors =
    errorComparable &&
    rises(
      before.errorRate,
      after.errorRate,
      ALERT_THRESHOLDS.errorPercentagePoints,
    );
  const latency =
    latencyComparable &&
    rises(before.p95, after.p95, ALERT_THRESHOLDS.latencyMs);
  return {
    before,
    after,
    errors,
    latency,
    coverage: {
      priorDays: new Set(prior.map((r) => r.date)).size,
      latestDays: new Set(latest.map((r) => r.date)).size,
      errorComparable,
      latencyComparable,
    },
    status:
      errors || latency
        ? "Alert"
        : errorComparable && latencyComparable
          ? "Stable"
          : "Insufficient data",
  };
}
