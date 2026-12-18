import type { IndustrialCluster, RequestUrgency } from "@/config/constants";
import type { PartCategory } from "@/types/domain";

interface RequestEvalCase {
  id: string;
  input: string;
  expectedCode: string;
  expectedCategory: PartCategory;
  expectedQty: number;
  expectedUrgency: RequestUrgency;
  expectedCluster: IndustrialCluster;
}

interface CatalogEvalCase {
  id: string;
  rawText: string;
  expectedRows: Array<{
    canonicalCode: string;
    quantity: number;
    expectReview: boolean;
  }>;
}

export const REQUEST_EVAL_CASES: RequestEvalCase[] = [
  {
    id: "req-1",
    input: "6204 bearing, qty 2, Hingna MIDC, line down",
    expectedCode: "6204",
    expectedCategory: "bearing",
    expectedQty: 2,
    expectedUrgency: "line_down",
    expectedCluster: "Hingna MIDC",
  },
  {
    id: "req-2",
    input: "SKF 6204 2RS brg 4 pcs urgent Butibori spinning line",
    expectedCode: "6204-2RS",
    expectedCategory: "bearing",
    expectedQty: 4,
    expectedUrgency: "urgent",
    expectedCluster: "Butibori MIDC",
  },
  {
    id: "req-3",
    input: "M12 prox sensor PNP NO qty 1 conveyor stopped MIHAN",
    expectedCode: "PROX-M12-PNP-NO",
    expectedCategory: "sensor",
    expectedQty: 1,
    expectedUrgency: "line_down",
    expectedCluster: "MIHAN",
  },
  {
    id: "req-4",
    input: "Need Fenner vee belt A42 3 nos Kalmeshwar today",
    expectedCode: "V-BELT-A42",
    expectedCategory: "belt",
    expectedQty: 3,
    expectedUrgency: "urgent",
    expectedCluster: "Kalmeshwar",
  },
  {
    id: "req-5",
    input: "5/2 solenoid valve 24V DC qty 1 press breakdown Hingna",
    expectedCode: "5/2-SOL-24VDC",
    expectedCategory: "valve",
    expectedQty: 1,
    expectedUrgency: "line_down",
    expectedCluster: "Hingna MIDC",
  },
  {
    id: "req-6",
    input: "Oil seal 35x52x7 viton 2 nos planned maintenance Hingna",
    expectedCode: "35X52X7-VITON",
    expectedCategory: "seal",
    expectedQty: 2,
    expectedUrgency: "routine",
    expectedCluster: "Hingna MIDC",
  },
];

export const CATALOG_EVAL_CASES: CatalogEvalCase[] = [
  {
    id: "cat-whatsapp",
    rawText: `1. SKF 6204 2RS bearing - 14 nos - Rs 240 each
2. 6204 zz brg (FAG) - 6 pcs - 210/-
3. Fenner A42 vee belt - 5 nos - rate 320
4. M12 prox sensor pnp no (Omron) - 3 pcs - price confirm on call`,
    expectedRows: [
      { canonicalCode: "6204-2RS", quantity: 14, expectReview: false },
      { canonicalCode: "6204-ZZ", quantity: 6, expectReview: false },
      { canonicalCode: "V-BELT-A42", quantity: 5, expectReview: false },
      { canonicalCode: "PROX-M12-PNP-NO", quantity: 3, expectReview: true },
    ],
  },
  {
    id: "cat-register",
    rawText: `6204 2RS brg | SKF | 12 nos | 245/-
6204 ZZ | NBC | 5 pcs | 190/-
Prox Sensor M12 PNP | Omron | 2 nos | ?
Oil seal 25x42x7 | - | 9 pcs | 110/-`,
    expectedRows: [
      { canonicalCode: "6204-2RS", quantity: 12, expectReview: false },
      { canonicalCode: "6204-ZZ", quantity: 5, expectReview: false },
      { canonicalCode: "PROX-M12-PNP-NO", quantity: 2, expectReview: true },
      { canonicalCode: "25X42X7-SEAL", quantity: 9, expectReview: true },
    ],
  },
];
