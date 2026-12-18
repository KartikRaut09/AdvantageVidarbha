import { NextResponse } from "next/server";
import { z } from "zod";
import { claimAlertAtomic } from "@/server/repositories/store";

const BodySchema = z.object({
  alertId: z.string().uuid(),
  supplierId: z.string().uuid(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: requestId } = await context.params;
    const json = (await req.json()) as unknown;
    const parsed = BodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid claim payload" },
        { status: 400 }
      );
    }

    const result = await claimAlertAtomic({
      requestId,
      alertId: parsed.data.alertId,
      supplierId: parsed.data.supplierId,
    });

    if (!result.claimed) {
      return NextResponse.json(result, { status: 409 });
    }
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to claim request";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
