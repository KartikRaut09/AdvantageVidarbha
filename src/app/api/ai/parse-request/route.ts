import { NextResponse } from "next/server";
import { z } from "zod";
import { ClusterSchema } from "@/ai/schemas";
import { parseSpareRequest } from "@/ai/service";

const BodySchema = z.object({
  rawInput: z.string().trim().min(2, "Please describe the spare part you need").max(500),
  defaultCluster: ClusterSchema.optional(),
});

export async function POST(request: Request) {
  try {
    const json = (await request.json()) as unknown;
    const body = BodySchema.parse(json);
    const result = await parseSpareRequest(body.rawInput, body.defaultCluster ?? "Hingna MIDC");
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request payload", details: err.issues },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to parse request" },
      { status: 500 }
    );
  }
}
