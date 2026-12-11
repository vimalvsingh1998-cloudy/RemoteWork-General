import { z } from "zod";
import { sanitizeText } from "@/lib/security/pii-sanitizer";
import { domainFromUrl, httpGet, maxIso, newerThan, parseJson, toIso, validateItems, type Collector } from "./types";

/** RansomLook public read API, CC BY 4.0 (research_notes §2.1). Rate limit [UNVERIFIED]: polled every 30 min. */
export const RANSOMLOOK_POSTS = "https://www.ransomlook.io/api/posts?days=7";

/** [UNVERIFIED] Field names beyond the documented path; unknown fields are ignored. */
const PostSchema = z
  .object({
    post_title: z.string(),
    group_name: z.string().optional(),
    discovered: z.string().optional(),
    description: z.string().optional(),
    website: z.string().optional(),
  })
  .passthrough();

export function mapRansomLook(body: string, cursor: string | null, now: Date) {
  const posts = parseJson(body, z.array(PostSchema), "ransomlook_api");
  const items = posts.flatMap((p) => {
    const victim = sanitizeText(p.post_title, 200);
    if (!victim) return [];
    const group = sanitizeText(p.group_name, 120) || null;
    const publishedAt = toIso(p.discovered, now);
    // Leak-site descriptions often embed sample data; keep only a neutral attributed sentence.
    return [
      {
        sourceName: "ransomlook_api" as const,
        sourceKind: "leak_site_aggregator" as const,
        externalId: `${group}:${victim}:${publishedAt}`.slice(0, 300),
        url: null,
        title: `${victim} listed on ${group ?? "a ransomware"} leak site`,
        summary: `${group ?? "A ransomware group"} claims to have attacked ${victim}.`,
        publishedAt,
        victimName: victim,
        victimDomain: domainFromUrl(p.website ?? (/\.[a-z]{2,}$/i.test(victim) ? victim : null)),
        country: null,
        sector: null,
        incidentType: "ransomware" as const,
        cves: [],
        tierHint: "UNVERIFIED_CLAIM" as const,
        claimingActor: group,
        recordsClaimed: null,
        recordsConfirmed: null,
        dataClasses: [],
        denial: false,
      },
    ];
  });
  const valid = validateItems(items, "ransomlook_api");
  return { items: valid.filter((i) => newerThan(i.publishedAt, cursor)), cursor: maxIso(valid.map((i) => i.publishedAt), cursor) };
}

export const ransomLookCollector: Collector = {
  name: "ransomlook_api",
  label: "RansomLook",
  sourceKind: "leak_site_aggregator",
  cadenceMinutes: 30,
  core: false,
  async run(ctx) {
    const res = await httpGet(RANSOMLOOK_POSTS, { fetchImpl: ctx.fetchImpl, signal: ctx.signal });
    const { items, cursor } = mapRansomLook(res.body, ctx.cursor, ctx.now);
    return { items, cursor, etag: null, httpStatus: res.status, notModified: false };
  },
};
