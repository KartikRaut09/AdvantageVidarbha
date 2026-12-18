import type { PartCategory } from "@/types/domain";

const SYNONYM_REPLACEMENTS: ReadonlyArray<[RegExp, string]> = [
  [/\bvee[\s-]*belt\b/gi, "V-BELT"],
  [/\bv[\s-]*belts?\b/gi, "V-BELT"],
  [/\bprox(?:imity)?[\s-]*sensor\b/gi, "PROXIMITY SENSOR"],
  [/\bball[\s-]*brg\b/gi, "BEARING"],
  [/\bbrgs?\b/gi, "BEARING"],
  [/\bsol(?:enoid)?[\s-]*valve\b/gi, "SOLENOID VALVE"],
  [/\b2rsh\b/gi, "2RS"],
  [/\b2rs1\b/gi, "2RS"],
  [/\b(\d{4})rs\b/gi, "$1-2RS"],
];

export function normalizeText(input: string): string {
  let text = input.trim();
  for (const [pattern, replacement] of SYNONYM_REPLACEMENTS) {
    text = text.replace(pattern, replacement);
  }
  return text.toUpperCase().replace(/[^\w\s./-]/g, " ").replace(/\s+/g, " ").trim();
}

export function normalizePartCode(input: string): string {
  const normalized = normalizeText(input);

  // Bearings: 6204 2RS, 6204-2RS, 6204rs, 6204 zz, or bare 6204 bearing
  const bearingMatch = normalized.match(/\b(\d{4})[\s-]*(2RS|ZZ|2Z|RS)\b/);
  if (bearingMatch) {
    const base = bearingMatch[1];
    const rawSuffix = bearingMatch[2];
    const suffix = rawSuffix === "RS" ? "2RS" : rawSuffix === "2Z" ? "ZZ" : rawSuffix;
    return `${base}-${suffix}`;
  }
  const bareBearingMatch =
    normalized.match(/\b(\d{4})\b(?=.*\bBEARING\b)/) ??
    normalized.match(/\bBEARING\b.*\b(\d{4})\b/);
  if (bareBearingMatch) {
    return bareBearingMatch[1];
  }

  // V-Belts: V-BELT A42 -> V-BELT-A42
  const beltMatch = normalized.match(/\b([ABC][\s-]?\d{2,3}|[45]L\d{3})\b/);
  if (beltMatch) {
    const beltCode = beltMatch[1].replace(/[\s-]+/g, "");
    return `V-BELT-${beltCode}`;
  }

  // Proximity sensors: M12 PROXIMITY SENSOR PNP NO -> PROX-M12-PNP-NO
  const ljMatch = normalized.match(/\b(LJ\d+A\d+-\d+-Z\/[A-Z]+)\b/);
  if (ljMatch) {
    return ljMatch[1];
  }
  if (/\bM12\b/.test(normalized) && /\bPNP\b/.test(normalized)) {
    return /\bNC\b/.test(normalized) ? "PROX-M12-PNP-NC" : "PROX-M12-PNP-NO";
  }

  // Pneumatic valves
  if (/\b4V210[\s-]*08\b/.test(normalized)) {
    return /\b230V/.test(normalized) ? "4V210-08-230VAC" : "4V210-08-24VDC";
  }
  if (/5\/2.*(SOL|VALVE)/.test(normalized) && /\b24\s*V/.test(normalized)) {
    return "5/2-SOL-24VDC";
  }

  // Oil seals: 35x52x7 viton
  const sealMatch = normalized.match(/\b(\d{2,3}\s*X\s*\d{2,3}\s*X\s*\d{1,2})\b/);
  if (sealMatch) {
    const dims = sealMatch[1].replace(/\s+/g, "");
    return /\bVITON\b/.test(normalized) ? `${dims}-VITON` : `${dims}-SEAL`;
  }

  // Alphanumeric SKUs (e.g., LC1D18B7)
  const skuMatch = normalized.match(/\b([A-Z]{1,4}\d{1,4}[A-Z0-9-]{1,6})\b/);
  if (skuMatch) {
    return skuMatch[1];
  }

  return normalized.replace(/\s+/g, "-").slice(0, 32);
}

export function inferPartCategory(input: string): PartCategory {
  const norm = normalizeText(input);
  if (/\b(BEARING|\d{4}[-\s]*(2RS|ZZ|2Z|RS))\b/.test(norm)) return "bearing";
  if (/\b(V-BELT|[ABC]\d{2,3}|[45]L\d{3})\b/.test(norm)) return "belt";
  if (/\b(PROXIMITY SENSOR|SENSOR|PNP|NPN|LJ\d+A)\b/.test(norm)) return "sensor";
  if (/\b(SOLENOID VALVE|VALVE|4V210|5\/2)\b/.test(norm)) return "valve";
  if (/\b(OIL SEAL|SEAL|VITON)\b/.test(norm)) return "seal";
  if (/\b(CONTACTOR|RELAY|BREAKER|MCB|LC1D)\b/.test(norm)) return "electrical";
  return "other";
}

export function tokenizeForFuzzy(input: string): Set<string> {
  const normalized = normalizeText(input).replace(/[-/]/g, " ");
  return new Set(
    normalized
      .split(/\s+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2)
  );
}
