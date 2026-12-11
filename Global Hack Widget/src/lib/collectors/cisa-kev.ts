import { z } from "zod";
import { sanitizeText } from "@/lib/security/pii-sanitizer";
import { CollectorError, DAY_MS, httpGet, maxIso, parseJson, validateItems, type Collector, type CollectorContext } from "./types";

export const CISA_KEV_URL = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json";
/**
 * Fallback mirror for github.com/cisagov/kev-data (research_notes §2.1).
 * [UNVERIFIED] The raw-file path inside the repo is inferred from the repo layout, not stated in the notes.
 */
export const CISA_KEV_MIRROR = "https://raw.githubusercontent.com/cisagov/kev-data/main/known_exploited_vulnerabilities.json";

const KevSchema = z.object({
  catalogVersion: z.string().optional(),
  dateReleased: z.string().optional(),
  vulnerabilities: z.array(
    z
      .object({
        cveID: z.string(),
        vendorProject: z.string(),
        product: z.string(),
        vulnerabilityName: z.string(),
        dateAdded: z.string(),
        shortDescription: z.string().default(""),
        requiredAction: z.string().default(""),
        knownRansomwareCampaignUse: z.string().optional(),
      })
      .passthrough(),
  ),
});
export type KevDocument = z.infer<typeof KevSchema>;

/** First run only looks back 30 days so a fresh install does not import the whole catalogue. */
const FIRST_RUN_LOOKBACK_DAYS = 30;

export function mapKev(doc: KevDocument, cursor: string | null, now: Date) {
  const floor = cursor ?? new Date(now.getTime() - FIRST_RUN_LOOKBACK_DAYS * DAY_MS).toISOString();
  const rows = doc.vulnerabilities.filter((v) => new Date(v.dateAdded).toISOString() > floor);
  const items = rows.map((v) => ({
    sourceName: "cisa_kev_json" as const,
    sourceKind: "vuln_catalog" as const,
    externalId: v.cveID,
    url: `https://nvd.nist.gov/vuln/detail/${v.cveID}`,
    title: sanitizeText(`${v.cveID}: ${v.vendorProject} ${v.product} — ${v.vulnerabilityName}`, 400),
    summary: sanitizeText(`${v.shortDescription} Required action: ${v.requiredAction}`, 1200),
    publishedAt: new Date(v.dateAdded).toISOString(),
    victimName: v.vendorProject,
    victimDomain: null,
    country: null,
    sector: "technology",
    incidentType: "vulnerability" as const,
    cves: /^CVE-\d{4}-\d{4,}$/.test(v.cveID) ? [v.cveID] : [],
    tierHint: "CONFIRMED_OFFICIAL" as const,
    claimingActor: null,
    recordsClaimed: null,
    recordsConfirmed: null,
    dataClasses: [],
    denial: false,
  }));
  return { items: validateItems(items, "cisa_kev_json"), cursor: maxIso(items.map((i) => i.publishedAt), cursor) };
}

async function fetchKev(ctx: CollectorContext) {
  try {
    return await httpGet(CISA_KEV_URL, { etag: ctx.etag, fetchImpl: ctx.fetchImpl, signal: ctx.signal, timeoutMs: 20_000 });
  } catch (err) {
    // Dual-origin fallback on 5xx / timeout / network (plan §4.1).
    if (err instanceof CollectorError && (err.code === "TIMEOUT" || err.code === "NETWORK" || (err.httpStatus ?? 0) >= 500)) {
      return httpGet(CISA_KEV_MIRROR, { fetchImpl: ctx.fetchImpl, signal: ctx.signal, timeoutMs: 20_000 });
    }
    throw err;
  }
}

export const cisaKevCollector: Collector = {
  name: "cisa_kev_json",
  label: "CISA KEV",
  sourceKind: "vuln_catalog",
  cadenceMinutes: 120,
  core: true,
  async run(ctx) {
    const res = await fetchKev(ctx);
    if (res.notModified) return { items: [], cursor: ctx.cursor, etag: res.etag, httpStatus: 304, notModified: true };
    const doc = parseJson(res.body, KevSchema, "cisa_kev_json");
    const { items, cursor } = mapKev(doc, ctx.cursor, ctx.now);
    return { items, cursor, etag: res.etag, httpStatus: res.status, notModified: false };
  },
};
