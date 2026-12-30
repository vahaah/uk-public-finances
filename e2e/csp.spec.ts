import { expect, test } from "@playwright/test";

const PAGES = ["/", "/debt", "/receipts", "/methodology", "/data-sources", "/budgets/2026-10-budget", "/budgets/2026-10-budget/explained"] as const;

function isCspMessage(text: string): boolean {
  return /content security policy|refused to (load|execute|connect|apply)|csp/i.test(text);
}

test("pages send security headers and raise no CSP console errors", async ({ page, request }) => {
  const home = await request.get("/");
  expect(home.headers()["x-content-type-options"]).toBe("nosniff");
  expect(home.headers()["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(home.headers()["x-frame-options"]).toBe("DENY");
  expect(home.headers()["permissions-policy"]).toContain("camera=()");
  expect(home.headers()["content-security-policy"]).toContain("default-src 'self'");

  const snapshot = await request.get("/api/snapshots/ons-psf");
  expect(snapshot.ok()).toBeTruthy();
  expect(snapshot.headers()["content-security-policy"]).toContain("default-src 'self'");

  const og = await request.get("/og?p=/");
  expect(og.ok()).toBeTruthy();
  expect(og.headers()["content-type"]).toMatch(/image\/png/);

  const cspErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && isCspMessage(message.text())) cspErrors.push(message.text());
  });
  page.on("pageerror", (error) => {
    if (isCspMessage(error.message)) cspErrors.push(error.message);
  });

  for (const path of PAGES) {
    await page.goto(path, { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const slot = page.locator("[data-chart-slot]");
    if ((await slot.count()) > 0) {
      await slot.first().scrollIntoViewIfNeeded();
      await expect(page.locator(".recharts-surface").first()).toBeVisible({ timeout: 15000 });
    }
  }

  expect(cspErrors).toEqual([]);
});
