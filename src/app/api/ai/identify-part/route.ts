import { NextResponse } from "next/server";
import { z } from "zod";
import { identifyPartFromNameplate } from "@/ai/service";

const BodySchema = z
  .object({
    imageBase64: z.string().max(8_000_000).optional(),
    imageMediaType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]).optional(),
    hintText: z.string().max(300).optional(),
  })
  .refine((v) => Boolean(v.imageBase64 || v.hintText?.trim()), {
    message: "Provide a nameplate image or hint text",
  });

export async function POST(request: Request) {
  try {
    const json = (await request.json()) as unknown;
    const body = BodySchema.parse(json);
    const result = await identifyPartFromNameplate(body);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid nameplate payload", details: err.issues },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to identify nameplate" },
      { status: 500 }
    );
  }
}
