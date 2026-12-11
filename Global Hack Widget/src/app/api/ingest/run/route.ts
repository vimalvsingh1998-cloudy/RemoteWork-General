import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { runIngestion } from "@/lib/collectors/orchestrator";
import { CollectorNameSchema } from "@/lib/schemas/incident";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const BodySchema = z.object({ sources: z.array(CollectorNameSchema).max(20).optional() }).strict();

function authorised(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  // With no secret configured the endpoint refuses every call rather than running open.
  if (!secret) return false;
  const header = req.headers.get("authorization") ?? "";
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(header);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function POST(req: NextRequest) {
  if (!authorised(req)) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  let body: unknown = {};
  const text = await req.text();
  if (text.trim()) {
    try {
      body = JSON.parse(text);
    } catch {
      return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
    }
  }
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  const { runId, results } = await runIngestion({ db: getDb(), sources: parsed.data.sources });
  const summary = Object.fromEntries(
    Object.entries(results).map(([name, r]) => [
      name,
      { fetched: r.fetched, inserted: r.inserted, merged: r.merged, status: r.status, ...(r.error ? { error: r.error } : {}) },
    ]),
  );
  return NextResponse.json({ runId, results: summary }, { headers: { "Cache-Control": "no-store" } });
}
