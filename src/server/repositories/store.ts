import crypto from "node:crypto";
import {
  DEMO_ALERTS,
  DEMO_INVENTORY,
  DEMO_REQUESTS,
  DEMO_SUBSTITUTES,
  DEMO_SUPPLIERS,
} from "../../../supabase/seed/demo-data";
import { getPublicEnv } from "@/config/env";
import { getSupabaseServerClient } from "@/server/supabase/clients";
import type {
  FulfilmentMode,
  InventoryItemRecord,
  MatchType,
  PartCategory,
  PartSubstituteRecord,
  RequestAlertRecord,
  SpareRequestRecord,
  SupplierRecord,
} from "@/types/domain";
import type { IndustrialCluster, RequestUrgency } from "@/config/constants";

interface DemoMemoryStore {
  suppliers: SupplierRecord[];
  substitutes: PartSubstituteRecord[];
  inventory: InventoryItemRecord[];
  requests: SpareRequestRecord[];
  alerts: RequestAlertRecord[];
}

const globalForStore = globalThis as typeof globalThis & {
  __partfinderDemoStore?: DemoMemoryStore;
};

function createInitialStore(): DemoMemoryStore {
  return {
    suppliers: structuredClone(DEMO_SUPPLIERS),
    substitutes: structuredClone(DEMO_SUBSTITUTES),
    inventory: structuredClone(DEMO_INVENTORY),
    requests: structuredClone(DEMO_REQUESTS),
    alerts: structuredClone(DEMO_ALERTS),
  };
}

function getDemoStore(): DemoMemoryStore {
  if (!globalForStore.__partfinderDemoStore) {
    globalForStore.__partfinderDemoStore = createInitialStore();
  }
  return globalForStore.__partfinderDemoStore;
}

export function resetDemoStore(): void {
  globalForStore.__partfinderDemoStore = createInitialStore();
}

export function isLiveSupabaseActive(): boolean {
  return getSupabaseServerClient() !== null;
}

// shortcut: in demo mode, fall back to in-memory store if Supabase schema is missing or network flakes.
async function withSupabaseFallback<T>(
  operation: (supabase: NonNullable<ReturnType<typeof getSupabaseServerClient>>) => Promise<T>,
  fallback: () => T
): Promise<T> {
  const supabase = getSupabaseServerClient();
  if (!supabase) return fallback();

  try {
    return await operation(supabase);
  } catch (err) {
    if (!getPublicEnv().NEXT_PUBLIC_DEMO_MODE) {
      throw err;
    }
    console.warn(
      "[SpindleGrid] Using demo store fallback:",
      err instanceof Error ? err.message : "Supabase unavailable"
    );
    return fallback();
  }
}

export async function listSuppliers(): Promise<SupplierRecord[]> {
  return withSupabaseFallback(
    async (supabase) => {
      const { data, error } = await supabase.from("suppliers").select("*").order("name");
      if (error) throw new Error(`Failed to fetch suppliers: ${error.message}`);
      return data as unknown as SupplierRecord[];
    },
    () => getDemoStore().suppliers
  );
}

export async function listSubstitutes(): Promise<PartSubstituteRecord[]> {
  return withSupabaseFallback(
    async (supabase) => {
      const { data, error } = await supabase.from("part_substitutes").select("*");
      if (error) throw new Error(`Failed to fetch substitutes: ${error.message}`);
      return data as unknown as PartSubstituteRecord[];
    },
    () => getDemoStore().substitutes
  );
}

export async function listInventory(supplierId?: string): Promise<InventoryItemRecord[]> {
  return withSupabaseFallback(
    async (supabase) => {
      let query = supabase
        .from("inventory_items")
        .select("*")
        .order("last_confirmed_at", { ascending: false });
      if (supplierId) query = query.eq("supplier_id", supplierId);

      const { data, error } = await query;
      if (error) throw new Error(`Failed to fetch inventory: ${error.message}`);
      return data as unknown as InventoryItemRecord[];
    },
    () => {
      const items = getDemoStore().inventory;
      return supplierId ? items.filter((i) => i.supplier_id === supplierId) : items;
    }
  );
}

interface NewInventoryInput {
  supplierId: string;
  rawName: string;
  canonicalCode: string;
  partCategory: PartCategory;
  brand: string | null;
  spec: string | null;
  quantity: number;
  unitPriceInr: number | null;
  isShared: boolean;
  confidenceScore: number;
  needsReview: boolean;
  sourceType: "manual" | "register_photo" | "csv" | "whatsapp_text";
}

