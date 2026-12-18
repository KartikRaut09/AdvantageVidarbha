import { CATALOG_EVAL_CASES, REQUEST_EVAL_CASES } from "@/ai/eval/dataset";
import { deterministicExtractCatalog, deterministicParseRequest } from "@/ai/service";

export interface EvalSummary {
  requestCases: number;
  requestExactFieldAccuracyPct: number;
  catalogRowsEvaluated: number;
  catalogCodeAccuracyPct: number;
  catalogReviewFlagAccuracyPct: number;
}

export function runDeterministicEval(): EvalSummary {
  let reqHits = 0;
  let reqChecks = 0;

  for (const tc of REQUEST_EVAL_CASES) {
    const out = deterministicParseRequest(tc.input);
    reqChecks += 4;
    if (out.canonicalCode.includes(tc.expectedCode) || tc.expectedCode.includes(out.canonicalCode)) {
      reqHits += 1;
    }
    if (out.partCategory === tc.expectedCategory) reqHits += 1;
    if (out.quantity === tc.expectedQty) reqHits += 1;
    if (out.urgency === tc.expectedUrgency) reqHits += 1;
  }

  let catRows = 0;
  let codeHits = 0;
  let reviewHits = 0;

  for (const tc of CATALOG_EVAL_CASES) {
    const out = deterministicExtractCatalog(tc.rawText);
    tc.expectedRows.forEach((expected, idx) => {
      catRows += 1;
      const actual = out.rows[idx];
      if (!actual) return;
      if (actual.canonicalCode === expected.canonicalCode) codeHits += 1;
      if (actual.needsReview === expected.expectReview) reviewHits += 1;
    });
  }

  return {
    requestCases: REQUEST_EVAL_CASES.length,
    requestExactFieldAccuracyPct: Math.round((reqHits / reqChecks) * 100),
    catalogRowsEvaluated: catRows,
    catalogCodeAccuracyPct: Math.round((codeHits / catRows) * 100),
    catalogReviewFlagAccuracyPct: Math.round((reviewHits / catRows) * 100),
  };
}

const isDirectExecution =
  typeof process !== "undefined" &&
  process.argv[1]?.replace(/\\/g, "/").endsWith("src/ai/eval/run-eval.ts");

if (isDirectExecution) {
  const summary = runDeterministicEval();
  console.log("SpindleGrid AI Extraction Evaluation (Deterministic Baseline):");
  console.table(summary);
}
