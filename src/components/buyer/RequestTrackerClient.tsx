"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Expand,
  PackageCheck,
  Phone,
  Truck,
} from "lucide-react";
import { SpindleLoader } from "@/components/ui/SpindleLoader";
import { getSupabaseBrowserClient } from "@/server/supabase/clients";
import { cn, formatInr } from "@/lib/utils";
import type {
  InventoryItemRecord,
  RequestAlertRecord,
  SpareRequestRecord,
  SupplierRecord,
} from "@/types/domain";

interface EnrichedAlert extends RequestAlertRecord {
  supplier: SupplierRecord | null;
  item: InventoryItemRecord | null;
}

interface RequestDetailResponse {
  request: SpareRequestRecord;
  alerts: EnrichedAlert[];
  claimedSupplier: SupplierRecord | null;
  claimedItem: InventoryItemRecord | null;
}

const STEPS = [
  { key: "open", label: "Alerts Sent" },
  { key: "claimed", label: "Supplier Confirmed" },
  { key: "in_transit", label: "Pickup / Rider" },
  { key: "resolved", label: "Line Restarted" },
] as const;

function getStepIndex(status: SpareRequestRecord["status"]): number {
  if (status === "resolved") return 3;
  if (status === "in_transit") return 2;
  if (status === "claimed") return 1;
  return 0;
}

