import { NextResponse } from "next/server";
import { listSuppliers } from "@/server/repositories/store";

export async function GET() {
  try {
    const suppliers = await listSuppliers();
    return NextResponse.json({ suppliers });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load suppliers" },
      { status: 500 }
    );
  }
}
