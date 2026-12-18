import { describe, expect, it } from "vitest";
import { runDeterministicEval } from "@/ai/eval/run-eval";
import {
  deterministicExtractCatalog,
  deterministicParseRequest,
  identifyPartFromNameplate,
} from "@/ai/service";
import { ExtractedCatalogSchema, ParsedRequestSchema } from "@/ai/schemas";

describe("ai/schemas & deterministic evaluation", () => {
  it("validates parsed request output through Zod", () => {
    const parsed = deterministicParseRequest("6204 2RS bearing, qty 2, Hingna MIDC, line down");
    expect(() => ParsedRequestSchema.parse(parsed)).not.toThrow();
    expect(parsed.canonicalCode).toBe("6204-2RS");
    expect(parsed.urgency).toBe("line_down");
    expect(parsed.quantity).toBe(2);
  });

  it("flags low-confidence register rows with missing price or question marks", () => {
    const extracted = deterministicExtractCatalog(
      "6204 2RS | SKF | 12 nos | 245/-\nProx Sensor M12 PNP | Omron | 2 nos | ?"
    );
    expect(() => ExtractedCatalogSchema.parse(extracted)).not.toThrow();
    expect(extracted.rows).toHaveLength(2);
    expect(extracted.rows[0].needsReview).toBe(false);
    expect(extracted.rows[1].needsReview).toBe(true);
  });

  it("achieves high measured baseline accuracy on the evaluation suite", () => {
    const summary = runDeterministicEval();
    expect(summary.requestExactFieldAccuracyPct).toBeGreaterThanOrEqual(85);
    expect(summary.catalogCodeAccuracyPct).toBeGreaterThanOrEqual(85);
    expect(summary.catalogReviewFlagAccuracyPct).toBeGreaterThanOrEqual(85);
  });

  it("returns candidate suggestions with verification disclaimer for nameplate lookup", async () => {
    const result = await identifyPartFromNameplate({ hintText: "SKF 6204-2RS bearing" });
    expect(result.data.candidates.length).toBeGreaterThanOrEqual(1);
    expect(result.data.verificationNote.toLowerCase()).toContain("suggestion");
  });
});
