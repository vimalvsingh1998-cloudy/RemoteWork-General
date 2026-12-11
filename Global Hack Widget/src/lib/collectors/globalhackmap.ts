import { z } from "zod";
import type { VerificationTier } from "@/lib/schemas/incident";
import { sanitizeText, sanitizeUrl } from "@/lib/security/pii-sanitizer";
import { domainFromUrl, extractCves, httpGet, inferDataClasses, inferIncidentType, maxIso, newerThan, parseJson, toIso, validateItems, type Collector } from "./types";

/** Global Hack Map snapshot (research_notes §1). Secondary enrichment only, never a single point of failure. */
export const GLOBALHACKMAP_SNAPSHOT = "https://globalhackmap.vercel.app/api/snapshot";

const num = z.union([z.number(), z.string(), z.null()]).optional();
const IncidentRow = z
  .object({
    id: z.union([z.string(), z.number()]),
    victim: z.string().nullish(),
    domain: z.string().nullish(),
    sector: z.string().nullish(),
    type: z.string().nullish(),
    status: z.string().nullish(),
    title: z.string().nullish(),
    summary: z.string().nullish(),
    actor: z.string().nullish(),
    cves: z.array(z.string()).nullish(),
    country: z.string().nullish(),
    date: z.string().nullish(),
    updated: z.string().nullish(),
    sources: z.array(z.union([z.string(), z.object({ url: z.string().optional() }).passthrough()])).nullish(),
    records: num,
    recordsClaimed: num,
  })
  .passthrough();
/** [UNVERIFIED] Top-level shape: the notes list the row fields and `generatedAt`, not the wrapper key. */
const SnapshotSchema = z.union([
  z.object({ generatedAt: z.string().optional(), incidents: z.array(IncidentRow) }).passthrough(),
  z.object({ generatedAt: z.string().optional(), items: z.array(IncidentRow) }).passthrough(),
  z.array(IncidentRow),
]);

export function mapGhmStatus(status: string | null | undefined): VerificationTier {
  switch ((status ?? "").toLowerCase()) {
    case "confirmed":
      return "CONFIRMED_OFFICIAL";
    case "reported":
    case "precautionary":
      return "CREDIBLE_INTEL";
    case "disputed":
      return "DISPUTED";
    default:
      return "UNVERIFIED_CLAIM";
  }
}

const toCount = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v.replace(/[^\d]/g, "")) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
};

export function mapGlobalHackMap(body: string, cursor: string | null, now: Date) {
  const parsed = parseJson(body, SnapshotSchema, "globalhackmap_snapshot");
  type Row = z.output<typeof IncidentRow>;
  const wrapped = parsed as { incidents?: Row[]; items?: Row[] };
  const rows: Row[] = Array.isArray(parsed) ? parsed : (wrapped.incidents ?? wrapped.items ?? []);
  const items = rows.map((r) => {
    const tier = mapGhmStatus(r.status);
    const title = sanitizeText(r.title ?? r.victim ?? "Untitled incident", 400);
    const summary = sanitizeText(r.summary, 1200);
    const firstSource = r.sources?.map((s) => (typeof s === "string" ? s : s.url ?? "")).find(Boolean) ?? null;
    const country = r.country && /^[A-Za-z]{2}$/.test(r.country) ? r.country.toUpperCase() : null;
    const text = `${title} ${summary} ${r.type ?? ""}`;
    return {
      sourceName: "globalhackmap_snapshot" as const,
      sourceKind: "aggregator" as const,
      externalId: String(r.id),
      url: sanitizeUrl(firstSource),
      title,
      summary,
      publishedAt: toIso(r.updated ?? r.date, now),
      victimName: r.victim ? sanitizeText(r.victim, 200) : null,
      victimDomain: domainFromUrl(r.domain ?? null),
      country: country === "UK" ? "GB" : country,
      sector: r.sector ? sanitizeText(r.sector, 80).toLowerCase() : null,
      incidentType: inferIncidentType(text, "other"),
      cves: extractCves((r.cves ?? []).join(" ")),
      tierHint: tier,
      claimingActor: r.actor ? sanitizeText(r.actor, 120) : null,
      recordsClaimed: toCount(r.recordsClaimed),
      recordsConfirmed: tier === "CONFIRMED_OFFICIAL" ? toCount(r.records) : null,
      dataClasses: inferDataClasses(text),
      denial: tier === "DISPUTED",
    };
  });
  const valid = validateItems(items, "globalhackmap_snapshot");
  return { items: valid.filter((i) => newerThan(i.publishedAt, cursor)), cursor: maxIso(valid.map((i) => i.publishedAt), cursor) };
}

export const globalHackMapCollector: Collector = {
  name: "globalhackmap_snapshot",
  label: "Global Hack Map",
  sourceKind: "aggregator",
  cadenceMinutes: 15,
  core: false,
  async run(ctx) {
    const res = await httpGet(GLOBALHACKMAP_SNAPSHOT, { etag: ctx.etag, fetchImpl: ctx.fetchImpl, signal: ctx.signal });
    if (res.notModified) return { items: [], cursor: ctx.cursor, etag: res.etag, httpStatus: 304, notModified: true };
    const { items, cursor } = mapGlobalHackMap(res.body, ctx.cursor, ctx.now);
    return { items, cursor, etag: res.etag, httpStatus: res.status, notModified: false };
  },
};
