import { describe, expect, it } from "vitest";
import { computeImpactMetrics } from "@/domain/metrics";
import { DEMO_REQUESTS } from "../../../supabase/seed/demo-data";

describe("domain/metrics", () => {
  it("computes median time to match, success rate, and rupee downtime savings", () => {
    const summary = computeImpactMetrics(DEMO_REQUESTS);
    expect(summary.totalRequests).toBe(4);
    expect(summary.matchedRequests).toBe(3);
    expect(summary.resolvedRequests).toBe(3);
    expect(summary.matchSuccessRatePct).toBe(75);
    expect(summary.medianTimeToMatchMinutes).toBe(8);
    expect(summary.estimatedDowntimeHoursSaved).toBeGreaterThan(50);
    expect(summary.estimatedRupeesSaved).toBeGreaterThan(700_000);
  });
});
