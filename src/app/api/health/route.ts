import { NextResponse } from "next/server";
import { getPublicEnv } from "@/config/env";
import { INDUSTRIAL_CLUSTERS } from "@/config/constants";
import { isLiveSupabaseActive } from "@/server/repositories/store";

export async function GET() {
  const env = getPublicEnv();
  return NextResponse.json({
    ok: true,
    service: "spindlegrid",
    demoMode: env.NEXT_PUBLIC_DEMO_MODE,
    supabaseConfigured: isLiveSupabaseActive(),
    clusters: Object.keys(INDUSTRIAL_CLUSTERS),
  });
}
