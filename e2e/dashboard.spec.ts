import { test, expect } from "@playwright/test";
test("real API filters, alert and data quality remain consistent", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "44,229,319" })).toBeVisible();
  await page.getByRole("button", { name: "Filter to search →" }).click();
  await expect(page.getByRole("heading", { name: "6,930,654" })).toBeVisible();
  await page.getByRole("button", { name: "7d", exact: true }).click();
  await expect(page.getByRole("heading", { name: "1,564,182" })).toBeVisible();
  await expect(page.locator("aside")).toContainText("1,059 ms");
  await page.locator("summary").click();
  await expect(page.locator("details")).toContainText(
    "Payments-API · 2026-10-19 — Case collision",
  );
});
test("failed request can be retried without resetting filters", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "44,229,319" })).toBeVisible();
  let fail = true;
  await page.route("**/api/usage?**", (route) =>
    fail
      ? route.fulfill({
          status: 503,
          contentType: "application/json",
          body: "{}",
        })
      : route.continue(),
  );
  await page.getByRole("button", { name: "7d", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Usage data unavailable" }),
  ).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(
    page.getByRole("heading", { name: "Service overview" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "7d", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});
test("mobile cards fit viewport and empty source is explicit", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".mobile-service")).toHaveCount(8);
  await expect(page.locator(".desktop-table")).toBeHidden();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.route("**/api/usage?**", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        period: null,
        dataQuality: { quarantinedRows: 0 },
      }),
    }),
  );
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "No usable observations" }),
  ).toBeVisible();
});
