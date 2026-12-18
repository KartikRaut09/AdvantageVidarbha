import { NextResponse } from "next/server";
import { z } from "zod";
import { advanceRequestStatus } from "@/server/repositories/store";

const BodySchema = z.object({
  action: z.enum(["dispatch_rider", "resolve"]),
  fulfilmentMode: z.enum(["pickup", "simulated_rider"]).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const json = (await req.json()) as unknown;
    const parsed = BodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid action payload" },
        { status: 400 }
      );
    }

    const request = await advanceRequestStatus({
      requestId: id,
      action: parsed.data.action,
      fulfilmentMode: parsed.data.fulfilmentMode,
    });
    if (!request) {
      return NextResponse.json({ error: "Request not found" }, { status: 404 });
    }
    return NextResponse.json({ request });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update request status";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
