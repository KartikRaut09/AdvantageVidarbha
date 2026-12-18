import { NextResponse } from "next/server";
import { z } from "zod";
import { declineAlert } from "@/server/repositories/store";

const BodySchema = z.object({
  alertId: z.string().uuid(),
  supplierId: z.string().uuid(),
});

export async function POST(req: Request) {
  try {
    const json = (await req.json()) as unknown;
    const parsed = BodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid decline payload" },
        { status: 400 }
      );
    }

    const ok = await declineAlert(parsed.data.alertId, parsed.data.supplierId);
    if (!ok) {
      return NextResponse.json({ error: "Alert already handled" }, { status: 409 });
    }
    return NextResponse.json({ declined: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to decline alert";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
