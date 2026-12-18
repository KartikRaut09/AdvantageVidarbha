import { NextResponse } from "next/server";
import { z } from "zod";
import { ClusterSchema, PartCategorySchema, UrgencySchema } from "@/ai/schemas";
import { SCORING_CONFIG } from "@/config/constants";
import { normalizePartCode } from "@/domain/normalize";
import { listRequests } from "@/server/repositories/store";
import { createAndMatchSpareRequest } from "@/server/services/matching-service";

const CreateRequestSchema = z.object({
  requesterName: z.string().trim().min(2).max(100),
  factoryName: z.string().trim().min(2).max(120),
  cluster: ClusterSchema,
  rawInput: z.string().trim().min(2).max(500),
  canonicalCode: z.string().trim().min(1).max(64),
  partCategory: PartCategorySchema,
  quantity: z.number().int().min(1).max(1000),
  urgency: UrgencySchema,
  fulfilmentMode: z.enum(["pickup", "simulated_rider"]).optional(),
  downtimeCostPerHourInr: z
    .number()
    .int()
    .min(0)
    .max(1_000_000)
    .optional()
    .default(SCORING_CONFIG.defaultDowntimeCostPerHourInr),
});

export async function GET() {
  try {
    const requests = await listRequests();
    return NextResponse.json({ requests });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to list requests";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const json = (await req.json()) as unknown;
    const parsed = CreateRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid spare request payload" },
        { status: 400 }
      );
    }

    const result = await createAndMatchSpareRequest({
      ...parsed.data,
      canonicalCode: normalizePartCode(parsed.data.canonicalCode),
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create breakdown request";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
