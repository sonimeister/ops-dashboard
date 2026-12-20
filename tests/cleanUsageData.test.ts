import { test, expect } from "vitest";
import { cleanUsageData as clean } from "../lib/cleanUsageData";
import { aggregate } from "../lib/aggregateUsage";
import data from "../data/service-usage.json";
const r = data[0];
test("sorts, removes duplicates and preserves input", () => {
  const input = [data.at(-1)!, r, r];
  const copy = structuredClone(input);
  expect(clean(input).rows).toEqual([r, input[0]]);
  expect(input).toEqual(copy);
});
test("excludes only invalid fields", () => {
  const bad = { ...r, date: "2026-11-01", p95_ms: null, cost_usd: -20 };
  expect(aggregate(clean([r, bad]).rows)).toMatchObject({
    cost: r.cost_usd,
    p95: r.p95_ms,
    requests: r.requests * 2,
  });
  expect(aggregate(clean([bad]).rows).p95).toBeNull();
});
test("canonical payment record wins regardless of order", () => {
  const pair = data.filter(
    (x) =>
      x.date === "2026-10-19" && x.service.toLowerCase() === "payments-api",
  );
  for (const rows of [pair, [...pair].reverse()]) {
    expect(clean(rows).rows).toEqual([
      expect.objectContaining({ service: "payments-api", requests: 95398 }),
    ]);
  }
});
test("dataset audit", () => {
  expect(clean(data).dataQuality).toMatchObject({
    cleanRows: 239,
    duplicatesRemoved: 1,
    negativeCostRows: 1,
    nullLatencyRows: 2,
    caseCollisions: 1,
    missingServiceDays: 1,
    quarantinedRows: 1,
  });
});
test("quarantines every ambiguous same-key row independently of input order", () => {
  const conflict = { ...r, requests: r.requests + 1 };
  for (const input of [
    [r, conflict, r],
    [conflict, r, r],
  ]) {
    expect(clean(input).rows).toEqual([]);
    expect(clean(input).dataQuality).toMatchObject({
      quarantinedRows: 3,
      duplicatesRemoved: 0,
      missingServiceDays: 1,
    });
  }
});
test("rejects malformed dates and metrics without dropping valid observations", () => {
  const input = [
    r,
    { ...r, date: "2026-02-30" },
    { ...r, requests: -1 },
    { ...r, p95_ms: NaN },
    { ...r, errors: r.requests + 1 },
    null,
  ];
  expect(clean(input).dataQuality).toMatchObject({
    cleanRows: 1,
    invalidRows: 5,
    quarantinedRows: 5,
  });
  expect(() => clean({ rows: input })).toThrow("must be an array");
});
test("empty data is valid and property ordering does not affect duplicates", () => {
  expect(clean([]).dataQuality.missingServiceDays).toBe(0);
  expect(
    clean([r, Object.fromEntries(Object.entries(r).reverse())]).dataQuality
      .duplicatesRemoved,
  ).toBe(1);
});
test("the entire cleaned fixture is invariant under reversal", () => {
  expect(clean([...data].reverse())).toEqual(clean(data));
});
test("money totals use cents and error rates use request weights", () => {
  expect(
    aggregate([
      { ...r, requests: 100, errors: 10, cost_usd: 0.1 },
      { ...r, requests: 900, errors: 0, cost_usd: 0.2 },
    ]),
  ).toMatchObject({ cost: 0.3, errorRate: 1 });
});