export async function insertInventoryItems(
  items: NewInventoryInput[]
): Promise<InventoryItemRecord[]> {
  const nowIso = new Date().toISOString();
  const rows: InventoryItemRecord[] = items.map((item) => ({
    id: crypto.randomUUID(),
    supplier_id: item.supplierId,
    raw_name: item.rawName,
    canonical_code: item.canonicalCode,
    part_category: item.partCategory,
    brand: item.brand,
    spec: item.spec,
    quantity: item.quantity,
    unit_price_inr: item.unitPriceInr,
    is_shared: item.isShared,
    confidence_score: item.confidenceScore,
    needs_review: item.needsReview,
    source_type: item.sourceType,
    last_confirmed_at: nowIso,
    created_at: nowIso,
  }));

  return withSupabaseFallback(
    async (supabase) => {
      const { data, error } = await supabase.from("inventory_items").insert(rows).select("*");
      if (error) throw new Error(`Failed to save inventory items: ${error.message}`);
      return data as unknown as InventoryItemRecord[];
    },
    () => {
      getDemoStore().inventory.unshift(...rows);
      return rows;
    }
  );
}

export async function updateInventoryItem(
  itemId: string,
  patch: { isShared?: boolean; confirmFresh?: boolean; quantity?: number }
): Promise<InventoryItemRecord | null> {
  const nowIso = new Date().toISOString();
  return withSupabaseFallback(
    async (supabase) => {
      const dbPatch: Partial<Omit<InventoryItemRecord, "id" | "created_at">> = {};
      if (patch.isShared !== undefined) dbPatch.is_shared = patch.isShared;
      if (patch.quantity !== undefined) dbPatch.quantity = patch.quantity;
      if (patch.confirmFresh) {
        dbPatch.last_confirmed_at = nowIso;
        dbPatch.needs_review = false;
      }

      const { data, error } = await supabase
        .from("inventory_items")
        .update(dbPatch)
        .eq("id", itemId)
        .select("*")
        .maybeSingle();

      if (error) throw new Error(`Failed to update inventory item: ${error.message}`);
      return (data as unknown as InventoryItemRecord) ?? null;
    },
    () => {
      const item = getDemoStore().inventory.find((i) => i.id === itemId);
      if (!item) return null;
      if (patch.isShared !== undefined) item.is_shared = patch.isShared;
      if (patch.quantity !== undefined) item.quantity = patch.quantity;
      if (patch.confirmFresh) {
        item.last_confirmed_at = nowIso;
        item.needs_review = false;
      }
      return item;
    }
  );
}

export async function listRequests(): Promise<SpareRequestRecord[]> {
  return withSupabaseFallback(
    async (supabase) => {
      const { data, error } = await supabase
        .from("spare_requests")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw new Error(`Failed to fetch requests: ${error.message}`);
      return data as unknown as SpareRequestRecord[];
    },
    () =>
      [...getDemoStore().requests].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )
  );
}

export async function getRequestById(requestId: string): Promise<SpareRequestRecord | null> {
  return withSupabaseFallback(
    async (supabase) => {
      const { data, error } = await supabase
        .from("spare_requests")
        .select("*")
        .eq("id", requestId)
        .maybeSingle();
      if (error) throw new Error(`Failed to fetch request: ${error.message}`);
      return (data as unknown as SpareRequestRecord) ?? null;
    },
    () => getDemoStore().requests.find((r) => r.id === requestId) ?? null
  );
}

export async function listAlerts(params?: {
  requestId?: string;
  supplierId?: string;
}): Promise<RequestAlertRecord[]> {
  return withSupabaseFallback(
    async (supabase) => {
      let query = supabase
        .from("request_alerts")
        .select("*")
        .order("rank_score", { ascending: false });
      if (params?.requestId) query = query.eq("request_id", params.requestId);
      if (params?.supplierId) query = query.eq("supplier_id", params.supplierId);

      const { data, error } = await query;
      if (error) throw new Error(`Failed to fetch alerts: ${error.message}`);
      return data as unknown as RequestAlertRecord[];
    },
    () =>
      getDemoStore().alerts
        .filter((a) => {
          if (params?.requestId && a.request_id !== params.requestId) return false;
          if (params?.supplierId && a.supplier_id !== params.supplierId) return false;
          return true;
        })
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  );
}

