# Ops morning dashboard

Use Node 20.19+ or 22.12+. Run `npm ci` once on a fresh checkout, then `npm run dev`. Open http://127.0.0.1:3000. Run `npm test` for Vitest and `npm run build` for the production build.

## API

`GET /api/usage?service=search&days=14` accepts an optional canonical service name and 7, 14 or 30 calendar days (default 30), ending on the latest dataset date. Invalid filters return 400. The service list and data quality report always cover the full source.

## Reading the dashboard

Error rate uses total errors divided by total requests. Average daily P95 excludes missing values and is not a pooled percentile. Spend excludes negative values. Exact duplicates count once. The established lowercase service wins a casing collision. The October 19 Payments-API row stays quarantined. The missing web-gateway observation remains unfilled.

Each trend compares the latest seven calendar days against the preceding seven, independently of the selected range. An increase must reach 50% and either 0.5 percentage points for error rate or 100 ms for average daily P95. From zero, the absolute threshold applies. Missing service-days in either week produce insufficient data. Zero traffic yields an undefined error rate.

## UI design

Visual direction adapted from Google Stitch project https://stitch.google.com/projects/2161809257232383667 . Desktop and mobile designs use illustrative values in Stitch. The application uses the original dataset and API. System fonts substitute for the design’s hosted fonts. Mobile service cards replace the desktop table.

Development uses Webpack with file polling because native file watchers failed in this environment. The dev command uses POSIX environment-variable syntax, suitable for macOS and Linux.
