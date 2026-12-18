import { NextResponse } from "next/server";
import { z } from "zod";
import { extractCatalogFromSource } from "@/ai/service";

const BodySchema = z
  .object({
    sourceType: z.enum(["register_photo", "whatsapp_text", "csv"]),
    rawText: z.string().max(15000).optional(),
    imageBase64: z.string().max(8_000_000).optional(),
    imageMediaType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]).optional(),
    fallbackTranscription: z.string().max(5000).optional(),
  })
  .refine((v) => Boolean(v.rawText?.trim() || v.imageBase64), {
    message: "Provide either rawText or imageBase64",
  });

export async function POST(request: Request) {
  try {
    const json = (await request.json()) as unknown;
    const body = BodySchema.parse(json);
    const result = await extractCatalogFromSource(body);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid catalog extraction payload", details: err.issues },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to extract catalog" },
      { status: 500 }
    );
  }
}