interface CreateRequestPayload {
  requesterName: string;
  factoryName: string;
  cluster: IndustrialCluster;
  lat: number;
  lng: number;
  rawInput: string;
  canonicalCode: string;
  partCategory: PartCategory;
  quantity: number;
  urgency: RequestUrgency;
  fulfilmentMode: FulfilmentMode;
  downtimeCostPerHourInr: number;
  searchRadiusKm: number;
}

export interface AlertDraft {
  supplierId: string;
  inventoryItemId: string;
  matchType: MatchType;
  rankScore: number;
  distanceKm: number;
  etaMinutes: number;
  caveat: string | null;
}

export async function createRequestAndAlerts(
  payload: CreateRequestPayload,
  alertDrafts: AlertDraft[]
): Promise<{ request: SpareRequestRecord; alerts: RequestAlertRecord[] }> {
  const nowIso = new Date().toISOString();
  const requestId = crypto.randomUUID();
  const requestRecord: SpareRequestRecord = {
    id: requestId,
    requester_name: payload.requesterName,
    factory_name: payload.factoryName,
    cluster: payload.cluster,
    lat: payload.lat,
    lng: payload.lng,
    raw_input: payload.rawInput,
    canonical_code: payload.canonicalCode,
    part_category: payload.partCategory,
    quantity: payload.quantity,
    urgency: payload.urgency,
    status: "open",
    claimed_supplier_id: null,
    claimed_item_id: null,
    fulfilment_mode: payload.fulfilmentMode,
    downtime_cost_per_hour_inr: payload.downtimeCostPerHourInr,
    search_radius_km: payload.searchRadiusKm,
    matched_at: null,
    resolved_at: null,
    is_demo: true,
    created_at: nowIso,
  };

  const alertRecords: RequestAlertRecord[] = alertDrafts.map((d) => ({
    id: crypto.randomUUID(),
    request_id: requestId,
    supplier_id: d.supplierId,
    inventory_item_id: d.inventoryItemId,
    match_type: d.matchType,
    rank_score: d.rankScore,
    distance_km: d.distanceKm,
    eta_minutes: d.etaMinutes,
    caveat: d.caveat,
    status: "sent",
    responded_at: null,
    created_at: nowIso,
  }));

  return withSupabaseFallback(
    async (supabase) => {
      const { error: reqErr } = await supabase.from("spare_requests").insert(requestRecord);
      if (reqErr) throw new Error(`Failed to insert request: ${reqErr.message}`);

      if (alertRecords.length > 0) {
        const { error: alertErr } = await supabase.from("request_alerts").insert(alertRecords);
        if (alertErr) throw new Error(`Failed to insert alerts: ${alertErr.message}`);
      }
      return { request: requestRecord, alerts: alertRecords };
    },
    () => {
      const store = getDemoStore();
      store.requests.unshift(requestRecord);
      store.alerts.unshift(...alertRecords);
      return { request: requestRecord, alerts: alertRecords };
    }
  );
}

export async function addEscalatedAlerts(
  requestId: string,
  newRadiusKm: number,
  alertDrafts: AlertDraft[]
): Promise<{ request: SpareRequestRecord | null; addedAlerts: RequestAlertRecord[] }> {
  const nowIso = new Date().toISOString();
  const addedAlerts: RequestAlertRecord[] = alertDrafts.map((d) => ({
    id: crypto.randomUUID(),
    request_id: requestId,
    supplier_id: d.supplierId,
    inventory_item_id: d.inventoryItemId,
    match_type: d.matchType,
    rank_score: d.rankScore,
    distance_km: d.distanceKm,
    eta_minutes: d.etaMinutes,
    caveat: d.caveat,
    status: "sent",
    responded_at: null,
    created_at: nowIso,
  }));

  return withSupabaseFallback(
    async (supabase) => {
      const { data: reqData, error: reqErr } = await supabase
        .from("spare_requests")
        .update({ status: "escalated", search_radius_km: newRadiusKm })
        .eq("id", requestId)
        .in("status", ["open", "escalated"])
        .select("*")
        .maybeSingle();

      if (reqErr) throw new Error(`Failed to escalate request: ${reqErr.message}`);

      if (addedAlerts.length > 0) {
        const { error: alertErr } = await supabase.from("request_alerts").insert(addedAlerts);
        if (alertErr) throw new Error(`Failed to insert escalated alerts: ${alertErr.message}`);
      }

      return {
        request: (reqData as unknown as SpareRequestRecord) ?? null,
        addedAlerts,
      };
    },
    () => {
      const store = getDemoStore();
      const req = store.requests.find((r) => r.id === requestId) ?? null;
      if (!req) return { request: null, addedAlerts: [] };
      req.status = "escalated";
      req.search_radius_km = newRadiusKm;
      store.alerts.unshift(...addedAlerts);
      return { request: req, addedAlerts };
    }
  );
}

