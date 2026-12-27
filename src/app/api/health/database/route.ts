import { NextResponse } from "next/server";
import { probeDatabase } from "@/lib/database-probe";
import { isCloudModeConfigured } from "@/lib/env";

/** Controllo rapido Supabase (senza dati sensibili). */
export async function GET() {
  const cloud = isCloudModeConfigured();

  if (!cloud) {
    return NextResponse.json({
      cloud: false,
      status: "local",
    });
  }

  const result = await probeDatabase();

  return NextResponse.json({
    cloud: true,
    status: result.status,
    hint: result.hint,
  });
}