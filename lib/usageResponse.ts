import { cleanUsageData } from "./cleanUsageData";
import { aggregate, offset } from "./aggregateUsage";
import { detectTrends } from "./detectTrends";

export function usageResponse(input: unknown, req: Request) {
  const params = new URL(req.url).searchParams;
  const days = params.get("days") ?? "30",
    service = params.get("service");
  const { rows, dataQuality } = cleanUsageData(input);
  const names = [...new Set(rows.map((r) => r.service))].sort();
  if (params.getAll("days").length > 1 || params.getAll("service").length > 1)
    return Response.json(
      { error: "Repeated filters are ambiguous" },
      { status: 400 },
    );
  if (!["7", "14", "30"].includes(days))
    return Response.json({ error: "Choose 7, 14 or 30 days" }, { status: 400 });
  if (service !== null && !names.includes(service))
    return Response.json({ error: "Unknown service" }, { status: 400 });
  if (!rows.length)
    return Response.json({
      names,
      period: null,
      summary: aggregate([]),
      services: [],
      alerts: [],
      dataQuality,
    });
  const end = rows.at(-1)!.date,
    start = offset(end, 1 - Number(days));
  const selected = rows.filter((r) => !service || r.service === service);
  const windowRows = selected.filter((r) => r.date >= start);
  const services = names
    .filter((n) => !service || service === n)
    .map((name) => {
      const history = selected.filter((r) => r.service === name);
      const period = history.filter((r) => r.date >= start);
      return {
        name,
        ...aggregate(period),
        region: [...new Set(history.map((r) => r.region))].sort().join(", "),
        trend: detectTrends(history, end),
        daily: period.map((r) => ({ date: r.date, requests: r.requests })),
      };
    })
    .sort(
      (a, b) =>
        Number(b.trend.status === "Alert") -
          Number(a.trend.status === "Alert") || b.requests - a.requests,
    );
  return Response.json({
    names,
    period: { start, end },
    summary: aggregate(windowRows),
    services,
    alerts: services.filter((s) => s.trend.status === "Alert"),
    dataQuality,
  });
}
