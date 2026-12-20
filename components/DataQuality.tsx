import type { Data } from "../lib/dashboardTypes";
export default function DataQuality({
  quality: q,
}: {
  quality: Data["dataQuality"];
}) {
  return (
    <details>
      <summary>
        <span>
          Data quality{" "}
          <span className="quality-count">
            {q.issues.length} quality findings
          </span>
        </span>
        <span className="quality-meta">
          {q.cleanRows} / {q.totalRows} retained · Full dataset
        </span>
      </summary>
      <p>
        {q.duplicatesRemoved} duplicate removed · {q.nullLatencyRows} missing
        latency values skipped · {q.negativeCostRows} negative cost excluded ·{" "}
        {q.missingServiceDays} missing service-day
      </p>
      <ul className="quality-issues">
        {q.issues.map((r, i) => (
          <li key={i}>
            {r.service} · {r.date} — {r.reason}
          </li>
        ))}
      </ul>
    </details>
  );
}
