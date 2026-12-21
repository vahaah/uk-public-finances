import { expect, test } from "@playwright/test";

test("percentile lookup writes the income into the address and shows the result", async ({ page }) => {
  await page.goto("/taxpayers/percentiles", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Where do you sit among UK income taxpayers?");
  await page.getByLabel("Income before tax, £").fill("50000");
  await expect(page).toHaveURL(/income=50000/);
  await expect(page.getByText("£50,000 is").first()).toBeVisible();
  await expect(page.getByText("£32,100").first()).toBeVisible();
  await expect(page.getByText("£72,500").first()).toBeVisible();
  await expect(page.getByText("These tables cover income taxpayers only, not every UK adult.")).toBeVisible();
});

test("a shared income link opens on that result", async ({ page }) => {
  await page.goto("/taxpayers/percentiles?income=72500", { waitUntil: "networkidle" });
  await expect(page.getByLabel("Income before tax, £")).toHaveValue("72500");
  await expect(page.getByText("Top 10%").first()).toBeVisible();
});
