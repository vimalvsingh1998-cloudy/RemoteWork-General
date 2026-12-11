import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { listIncidents } from "@/lib/incident-repo";
import { getLlmConfig } from "@/lib/llm";
import { planForQuery } from "@/lib/pipeline/genui-planner";
import { parseQueryDeterministic, parseQueryWithLlm, type QueryFilters } from "@/lib/pipeline/query-parser";
import { LensSchema } from "@/lib/schemas/genui";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BodySchema = z.object({
  prompt: z.string().trim().min(1).max(300),
  lens: LensSchema.optional(),
});

const NO_STORE = { "Cache-Control": "no-store" };
const NOTICE_NO_MODEL = "Deterministic search: no language model configured.";
const NOTICE_MODEL_FAILED = "Language model unavailable — used keyword rules.";

export async function POST(req: NextRequest) {
  const limit = rateLimit(`query:${clientKey(req)}`, 20, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400, headers: NO_STORE });
  }
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) },
      { status: 400, headers: NO_STORE },
    );
  }
  const { prompt, lens } = parsed.data;

  let filters: QueryFilters;
  let notice: string | null = null;
  if (!getLlmConfig()) {
    filters = parseQueryDeterministic(prompt);
    notice = NOTICE_NO_MODEL;
  } else {
    const fromModel = await parseQueryWithLlm(prompt);
    if (fromModel) {
      filters = fromModel;
    } else {
      filters = parseQueryDeterministic(prompt);
      notice = NOTICE_MODEL_FAILED;
    }
  }

  let items: Awaited<ReturnType<typeof listIncidents>>["items"];
  try {
    const db = getDb();
    let result = await listIncidents(db, { ...filters, limit: 25 });
    if (filters.q && result.items.length === 0) {
      // A keyword that matches nothing should not hide the other filters' results.
      filters = { ...filters, q: undefined };
      result = await listIncidents(db, { ...filters, limit: 25 });
    }
    items = result.items;
  } catch {
    return NextResponse.json({ error: "Incident store unavailable" }, { status: 503, headers: NO_STORE });
  }

  // The payload holds only planner-built modules; the prompt appears solely as plain title text.
  const uiPayload = planForQuery(items, { lens, title: `Results for "${prompt.slice(0, 80)}"`, notice });
  return NextResponse.json({ matchedIncidentIds: items.map((i) => i.id), uiPayload, filters, notice }, { headers: NO_STORE });
}
