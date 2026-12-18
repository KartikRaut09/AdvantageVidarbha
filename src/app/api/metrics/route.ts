import { NextResponse } from "next/server";
import { getImpactDashboardSnapshot } from "@/server/services/matching-service";

export async function GET() {
  try {
    const snapshot = await getImpactDashboardSnapshot();
    return NextResponse.json(snapshot);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to compute impact metrics" },
      { status: 500 }
    );
  }
}

