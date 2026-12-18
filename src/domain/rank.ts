import {
  RANKING_WEIGHTS,
  SCORING_CONFIG,
  URGENCY_CONFIG,
  type RequestUrgency,
} from "@/config/constants";
import { estimateEtaMinutes, haversineDistanceKm } from "@/domain/distance";
import { classifyPartMatch } from "@/domain/match";
import type {
  InventoryItemRecord,
  PartSubstituteRecord,
  RankedMatchResult,
  SupplierRecord,
} from "@/types/domain";

interface SearchPlan {
  radiusKm: number;
  maxAlerts: number;
  escalationMinutes: number;
}

interface RankSupplierMatchesInput {
  buyerLat: number;
  buyerLng: number;
  requestedCode: string;
  requestedRaw: string;
  requestedQty: number;
  urgency: RequestUrgency;
  escalated: boolean;
  referenceNow?: number | Date;
  items: ReadonlyArray<InventoryItemRecord>;
  suppliersById: ReadonlyMap<string, SupplierRecord>;
  substitutes: ReadonlyArray<PartSubstituteRecord>;
}

export function getSearchPlan(urgency: RequestUrgency, escalated: boolean): SearchPlan {
  const cfg = URGENCY_CONFIG[urgency];
  return {
    radiusKm: escalated ? cfg.escalatedRadiusKm : cfg.initialRadiusKm,
    maxAlerts: escalated ? cfg.maxAlerts + 4 : cfg.maxAlerts,
    escalationMinutes: cfg.escalationMinutes,
  };
}

export function computeFreshnessScore(
  lastConfirmedIso: string,
  referenceNow: number | Date = Date.now()
): number {
  const nowMs = typeof referenceNow === "number" ? referenceNow : referenceNow.getTime();
  const ageDays = Math.max(0, (nowMs - new Date(lastConfirmedIso).getTime()) / 86_400_000);
  if (ageDays >= SCORING_CONFIG.freshnessMaxDays) return 0;
  return Math.round(
    ((SCORING_CONFIG.freshnessMaxDays - ageDays) / SCORING_CONFIG.freshnessMaxDays) * 100
  );
}

export function computeDistanceScore(distanceKm: number, maxRadiusKm: number): number {
  if (maxRadiusKm <= 0 || distanceKm >= maxRadiusKm) return 0;
  return Math.round(((maxRadiusKm - distanceKm) / maxRadiusKm) * 100);
}

export function rankSupplierMatches(input: RankSupplierMatchesInput): RankedMatchResult[] {
  const referenceNow = input.referenceNow ?? Date.now();
  const plan = getSearchPlan(input.urgency, input.escalated);
  const results: RankedMatchResult[] = [];

  for (const item of input.items) {
    if (!item.is_shared || item.quantity < input.requestedQty) continue;

    const supplier = input.suppliersById.get(item.supplier_id);
    if (!supplier) continue;

    const distanceKm = haversineDistanceKm(input.buyerLat, input.buyerLng, supplier.lat, supplier.lng);
    if (distanceKm > plan.radiusKm) continue;

    const classification = classifyPartMatch(
      input.requestedCode,
      input.requestedRaw,
      item,
      input.substitutes
    );
    if (!classification) continue;

    const distanceScore = computeDistanceScore(distanceKm, plan.radiusKm);
    const freshnessScore = computeFreshnessScore(item.last_confirmed_at, referenceNow);
    const trustScore = supplier.trust_score;

    let totalScore =
      classification.matchQualityScore * RANKING_WEIGHTS.matchQuality +
      distanceScore * RANKING_WEIGHTS.distance +
      trustScore * RANKING_WEIGHTS.supplierTrust +
      freshnessScore * RANKING_WEIGHTS.freshness;

    // Missing optional fields never block a match; they apply a small transparent penalty.
    if (!item.brand) totalScore -= SCORING_CONFIG.missingFieldPenaltyPoints / 2;
    if (item.unit_price_inr === null) totalScore -= SCORING_CONFIG.missingFieldPenaltyPoints / 2;

    results.push({
      item,
      supplier,
      matchType: classification.matchType,
      matchQualityScore: classification.matchQualityScore,
      distanceKm,
      etaMinutes: estimateEtaMinutes(distanceKm),
      freshnessScore,
      trustScore,
      totalScore: Math.round(Math.max(0, totalScore) * 100) / 100,
      caveat: classification.caveat,
    });
  }

  return results.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    return a.distanceKm - b.distanceKm;
  });
}
