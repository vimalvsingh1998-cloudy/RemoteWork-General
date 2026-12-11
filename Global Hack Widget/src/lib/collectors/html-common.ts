import * as cheerio from "cheerio";
import type { CollectorName, IncidentType, NormalizedItem, SourceKind, VerificationTier } from "@/lib/schemas/incident";
import { sanitizeText, sanitizeUrl } from "@/lib/security/pii-sanitizer";
import { CollectorError, extractCves, inferDataClasses, inferIncidentType, toIso, validateItems } from "./types";

export interface HtmlListSpec {
  name: CollectorName;
  sourceKind: SourceKind;
  tier: VerificationTier;
  country: string;
  baseUrl: string;
  /** Only links whose path starts with this prefix (and is deeper than it) are treated as list entries. */
  pathPrefix: string;
  fallbackType: IncidentType;
}

const DATE_RE = /(?<!\d)(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})\b/i;

/**
 * Generic, defensive list-page parser. [UNVERIFIED] The exact markup of the ICO and OAIC
 * list pages was not captured in research_notes.md, so this keys off link paths, not CSS classes.
 * If no entries are found the page layout has probably changed and SCHEMA_DRIFT is raised.
 */
export function parseHtmlList(html: string, spec: HtmlListSpec, now: Date): NormalizedItem[] {
  const $ = cheerio.load(html);
  const seen = new Set<string>();
  const out: unknown[] = [];
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") ?? "";
    let abs: URL;
    try {
      abs = new URL(href, spec.baseUrl);
    } catch {
      return;
    }
    const path = abs.pathname.replace(/\/+$/, "");
    const prefix = spec.pathPrefix.replace(/\/+$/, "");
    if (!path.startsWith(`${prefix}/`) || path === prefix) return;
    if (/\/(page|category|tag)\//.test(path) || abs.search.includes("page=")) return;
    const url = sanitizeUrl(`${abs.origin}${path}/`);
    const title = sanitizeText($(el).text(), 300);
    if (!url || !title || title.length < 12 || seen.has(url)) return;
    seen.add(url);
    const container = $(el).closest("li, article, .card, div");
    const context = sanitizeText(container.text(), 800);
    const dateMatch = DATE_RE.exec(container.text());
    const summary = context.replace(title, "").trim().slice(0, 600);
    const text = `${title} ${summary}`;
    out.push({
      sourceName: spec.name,
      sourceKind: spec.sourceKind,
      externalId: path,
      url,
      title,
      summary,
      publishedAt: toIso(dateMatch?.[1] ?? null, now),
      victimName: null,
      victimDomain: null,
      country: spec.country,
      sector: null,
      incidentType: inferIncidentType(text, spec.fallbackType),
      cves: extractCves(text),
      tierHint: spec.tier,
      claimingActor: null,
      recordsClaimed: null,
      recordsConfirmed: null,
      dataClasses: inferDataClasses(text),
      denial: false,
    });
  });
  if (out.length === 0) throw new CollectorError("SCHEMA_DRIFT", `${spec.name}: no list entries found on ${spec.baseUrl}`);
  return validateItems(out, spec.name);
}
