# Ops Pulse

A morning review dashboard for an operations lead. It answers three questions—how much traffic arrived, what proportion failed, and what it cost—then highlights services whose error rate or latency degraded.

[Live dashboard](https://ops-dashboard-ten-liart.vercel.app/) · [Stitch design reference](https://stitch.google.com/projects/2161809257232383667)

## Run and verify

Use Node 24 LTS (`nvm use` if available).

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3000. No database, credentials or environment variables are required.

```sh
npm test                  # Pure domain and API contract tests
npm run typecheck
npm run format:check
npm run build
npx playwright install chromium
npm run test:e2e          # Uses the production build on port 3100
```

CI runs these checks on pushes and pull requests. On this Mac, browser tests can use installed Chrome with `PLAYWRIGHT_CHROME_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' npm run test:e2e`. The development launcher uses Webpack polling because this environment hit native watcher limits. Production uses a normal optimized Next.js Webpack build.

## Design decisions

| Decision                                          | Reason and consequence                                                                                                     |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Next.js application and route handler             | One application and one command cover the UI and API.                                                                      |
| Pure cleaning, aggregation and trend modules      | Business rules are testable without a framework or server.                                                                 |
| Bundled JSON fixture                              | Reproducible submission with no operational dependencies. Source updates require redeployment.                             |
| No database, auth or background jobs              | Fits the brief. The deployed dataset is publicly readable, so this version must not contain confidential operational data. |
| Quarantine ambiguous records                      | Preserves trustworthy metrics while making omissions inspectable.                                                          |
| Calendar windows anchored to latest retained date | Historical data remains usable. The page explicitly shows its date and never claims real-time freshness.                   |

The API handler delegates to `lib/usageResponse.ts`. That module cleans the full dataset, computes comparisons from full history, applies display filters, and returns the response. UI components receive the resulting metrics. `ServiceBreakdown` and `DataQuality` own their presentation. Requests are aborted when filters change or the component unmounts. Pending requests show a loading state, errors preserve filters and offer a retry, and an empty source has an explicit state.

## Data contract and reconciliation

`GET /api/usage` accepts `service=<exact-name>` and `days=7|14|30`, defaulting to all services and 30 days. Unknown services, invalid day values and repeated filter parameters return 400. A source failure returns 503 without internal details. An empty or wholly quarantined source returns 200 with `period: null` and empty services. The quality report covers the full source, independently of filters.

The expected input grain is one observation per `(date, service)`. Region is metadata, not an additional aggregation dimension. Supporting multiple regions per service-day would require an explicit schema change.

1. Validate real ISO calendar dates, nonempty service/region names, nonnegative integer requests and errors, errors no greater than requests, and finite numeric metrics. Invalid rows are quarantined.
2. Prefer an existing lowercase canonical service over case variants. The October 19 `Payments-API` row is quarantined. Its apparent similarity to another service does not justify reassignment.
3. Remove duplicate records only when all declared fields match. Property ordering and unrelated metadata do not affect identity.
4. If same-key records disagree, quarantine the entire conflicting group. There is no authoritative winner, and input ordering must not determine financial or reliability metrics.
5. Retain rows with null latency and exclude nulls from latency averages. Retain other fields when cost is negative, replacing that cost with null and recording the issue.
6. Sort by date and service. Report missing service-days over the valid source date span without filling in values. The fixture assumes each service is expected throughout that span.

Every input row is either retained, removed as an exact duplicate, or quarantined. Findings can overlap on a retained row, so the UI labels them as findings rather than distinct affected records. Each finding includes service, date and reason.

For the supplied fixture, 241 source rows produce 239 retained rows, one removed duplicate and one quarantined casing collision. There are two missing latency values, one excluded negative cost, and one missing service-day. The 30-day totals reconcile to 44,229,319 requests, 167,518 errors and $16,713.25.

## Metric semantics

Error rate is `sum(errors) / sum(requests)`, with null for zero requests. USD totals accumulate rounded integer cents. Average daily P95 is the arithmetic mean of available daily P95 observations. It cannot reconstruct a percentile across all underlying requests.

Trend detection compares the latest seven calendar days with the preceding seven for each service, regardless of the selected dashboard period. An alert requires at least 50% relative growth and either 0.5 percentage points of error-rate growth or 100 ms of latency growth. With a zero baseline, the absolute threshold governs. Thresholds are explicit constants in `detectTrends.ts`.

Both windows need seven distinct service-days. Error comparisons need nonzero request totals in both windows. Latency comparisons additionally need seven non-null daily observations per window. A supported metric can still alert when the other is unavailable. Otherwise incomplete evidence yields `Insufficient data`. `Stable` means no threshold breach with sufficient comparison data, not proof of service health or SLO compliance.

The supplied `search` data moves from 0.84% to 2.70% errors and from 331 ms to 1,059 ms average daily P95, triggering both conditions. These thresholds are assignment defaults and would need calibration against SLOs and paging policy before operational use.

## Verification and boundaries

Tests exercise the known rough edges, order-independent quarantine, invalid input, calendar gaps, zero traffic, missing latency, weighted error rates, cent arithmetic, query validation and fixture totals. Browser checks cover API-backed filtering, failure/retry behavior, the empty state and mobile layout. CI provides repeatable checks, but Vercel deployments are not gated on CI completion in this setup.

This is a scoped demonstration, not a production monitoring system. It has no incident acknowledgements, paging integration, ingestion pipeline, access controls, load-test evidence or persistent audit store. Source volume is small, so per-request processing is intentionally simple. A production extension should first establish data ownership, freshness expectations, service identity and SLO semantics before adding infrastructure.

## Tooling disclosure

Codex assisted with implementation, tests, refactoring and deployment. Google Stitch generated the visual design direction using illustrative values. The running application uses the supplied JSON and real calculations, with system fonts replacing hosted design fonts. The repository records these decisions so a reviewer can inspect the behavior and tradeoffs directly.
