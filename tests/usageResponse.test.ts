import { test, expect } from "vitest";
import { usageResponse } from "../lib/usageResponse";
import data from "../data/service-usage.json";
const req = (query = "") => new Request("http://localhost/api/usage?" + query);
test("empty and wholly invalid datasets have an explicit empty response", async () => {
  for (const input of [[], [null]]) {
    const response = usageResponse(input, req());
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      period: null,
      services: [],
      alerts: [],
    });
  }
});
test("ambiguous filters are rejected", () => {
  expect(usageResponse(data, req("days=7&days=30")).status).toBe(400);
  expect(usageResponse(data, req("service=search&service=ledger")).status).toBe(
    400,
  );
});
test("fixture totals reconcile and global audit survives service filtering", async () => {
  const all = await usageResponse(data, req()).json();
  const search = await usageResponse(data, req("service=search&days=7")).json();
  expect(all.summary).toMatchObject({
    requests: 44229319,
    errors: 167518,
    cost: 16713.25,
  });
  expect(search.summary).toMatchObject({
    requests: 1564182,
    errors: 42156,
    cost: 782.03,
  });
  expect(search.dataQuality).toEqual(all.dataQuality);
});

test("invalid filters remain invalid when the dataset is empty", () => {
  expect(usageResponse([], req("days=3")).status).toBe(400);
  expect(usageResponse([], req("service=unknown")).status).toBe(400);
});
