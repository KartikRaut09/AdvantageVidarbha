import { beforeEach, describe, expect, it } from "vitest";
import { claimAlertAtomic, resetDemoStore } from "@/server/repositories/store";
import { createAndMatchSpareRequest, escalateSpareRequest } from "@/server/services/matching-service";

describe("server/matching-service & atomic claim", () => {
  beforeEach(() => {
    resetDemoStore();
  });

  it("matches nearby suppliers and enforces atomic first-yes-wins claim", async () => {
    const created = await createAndMatchSpareRequest({
      requesterName: "Test Engineer",
      factoryName: "Hingna Pressings",
      cluster: "Hingna MIDC",
      rawInput: "6204 2RS bearing qty 2, line down",
      canonicalCode: "6204-2RS",
      partCategory: "bearing",
      quantity: 2,
      urgency: "line_down",
    });

    expect(created.alerts.length).toBeGreaterThanOrEqual(2);
    const [firstAlert, secondAlert] = created.alerts;

    const firstClaim = await claimAlertAtomic({
      requestId: created.request.id,
      alertId: firstAlert.id,
      supplierId: firstAlert.supplier_id,
    });
    expect(firstClaim.claimed).toBe(true);

    const secondClaim = await claimAlertAtomic({
      requestId: created.request.id,
      alertId: secondAlert.id,
      supplierId: secondAlert.supplier_id,
    });
    expect(secondClaim.claimed).toBe(false);
    expect(secondClaim.reason).toContain("Already claimed");
  });

  it("expands search radius on escalation to include outer clusters", async () => {
    const created = await createAndMatchSpareRequest({
      requesterName: "Test Engineer",
      factoryName: "Hingna Pressings",
      cluster: "Hingna MIDC",
      rawInput: "6204 2RS bearing qty 2, line down",
      canonicalCode: "6204-2RS",
      partCategory: "bearing",
      quantity: 2,
      urgency: "line_down",
    });

    const escalated = await escalateSpareRequest(created.request.id);
    expect(escalated?.escalatedPlan.radiusKm).toBe(25);
    expect(escalated?.totalMatchesInExpandedRadius).toBeGreaterThanOrEqual(created.rankedMatches.length);
  });
});
