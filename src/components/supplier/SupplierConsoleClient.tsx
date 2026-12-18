"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  RefreshCw,
  X,
} from "lucide-react";
import { SpindleLoader } from "@/components/ui/SpindleLoader";
import { getSupabaseBrowserClient } from "@/server/supabase/clients";
import { cn, formatInr, formatRelativeDays } from "@/lib/utils";
import type {
  InventoryItemRecord,
  RequestAlertRecord,
  SpareRequestRecord,
  SupplierRecord,
} from "@/types/domain";

interface EnrichedAlert extends RequestAlertRecord {
  request: SpareRequestRecord | null;
  supplier: SupplierRecord | null;
  item: InventoryItemRecord | null;
}

export function SupplierConsoleClient({
  suppliers,
}: {
  suppliers: SupplierRecord[];
}) {
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>("all");
  const [alerts, setAlerts] = useState<EnrichedAlert[]>([]);
  const [inventory, setInventory] = useState<InventoryItemRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyAlertId, setBusyAlertId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadData = useCallback(async () => {
    const queryParam =
      selectedSupplierId === "all" ? "" : `?supplierId=${encodeURIComponent(selectedSupplierId)}`;
    const [alertsRes, invRes] = await Promise.all([
      fetch(`/api/alerts${queryParam}`, { cache: "no-store" }),
      fetch(`/api/inventory${queryParam}`, { cache: "no-store" }),
    ]);

    if (alertsRes.ok) {
      const aj = (await alertsRes.json()) as { alerts: EnrichedAlert[] };
      setAlerts(aj.alerts);
    }
    if (invRes.ok) {
      const ij = (await invRes.json()) as { items: InventoryItemRecord[] };
      setInventory(ij.items);
    }
    setLoading(false);
  }, [selectedSupplierId]);

  useEffect(() => {
    let active = true;
    const fetchAll = async () => {
      const queryParam =
        selectedSupplierId === "all"
          ? ""
          : `?supplierId=${encodeURIComponent(selectedSupplierId)}`;
      const [alertsRes, invRes] = await Promise.all([
        fetch(`/api/alerts${queryParam}`, { cache: "no-store" }),
        fetch(`/api/inventory${queryParam}`, { cache: "no-store" }),
      ]);

      if (!active) return;
      if (alertsRes.ok) {
        const aj = (await alertsRes.json()) as { alerts: EnrichedAlert[] };
        setAlerts(aj.alerts);
      }
      if (invRes.ok) {
        const ij = (await invRes.json()) as { items: InventoryItemRecord[] };
        setInventory(ij.items);
      }
      setLoading(false);
    };

    void fetchAll();
    const poll = setInterval(() => {
      void fetchAll();
    }, 3000);

    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      ? supabase
          .channel("supplier-alerts-live")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "request_alerts" },
            () => void fetchAll()
          )
          .subscribe()
      : null;

    return () => {
      active = false;
      clearInterval(poll);
      if (supabase && channel) void supabase.removeChannel(channel);
    };
  }, [selectedSupplierId]);

  async function respondToAlert(
    alert: EnrichedAlert,
    action: "claim" | "decline"
  ) {
    setBusyAlertId(alert.id);
    setFeedback(null);
    try {
      const res = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          requestId: alert.request_id,
          alertId: alert.id,
          supplierId: alert.supplier_id,
        }),
      });
      const json = (await res.json()) as {
        claimed?: boolean;
        reason?: string;
        error?: string;
      };
      if (!res.ok) {
        setFeedback({ type: "err", text: json.reason ?? json.error ?? "Action could not complete" });
      } else {
        setFeedback({
          type: "ok",
          text:
            action === "claim"
              ? `Confirmed stock for ${alert.request?.factory_name ?? "buyer"}. Competing alerts expired.`
              : "Alert declined.",
        });
      }
      await loadData();
    } finally {
      setBusyAlertId(null);
    }
  }

  async function patchInventory(
    itemId: string,
    patch: { isShared?: boolean; confirmFreshness?: boolean }
  ) {
    const res = await fetch("/api/inventory", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId, ...patch }),
    });
    if (res.ok) {
      await loadData();
    }
  }

  const activeAlerts = alerts.filter((a) => a.status === "sent");
  const pastAlerts = alerts.filter((a) => a.status !== "sent");

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
            Supplier Live Alerts & Stock
          </h1>
          <p className="text-base text-slate-600 mt-1">
            First &ldquo;I Have It&rdquo; confirmation locks the order atomically.
          </p>
        </div>

        <div className="flex items-end gap-2">
          <div>
            <label htmlFor="filter-supplier" className="block text-sm font-medium text-slate-600 mb-1">
              View As Supplier
            </label>
            <select
              id="filter-supplier"
              value={selectedSupplierId}
              onChange={(e) => setSelectedSupplierId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900"
            >
              <option value="all">All Cluster Suppliers (Demo Switcher)</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.cluster})
                </option>
              ))}
            </select>
          </div>
          <Link
            href="/supplier/onboard"
            className="rounded-lg bg-amber-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-amber-800 whitespace-nowrap"
          >
            + Scan Register
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          className={cn(
            "rounded-lg border px-4 py-3 text-xs font-medium",
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-800"
          )}
        >
          {feedback.text}
        </div>
      )}

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <BellRing className="h-5 w-5 text-amber-700" />
          <h2 className="text-lg font-semibold text-slate-900">
            Incoming Breakdown Alerts ({activeAlerts.length})
          </h2>
        </div>

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 flex justify-center">
            <SpindleLoader size="md" label="Listening for nearby factory breakdown alerts..." />
          </div>
        ) : activeAlerts.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            No active pending alerts.{" "}
            <Link href="/buyer" className="text-amber-800 underline font-medium">
              Post a breakdown request
            </Link>{" "}
            to watch suppliers light up live.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {activeAlerts.map((alert) => (
              <motion.div
                key={alert.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-amber-300 bg-white p-4 space-y-3 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-red-600 animate-pulse" />
                      <span className="font-mono text-sm font-semibold text-slate-900">
                        {alert.request?.canonical_code ?? "SPARE"} × {alert.request?.quantity ?? 1}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                        {alert.match_type}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      For <strong>{alert.request?.factory_name}</strong> ({alert.request?.cluster})
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Alerted store: <strong>{alert.supplier?.name}</strong> · {alert.distance_km} km
                      away
                    </p>
                  </div>
                  <span className="font-mono text-xs text-slate-600 tabular-nums">
                    Score {alert.rank_score}
                  </span>
                </div>

                {alert.caveat && (
                  <p className="rounded bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] text-amber-900">
                    {alert.caveat}
                  </p>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.985 }}
                    disabled={busyAlertId === alert.id}
                    onClick={() => respondToAlert(alert, "claim")}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    <Check className="h-4 w-4" />
                    I Have It — Confirm
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.985 }}
                    disabled={busyAlertId === alert.id}
                    onClick={() => respondToAlert(alert, "decline")}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
                    No Stock
                  </motion.button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {pastAlerts.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Recent Alert Responses</h2>
          <div className="divide-y divide-slate-100">
            {pastAlerts.slice(0, 6).map((alert) => (
              <div
                key={alert.id}
                className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-mono font-medium text-slate-900">
                    {alert.request?.canonical_code}
                  </span>{" "}
                  · {alert.supplier?.name} → {alert.request?.factory_name}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded px-2 py-0.5 font-mono text-[11px]",
                      alert.status === "accepted"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-600"
                    )}
                  >
                    {alert.status}
                  </span>
                  {alert.request && (
                    <Link
                      href={`/buyer/requests/${alert.request.id}`}
                      className="text-amber-800 underline"
                    >
                      Tracker
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Shared Stock & Freshness Confirmation ({inventory.length} items)
            </h2>
            <p className="text-xs text-slate-500">
              Weekly &ldquo;Confirm Still In Stock&rdquo; keeps freshness high in search ranking; toggle sharing per part anytime.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-medium">Part Code</th>
                <th className="py-2 pr-3 font-medium">Description</th>
                <th className="py-2 pr-3 font-medium">Qty</th>
                <th className="py-2 pr-3 font-medium">Rate</th>
                <th className="py-2 pr-3 font-medium">Freshness</th>
                <th className="py-2 font-medium text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inventory.slice(0, 15).map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pr-3 font-mono font-medium text-slate-900">
                    {item.canonical_code}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600">{item.raw_name}</td>
                  <td className="py-2.5 pr-3 font-mono tabular-nums">{item.quantity}</td>
                  <td className="py-2.5 pr-3 font-mono tabular-nums">
                    {item.unit_price_inr !== null ? formatInr(item.unit_price_inr) : "—"}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatRelativeDays(item.last_confirmed_at)}
                    </span>
                  </td>
                  <td className="py-2.5 text-right whitespace-nowrap space-x-2">
                    <button
                      type="button"
                      onClick={() => patchInventory(item.id, { confirmFreshness: true })}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Confirm Stock
                    </button>
                    <button
                      type="button"
                      onClick={() => patchInventory(item.id, { isShared: !item.is_shared })}
                      className={cn(
                        "inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium",
                        item.is_shared
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                          : "bg-slate-100 text-slate-600 border border-slate-200"
                      )}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {item.is_shared ? "Shared" : "Private"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
