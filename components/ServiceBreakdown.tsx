import type { Service } from "../lib/dashboardTypes";
import { num, pct, ms, usd } from "../lib/format";
export default function ServiceBreakdown({
  services,
}: {
  services: Service[];
}) {
  return (
    <section className="panel">
      <div className="flex flex-wrap items-center justify-between gap-2 p-5">
        <strong>Service breakdown</strong>
        <p>
          {services.length} {services.length === 1 ? "service" : "services"} ·
          Last 7d vs prior 7d
        </p>
      </div>
      <div className="desktop-table overflow-x-auto">
        <table>
          <caption className="sr-only">
            Usage by service for the selected period. Trend compares the latest
            two seven-day windows.
          </caption>
          <thead>
            <tr>
              {[
                "Service",
                "Requests",
                "Errors",
                "Error rate",
                "Avg daily P95",
                "Cost",
                "Trend",
              ].map((h) => (
                <th scope="col" key={h}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {services.map((r) => (
              <tr key={r.name}>
                <td>
                  <div className="service-cell">
                    <span className="service-icon" aria-hidden="true">
                      {r.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div>
                      <b>{r.name}</b>
                      <p>{r.region}</p>
                    </div>
                  </div>
                </td>
                <td>{num(r.requests)}</td>
                <td>{num(r.errors)}</td>
                <td>{pct(r.errorRate)}</td>
                <td>{ms(r.p95)}</td>
                <td>{usd(r.cost)}</td>
                <td>
                  <span data-status={r.trend.status}>{r.trend.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mobile-services">
        {services.map((r) => (
          <div className="mobile-service" key={r.name}>
            <div className="mobile-service-heading">
              <div>
                <b>{r.name}</b>
                <p>{r.region}</p>
              </div>
              <span data-status={r.trend.status}>{r.trend.status}</span>
            </div>
            <dl>
              {[
                ["Requests", num(r.requests)],
                ["Errors", num(r.errors)],
                ["Error rate", pct(r.errorRate)],
                ["Avg daily P95", ms(r.p95)],
                ["Cost", usd(r.cost)],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
}
