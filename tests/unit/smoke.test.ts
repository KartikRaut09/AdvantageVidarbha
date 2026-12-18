import { describe, expect, it } from "vitest";
import { INDUSTRIAL_CLUSTERS, RANKING_WEIGHTS } from "@/config/constants";
import { getPublicEnv } from "@/config/env";

describe("Phase 0 foundation smoke check", () => {
  it("loads industrial clusters and ranking weights summing to 1", () => {
    expect(Object.keys(INDUSTRIAL_CLUSTERS)).toEqual([
      "Hingna MIDC",
      "Butibori MIDC",
      "Kalmeshwar",
      "MIHAN",
    ]);
    const totalWeight =
      RANKING_WEIGHTS.matchQuality +
      RANKING_WEIGHTS.distance +
      RANKING_WEIGHTS.supplierTrust +
      RANKING_WEIGHTS.freshness;
    expect(totalWeight).toBeCloseTo(1, 5);
  });

  it("parses public environment defaults safely", () => {
    const env = getPublicEnv();
    expect(typeof env.NEXT_PUBLIC_DEMO_MODE).toBe("boolean");
  });
});
