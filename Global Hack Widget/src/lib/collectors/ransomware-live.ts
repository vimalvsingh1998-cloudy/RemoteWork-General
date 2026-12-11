import { z } from "zod";
import { sanitizeText, sanitizeUrl } from "@/lib/security/pii-sanitizer";
import { domainFromUrl, httpGet, inferDataClasses, maxIso, newerThan, parseJson, toIso, validateItems, type Collector } from "./types";

/** Ransomware.live API-PRO only. The deprecated free v2 API is never called (research_notes §2.1). */
export const RANSOMWARE_LIVE_BASE = "https://api-pro.ransomware.live";

/**
 * [UNVERIFIED] The notes verify the path `GET /victims?year=YYYY&month=MM` and the `X-API-KEY` header,
 * not the response fields. The schema accepts the common field names and drops anything else.
 */
const VictimSchema = z
  .object({
    victim: z.string().optional(),
    post_title: z.string().optional(),
    group: z.string().optional(),
    group_name: z.string().optional(),
    discovered: z.string().optional(),
    attackdate: z.string().optional(),
    domain: z.string().optional(),
    website: z.string().optional(),
    country: z.string().optional(),
    activity: z.string().optional(),
    description: z.string().optional(),
    id: z.union([z.string(), z.number()]).optional(),
  })
  .passthrough();
const ResponseSchema = z.union([
  z.array(VictimSchema),
  z.object({ victims: z.array(VictimSchema) }).passthrough(),
  z.object({ data: z.array(VictimSchema) }).passthrough(),
]);

export function mapRansomwareLive(body: string, cursor: string | null, now: Date) {
  const parsed = parseJson(body, ResponseSchema, "ransomware_live_pro");
  type Row = z.output<typeof VictimSchema>;
  const wrapped = parsed as { victims?: Row[]; data?: Row[] };
  const rows: Row[] = Array.isArray(parsed) ? parsed : (wrapped.victims ?? wrapped.data ?? []);
  const items = rows.flatMap((v) => {
    const victim = sanitizeText(v.victim ?? v.post_title, 200);
    if (!victim) return [];
    const group = sanitizeText(v.group ?? v.group_name, 120) || null;
    const publishedAt = toIso(v.discovered ?? v.attackdate, now);
    const country = v.country && /^[A-Za-z]{2}$/.test(v.country) ? v.country.toUpperCase() : null;
    const summary = sanitizeText(v.description, 800);
    return [
      {
        sourceName: "ransomware_live_pro" as const,
        sourceKind: "leak_site_aggregator" as const,
        externalId: String(v.id ?? `${group}:${victim}:${publishedAt.slice(0, 10)}`).slice(0, 300),
        url: null,
        title: `${victim} listed on ${group ?? "a ransomware"} leak site`,
        summary: summary || `${group ?? "A ransomware group"} claims to have attacked ${victim}.`,
        publishedAt,
        victimName: victim,
        victimDomain: domainFromUrl(sanitizeUrl(v.domain ?? v.website) ?? v.domain ?? v.website ?? null),
        country,
        sector: v.activity ? sanitizeText(v.activity, 80).toLowerCase() : null,
        incidentType: "ransomware" as const,
        cves: [],
        tierHint: "UNVERIFIED_CLAIM" as const,
        claimingActor: group,
        recordsClaimed: null,
        recordsConfirmed: null,
        dataClasses: inferDataClasses(summary),
        denial: false,
      },
    ];
  });
  const valid = validateItems(items, "ransomware_live_pro");
  return { items: valid.filter((i) => newerThan(i.publishedAt, cursor)), cursor: maxIso(valid.map((i) => i.publishedAt), cursor) };
}

export const ransomwareLiveCollector: Collector = {
  name: "ransomware_live_pro",
  label: "Ransomware.live PRO",
  sourceKind: "leak_site_aggregator",
  cadenceMinutes: 30,
  core: false,
  skipReason: (env) => (env.RANSOMWARE_LIVE_API_KEY?.trim() ? null : "RANSOMWARE_LIVE_API_KEY is not set"),
  async run(ctx) {
    const key = ctx.env.RANSOMWARE_LIVE_API_KEY?.trim() ?? "";
    const year = ctx.now.getUTCFullYear();
    const month = String(ctx.now.getUTCMonth() + 1).padStart(2, "0");
    const res = await httpGet(`${RANSOMWARE_LIVE_BASE}/victims?year=${year}&month=${month}`, {
      headers: { "X-API-KEY": key },
      fetchImpl: ctx.fetchImpl,
      signal: ctx.signal,
    });
    const { items, cursor } = mapRansomwareLive(res.body, ctx.cursor, ctx.now);
    return { items, cursor, etag: null, httpStatus: res.status, notModified: false };
  },
};
