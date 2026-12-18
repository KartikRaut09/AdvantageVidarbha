"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileSpreadsheet,
  MessageSquareText,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { SpindleLoader } from "@/components/ui/SpindleLoader";
import DecryptedText from "@/components/DecryptedText";
import { cn, formatInr } from "@/lib/utils";
import type { ExtractedCatalogRow } from "@/ai/schemas";
import type { PartCategory, SupplierRecord } from "@/types/domain";
import {
  SAMPLE_CSV_CATALOG,
  SAMPLE_REGISTER_TRANSCRIPTION_HINT,
  SAMPLE_WHATSAPP_CATALOG,
} from "../../../supabase/seed/samples/messy-inputs";

type SourceMode = "register_photo" | "whatsapp_text" | "csv";

interface EditableRow extends ExtractedCatalogRow {
  localId: string;
  isShared: boolean;
  reviewedByHuman: boolean;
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

const MODE_TABS: Array<{ id: SourceMode; label: string; icon: typeof Camera }> = [
  { id: "register_photo", label: "Register Photo", icon: Camera },
  { id: "whatsapp_text", label: "WhatsApp Text", icon: MessageSquareText },
  { id: "csv", label: "CSV / Sheet", icon: FileSpreadsheet },
];

export function RegisterOnboardClient({
  suppliers,
}: {
  suppliers: SupplierRecord[];
}) {
  const [supplierId, setSupplierId] = useState(suppliers[1]?.id ?? suppliers[0]?.id ?? "");
  const [mode, setMode] = useState<SourceMode>("register_photo");
  const [rawText, setRawText] = useState("");
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMediaType, setImageMediaType] = useState<"image/jpeg" | "image/png" | "image/webp">(
    "image/jpeg"
  );
  const [fallbackHint, setFallbackHint] = useState<string | undefined>(undefined);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [provider, setProvider] = useState<string | null>(null);
  const [rows, setRows] = useState<EditableRow[]>([]);
  const [savedCount, setSavedCount] = useState<number | null>(null);

