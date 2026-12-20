export const num = (n: number) => n.toLocaleString("en-US");
export const pct = (n: number | null) =>
  n === null ? "—" : n.toFixed(2) + "%";
export const ms = (n: number | null) =>
  n === null ? "—" : num(Math.round(n)) + " ms";
export const usd = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD" });
export const date = (s: string) =>
  new Date(s).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
