import { describe, expect, it } from "vitest";
import {
  DEMO_ALERTS,
  DEMO_INVENTORY,
  DEMO_REQUESTS,
  DEMO_SUBSTITUTES,
  DEMO_SUPPLIERS,
} from "../../supabase/seed/demo-data";

describe("Phase 1 demo seed data integrity", () => {
  it("contains suppliers across all 4 Vidarbha industrial clusters", () => {
    const clusters = new Set(DEMO_SUPPLIERS.map((s) => s.cluster));
    expect(clusters).toEqual(new Set(["Hingna MIDC", "Butibori MIDC", "Kalmeshwar", "MIHAN"]));
    expect(DEMO_SUPPLIERS.length).toBeGreaterThanOrEqual(12);
  });

  it("references valid supplier IDs on all inventory items and alerts", () => {
    const supplierIds = new Set(DEMO_SUPPLIERS.map((s) => s.id));
    const itemIds = new Set(DEMO_INVENTORY.map((i) => i.id));
    const requestIds = new Set(DEMO_REQUESTS.map((r) => r.id));

    for (const item of DEMO_INVENTORY) {
      expect(supplierIds.has(item.supplier_id)).toBe(true);
      expect(item.confidence_score).toBeGreaterThanOrEqual(0);
      expect(item.confidence_score).toBeLessThanOrEqual(1);
    }

    for (const alert of DEMO_ALERTS) {
      expect(supplierIds.has(alert.supplier_id)).toBe(true);
      expect(itemIds.has(alert.inventory_item_id)).toBe(true);
      expect(requestIds.has(alert.request_id)).toBe(true);
    }

    expect(DEMO_SUBSTITUTES.length).toBeGreaterThanOrEqual(6);
  });
});
