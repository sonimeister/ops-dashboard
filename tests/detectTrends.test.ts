import { test, expect } from "vitest";
import { GET } from "../app/api/usage/route";
import { detectTrends } from "../lib/detectTrends";
import data from "../data/service-usage.json";
const history = Array.from({ length: 14 }, (_, i) => ({
  ...data[0],
  date: "2026-10-" + (10 + i),
  requests: 1000,
  errors: 10,
  p95_ms: 200,
}));
const check = (errors: number, p95_ms: number) =>
  detectTrends(
    history.map((r, i) => (i < 7 ? r : { ...r, errors, p95_ms })),
    "2026-10-23",
  );
test("inclusive thresholds and minor changes", () => {
  expect(check(15, 200).errors).toBe(true);
  expect(check(10, 300).latency).toBe(true);
  expect(check(14, 299).status).toBe("Stable");
});
test("incomplete dates and zero traffic", () => {
  expect(detectTrends(history.slice(1), "2026-10-23").status).toBe(
    "Insufficient data",
  );
  expect(
    detectTrends(
      history.map((r) => ({ ...r, requests: 0, errors: 0 })),
      "2026-10-23",
    ).after.errorRate,
  ).toBeNull();
  expect(
    detectTrends(
      history.map((r, i) => ({ ...r, errors: i < 7 ? 0 : 6 })),
      "2026-10-23",
    ).errors,
  ).toBe(true);
});
const get = (q: string) => GET(new Request("http://localhost/api/usage?" + q));
test("7-day filter retains search comparison", async () => {
  const result = await get("days=7").json();
  expect(result.alerts).toEqual([
    expect.objectContaining({
      name: "search",
      trend: expect.objectContaining({ errors: true, latency: true }),
    }),
  ]);
  expect(result.alerts[0].trend.after.errorRate).toBeCloseTo(2.695, 3);
});
test("filters and validates parameters", async () => {
  expect((await get("service=ledger&days=14").json()).services).toHaveLength(1);
  expect(get("days=3").status).toBe(400);
  expect(get("service=unknown").status).toBe(400);
});
test("duplicate dates cannot fill a missing calendar day", () => {
  const rows = [...history.slice(1), history[1]];
  expect(detectTrends(rows, "2026-10-23").status).toBe("Insufficient data");
});
test("missing latency prevents a stable verdict but does not suppress error alerts", () => {
  const rows = history.map((r, i) => ({
    ...r,
    p95_ms: i === 0 ? null : r.p95_ms,
  }));
  expect(detectTrends(rows, "2026-10-23").status).toBe("Insufficient data");
  expect(
    detectTrends(
      rows.map((r, i) => ({ ...r, errors: i < 7 ? 10 : 30 })),
      "2026-10-23",
    ).errors,
  ).toBe(true);
});
test("zero traffic is insufficient data and future rows do not leak into windows", () => {
  expect(
    detectTrends(
      history.map((r) => ({ ...r, requests: 0, errors: 0 })),
      "2026-10-23",
    ).status,
  ).toBe("Insufficient data");
  expect(
    detectTrends(
      [...history, { ...history[0], date: "2026-11-01", errors: 900 }],
      "2026-10-23",
    ),
  ).toEqual(detectTrends(history, "2026-10-23"));
});
