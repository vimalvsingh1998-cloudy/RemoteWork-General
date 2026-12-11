import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { listIncidents } from "@/lib/incident-repo";
import { IncidentTypeSchema, VerificationTierSchema } from "@/lib/schemas/incident";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const QuerySchema = z.object({
  jurisdiction: z.enum(["ALL", "AU", "UK", "US_CROSS_BORDER"]).default("ALL"),
  tier: VerificationTierSchema.optional(),
  type: IncidentTypeSchema.optional(),
  q: z.string().max(100).optional(),
  days: z.enum(["1", "7", "30", "90"]).transform((d) => Number(d) as 1 | 7 | 30 | 90).optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(25),
  ids: z
    .string()
    .max(2000)
    .transform((v) => v.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 50))
    .optional(),
});

export async function GET(req: NextRequest) {
  const parsed = QuerySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query", issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }, { status: 400 });
  }
  const result = await listIncidents(getDb(), parsed.data);
  return NextResponse.json(result, { headers: { "Cache-Control": "s-maxage=60, stale-while-revalidate=300" } });
}