export async function claimAlertAtomic(params: {
  requestId: string;
  alertId: string;
  supplierId: string;
}): Promise<{ claimed: boolean; reason: string }> {
  return withSupabaseFallback(
    async (supabase) => {
      const { data, error } = await supabase.rpc("claim_request_alert", {
        p_request_id: params.requestId,
        p_alert_id: params.alertId,
        p_supplier_id: params.supplierId,
      });

      if (error) throw new Error(`Atomic claim failed: ${error.message}`);
      const row = Array.isArray(data) ? data[0] : data;
      return row ?? { claimed: false, reason: "Unknown claim response" };
    },
    () => {
      const store = getDemoStore();
      const req = store.requests.find((r) => r.id === params.requestId);
      if (!req) return { claimed: false, reason: "Request not found" };
      if (req.status !== "open" && req.status !== "escalated") {
        return { claimed: false, reason: "Already claimed or closed" };
      }
      const alert = store.alerts.find(
        (a) =>
          a.id === params.alertId &&
          a.request_id === params.requestId &&
          a.supplier_id === params.supplierId
      );
      if (!alert) return { claimed: false, reason: "Matching alert not found for supplier" };
      if (alert.status !== "sent") return { claimed: false, reason: "Alert is no longer active" };

      const nowIso = new Date().toISOString();
      req.status = "claimed";
      req.claimed_supplier_id = params.supplierId;
      req.claimed_item_id = alert.inventory_item_id;
      req.matched_at = nowIso;

      alert.status = "accepted";
      alert.responded_at = nowIso;

      for (const other of store.alerts) {
        if (
          other.request_id === params.requestId &&
          other.id !== params.alertId &&
          other.status === "sent"
        ) {
          other.status = "expired";
          other.responded_at = nowIso;
        }
      }
      return { claimed: true, reason: "Claimed successfully" };
    }
  );
}

export async function declineAlert(alertId: string, supplierId: string): Promise<boolean> {
  const nowIso = new Date().toISOString();
  return withSupabaseFallback(
    async (supabase) => {
      const { data, error } = await supabase
        .from("request_alerts")
        .update({ status: "declined", responded_at: nowIso })
        .eq("id", alertId)
        .eq("supplier_id", supplierId)
        .eq("status", "sent")
        .select("id");

      if (error) throw new Error(`Failed to decline alert: ${error.message}`);
      return (data?.length ?? 0) > 0;
    },
    () => {
      const alert = getDemoStore().alerts.find(
        (a) => a.id === alertId && a.supplier_id === supplierId && a.status === "sent"
      );
      if (!alert) return false;
      alert.status = "declined";
      alert.responded_at = nowIso;
      return true;
    }
  );
}

export async function advanceRequestStatus(params: {
  requestId: string;
  action: "dispatch_rider" | "resolve";
  fulfilmentMode?: FulfilmentMode;
}): Promise<SpareRequestRecord | null> {
  const nowIso = new Date().toISOString();
  const nextStatus = params.action === "dispatch_rider" ? "in_transit" : "resolved";

  return withSupabaseFallback(
    async (supabase) => {
      const patch: Partial<Omit<SpareRequestRecord, "id" | "created_at">> = { status: nextStatus };
      if (params.fulfilmentMode) patch.fulfilment_mode = params.fulfilmentMode;
      if (nextStatus === "resolved") patch.resolved_at = nowIso;

      const { data, error } = await supabase
        .from("spare_requests")
        .update(patch)
        .eq("id", params.requestId)
        .select("*")
        .maybeSingle();

      if (error) throw new Error(`Failed to update request status: ${error.message}`);
      return (data as unknown as SpareRequestRecord) ?? null;
    },
    () => {
      const req = getDemoStore().requests.find((r) => r.id === params.requestId) ?? null;
      if (!req) return null;
      req.status = nextStatus;
      if (params.fulfilmentMode) req.fulfilment_mode = params.fulfilmentMode;
      if (nextStatus === "resolved") req.resolved_at = nowIso;
      return req;
    }
  );
}
