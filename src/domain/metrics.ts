import { SCORING_CONFIG } from "@/config/constants";
import type { ImpactMetricsSummary, SpareRequestRecord } from "@/types/domain";

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return Math.round(((sorted[mid - 1] + sorted[mid]) / 2) * 10) / 10;
  }
  return Math.round(sorted[mid] * 10) / 10;
}

export function computeImpactMetrics(
  requests: ReadonlyArray<SpareRequestRecord>,
  assumedDowntimeCostPerHourInr: number = SCORING_CONFIG.defaultDowntimeCostPerHourInr
): ImpactMetricsSummary {
  const totalRequests = requests.length;
  const matched = requests.filter((r) => r.matched_at !== null);
  const resolved = requests.filter((r) => r.status === "resolved");

  const matchDurationsMinutes = matched.map((r) => {
    const startMs = new Date(r.created_at).getTime();
    const matchMs = new Date(r.matched_at as string).getTime();
    return Math.max(1, (matchMs - startMs) / 60_000);
  });

  let estimatedDowntimeHoursSaved = 0;
  let estimatedRupeesSaved = 0;

  for (const req of resolved) {
    const endIso = req.resolved_at ?? req.matched_at ?? req.created_at;
    const actualHours = Math.max(
      0.1,
      (new Date(endIso).getTime() - new Date(req.created_at).getTime()) / 3_600_000
    );
    const savedHours = Math.max(0, SCORING_CONFIG.traditionalBaselineMatchHours - actualHours);
    const hourlyRate = req.downtime_cost_per_hour_inr || assumedDowntimeCostPerHourInr;

    estimatedDowntimeHoursSaved += savedHours;
    estimatedRupeesSaved += savedHours * hourlyRate;
  }

  return {
    totalRequests,
    matchedRequests: matched.length,
    resolvedRequests: resolved.length,
    matchSuccessRatePct:
      totalRequests === 0 ? 0 : Math.round((matched.length / totalRequests) * 100),
    medianTimeToMatchMinutes: computeMedian(matchDurationsMinutes),
    estimatedDowntimeHoursSaved: Math.round(estimatedDowntimeHoursSaved * 10) / 10,
    estimatedRupeesSaved: Math.round(estimatedRupeesSaved),
    assumedDowntimeCostPerHourInr,
  };
}
