import type { Row } from "./types";

export function offset(date: string, days: number) {
  return new Date(Date.parse(date) + days * 86400000)
    .toISOString()
    .slice(0, 10);
}
export function aggregate(rows: Row[]) {
  let requests = 0,
    errors = 0,
    cents = 0,
    total = 0,
    count = 0;
  for (const r of rows) {
    requests += r.requests;
    errors += r.errors;
    cents += Math.round((r.cost_usd ?? 0) * 100);
    if (r.p95_ms !== null) {
      total += r.p95_ms;
      count++;
    }
  }
  return {
    requests,
    errors,
    cost: cents / 100,
    errorRate: requests ? (errors / requests) * 100 : null,
    p95: count ? total / count : null,
  };
}
