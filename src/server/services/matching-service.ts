import { INDUSTRIAL_CLUSTERS, SCORING_CONFIG, type IndustrialCluster, type RequestUrgency } from "@/config/constants";
import { computeImpactMetrics } from "@/domain/metrics";
import { getSearchPlan, rankSupplierMatches } from "@/domain/rank";
import { runDeterministicEval } from "@/ai/eval/run-eval";
import {
  addEscalatedAlerts,
  createRequestAndAlerts,
  getRequestById,
  listAlerts,
  listInventory,
  listRequests,
  listSubstitutes,
  listSuppliers,
  type AlertDraft,
} from "@/server/repositories/store";
import type { FulfilmentMode, PartCategory, RankedMatchResult } from "@/types/domain";

function toAlertDrafts(matches: RankedMatchResult[], maxAlerts: number): AlertDraft[] {
  const seenSuppliers = new Set<string>();
  const drafts: AlertDraft[] = [];

  for (const match of matches) {
    if (seenSuppliers.has(match.supplier.id)) continue;
    seenSuppliers.add(match.supplier.id);
    drafts.push({
      supplierId: match.supplier.id,
      inventoryItemId: match.item.id,
      matchType: match.matchType,
      rankScore: match.totalScore,
      distanceKm: match.distanceKm,
      etaMinutes: match.etaMinutes,
      caveat: match.caveat,
    });
    if (drafts.length >= maxAlerts) break;
  }

  return drafts;
}

export async function createAndMatchSpareRequest(params: {
  requesterName: string;
  factoryName: string;
  cluster: IndustrialCluster;
  rawInput: string;
  canonicalCode: string;
  partCategory: PartCategory;
  quantity: number;
  urgency: RequestUrgency;
  fulfilmentMode?: FulfilmentMode;
  downtimeCostPerHourInr?: number;
}) {
  const coords = INDUSTRIAL_CLUSTERS[params.cluster];
  const [suppliers, items, substitutes] = await Promise.all([
    listSuppliers(),
    listInventory(),
    listSubstitutes(),
  ]);

  const suppliersById = new Map(suppliers.map((s) => [s.id, s]));
  const searchPlan = getSearchPlan(params.urgency, false);

  const rankedMatches = rankSupplierMatches({
    buyerLat: coords.lat,
    buyerLng: coords.lng,
    requestedCode: params.canonicalCode,
    requestedRaw: params.rawInput,
    requestedQty: params.quantity,
    urgency: params.urgency,
    escalated: false,
    items,
    suppliersById,
    substitutes,
  });

  const alertDrafts = toAlertDrafts(rankedMatches, searchPlan.maxAlerts);

  const { request, alerts } = await createRequestAndAlerts(
    {
      requesterName: params.requesterName,
      factoryName: params.factoryName,
      cluster: params.cluster,
      lat: coords.lat,
      lng: coords.lng,
      rawInput: params.rawInput,
      canonicalCode: params.canonicalCode,
      partCategory: params.partCategory,
      quantity: params.quantity,
      urgency: params.urgency,
      fulfilmentMode: params.fulfilmentMode ?? "pickup",
      downtimeCostPerHourInr:
        params.downtimeCostPerHourInr ?? SCORING_CONFIG.defaultDowntimeCostPerHourInr,
      searchRadiusKm: searchPlan.radiusKm,
    },
    alertDrafts
  );

  return {
    request,
    alerts,
    rankedMatches,
    searchPlan,
  };
}

export async function escalateSpareRequest(requestId: string) {
  const request = await getRequestById(requestId);
  if (!request) return null;

  const [suppliers, items, substitutes, existingAlerts] = await Promise.all([
    listSuppliers(),
    listInventory(),
    listSubstitutes(),
    listAlerts({ requestId }),
  ]);

  const suppliersById = new Map(suppliers.map((s) => [s.id, s]));
  const escalatedPlan = getSearchPlan(request.urgency, true);

  const rankedMatches = rankSupplierMatches({
    buyerLat: request.lat,
    buyerLng: request.lng,
    requestedCode: request.canonical_code,
    requestedRaw: request.raw_input,
    requestedQty: request.quantity,
    urgency: request.urgency,
    escalated: true,
    items,
    suppliersById,
    substitutes,
  });

  const alreadyAlertedSuppliers = new Set(existingAlerts.map((a) => a.supplier_id));
  const newMatches = rankedMatches.filter((m) => !alreadyAlertedSuppliers.has(m.supplier.id));
  const newDrafts = toAlertDrafts(newMatches, escalatedPlan.maxAlerts);

  const result = await addEscalatedAlerts(requestId, escalatedPlan.radiusKm, newDrafts);
  return {
    ...result,
    escalatedPlan,
    totalMatchesInExpandedRadius: rankedMatches.length,
  };
}

export async function getImpactDashboardSnapshot() {
  const [requests, suppliers, inventory] = await Promise.all([
    listRequests(),
    listSuppliers(),
    listInventory(),
  ]);

  const metrics = computeImpactMetrics(requests);
  const evalSummary = runDeterministicEval();

  const clusterStats = (Object.keys(INDUSTRIAL_CLUSTERS) as IndustrialCluster[]).map((cluster) => {
    const clusterRequests = requests.filter((r) => r.cluster === cluster);
    const clusterSuppliers = suppliers.filter((s) => s.cluster === cluster);
    return {
      cluster,
      suppliers: clusterSuppliers.length,
      requests: clusterRequests.length,
      resolved: clusterRequests.filter((r) => r.status === "resolved").length,
    };
  });

  // Demand heatmap summary by canonical code for industrial associations (Phase 3 scale story)
  const demandMap = new Map<string, { canonicalCode: string; requests: number; totalQty: number }>();
  for (const req of requests) {
    const prev = demandMap.get(req.canonical_code) ?? {
      canonicalCode: req.canonical_code,
      requests: 0,
      totalQty: 0,
    };
    prev.requests += 1;
    prev.totalQty += req.quantity;
    demandMap.set(req.canonical_code, prev);
  }

  return {
    metrics,
    evalSummary,
    clusterStats,
    topDemandedParts: Array.from(demandMap.values()).sort((a, b) => b.requests - a.requests),
    sharedPartsCount: inventory.filter((i) => i.is_shared).length,
    suppliersCount: suppliers.length,
  };
}
