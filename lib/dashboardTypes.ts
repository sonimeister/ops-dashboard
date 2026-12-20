import type { cleanUsageData } from "./cleanUsageData";
import type { aggregate } from "./aggregateUsage";
import type { detectTrends } from "./detectTrends";
export type Metrics = ReturnType<typeof aggregate>;
export type Service = Metrics & {
  name: string;
  region: string;
  trend: ReturnType<typeof detectTrends>;
  daily: { date: string; requests: number }[];
};
export type Data = {
  names: string[];
  services: Service[];
  alerts: Service[];
  period: { start: string; end: string } | null;
  summary: Metrics;
  dataQuality: ReturnType<typeof cleanUsageData>["dataQuality"];
};
