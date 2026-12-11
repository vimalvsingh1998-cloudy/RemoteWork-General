import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/db";
import { genuiCache } from "@/db/schema";
import { getIncident } from "@/lib/incident-repo";
import { loadSeedIndex, matchFootprint } from "@/lib/pipeline/footprint-resolver";
import { planGenUI } from "@/lib/pipeline/genui-planner";
import { GenerativeUIPayloadSchema, LensSchema, type GenerativeUIPayload } from "@/lib/schemas/genui";
import type { EntityFootprint, Incident } from "@/lib/schemas/incident";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

function resolveFootprint(incident: Incident): EntityFootprint | null {
  try {
    return matchFootprint(loadSeedIndex(), incident.normalizedDomain, incident.victimName);
  } catch (err) {
    console.error("[genui] footprint registry unavailable", err);
    return null;
  }
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!id || id.length > 100) return json({ error: "Invalid incident id" }, 400);

  const lensParsed = LensSchema.safeParse(req.nextUrl.searchParams.get("lens") ?? "default");
  if (!lensParsed.success) return json({ error: "Invalid lens", allowed: LensSchema.options }, 400);
  const lens = lensParsed.data;

  const db = getDb();
  let incident: Incident | null;
  let cached: GenerativeUIPayload | null = null;
  try {
    incident = await getIncident(db, id);
    if (!incident) return json({ error: "Not found" }, 404);
    const [row] = await db
      .select({ payload: genuiCache.payload })
      .from(genuiCache)
      .where(and(eq(genuiCache.incidentId, incident.id), eq(genuiCache.lastUpdatedAt, incident.lastUpdatedAt), eq(genuiCache.lens, lens)))
      .limit(1);
    if (row) {
      const parsed = GenerativeUIPayloadSchema.safeParse(row.payload);
      if (parsed.success) cached = parsed.data;
    }
  } catch (err) {
    console.error("[genui] database read failed", err);
    return json({ error: "Database unavailable" }, 503);
  }
  if (cached) return json(cached);

  const payload = planGenUI(incident, { lens, footprint: resolveFootprint(incident) });

  try {
    await db
      .insert(genuiCache)
      .values({ incidentId: incident.id, lastUpdatedAt: incident.lastUpdatedAt, lens, payload, createdAt: new Date().toISOString() })
      .onConflictDoNothing();
  } catch (err) {
    console.error("[genui] database write failed", err);
    return json({ error: "Database unavailable" }, 503);
  }
  return json(payload);
}
