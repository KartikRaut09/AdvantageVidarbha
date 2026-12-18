"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  MapPin,
  Mic,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { SpindleLoader } from "@/components/ui/SpindleLoader";
import DecryptedText from "@/components/DecryptedText";
import {
  INDUSTRIAL_CLUSTERS,
  SCORING_CONFIG,
  URGENCY_CONFIG,
  type IndustrialCluster,
  type RequestUrgency,
} from "@/config/constants";
import { cn, formatInr, formatRelativeDays } from "@/lib/utils";
import type { NameplateIdentificationOutput, ParsedRequestOutput } from "@/ai/schemas";
import type { PartCategory, RankedMatchResult, RequestAlertRecord, SpareRequestRecord } from "@/types/domain";
import { SAMPLE_BUYER_PRESETS } from "../../../supabase/seed/samples/messy-inputs";

const ClusterMap = dynamic(
  () => import("@/components/buyer/ClusterMap").then((m) => m.ClusterMap),
  {
    ssr: false,
    loading: () => (
      <div className="h-72 w-full rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center">
        <SpindleLoader size="md" label="Loading Nagpur cluster map..." />
      </div>
    ),
  }
);

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
}

const CATEGORIES: PartCategory[] = [
  "bearing",
  "belt",
  "sensor",
  "valve",
  "seal",
  "electrical",
  "other",
];

