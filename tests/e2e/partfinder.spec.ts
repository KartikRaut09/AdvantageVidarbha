import { expect, test } from "@playwright/test";

test.describe("SpindleGrid core hackathon journeys", () => {
  test("handwritten register onboarding -> buyer request -> supplier accept -> resolve", async ({
    page,
  }) => {
    // 1. Landing page renders cleanly
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /When a factory line stops/i })
    ).toBeVisible();

    // 2. Hero moment: Sample Hingna handwritten register onboarding
    await page.goto("/supplier/onboard");
    const isMobile = (page.viewportSize()?.width ?? 1280) < 768;
    const nav = page.getByRole("navigation", {
      name: isMobile ? "Mobile navigation" : "Primary navigation",
    });
    await expect(nav.getByRole("link", { name: "Scan Register" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    await expect(nav.getByRole("link", { name: "Supplier Alerts" })).not.toHaveAttribute(
      "aria-current",
      "page"
    );
    await page.getByRole("button", { name: /Load Sample Hingna Register/i }).click();
    const extractBtn = page.getByRole("button", { name: /Extract Parts for Review/i });
    await expect(extractBtn).toBeEnabled();
    await extractBtn.click();

    const publishBtn = page.getByRole("button", { name: /Publish \d+ Items to Stock/i });
    await expect(publishBtn).toBeVisible({ timeout: 20_000 });

    // Confirm any amber low-confidence rows flagged for human review
    const confirmBtn = page.getByRole("button", { name: "Confirm Row" });
    const reviewCount = await confirmBtn.count();
    expect(reviewCount).toBeGreaterThanOrEqual(1);
    for (let i = 0; i < reviewCount; i += 1) {
      await confirmBtn.first().click();
    }

    await expect(publishBtn).toBeEnabled();
    await publishBtn.click();
    await expect(page.getByText(/Published/i)).toBeVisible({ timeout: 15_000 });

    // 3. Buyer 30-second breakdown request -> confirm -> dispatch
    await page.goto("/buyer");
    await page.getByRole("button", { name: /1\. Understand & Verify Request/i }).click();
    await expect(page.getByText(/Understood Part Code/i)).toBeVisible({ timeout: 20_000 });

    await page.getByRole("button", { name: /2\. Find & Alert Nearby Suppliers/i }).click();
    await expect(page.getByText(/Alerted/i)).toBeVisible({ timeout: 20_000 });
    await page.getByRole("link", { name: /Open Live Tracker/i }).click();

    await expect(page).toHaveURL(/\/buyer\/requests\//, { timeout: 15_000 });
    const trackerUrl = page.url();

    // 4. Supplier live alert view -> one-tap "I Have It — Confirm"
    await page.goto("/supplier");
    const acceptButton = page.getByRole("button", { name: /I Have It — Confirm/i }).first();
    await expect(acceptButton).toBeVisible({ timeout: 15_000 });
    await acceptButton.click();
    await expect(page.getByText(/Confirmed stock for/i)).toBeVisible({ timeout: 15_000 });

    // 5. Buyer tracker reflects supplier confirmation -> resolve request
    await page.goto(trackerUrl);
    await expect(page.getByText(/Confirmed by/i)).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: /Confirm Part Received & Restart Line/i }).click();
    await expect(page.getByText(/Estimated downtime saved/i)).toBeVisible({ timeout: 15_000 });

    // 6. Impact dashboard renders metrics & AI eval stats
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: /Cluster Impact/i })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText(/Measured AI Extraction Accuracy/i)).toBeVisible();
  });

  test("login page renders Google button and 3-second email verification loader", async ({
    page,
  }) => {
    await page.goto("/login");
    const googleBtn = page.getByRole("button", { name: /Continue with Google/i });
    await expect(googleBtn).toBeVisible();
    await googleBtn.click();
    await expect(page.getByText(/Signing in \(3s\)/i)).not.toBeVisible();
    await expect(page).toHaveURL(/\/buyer$/, { timeout: 5_000 });

    await page.goto("/login");
    await page.getByLabel("Work Email").fill("engineer@hingna-midc.in");
    await page.getByRole("button", { name: /Send Verification Code/i }).click();
    await page.getByLabel("Verification Code").fill("202701");
    await page.getByRole("button", { name: /Verify & Sign In/i }).click();

    await expect(page.getByText(/Email Verified/i)).toBeVisible();
    await expect(page.getByText(/Signing in \(3s\)/i)).toBeVisible();
    await expect(page).toHaveURL(/\/buyer$/, { timeout: 10_000 });
  });
});
