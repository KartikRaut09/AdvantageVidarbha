import { INDUSTRIAL_CLUSTERS, SCORING_CONFIG, type IndustrialCluster, type RequestUrgency } from "@/config/constants";
import { inferPartCategory, normalizePartCode, normalizeText } from "@/domain/normalize";
import { callGroqJson } from "@/ai/client";
import {
  EXTRACT_CATALOG_SYSTEM_PROMPT,
  IDENTIFY_NAMEPLATE_SYSTEM_PROMPT,
  PARSE_REQUEST_SYSTEM_PROMPT,
} from "@/ai/prompts";
import {
  ExtractedCatalogRowSchema,
  ExtractedCatalogSchema,
  NameplateIdentificationSchema,
  ParsedRequestSchema,
  type ExtractedCatalogOutput,
  type ExtractedCatalogRow,
  type NameplateIdentificationOutput,
  type ParsedRequestOutput,
} from "@/ai/schemas";

interface AiServiceResult<T> {
  data: T;
  provider: "groq" | "deterministic_fallback";
}

function detectCluster(text: string, fallbackCluster: IndustrialCluster): IndustrialCluster {
  const lower = text.toLowerCase();
  if (lower.includes("butibori")) return "Butibori MIDC";
  if (lower.includes("kalmeshwar")) return "Kalmeshwar";
  if (lower.includes("mihan")) return "MIHAN";
  if (lower.includes("hingna")) return "Hingna MIDC";
  return fallbackCluster;
}

function detectUrgency(text: string): RequestUrgency {
  const lower = text.toLowerCase();
  if (/\b(line[\s-]*down|stopped|stoppage|breakdown|band|halted|critical)\b/.test(lower)) {
    return "line_down";
  }
  if (/\b(urgent|asap|today|shift|fast|immediate)\b/.test(lower)) {
    return "urgent";
  }
  return "routine";
}

function detectQuantity(text: string): number {
  const match =
    text.match(/\bqty[:\s-]*(\d{1,4})\b/i) ??
    text.match(/\b(\d{1,3})\s*(?:pcs|nos|no|units?|pieces?)\b/i);
  if (!match) return 1;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
}

export function deterministicParseRequest(
  rawInput: string,
  defaultCluster: IndustrialCluster = "Hingna MIDC"
): ParsedRequestOutput {
  const canonicalCode = normalizePartCode(rawInput);
  const partCategory = inferPartCategory(rawInput);
  const quantity = detectQuantity(rawInput);
  const urgency = detectUrgency(rawInput);
  const cluster = detectCluster(rawInput, defaultCluster);

  const hasKnownPattern =
    /\b(\d{4}|[abc]\d{2,3}|m12|4v210|5\/2|lc1d|\d{2,3}x\d{2,3}x\d{1,2})\b/i.test(rawInput);
  const confidence = hasKnownPattern ? 0.91 : 0.68;

  return ParsedRequestSchema.parse({
    rawInput,
    canonicalCode,
    partName: normalizeText(rawInput).slice(0, 64) || canonicalCode,
    partCategory,
    quantity,
    urgency,
    cluster,
    confidence,
    reasoning: `Deterministic parser extracted ${canonicalCode} (${partCategory}), qty ${quantity}, urgency ${urgency} for ${cluster}.`,
  });
}

export async function parseSpareRequest(
  rawInput: string,
  defaultCluster: IndustrialCluster = "Hingna MIDC"
): Promise<AiServiceResult<ParsedRequestOutput>> {
  try {
    const rawJson = await callGroqJson({
      system: PARSE_REQUEST_SYSTEM_PROMPT,
      userText: `Default cluster if omitted: ${defaultCluster}\nAvailable clusters: ${Object.keys(INDUSTRIAL_CLUSTERS).join(", ")}\nRequest text: "${rawInput}"\nReturn JSON with keys: rawInput, canonicalCode, partName, partCategory, quantity, urgency, cluster, confidence, reasoning.`,
      maxTokens: 600,
    });

    if (rawJson) {
      const validated = ParsedRequestSchema.parse(rawJson);
      validated.canonicalCode = normalizePartCode(validated.canonicalCode);
      return { data: validated, provider: "groq" };
    }
  } catch {
    // Fall back safely so API errors or malformed LLM output never break a line-down request.
  }

  return {
    data: deterministicParseRequest(rawInput, defaultCluster),
    provider: "deterministic_fallback",
  };
}

