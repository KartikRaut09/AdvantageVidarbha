"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { motion } from "framer-motion";
import { CheckCircle2, Clock, IndianRupee, Layers } from "lucide-react";
import CountUp from "@/components/CountUp";
import { SCORING_CONFIG, SIMULATION_DISCLOSURES } from "@/config/constants";
import type { ImpactMetricsSummary } from "@/types/domain";

interface DashboardSnapshot {
  metrics: ImpactMetricsSummary;
  evalSummary: {
    requestCases: number;
    requestExactFieldAccuracyPct: number;
    catalogRowsEvaluated: number;
    catalogCodeAccuracyPct: number;
    catalogReviewFlagAccuracyPct: number;
  };
  clusterStats: Array<{
    cluster: string;
    suppliers: number;
    requests: number;
    resolved: number;
  }>;
  topDemandedParts: Array<{
    canonicalCode: string;
    requests: number;
    totalQty: number;
  }>;
  sharedPartsCount: number;
  suppliersCount: number;
}

export function DashboardClient({ initialData }: { initialData: DashboardSnapshot }) {
  const [data, setData] = useState<DashboardSnapshot>(initialData);

  useEffect(() => {
    const timer = setInterval(async () => {
      const res = await fetch("/api/metrics", { cache: "no-store" });
      if (res.ok) {
        setData((await res.json()) as DashboardSnapshot);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const comparisonData = [
    {
      channel: "Traditional Phone / Wait",
      hours: SCORING_CONFIG.traditionalBaselineMatchHours,
    },
    {
      channel: "SpindleGrid Hyperlocal",
      hours: Math.round((data.metrics.medianTimeToMatchMinutes / 60) * 100) / 100,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
          Cluster Impact & Demand Intelligence
        </h1>
        <p className="text-base text-slate-600 mt-1">
          Live metrics across Hingna, Butibori, Kalmeshwar, and MIHAN.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="rounded-xl border border-slate-200 bg-white p-5"
        >
          <div className="flex items-center gap-1.5 text-sm text-slate-500">
            <Clock className="h-4 w-4 text-amber-700" />
            Median Time to Match
          </div>
          <div className="mt-2 text-3xl sm:text-4xl font-semibold text-slate-900 font-mono tabular-nums">
            <CountUp to={data.metrics.medianTimeToMatchMinutes} decimals={1} suffix=" min" trigger="load" />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            vs {SCORING_CONFIG.traditionalBaselineMatchHours}h traditional calls
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.05 }}
          className="rounded-xl border border-slate-200 bg-white p-5"
        >
          <div className="flex items-center gap-1.5 text-sm text-slate-500">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            Match Success Rate
          </div>
          <div className="mt-2 text-3xl sm:text-4xl font-semibold text-slate-900 font-mono tabular-nums">
            <CountUp to={data.metrics.matchSuccessRatePct} suffix="%" trigger="load" />
          </div>
          <p className="mt-1 text-sm text-slate-500 tabular-nums">
            {data.metrics.matchedRequests} of {data.metrics.totalRequests} matched
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.1 }}
          className="rounded-xl border border-slate-200 bg-white p-5"
        >
          <div className="flex items-center gap-1.5 text-sm text-slate-500">
            <Layers className="h-4 w-4 text-slate-700" />
            Downtime Saved
          </div>
          <div className="mt-2 text-3xl sm:text-4xl font-semibold text-slate-900 font-mono tabular-nums">
            <CountUp to={data.metrics.estimatedDowntimeHoursSaved} decimals={1} suffix=" hrs" trigger="load" />
          </div>
          <p className="mt-1 text-sm text-slate-500 tabular-nums">
            {data.metrics.resolvedRequests} line restarts
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.15 }}
          className="rounded-xl border border-slate-200 bg-white p-5"
        >
          <div className="flex items-center gap-1.5 text-sm text-slate-500">
            <IndianRupee className="h-4 w-4 text-amber-700" />
            Estimated Savings
          </div>
          <div className="mt-2 text-3xl sm:text-4xl font-semibold text-amber-800 font-mono tabular-nums">
            <CountUp to={data.metrics.estimatedRupeesSaved} prefix="₹" trigger="load" />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            At ₹{data.metrics.assumedDowntimeCostPerHourInr.toLocaleString("en-IN")}/hr
          </p>
        </motion.div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Time to Locate Spare Part (Hours)
            </h2>
            <p className="text-xs text-slate-500">
              Comparing baseline distributor wait against hyperlocal MIDC stock matching
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="channel" tick={{ fontSize: 12, fill: "#475569" }} />
                <YAxis tick={{ fontSize: 12, fill: "#475569" }} unit="h" />
                <Tooltip />
                <Bar dataKey="hours" fill="#b45309" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Cluster Demand Heatmap (Association View)
            </h2>
            <p className="text-xs text-slate-500">
              High-frequency breakdown spares inform shared MIDC buffer inventory
            </p>
          </div>

          <div className="space-y-2">
            {data.topDemandedParts.slice(0, 5).map((part) => (
              <div
                key={part.canonicalCode}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              >
                <span className="font-mono font-semibold text-slate-900">
                  {part.canonicalCode}
                </span>
                <span className="font-mono text-slate-600 tabular-nums">
                  {part.requests} req · {part.totalQty} units
                </span>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-1.5">
            <h3 className="text-xs font-semibold text-slate-900">
              Measured AI Extraction Accuracy (Eval Set)
            </h3>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded bg-slate-50 p-2 border border-slate-200">
                <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {data.evalSummary.requestExactFieldAccuracyPct}%
                </div>
                <div className="text-[11px] text-slate-500">Request Parse</div>
              </div>
              <div className="rounded bg-slate-50 p-2 border border-slate-200">
                <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {data.evalSummary.catalogCodeAccuracyPct}%
                </div>
                <div className="text-[11px] text-slate-500">Part Codes</div>
              </div>
              <div className="rounded bg-slate-50 p-2 border border-slate-200">
                <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {data.evalSummary.catalogReviewFlagAccuracyPct}%
                </div>
                <div className="text-[11px] text-slate-500">Review Flags</div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Vidarbha Rollout Coverage ({data.suppliersCount} Suppliers · {data.sharedPartsCount} Shared SKUs)
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {data.clusterStats.map((row) => (
            <div key={row.cluster} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              <div className="font-semibold text-slate-900">{row.cluster}</div>
              <div className="mt-1 font-mono text-slate-600 tabular-nums">
                {row.suppliers} stores · {row.requests} req · {row.resolved} resolved
              </div>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-slate-500 pt-1">
          {SIMULATION_DISCLOSURES.downtimeAssumptionNotice} {SIMULATION_DISCLOSURES.demoDataNotice}
        </p>
      </section>
    </div>
  );
}