  async function loadSampleRegisterImage() {
    setMode("register_photo");
    setError(null);
    setSavedCount(null);
    const res = await fetch("/samples/register-hingna.jpg");
    const blob = await res.blob();
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result);
      const base64 = dataUrl.split(",")[1] ?? "";
      setImagePreviewUrl("/samples/register-hingna.jpg");
      setImageBase64(base64);
      setImageMediaType("image/jpeg");
      setFallbackHint(SAMPLE_REGISTER_TRANSCRIPTION_HINT.join("\n"));
    };
    reader.readAsDataURL(blob);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSavedCount(null);
    setFallbackHint(undefined);
    const mediaType =
      file.type === "image/png"
        ? "image/png"
        : file.type === "image/webp"
          ? "image/webp"
          : "image/jpeg";
    setImageMediaType(mediaType);

    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result);
      setImagePreviewUrl(dataUrl);
      setImageBase64(dataUrl.split(",")[1] ?? "");
    };
    reader.readAsDataURL(file);
  }

  async function handleExtract() {
    setExtracting(true);
    setError(null);
    setSavedCount(null);
    try {
      const payload =
        mode === "register_photo"
          ? {
              sourceType: mode,
              imageBase64: imageBase64 ?? undefined,
              imageMediaType,
              fallbackTranscription: fallbackHint,
            }
          : {
              sourceType: mode,
              rawText,
            };

      const res = await fetch("/api/ai/extract-catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        error?: string;
        provider?: string;
        data?: { sourceSummary: string; rows: ExtractedCatalogRow[] };
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error ?? "Extraction failed");
      }

      setSummary(json.data.sourceSummary);
      setProvider(json.provider ?? null);
      setRows(
        json.data.rows.map((row, idx) => ({
          ...row,
          localId: `${Date.now()}-${idx}`,
          isShared: true,
          reviewedByHuman: !row.needsReview,
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to extract catalog");
    } finally {
      setExtracting(false);
    }
  }

  function updateRow(localId: string, patch: Partial<EditableRow>) {
    setRows((prev) =>
      prev.map((row) => (row.localId === localId ? { ...row, ...patch } : row))
    );
  }

  const unreviewedCount = rows.filter((r) => r.needsReview && !r.reviewedByHuman).length;

  async function handleSaveCatalog() {
    if (rows.length === 0 || unreviewedCount > 0) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId,
          sourceType: mode,
          rows: rows.map((r) => ({
            rawName: r.rawName,
            canonicalCode: r.canonicalCode,
            partCategory: r.partCategory,
            brand: r.brand,
            spec: r.spec,
            quantity: r.quantity,
            unitPriceInr: r.unitPriceInr,
            isShared: r.isShared,
            confidenceScore: r.confidence,
          })),
        }),
      });
      const json = (await res.json()) as { error?: string; items?: unknown[] };
      if (!res.ok) throw new Error(json.error ?? "Failed to save inventory");
      setSavedCount(json.items?.length ?? rows.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish inventory");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
            Paper Register to Searchable Stock
          </h1>
          <p className="text-base text-slate-600 mt-1">
            Upload a register, WhatsApp list, or CSV. Review amber rows before publishing.
          </p>
        </div>

        <div className="w-full sm:w-80">
          <label htmlFor="supplier-select" className="block text-sm font-medium text-slate-600 mb-1">
            Store or Factory Account
          </label>
          <select
            id="supplier-select"
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus:border-amber-600 focus:outline-none"
          >
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.cluster})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 p-1">
            {MODE_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={cn(
                    "relative z-0 flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2.5 text-sm font-medium transition-colors",
                    active ? "text-slate-900" : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="onboard-mode-pill"
                      transition={{ type: "spring", stiffness: 320, damping: 30 }}
                      className="absolute inset-0 rounded-md bg-white shadow-xs -z-10"
                    />
                  )}
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="min-h-[290px]">
            <AnimatePresence mode="wait">
              {mode === "register_photo" ? (
                <motion.div
                  key="tab-register-photo"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-3"
                >
                <div className="relative overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
                  {imagePreviewUrl ? (
                    <div className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imagePreviewUrl}
                        alt="Uploaded factory stock register"
                        className="mx-auto max-h-64 rounded object-contain"
                      />
                      {extracting && (
                        <div className="absolute inset-0 bg-slate-900/15 backdrop-blur-[1px] flex items-center justify-center">
                          <div className="rounded-xl bg-white/95 border border-slate-200 px-4 py-3 shadow-xs">
                            <SpindleLoader size="md" label="Reading handwritten rows..." />
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="py-8 space-y-2">
                      <Upload className="mx-auto h-7 w-7 text-slate-400" strokeWidth={1.5} />
                      <p className="text-base font-medium text-slate-700">
                        Upload paper register photo
                      </p>
                      <p className="text-sm text-slate-500">JPEG, PNG, or camera shot</p>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                    <Upload className="h-4 w-4" strokeWidth={1.75} />
                    Choose Photo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={loadSampleRegisterImage}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100"
                  >
                    Load Sample Hingna Register
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key={`tab-${mode}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-3"
              >
                <textarea
                  rows={8}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder={
                    mode === "whatsapp_text"
                      ? "Paste WhatsApp stock lines (e.g. SKF 6204 2RS - 14 nos - Rs 240)"
                      : "Paste CSV rows with part name, qty, brand, price"
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    setRawText(mode === "whatsapp_text" ? SAMPLE_WHATSAPP_CATALOG : SAMPLE_CSV_CATALOG)
                  }
                  className="inline-flex items-center rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100"
                >
                  Load Sample {mode === "whatsapp_text" ? "WhatsApp List" : "CSV Sheet"}
                </button>
              </motion.div>
            )}
            </AnimatePresence>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.985 }}
            disabled={
              extracting ||
              (mode === "register_photo" ? !imageBase64 : rawText.trim().length < 3)
            }
            onClick={handleExtract}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-base font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
          >
            {extracting ? (
              <>
                <SpindleLoader size="sm" />
                Extracting & Normalizing Parts
              </>
            ) : (
              "Extract Parts for Review"
            )}
          </motion.button>

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {error}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Confidence Review & Opt-In Sharing
              </h2>
              <p className="text-sm text-slate-500">
                {summary ?? "Amber rows below 80% confidence require confirmation."}
              </p>
            </div>
            {provider && (
              <span className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                {provider === "groq" ? "Groq Vision/Text" : "Deterministic Fallback"}
              </span>
            )}
          </div>

          {rows.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 py-14 text-center text-sm text-slate-500">
              Load the sample Hingna register or paste a stock list on the left to preview extraction.
            </div>
          ) : (
            <div className="space-y-3">
              {rows.map((row) => {
                const flagged = row.needsReview && !row.reviewedByHuman;
                return (
                  <motion.div
                    key={row.localId}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={cn(
                      "rounded-lg border p-3.5 space-y-2.5",
                      flagged
                        ? "border-amber-300 bg-amber-50/70"
                        : "border-slate-200 bg-white"
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <DecryptedText
                            text={row.canonicalCode}
                            animateOn="view"
                            className="text-sm font-semibold text-slate-900 font-mono"
                          />
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 tabular-nums">
                            {Math.round(row.confidence * 100)}% conf
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">Source: {row.rawName}</p>
                      </div>

                      <div className="flex items-center gap-3">
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={row.isShared}
                            onChange={(e) =>
                              updateRow(row.localId, { isShared: e.target.checked })
                            }
                            className="rounded border-slate-300 text-amber-700 focus:ring-amber-600"
                          />
                          Share with cluster
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <input
                        aria-label="Canonical code"
                        value={row.canonicalCode}
                        onChange={(e) =>
                          updateRow(row.localId, { canonicalCode: e.target.value })
                        }
                        className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900"
                      />
                      <select
                        aria-label="Part category"
                        value={row.partCategory}
                        onChange={(e) =>
                          updateRow(row.localId, {
                            partCategory: e.target.value as PartCategory,
                          })
                        }
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <input
                        aria-label="Quantity"
                        type="number"
                        min={0}
                        value={row.quantity}
                        onChange={(e) =>
                          updateRow(row.localId, {
                            quantity: Math.max(0, Number.parseInt(e.target.value || "0", 10)),
                          })
                        }
                        className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 tabular-nums"
                      />
                      <input
                        aria-label="Price INR"
                        type="number"
                        min={0}
                        placeholder="Price ₹ (opt)"
                        value={row.unitPriceInr ?? ""}
                        onChange={(e) =>
                          updateRow(row.localId, {
                            unitPriceInr: e.target.value
                              ? Number.parseInt(e.target.value, 10)
                              : null,
                          })
                        }
                        className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 tabular-nums"
                      />
                    </div>

                    {row.needsReview && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-1.5 text-xs text-amber-900">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                          <span>{row.reviewReason ?? "Verify code, qty, and rate before saving"}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateRow(row.localId, { reviewedByHuman: !row.reviewedByHuman })
                          }
                          className={cn(
                            "rounded px-2.5 py-1 text-xs font-medium transition-colors",
                            row.reviewedByHuman
                              ? "bg-emerald-700 text-white"
                              : "bg-amber-700 text-white hover:bg-amber-800"
                          )}
                        >
                          {row.reviewedByHuman ? "Confirmed" : "Confirm Row"}
                        </button>
                      </div>
                    )}

                    {row.unitPriceInr !== null && (
                      <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {row.brand ?? "Unspecified make"} · {formatInr(row.unitPriceInr)} / unit
                      </p>
                    )}
                  </motion.div>
                );
              })}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-200">
                <div className="text-xs text-slate-600">
                  {unreviewedCount > 0 ? (
                    <span className="font-medium text-amber-800">
                      {unreviewedCount} low-confidence row(s) must be confirmed before publishing.
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                      <ShieldCheck className="h-4 w-4" />
                      All rows reviewed and ready for searchable cluster stock.
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={saving || unreviewedCount > 0}
                  onClick={handleSaveCatalog}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-700 px-5 py-2.5 text-base font-medium text-white transition-colors hover:bg-amber-800 disabled:opacity-50"
                >
                  {saving ? <SpindleLoader size="sm" /> : null}
                  Publish {rows.length} Items to Stock
                </button>
              </div>
            </div>
          )}

          {savedCount !== null && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                <span>
                  Published <strong>{savedCount}</strong> part(s) with today&apos;s freshness timestamp.
                </span>
              </div>
              <Link
                href="/buyer"
                className="font-medium underline underline-offset-2 hover:text-emerald-950"
              >
                Test in Buyer Search
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