function parseLineDeterministic(line: string): ExtractedCatalogRow | null {
  const cleaned = line
    .replace(/^\s*\d+[.)]\s*/, "")
    .replace(/^[-*]\s*/, "")
    .trim();
  if (!cleaned || /^part_description|^item_name|^vidarbha|^shree/i.test(cleaned)) {
    return null;
  }

  const parts = cleaned.includes(",")
    ? cleaned.split(",").map((p) => p.replace(/^"|"$/g, "").trim())
    : cleaned.split(/\s*[|-]\s*/).map((p) => p.trim());

  const primaryText = parts[0] ?? cleaned;
  const canonicalCode = normalizePartCode(primaryText);
  const partCategory = inferPartCategory(cleaned);

  const qtyMatch = cleaned.match(/\b(\d{1,3})\s*(?:nos|no|pcs|pc)\b/i) ?? parts.find((p) => /^\d{1,3}$/.test(p))?.match(/^(\d{1,3})$/);
  const quantity = qtyMatch ? Number.parseInt(qtyMatch[1], 10) : 1;

  const priceMatch =
    cleaned.match(/(?:rs\.?|rate|@)\s*(\d{2,6})/i) ??
    cleaned.match(/(\d{2,6})\s*\/-/);
  const unitPriceInr = priceMatch ? Number.parseInt(priceMatch[1], 10) : null;

  const brandMatch = cleaned.match(/\b(SKF|FAG|NBC|NTN|Fenner|Pix|Gates|Omron|Autonics|Festo|Airtac|Schneider|NOK|L&T)\b/i);
  const brand = brandMatch ? brandMatch[1] : null;

  const uncertainMarks = /\?|~|maybe|confirm|smudge|check/i.test(cleaned);
  let confidence = 0.92;
  const reasons: string[] = [];

  if (uncertainMarks) {
    confidence -= 0.24;
    reasons.push("Uncertain mark or note in source line");
  }
  if (unitPriceInr === null) {
    confidence -= 0.14;
    reasons.push("Price missing or marked '?'");
  }
  if (!brand) {
    confidence -= 0.08;
    reasons.push("Brand not specified");
  }

  const boundedConfidence = Math.max(0.35, Math.min(0.99, Math.round(confidence * 100) / 100));
  const needsReview = boundedConfidence < SCORING_CONFIG.reviewConfidenceThreshold;

  return ExtractedCatalogRowSchema.parse({
    rawName: primaryText,
    canonicalCode,
    partCategory,
    brand,
    spec: null,
    quantity,
    unitPriceInr,
    confidence: boundedConfidence,
    needsReview,
    reviewReason: reasons.length > 0 ? reasons.join("; ") : null,
  });
}

export function deterministicExtractCatalog(rawText: string): ExtractedCatalogOutput {
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const rows = lines
    .map(parseLineDeterministic)
    .filter((row): row is ExtractedCatalogRow => row !== null);

  if (rows.length === 0) {
    return ExtractedCatalogSchema.parse({
      sourceSummary: "No structured rows matched; created manual review row.",
      rows: [
        {
          rawName: rawText.trim().slice(0, 80) || "Unparsed stock entry",
          canonicalCode: normalizePartCode(rawText || "UNKNOWN-PART"),
          partCategory: inferPartCategory(rawText),
          brand: null,
          spec: null,
          quantity: 1,
          unitPriceInr: null,
          confidence: 0.45,
          needsReview: true,
          reviewReason: "Low-confidence single-line fallback; review required.",
        },
      ],
    });
  }

  return ExtractedCatalogSchema.parse({
    sourceSummary: `Extracted ${rows.length} rows (${rows.filter((r) => r.needsReview).length} flagged for review).`,
    rows,
  });
}

export async function extractCatalogFromSource(params: {
  sourceType: "register_photo" | "whatsapp_text" | "csv";
  rawText?: string;
  imageBase64?: string;
  imageMediaType?: "image/jpeg" | "image/png" | "image/webp" | "image/gif";
  fallbackTranscription?: string;
}): Promise<AiServiceResult<ExtractedCatalogOutput>> {
  try {
    const rawJson = await callGroqJson({
      system: EXTRACT_CATALOG_SYSTEM_PROMPT,
      userText: `Source type: ${params.sourceType}\n${params.rawText ? `Input text:\n${params.rawText}\n` : ""}Extract all inventory items into JSON with keys: sourceSummary, rows[{rawName, canonicalCode, partCategory, brand, spec, quantity, unitPriceInr, confidence, needsReview, reviewReason}].`,
      imageBase64: params.imageBase64,
      imageMediaType: params.imageMediaType,
      maxTokens: params.imageBase64 ? 700 : 1200,
    });

    if (rawJson) {
      const validated = ExtractedCatalogSchema.parse(rawJson);
      validated.rows = validated.rows.map((row) => ({
        ...row,
        canonicalCode: normalizePartCode(row.canonicalCode),
        needsReview: row.needsReview || row.confidence < SCORING_CONFIG.reviewConfidenceThreshold,
      }));
      return { data: validated, provider: "groq" };
    }
  } catch {
    // Fallback below keeps demo resilient when API key is missing or network fails.
  }

  const textForFallback = params.rawText ?? params.fallbackTranscription ?? "";
  return {
    data: deterministicExtractCatalog(textForFallback),
    provider: "deterministic_fallback",
  };
}

export async function identifyPartFromNameplate(params: {
  imageBase64?: string;
  imageMediaType?: "image/jpeg" | "image/png" | "image/webp" | "image/gif";
  hintText?: string;
}): Promise<AiServiceResult<NameplateIdentificationOutput>> {
  try {
    const rawJson = await callGroqJson({
      system: IDENTIFY_NAMEPLATE_SYSTEM_PROMPT,
      userText: `Hint text: ${params.hintText ?? "None"}\nReturn JSON with keys: candidates[{canonicalCode, partName, partCategory, confidence, visualCues}], verificationNote.`,
      imageBase64: params.imageBase64,
      imageMediaType: params.imageMediaType,
      maxTokens: 500,
    });

    if (rawJson) {
      const validated = NameplateIdentificationSchema.parse(rawJson);
      validated.candidates = validated.candidates.map((c) => ({
        ...c,
        canonicalCode: normalizePartCode(c.canonicalCode),
      }));
      return { data: validated, provider: "groq" };
    }
  } catch {
    // Fallback below
  }

  const hint = params.hintText?.trim() || "6204-2RS Bearing";
  const code = normalizePartCode(hint);
  return {
    data: NameplateIdentificationSchema.parse({
      candidates: [
        {
          canonicalCode: code,
          partName: hint,
          partCategory: inferPartCategory(hint),
          confidence: 0.74,
          visualCues: "Matched from nameplate text hint (verify stamped bore/voltage).",
        },
      ],
      verificationNote:
        "Nameplate identification is a suggestion only. Confirm physical dimensions and ratings before ordering.",
    }),
    provider: "deterministic_fallback",
  };
}
