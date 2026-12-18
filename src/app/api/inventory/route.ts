import { NextResponse } from "next/server";
import { z } from "zod";
import { PartCategorySchema } from "@/ai/schemas";
import { SCORING_CONFIG } from "@/config/constants";
import { normalizePartCode } from "@/domain/normalize";
import {
  insertInventoryItems,
  listInventory,
  updateInventoryItem,
} from "@/server/repositories/store";

const SaveRowsSchema = z.object({
  supplierId: z.string().uuid(),
  sourceType: z.enum(["manual", "register_photo", "csv", "whatsapp_text"]),
  rows: z
    .array(
      z.object({
        rawName: z.string().trim().min(1).max(200),
        canonicalCode: z.string().trim().min(1).max(64),
        partCategory: PartCategorySchema,
        brand: z.string().trim().max(80).nullable(),
        spec: z.string().trim().max(160).nullable(),
        quantity: z.number().int().min(0).max(100_000),
        unitPriceInr: z.number().int().min(0).max(10_000_000).nullable(),
        isShared: z.boolean(),
        confidenceScore: z.number().min(0).max(1),
      })
    )
    .min(1)
    .max(100),
});

const PatchItemSchema = z.object({
  itemId: z.string().uuid(),
  isShared: z.boolean().optional(),
  quantity: z.number().int().min(0).max(100_000).optional(),
  confirmFreshness: z.boolean().optional(),
});

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const supplierId = searchParams.get("supplierId") ?? undefined;
    const items = await listInventory(supplierId);
    return NextResponse.json({ items });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load inventory";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const json = (await req.json()) as unknown;
    const parsed = SaveRowsSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid inventory payload" },
        { status: 400 }
      );
    }

    const items = await insertInventoryItems(
      parsed.data.rows.map((r) => ({
        supplierId: parsed.data.supplierId,
        rawName: r.rawName,
        canonicalCode: normalizePartCode(r.canonicalCode || r.rawName),
        partCategory: r.partCategory,
        brand: r.brand,
        spec: r.spec,
        quantity: r.quantity,
        unitPriceInr: r.unitPriceInr,
        isShared: r.isShared,
        confidenceScore: r.confidenceScore,
        needsReview: r.confidenceScore < SCORING_CONFIG.reviewConfidenceThreshold,
        sourceType: parsed.data.sourceType,
      }))
    );

    return NextResponse.json({ items }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save inventory";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const json = (await req.json()) as unknown;
    const parsed = PatchItemSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid inventory update" },
        { status: 400 }
      );
    }

    const item = await updateInventoryItem(parsed.data.itemId, {
      isShared: parsed.data.isShared,
      quantity: parsed.data.quantity,
      confirmFresh: parsed.data.confirmFreshness,
    });
    if (!item) {
      return NextResponse.json({ error: "Inventory item not found" }, { status: 404 });
    }
    return NextResponse.json({ item });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update inventory";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
