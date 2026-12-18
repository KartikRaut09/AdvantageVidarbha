import type { IndustrialCluster, RequestUrgency } from "@/config/constants";

export type PartCategory =
  | "bearing"
  | "sensor"
  | "belt"
  | "valve"
  | "seal"
  | "electrical"
  | "other";

export type SupplierType = "factory_store" | "dealer" | "repair_shop";
export type RequestStatus = "open" | "escalated" | "claimed" | "in_transit" | "resolved" | "cancelled";
export type FulfilmentMode = "pickup" | "simulated_rider";
export type MatchType = "exact" | "substitute" | "fuzzy";
export type AlertStatus = "sent" | "accepted" | "declined" | "expired";
export type InventorySourceType = "manual" | "register_photo" | "csv" | "whatsapp_text";

export type SupplierRecord = {
  id: string;
  name: string;
  type: SupplierType;
  cluster: IndustrialCluster;
  address: string;
  lat: number;
  lng: number;
  phone: string;
  trust_score: number;
  avg_response_mins: number;
  verified: boolean;
  is_demo: boolean;
  created_at: string;
};

export type PartSubstituteRecord = {
  id: string;
  canonical_code: string;
  substitute_code: string;
  compatibility_note: string;
  safety_caveat: string;
};

export type InventoryItemRecord = {
  id: string;
  supplier_id: string;
  raw_name: string;
  canonical_code: string;
  part_category: PartCategory;
  brand: string | null;
  spec: string | null;
  quantity: number;
  unit_price_inr: number | null;
  is_shared: boolean;
  confidence_score: number;
  needs_review: boolean;
  source_type: InventorySourceType;
  last_confirmed_at: string;
  created_at: string;
};

export type SpareRequestRecord = {
  id: string;
  requester_name: string;
  factory_name: string;
  cluster: IndustrialCluster;
  lat: number;
  lng: number;
  raw_input: string;
  canonical_code: string;
  part_category: PartCategory;
  quantity: number;
  urgency: RequestUrgency;
  status: RequestStatus;
  claimed_supplier_id: string | null;
  claimed_item_id: string | null;
  fulfilment_mode: FulfilmentMode;
  downtime_cost_per_hour_inr: number;
  search_radius_km: number;
  matched_at: string | null;
  resolved_at: string | null;
  is_demo: boolean;
  created_at: string;
};

export type RequestAlertRecord = {
  id: string;
  request_id: string;
  supplier_id: string;
  inventory_item_id: string;
  match_type: MatchType;
  rank_score: number;
  distance_km: number;
  eta_minutes: number;
  caveat: string | null;
  status: AlertStatus;
  responded_at: string | null;
  created_at: string;
};

export interface RankedMatchResult {
  item: InventoryItemRecord;
  supplier: SupplierRecord;
  matchType: MatchType;
  matchQualityScore: number;
  distanceKm: number;
  etaMinutes: number;
  freshnessScore: number;
  trustScore: number;
  totalScore: number;
  caveat: string | null;
}

export interface ImpactMetricsSummary {
  totalRequests: number;
  matchedRequests: number;
  resolvedRequests: number;
  matchSuccessRatePct: number;
  medianTimeToMatchMinutes: number;
  estimatedDowntimeHoursSaved: number;
  estimatedRupeesSaved: number;
  assumedDowntimeCostPerHourInr: number;
}
