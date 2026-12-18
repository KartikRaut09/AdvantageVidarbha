import { MATCH_QUALITY_SCORES } from "@/config/constants";
import { normalizePartCode, normalizeText, tokenizeForFuzzy } from "@/domain/normalize";
import type { InventoryItemRecord, MatchType, PartSubstituteRecord } from "@/types/domain";

interface MatchClassification {
  matchType: MatchType;
  matchQualityScore: number;
  caveat: string | null;
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function classifyPartMatch(
  requestedCode: string,
  requestedRaw: string,
  item: InventoryItemRecord,
  substitutes: ReadonlyArray<PartSubstituteRecord>
): MatchClassification | null {
  const targetCanonical = normalizePartCode(requestedCode || requestedRaw);
  const itemCanonical = normalizePartCode(item.canonical_code || item.raw_name);

  if (targetCanonical && itemCanonical === targetCanonical) {
    return {
      matchType: "exact",
      matchQualityScore: MATCH_QUALITY_SCORES.exact,
      caveat: null,
    };
  }

  const substitute = substitutes.find((sub) => {
    const subA = normalizePartCode(sub.canonical_code);
    const subB = normalizePartCode(sub.substitute_code);
    return (
      (subA === targetCanonical && subB === itemCanonical) ||
      (subB === targetCanonical && subA === itemCanonical)
    );
  });

  if (substitute) {
    return {
      matchType: "substitute",
      matchQualityScore: MATCH_QUALITY_SCORES.substitute,
      caveat: `Verify before installing: ${substitute.safety_caveat}`,
    };
  }

  const queryNorm = normalizeText(requestedRaw || requestedCode);
  const itemNorm = normalizeText(`${item.canonical_code} ${item.raw_name} ${item.spec ?? ""}`);

  const baseDigitsMatch = targetCanonical.match(/^(\d{4})/);
  const itemDigitsMatch = itemCanonical.match(/^(\d{4})/);
  const sameFamilyPrefix = Boolean(
    baseDigitsMatch && itemDigitsMatch && baseDigitsMatch[1] === itemDigitsMatch[1]
  );

  const tokenSimilarity = jaccardSimilarity(
    tokenizeForFuzzy(queryNorm),
    tokenizeForFuzzy(itemNorm)
  );

  if (!sameFamilyPrefix && tokenSimilarity < 0.34) {
    return null;
  }

  const blendedRatio = sameFamilyPrefix ? Math.max(0.55, tokenSimilarity) : tokenSimilarity;
  const fuzzySpan = MATCH_QUALITY_SCORES.fuzzyMax - MATCH_QUALITY_SCORES.fuzzyMin;
  const fuzzyScore = Math.round(
    MATCH_QUALITY_SCORES.fuzzyMin + Math.min(1, blendedRatio) * fuzzySpan
  );

  return {
    matchType: "fuzzy",
    matchQualityScore: fuzzyScore,
    caveat: "Fuzzy text/code match — confirm exact dimensions with supplier.",
  };
}
