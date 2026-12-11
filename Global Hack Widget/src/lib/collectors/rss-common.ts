import type { CollectorName, IncidentType, NormalizedItem, SourceKind, VerificationTier } from "@/lib/schemas/incident";
import { sanitizeText, sanitizeUrl } from "@/lib/security/pii-sanitizer";
import {
  extractCves,
  inferDataClasses,
  inferIncidentType,
  maxIso,
  newerThan,
  parseRss,
  toIso,
  validateItems,
  httpGet,
  type CollectorBatch,
  type CollectorContext,
} from "./types";

export interface RssFeedSpec {
  name: CollectorName;
  sourceKind: SourceKind;
  tier: VerificationTier;
  country: string | null;
  fallbackType: IncidentType;
  /** Optional headline filter for press feeds. */
  filter?: RegExp;
}

/** Fetch one or more verified RSS URLs for a collector, keep items newer than the cursor. */
export async function runRssFeeds(urls: string[], spec: RssFeedSpec, ctx: CollectorContext): Promise<CollectorBatch> {
  const mapped: NormalizedItem[] = [];
  let httpStatus: number | null = null;
  for (const url of urls) {
    const res = await httpGet(url, { fetchImpl: ctx.fetchImpl, signal: ctx.signal });
    httpStatus = res.status;
    const items = parseRss(res.body, spec.name);
    mapped.push(...mapRssItems(items, spec, ctx.now));
  }
  const fresh = mapped.filter((i) => newerThan(i.publishedAt, ctx.cursor));
  return {
    items: fresh,
    cursor: maxIso(mapped.map((i) => i.publishedAt), ctx.cursor),
    etag: null,
    httpStatus,
    notModified: false,
  };
}

export function mapRssItems(items: ReturnType<typeof parseRss>, spec: RssFeedSpec, now: Date): NormalizedItem[] {
  const out: unknown[] = [];
  for (const it of items) {
    const title = sanitizeText(it.title, 400);
    if (!title) continue;
    if (spec.filter && !spec.filter.test(title)) continue;
    const summary = sanitizeText(it.description, 1200);
    const text = `${title} ${summary}`;
    const url = sanitizeUrl(it.link);
    out.push({
      sourceName: spec.name,
      sourceKind: spec.sourceKind,
      externalId: (it.guid ?? url ?? title).slice(0, 300),
      url,
      title,
      summary,
      publishedAt: toIso(it.pubDate, now),
      victimName: null,
      victimDomain: null,
      country: spec.country,
      sector: null,
      incidentType: inferIncidentType(text, spec.fallbackType),
      cves: extractCves(title, summary),
      tierHint: spec.tier,
      claimingActor: null,
      recordsClaimed: null,
      recordsConfirmed: null,
      dataClasses: inferDataClasses(text),
      denial: /\bden(?:y|ies|ied)\b.*\b(breach|attack|claim)/i.test(text),
    });
  }
  return validateItems(out, spec.name);
}
