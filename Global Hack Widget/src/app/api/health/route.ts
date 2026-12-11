import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { getHealth } from "@/lib/collectors/orchestrator";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await getHealth(getDb()), { headers: { "Cache-Control": "no-store" } });
  } catch {
    // A missing or unmigrated database is reported as degraded, never as a crash.
    return NextResponse.json(
      { status: "degraded", indicator: "red", checkedAt: new Date().toISOString(), sources: [], error: "Database unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
