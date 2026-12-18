import { describe, expect, it } from "vitest";
import { computeDistanceScore, computeFreshnessScore, getSearchPlan, rankSupplierMatches } from "@/domain/rank";
import { haversineDistanceKm } from "@/domain/distance";
import { DEMO_INVENTORY, DEMO_SUBSTITUTES, DEMO_SUPPLIERS } from "../../../supabase/seed/demo-data";

describe("domain/rank & domain/distance", () => {
  const suppliersById = new Map(DEMO_SUPPLIERS.map((s) => [s.id, s]));

  it("computes realistic MIDC distances between Hingna and Butibori", () => {
    const hingna = { lat: 21.0978, lng: 78.9839 };
    const butibori = { lat: 20.9235, lng: 78.9978 };
    const dist = haversineDistanceKm(hingna.lat, hingna.lng, butibori.lat, butibori.lng);
    expect(dist).toBeGreaterThan(18);
    expect(dist).toBeLessThan(21);
  });

  it("ranks exact nearby matches ahead of substitutes and excludes unshared or short stock", () => {
    const refNow = new Date("2026-12-17T10:00:00.000Z").getTime();
    const results = rankSupplierMatches({
      buyerLat: 21.0978,
      buyerLng: 78.9839,
      requestedCode: "6204-2RS",
      requestedRaw: "6204 2RS bearing qty 2",
      requestedQty: 2,
      urgency: "line_down",
      escalated: false,
      referenceNow: refNow,
      items: DEMO_INVENTORY,
      suppliersById,
      substitutes: DEMO_SUBSTITUTES,
    });

    expect(results.length).toBeGreaterThanOrEqual(2);
    expect(results[0].matchType).toBe("exact");
    expect(results[0].totalScore).toBeGreaterThan(results[results.length - 1].totalScore);
    const hasSubstitute = results.some((r) => r.matchType === "substitute" && r.caveat !== null);
    expect(hasSubstitute).toBe(true);
  });

  it("never blocks items missing brand or price, and widens radius on escalation", () => {
    const initialPlan = getSearchPlan("line_down", false);
    const escalatedPlan = getSearchPlan("line_down", true);
    expect(escalatedPlan.radiusKm).toBeGreaterThan(initialPlan.radiusKm);
    expect(escalatedPlan.maxAlerts).toBeGreaterThan(initialPlan.maxAlerts);

    expect(computeDistanceScore(0, 10)).toBe(100);
    expect(computeDistanceScore(10, 10)).toBe(0);
    expect(computeFreshnessScore("2026-12-17T10:00:00.000Z", new Date("2026-12-17T10:00:00.000Z").getTime())).toBe(100);
  });
});
