import { NextResponse } from "next/server";
import { escalateSpareRequest } from "@/server/services/matching-service";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const result = await escalateSpareRequest(id);
    if (!result || !result.request) {
      return NextResponse.json({ error: "Request not found or already closed" }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to escalate radius";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
