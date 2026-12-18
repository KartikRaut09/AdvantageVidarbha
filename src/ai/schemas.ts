import { z } from "zod";

export const PartCategorySchema = z.enum([
  "bearing",
  "sensor",
  "belt",
  "valve",
  "seal",
  "electrical",
  "other",
]);

const CaseInsensitiveCategorySchema = z
  .string()
  .transform((v) => v.trim().toLowerCase())
  .pipe(PartCategorySchema);

export const UrgencySchema = z.enum(["line_down", "urgent", "routine"]);

const CaseInsensitiveUrgencySchema = z
  .string()
  .transform((v) => v.trim().toLowerCase().replace(/[\s-]+/g, "_"))
  .pipe(UrgencySchema);

export const ClusterSchema = z.enum([
  "Hingna MIDC",
  "Butibori MIDC",
  "Kalmeshwar",
  "MIHAN",
]);

export const ParsedRequestSchema = z.object({
  rawInput: z.string().min(1),
  canonicalCode: z.string().min(1),
  partName: z.string().min(1),
  partCategory: CaseInsensitiveCategorySchema,
  quantity: z.number().min(1).max(10000).transform((v) => Math.round(v)),
  urgency: CaseInsensitiveUrgencySchema,
  cluster: ClusterSchema,
  confidence: z.number().min(0).max(1),
  reasoning: z.string().min(1),
});

export type ParsedRequestOutput = z.infer<typeof ParsedRequestSchema>;

export const ExtractedCatalogRowSchema = z.object({
  rawName: z.string().min(1),
  canonicalCode: z.string().min(1),
  partCategory: CaseInsensitiveCategorySchema,
  brand: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
  spec: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
  quantity: z.number().min(0).max(100000).transform((v) => Math.round(v)),
  unitPriceInr: z
    .number()
    .min(0)
    .max(10000000)
    .nullish()
    .transform((v) => (v === null || v === undefined ? null : Math.round(v))),
  confidence: z.number().min(0).max(1),
  needsReview: z.boolean(),
  reviewReason: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
});

export const ExtractedCatalogSchema = z.object({
  sourceSummary: z.string().min(1),
  rows: z.array(ExtractedCatalogRowSchema).min(1).max(100),
});

export type ExtractedCatalogRow = z.infer<typeof ExtractedCatalogRowSchema>;
export type ExtractedCatalogOutput = z.infer<typeof ExtractedCatalogSchema>;

const NameplateCandidateSchema = z.object({
  canonicalCode: z.string().min(1),
  partName: z.string().min(1),
  partCategory: CaseInsensitiveCategorySchema,
  confidence: z.number().min(0).max(1),
  visualCues: z.string().min(1),
});

export const NameplateIdentificationSchema = z.object({
  candidates: z.array(NameplateCandidateSchema).min(1).max(5),
  verificationNote: z.string().min(1),
});

export type NameplateIdentificationOutput = z.infer<typeof NameplateIdentificationSchema>;
