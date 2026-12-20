"use client";
import { useState, useEffect } from "react";
import type { Data } from "../lib/dashboardTypes";
import { num, pct, ms, usd, date } from "../lib/format";
import ServiceBreakdown from "./ServiceBreakdown";
import DataQuality from "./DataQuality";
export default function Dashboard() {
  const [days, setDays] = useState("30"),
    [service, setService] = useState("");
  const [data, setData] = useState<Data>(),
    [error, setError] = useState(false);
  const [loading, setLoading] = useState(true),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    setLoading(true);
    fetch(
      "/api/usage?days=" +
        days +
        (service ? "&service=" + encodeURIComponent(service) : ""),
      { signal: controller.signal },
    )
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((d) => {
        if (!controller.signal.aborted) setData(d);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [days, service, attempt]);
  if (error)
    return (
      <main className="state-panel" role="alert">
        <h1>Usage data unavailable</h1>
        <p>
          We could not load the selected period. Your filters are preserved.
        </p>
        <button onClick={() => setAttempt((n) => n + 1)}>Retry</button>
      </main>
    );
  if (loading || !data)
    return (
      <main className="state-panel" role="status" aria-live="polite">
        <h1>Loading service usage…</h1>
        <p>Preparing the selected service and period.</p>
      </main>
    );
  if (!data.period)
    return (
      <main className="state-panel">
        <h1>No usable observations</h1>
        <p>
          The dataset is empty or all observations were quarantined. Review the
          source before drawing operational conclusions.
        </p>
        <p>{data.dataQuality.quarantinedRows} rows quarantined.</p>
        <button onClick={() => setAttempt((n) => n + 1)}>Retry</button>
      </main>
    );
  const { summary: s, services, alerts, dataQuality: q, period } = data;
  return (
    <>
      <header>
        <nav>
          <span className="logo" aria-hidden="true">
            ⌁
          </span>{" "}
          Ops Pulse <span className="nav-divider" />{" "}
          <span className="nav-subtitle">Service operations</span>{" "}
          <span className="ml-auto text-sm font-normal text-slate-500">
            Data through {date(period!.end)}
          </span>
        </nav>
      </header>
      <main>
        <section className="flex flex-wrap justify-between items-end gap-4">
          <div>
            <div className="eyebrow">MORNING OPERATIONS</div>
            <h1>Service overview</h1>
            <p>
              {date(period!.start)} – {date(period!.end)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Service"
              value={service}
              onChange={(e) => setService(e.target.value)}
            >
              <option value="">All services</option>
              {data.names.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            <div className="switch">
              {["7", "14", "30"].map((n) => (
                <button
                  key={n}
                  aria-pressed={days === n}
                  onClick={() => setDays(n)}
                >
                  {n}d
                </button>
              ))}
            </div>
          </div>
        </section>
        <div aria-live="polite">
          {alerts.map(({ name, trend: t }) => (
            <aside key={name}>
              <div className="alert-heading">
                <strong>⚠︎ &nbsp; Needs Attention</strong>
                <span className="service-tag">{name}</span>
              </div>
              <div>
                {t.errors && (
                  <>
                    Error rate rose from {pct(t.before.errorRate)} to{" "}
                    <b>{pct(t.after.errorRate)}</b>.{" "}
                  </>
                )}
                {t.latency && (
                  <>
                    Average daily P95 rose from {ms(t.before.p95)} to{" "}
                    <b>{ms(t.after.p95)}</b>.
                  </>
                )}
              </div>
              <div className="alert-bottom">
                <small>Last 7 days vs prior 7 days</small>
                <button onClick={() => setService(name)}>
                  Filter to {name} →
                </button>
              </div>
            </aside>
          ))}
        </div>
        <section className="kpi-grid grid sm:grid-cols-3 gap-4 my-5">
          {[
            [
              "Total requests",
              num(s.requests),
              services.length +
                (services.length === 1 ? " service" : " services"),
            ],
            [
              "Weighted error rate",
              pct(s.errorRate),
              num(s.errors) + " errors",
            ],
            ["Total cost", usd(s.cost), "Valid costs in USD"],
          ].map(([label, value, detail]) => (
            <article key={label}>
              <div className="metric-label">
                <p>{label}</p>
                <span aria-hidden="true">
                  {label === "Total requests"
                    ? "↗"
                    : label === "Total cost"
                      ? "$"
                      : "%"}
                </span>
              </div>
              <h2>{value}</h2>
              <p>{detail}</p>
            </article>
          ))}
        </section>
        <ServiceBreakdown services={services} />
        <DataQuality quality={q} />
        <p className="metric-note">
          Error rate is weighted by request volume. Average daily P95 excludes
          missing values and is not a pooled percentile. Stable means no
          threshold breach in complete comparison data.
        </p>
        <footer>
          <span>Ops Pulse · Morning review</span>
          <span>USD · Dates in UTC · Daily observations</span>
        </footer>
      </main>
    </>
  );
}