export function RequestTrackerClient({ requestId }: { requestId: string }) {
  const [data, setData] = useState<RequestDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    try {
      const res = await fetch(`/api/requests/${requestId}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Could not load request details");
      const json = (await res.json()) as RequestDetailResponse;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tracker");
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    let active = true;
    const fetchTracker = async () => {
      try {
        const res = await fetch(`/api/requests/${requestId}`, { cache: "no-store" });
        if (!res.ok) throw new Error("Could not load request details");
        const json = (await res.json()) as RequestDetailResponse;
        if (active) setData(json);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load tracker");
      } finally {
        if (active) setLoading(false);
      }
    };

    void fetchTracker();
    const poll = setInterval(() => {
      void fetchTracker();
    }, 3000);

    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      ? supabase
          .channel(`request-${requestId}`)
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "spare_requests", filter: `id=eq.${requestId}` },
            () => void fetchTracker()
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "request_alerts", filter: `request_id=eq.${requestId}` },
            () => void fetchTracker()
          )
          .subscribe()
      : null;

    return () => {
      active = false;
      clearInterval(poll);
      if (supabase && channel) void supabase.removeChannel(channel);
    };
  }, [requestId]);

  async function runAction(
    action: "escalate" | "dispatch_rider" | "resolve",
    fulfilmentMode?: "pickup" | "simulated_rider"
  ) {
    setActing(true);
    setError(null);
    try {
      const endpoint =
        action === "escalate"
          ? `/api/requests/${requestId}/escalate`
          : `/api/requests/${requestId}/resolve`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, fulfilmentMode }),
      });
      if (!res.ok) {
        const j = (await res.json()) as { error?: string };
        throw new Error(j.error ?? "Action failed");
      }
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update request");
    } finally {
      setActing(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 flex justify-center">
        <SpindleLoader size="md" label="Loading live dispatch tracker..." />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 space-y-3">
        <p className="text-sm text-red-700">{error ?? "Request not found"}</p>
        <Link href="/buyer" className="text-sm font-medium text-amber-800 underline">
          Back to Buyer Request
        </Link>
      </div>
    );
  }

  const { request, alerts, claimedSupplier, claimedItem } = data;
  const activeStep = getStepIndex(request.status);

  const matchMinutes = request.matched_at
    ? Math.max(
        1,
        Math.round(
          (new Date(request.matched_at).getTime() - new Date(request.created_at).getTime()) / 60_000
        )
      )
    : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
                request.status === "resolved"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : request.urgency === "line_down"
                    ? "bg-red-50 text-red-800 border border-red-200"
                    : "bg-amber-50 text-amber-800 border border-amber-200"
              )}
            >
              {request.status !== "resolved" && (
                <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
              )}
              {request.status.replace("_", " ")}
            </span>
            <span className="font-mono text-xs text-slate-500">
              Radius: {request.search_radius_km} km
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 mt-1.5">
            <span className="font-mono">{request.canonical_code}</span> · Qty {request.quantity}
          </h1>
          <p className="text-sm text-slate-600">
            {request.factory_name} ({request.cluster}) — &ldquo;{request.raw_input}&rdquo;
          </p>
        </div>

        <Link
          href="/supplier"
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          Open Supplier Alert View
        </Link>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {STEPS.map((step, idx) => {
            const done = idx <= activeStep;
            return (
              <div
                key={step.key}
                className={cn(
                  "rounded-lg border p-3 text-xs",
                  done
                    ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                    : "border-slate-200 bg-slate-50 text-slate-500"
                )}
              >
                <div className="font-mono text-[11px] mb-0.5">0{idx + 1}</div>
                <div className="font-medium">{step.label}</div>
              </div>
            );
          })}
        </div>
      </div>

      {claimedSupplier ? (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50/60 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-900 font-semibold">
              <CheckCircle2 className="h-5 w-5 text-emerald-700" />
              Confirmed by {claimedSupplier.name}
            </div>
            {matchMinutes !== null && (
              <span className="inline-flex items-center gap-1 rounded bg-white px-2.5 py-1 font-mono text-xs text-emerald-800 border border-emerald-200 tabular-nums">
                <Clock className="h-3.5 w-3.5" />
                Matched in {matchMinutes} min
              </span>
            )}
          </div>
          <p className="text-xs text-emerald-900">
            {claimedSupplier.address} ·{" "}
            <span className="inline-flex items-center gap-1 font-mono">
              <Phone className="h-3 w-3" />
              {claimedSupplier.phone}
            </span>
          </p>
          {claimedItem && (
            <p className="text-xs text-emerald-800 font-mono">
              Part: {claimedItem.raw_name} ({claimedItem.canonical_code}) ·{" "}
              {claimedItem.unit_price_inr !== null
                ? formatInr(claimedItem.unit_price_inr)
                : "Rate confirmed on pickup"}
            </p>
          )}

          {request.status !== "resolved" && (
            <div className="flex flex-wrap gap-2 pt-2">
              {request.status === "claimed" && (
                <button
                  type="button"
                  disabled={acting}
                  onClick={() => runAction("dispatch_rider", "simulated_rider")}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  <Truck className="h-3.5 w-3.5" />
                  Dispatch Simulated Rider
                </button>
              )}
              <button
                type="button"
                disabled={acting}
                onClick={() =>
                  runAction(
                    "resolve",
                    request.status === "in_transit" ? "simulated_rider" : "pickup"
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800"
              >
                <PackageCheck className="h-3.5 w-3.5" />
                Confirm Part Received & Restart Line
              </button>
            </div>
          )}

          {request.status === "resolved" && (
            <div className="rounded-md bg-white border border-emerald-200 p-3 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
              <span>
                Fulfilment: <strong>{request.fulfilment_mode.replace("_", " ")}</strong> · Estimated
                downtime saved vs 18h baseline recorded on Impact Dashboard.
              </span>
              <Link href="/dashboard" className="font-medium underline">
                View Impact Metrics
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-slate-700">
            Waiting for first supplier confirmation (&ldquo;I Have It&rdquo;).
          </div>
          {request.status === "open" && (
            <button
              type="button"
              disabled={acting}
              onClick={() => runAction("escalate")}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 hover:bg-amber-100"
            >
              <Expand className="h-3.5 w-3.5" />
              Trigger Radius Escalation (→ 25 km)
            </button>
          )}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Alerted Suppliers ({alerts.length})
        </h2>
        <div className="divide-y divide-slate-100">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div>
                <div className="font-medium text-slate-900">
                  {alert.supplier?.name ?? alert.supplier_id}
                </div>
                <div className="text-slate-500 font-mono tabular-nums">
                  {alert.distance_km} km · ~{alert.eta_minutes} min ETA · {alert.match_type} (score{" "}
                  {alert.rank_score})
                </div>
              </div>
              <span
                className={cn(
                  "rounded px-2 py-0.5 font-mono text-[11px]",
                  alert.status === "accepted"
                    ? "bg-emerald-100 text-emerald-800"
                    : alert.status === "sent"
                      ? "bg-amber-100 text-amber-900"
                      : "bg-slate-100 text-slate-500"
                )}
              >
                {alert.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800">
          {error}
        </div>
      )}
    </div>
  );
}
