import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate } from "drizzle-orm/libsql/migrator";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { closeDb, getDb } from "@/db";
import { loadSeedIndex } from "@/lib/pipeline/footprint-resolver";
import { ingestItems } from "@/lib/pipeline/ingest";
import { GenerativeUIPayloadSchema } from "@/lib/schemas/genui";
import { resetRateLimits } from "@/lib/security/rate-limit";
import { makeItem } from "./helpers";

/** Same guard CommandBar applies to the response. */
const ClientSchema = z.object({
  matchedIncidentIds: z.array(z.string()).max(200),
  uiPayload: GenerativeUIPayloadSchema,
  filters: z.object({
    jurisdiction: z.string().max(40).optional(),
    tier: z.string().max(40).optional(),
    type: z.string().max(40).optional(),
    days: z.number().int().positive().optional(),
    q: z.string().max(100).optional(),
  }),
  notice: z.string().max(400).nullable(),
});

const saved = { url: process.env.DATABASE_URL, key: process.env.LLM_API_KEY };
let dir: string;

function post(body: unknown, ip = "203.0.113.9") {
  return new NextRequest("http://localhost/api/query", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/query", () => {
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "ghw-query-"));
    closeDb();
    process.env.DATABASE_URL = `file:${join(dir, "t.db")}`;
    process.env.LLM_API_KEY = "";
    await migrate(getDb(), { migrationsFolder: join(__dirname, "../../drizzle") });
    const now = new Date();
    await ingestItems(
      getDb(),
      [
        makeItem({ sourceName: "itnews_au_rss", externalId: "q1", incidentType: "ransomware", title: "Harbourline Freight hit by ransomware", victimName: "Harbourline Freight", victimDomain: "harbourline.com.au", publishedAt: now.toISOString() }),
        makeItem({ sourceName: "uk_ncsc_rss", sourceKind: "official_cert", externalId: "q2", incidentType: "data_breach", tierHint: "CONFIRMED_OFFICIAL", title: "NHS trust confirms data breach", publishedAt: now.toISOString() }),
      ],
      loadSeedIndex(),
      now,
    );
    resetRateLimits();
  });
  afterAll(() => {
    closeDb();
    for (const [k, v] of [["DATABASE_URL", saved.url], ["LLM_API_KEY", saved.key]] as const) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    rmSync(dir, { recursive: true, force: true });
  });

  it("answers with the shape CommandBar accepts, using keyword rules with no key", async () => {
    const { POST } = await import("@/app/api/query/route");
    const res = await POST(post({ prompt: "ransomware in Australia this week" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const json = ClientSchema.parse(await res.json());
    expect(json.filters).toEqual({ jurisdiction: "AU", type: "ransomware", days: 7 });
    expect(json.notice).toBe("Deterministic search: no language model configured.");
    expect(json.matchedIncidentIds).toHaveLength(1);
    expect(json.uiPayload.incidentId).toBe(json.matchedIncidentIds[0]);
  });

  it("drops a keyword that matches nothing and retries", async () => {
    const { POST } = await import("@/app/api/query/route");
    const res = await POST(post({ prompt: "UK Zebrafoo breaches", lens: "dpo" }));
    const json = ClientSchema.parse(await res.json());
    expect(json.filters).toEqual({ jurisdiction: "UK", type: "data_breach" });
    expect(json.matchedIncidentIds).toHaveLength(1);
    expect(json.uiPayload.lens).toBe("dpo");
  });

  it("rejects invalid bodies with 400", async () => {
    const { POST } = await import("@/app/api/query/route");
    expect((await POST(post({ prompt: "" }))).status).toBe(400);
    expect((await POST(post({ prompt: "x".repeat(301) }))).status).toBe(400);
    expect((await POST(post({ prompt: "ok", lens: "hacker" }))).status).toBe(400);
    expect((await POST(post("{not json"))).status).toBe(400);
  });

  it("rate-limits at 20 requests per minute per IP", async () => {
    const { POST } = await import("@/app/api/query/route");
    resetRateLimits();
    for (let i = 0; i < 20; i++) expect((await POST(post({ prompt: "" }, "198.51.100.77"))).status).toBe(400);
    const res = await POST(post({ prompt: "ransomware" }, "198.51.100.77"));
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: "Too many requests" });
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
  });
});