export function BuyerRequestClient() {
  const [rawInput, setRawInput] = useState<string>(SAMPLE_BUYER_PRESETS[0]);
  const [factoryName, setFactoryName] = useState("Vidarbha Precision Works");
  const [requesterName, setRequesterName] = useState("Suresh Patil");
  const [cluster, setCluster] = useState<IndustrialCluster>("Hingna MIDC");
  const [downtimeRate, setDowntimeRate] = useState<number>(
    SCORING_CONFIG.defaultDowntimeCostPerHourInr
  );

  const [parsing, setParsing] = useState(false);
  const [dispatching, setDispatching] = useState(false);
  const [listening, setListening] = useState(false);
  const [identifyingPhoto, setIdentifyingPhoto] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [parsed, setParsed] = useState<ParsedRequestOutput | null>(null);
  const [provider, setProvider] = useState<string | null>(null);
  const [nameplate, setNameplate] = useState<NameplateIdentificationOutput | null>(null);

  const [dispatchedResult, setDispatchedResult] = useState<{
    request: SpareRequestRecord;
    alerts: RequestAlertRecord[];
    rankedMatches: RankedMatchResult[];
    searchPlan: { radiusKm: number; maxAlerts: number };
  } | null>(null);

  async function handleParse() {
    setParsing(true);
    setError(null);
    setDispatchedResult(null);
    try {
      const res = await fetch("/api/ai/parse-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawInput, defaultCluster: cluster }),
      });
      const json = (await res.json()) as {
        error?: string;
        provider?: string;
        data?: ParsedRequestOutput;
      };
      if (!res.ok || !json.data) throw new Error(json.error ?? "Failed to understand request");
      setParsed(json.data);
      setCluster(json.data.cluster);
      setProvider(json.provider ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to parse breakdown request");
    } finally {
      setParsing(false);
    }
  }

  async function handleDispatch() {
    if (!parsed) return;
    setDispatching(true);
    setError(null);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requesterName,
          factoryName,
          cluster,
          rawInput,
          canonicalCode: parsed.canonicalCode,
          partCategory: parsed.partCategory,
          quantity: parsed.quantity,
          urgency: parsed.urgency,
          downtimeCostPerHourInr: downtimeRate,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        request?: SpareRequestRecord;
        alerts?: RequestAlertRecord[];
        rankedMatches?: RankedMatchResult[];
        searchPlan?: { radiusKm: number; maxAlerts: number };
      };
      if (!res.ok || !json.request) throw new Error(json.error ?? "Failed to dispatch request");
      setDispatchedResult({
        request: json.request,
        alerts: json.alerts ?? [],
        rankedMatches: json.rankedMatches ?? [],
        searchPlan: json.searchPlan ?? { radiusKm: 10, maxAlerts: 8 },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to dispatch breakdown request");
    } finally {
      setDispatching(false);
    }
  }

  function handleVoiceInput() {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const Recognition = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!Recognition) {
      setError("Voice input requires Chrome or Edge Web Speech API support.");
      return;
    }

    const recognition = new Recognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    setListening(true);
    setError(null);

    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript) setRawInput(transcript);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  }

  async function handleNameplateFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setIdentifyingPhoto(true);
    setError(null);

    const mediaType =
      file.type === "image/png"
        ? "image/png"
        : file.type === "image/webp"
          ? "image/webp"
          : "image/jpeg";

    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        const base64 = String(reader.result).split(",")[1] ?? "";
        const res = await fetch("/api/ai/identify-part", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: base64,
            imageMediaType: mediaType,
            hintText: rawInput,
          }),
        });
        const json = (await res.json()) as {
          error?: string;
          data?: NameplateIdentificationOutput;
        };
        if (!res.ok || !json.data) throw new Error(json.error ?? "Nameplate ID failed");
        setNameplate(json.data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to inspect nameplate photo");
      } finally {
        setIdentifyingPhoto(false);
      }
    };
    reader.readAsDataURL(file);
  }

  const buyerCoords = INDUSTRIAL_CLUSTERS[cluster];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
          Post a Breakdown Spare Request
        </h1>
        <p className="text-base text-slate-600 mt-1">
          Describe the stopped part, verify the extracted code, and alert nearby stores.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="breakdown-input" className="text-sm font-medium text-slate-700">
                What stopped the line?
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleVoiceInput}
                  className={cn(
                    "inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition-colors",
                    listening
                      ? "border-red-300 bg-red-50 text-red-700"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  )}
                >
                  <Mic className="h-3 w-3" />
                  {listening ? "Listening..." : "Voice"}
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100">
                  <Camera className="h-3 w-3" />
                  {identifyingPhoto ? "Reading..." : "Nameplate Photo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleNameplateFile}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            <textarea
              id="breakdown-input"
              rows={3}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder="e.g. 6204 bearing, qty 2, Hingna MIDC, line down"
              className="w-full rounded-lg border border-slate-300 bg-white p-3.5 text-base text-slate-900 focus:border-amber-600 focus:outline-none"
            />

            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_BUYER_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRawInput(preset)}
                  className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-600 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-900 text-left"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {nameplate && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-amber-900">
                <Sparkles className="h-3.5 w-3.5 text-amber-700" />
                Nameplate Candidates (tap to use)
              </div>
              <div className="space-y-1.5">
                {nameplate.candidates.map((c) => (
                  <button
                    key={c.canonicalCode}
                    type="button"
                    onClick={() => setRawInput(`${c.canonicalCode} ${c.partName}, qty 1, ${cluster}, line down`)}
                    className="w-full rounded border border-amber-200 bg-white px-2.5 py-1.5 text-left text-xs hover:border-amber-400"
                  >
                    <span className="font-mono font-semibold text-slate-900">{c.canonicalCode}</span>{" "}
                    <span className="text-slate-600">· {Math.round(c.confidence * 100)}% conf</span>
                    <div className="text-[11px] text-slate-500">{c.visualCues}</div>
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-amber-800">{nameplate.verificationNote}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cluster-select" className="block text-xs font-medium text-slate-700 mb-1">
                Industrial Cluster
              </label>
              <select
                id="cluster-select"
                value={cluster}
                onChange={(e) => setCluster(e.target.value as IndustrialCluster)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900"
              >
                {Object.keys(INDUSTRIAL_CLUSTERS).map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="downtime-rate" className="block text-xs font-medium text-slate-700 mb-1">
                Downtime Cost (₹/hr assumption)
              </label>
              <input
                id="downtime-rate"
                type="number"
                min={0}
                step={1000}
                value={downtimeRate}
                onChange={(e) =>
                  setDowntimeRate(Math.max(0, Number.parseInt(e.target.value || "0", 10)))
                }
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 font-mono text-sm text-slate-900 tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="factory-name" className="block text-xs font-medium text-slate-700 mb-1">
                Factory Name
              </label>
              <input
                id="factory-name"
                value={factoryName}
                onChange={(e) => setFactoryName(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="requester-name" className="block text-xs font-medium text-slate-700 mb-1">
                Engineer Name
              </label>
              <input
                id="requester-name"
                value={requesterName}
                onChange={(e) => setRequesterName(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.985 }}
            disabled={parsing || rawInput.trim().length < 2}
            onClick={handleParse}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-base font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
          >
            {parsing ? <SpindleLoader size="sm" /> : null}
            1. Understand & Verify Request
          </motion.button>

          <AnimatePresence>
            {parsed && (
              <motion.div
                key="parsed-confirm-card"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ type: "spring", stiffness: 130, damping: 24 }}
                className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3"
              >
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <span className="text-[11px] font-medium text-slate-500">
                    Understood Part Code (confirm before dispatch)
                  </span>
                  <div className="text-lg font-semibold text-slate-900 font-mono">
                    <DecryptedText text={parsed.canonicalCode} animateOn="view" />
                  </div>
                </div>
                <span className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-600 tabular-nums">
                  {Math.round(parsed.confidence * 100)}% · {provider ?? "parsed"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Canonical Code</label>
                  <input
                    value={parsed.canonicalCode}
                    onChange={(e) => setParsed({ ...parsed, canonicalCode: e.target.value })}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Category</label>
                  <select
                    value={parsed.partCategory}
                    onChange={(e) =>
                      setParsed({ ...parsed, partCategory: e.target.value as PartCategory })
                    }
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Quantity</label>
                  <input
                    type="number"
                    min={1}
                    value={parsed.quantity}
                    onChange={(e) =>
                      setParsed({
                        ...parsed,
                        quantity: Math.max(1, Number.parseInt(e.target.value || "1", 10)),
                      })
                    }
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Urgency</label>
                  <select
                    value={parsed.urgency}
                    onChange={(e) =>
                      setParsed({ ...parsed, urgency: e.target.value as RequestUrgency })
                    }
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  >
                    {Object.entries(URGENCY_CONFIG).map(([key, cfg]) => (
                      <option key={key} value={key}>
                        {cfg.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                disabled={dispatching}
                onClick={handleDispatch}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-700 px-4 py-3 text-base font-medium text-white transition-colors hover:bg-amber-800 disabled:opacity-50"
              >
                {dispatching ? <SpindleLoader size="sm" /> : null}
                2. Find & Alert Nearby Suppliers
              </motion.button>
            </motion.div>
            )}
          </AnimatePresence>

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {error}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Ranked Nearby Matches ({cluster})
                </h2>
                <p className="text-xs text-slate-500">
                  Deterministic score: 45% match · 25% distance · 15% supplier trust · 15% freshness
                </p>
              </div>
              {dispatchedResult && (
                <Link
                  href={`/buyer/requests/${dispatchedResult.request.id}`}
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  Open Live Tracker
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>

            <ClusterMap
              buyerLat={buyerCoords.lat}
              buyerLng={buyerCoords.lng}
              buyerLabel={factoryName}
              radiusKm={
                dispatchedResult?.searchPlan.radiusKm ??
                URGENCY_CONFIG[parsed?.urgency ?? "line_down"].initialRadiusKm
              }
              matches={dispatchedResult?.rankedMatches ?? []}
            />
          </div>

          {dispatchedResult && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 px-1">
                <span>
                  Alerted <strong>{dispatchedResult.alerts.length}</strong> top supplier(s) within{" "}
                  <strong>{dispatchedResult.searchPlan.radiusKm} km</strong>.
                </span>
                <Link
                  href="/supplier"
                  className="font-medium text-amber-800 underline underline-offset-2"
                >
                  Switch to Supplier Alerts to tap &ldquo;I Have It&rdquo;
                </Link>
              </div>

              {dispatchedResult.rankedMatches.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-6 text-center space-y-2">
                  <p className="text-sm font-medium text-slate-900">
                    No stock found inside {dispatchedResult.searchPlan.radiusKm} km yet.
                  </p>
                  <p className="text-xs text-slate-600">
                    Open the Live Tracker to trigger radius escalation across Butibori, Kalmeshwar, and MIHAN.
                  </p>
                </div>
              ) : (
                dispatchedResult.rankedMatches.map((match, idx) => (
                  <motion.div
                    key={match.item.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-slate-900">
                            {match.supplier.name}
                          </span>
                          <span
                            className={cn(
                              "rounded px-2 py-0.5 text-[11px] font-medium",
                              match.matchType === "exact"
                                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                                : match.matchType === "substitute"
                                  ? "bg-amber-50 text-amber-900 border border-amber-200"
                                  : "bg-slate-100 text-slate-700 border border-slate-200"
                            )}
                          >
                            {match.matchType === "exact"
                              ? "Exact Match"
                              : match.matchType === "substitute"
                                ? "Compatible Substitute"
                                : "Fuzzy Match"}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {match.supplier.address} ·{" "}
                          <span className="font-mono">{match.item.canonical_code}</span> ({match.item.raw_name})
                        </p>
                      </div>

                      <div className="text-right font-mono tabular-nums">
                        <div className="text-sm font-semibold text-slate-900">
                          Score {match.totalScore}
                        </div>
                        <div className="text-xs text-slate-500">
                          {match.distanceKm} km · ~{match.etaMinutes} min ETA
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                        Qty {match.item.quantity}
                      </span>
                      <span>
                        {match.item.unit_price_inr !== null
                          ? formatInr(match.item.unit_price_inr)
                          : "Rate on call"}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {formatRelativeDays(match.item.last_confirmed_at)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        Trust {match.trustScore}/100
                      </span>
                    </div>

                    {match.caveat && (
                      <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-900">
                        {match.matchType === "substitute" ? (
                          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                        )}
                        <span>{match.caveat}</span>
                      </div>
                    )}
                  </motion.div>
                ))
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
