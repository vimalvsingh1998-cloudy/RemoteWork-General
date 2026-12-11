import { z } from "zod";
import type { DataClass } from "@/lib/schemas/incident";
import { sanitizeText } from "@/lib/security/pii-sanitizer";
import { DAY_MS, httpGet, maxIso, parseJson, validateItems, type Collector } from "./types";

/** HIBP public breach catalogue, CC BY 4.0 (research_notes §2.1). No key needed; polled every 6 hours. */
export const HIBP_BREACHES = "https://haveibeenpwned.com/api/v3/breaches";

const BreachSchema = z
  .object({
    Name: z.string(),
    Title: z.string(),
    Domain: z.string().default(""),
    BreachDate: z.string(),
    AddedDate: z.string(),
    PwnCount: z.number().int().nonnegative(),
    Description: z.string().default(""),
    DataClasses: z.array(z.string()).default([]),
    IsVerified: z.boolean(),
    IsFabricated: z.boolean().default(false),
    IsSpamList: z.boolean().default(false),
    IsRetired: z.boolean().default(false),
  })
  .passthrough();
export type HibpBreach = z.infer<typeof BreachSchema>;

const HIBP_CLASS_MAP: Array<[RegExp, DataClass]> = [
  [/password|auth token|security questions/i, "credentials"],
  [/passport|driver'?s licen|government issued|national id|social security|tax file|medicare/i, "pii_gov_id"],
  [/credit card|bank account|payment|financial/i, "financial_payment"],
  [/health|medical|prescription/i, "health_medical"],
  [/source code|private key|api key/i, "source_code_keys"],
];

export function mapHibpClasses(classes: string[]): DataClass[] {
  const out = new Set<DataClass>();
  for (const c of classes) for (const [re, dc] of HIBP_CLASS_MAP) if (re.test(c)) out.add(dc);
  return [...out];
}

const FIRST_RUN_LOOKBACK_DAYS = 90;

export function mapHibp(breaches: HibpBreach[], cursor: string | null, now: Date) {
  const floor = cursor ?? new Date(now.getTime() - FIRST_RUN_LOOKBACK_DAYS * DAY_MS).toISOString();
  const rows = breaches.filter((b) => !b.IsFabricated && !b.IsSpamList && !b.IsRetired && new Date(b.AddedDate).toISOString() > floor);
  const items = rows.map((b) => ({
    sourceName: "hibp_breaches" as const,
    sourceKind: "breach_catalog" as const,
    externalId: b.Name,
    url: `https://haveibeenpwned.com/PwnedWebsites#${encodeURIComponent(b.Name)}`,
    title: sanitizeText(`${b.Title} data breach added to Have I Been Pwned`, 400),
    summary: sanitizeText(b.Description, 1200),
    publishedAt: new Date(b.AddedDate).toISOString(),
    victimName: b.Title,
    victimDomain: b.Domain || null,
    country: null,
    sector: null,
    incidentType: "data_breach" as const,
    cves: [],
    tierHint: b.IsVerified ? ("CREDIBLE_INTEL" as const) : ("UNVERIFIED_CLAIM" as const),
    claimingActor: null,
    recordsClaimed: b.IsVerified ? null : b.PwnCount,
    recordsConfirmed: b.IsVerified ? b.PwnCount : null,
    dataClasses: mapHibpClasses(b.DataClasses),
    denial: false,
  }));
  return { items: validateItems(items, "hibp_breaches"), cursor: maxIso(items.map((i) => i.publishedAt), cursor) };
}

export const hibpCollector: Collector = {
  name: "hibp_breaches",
  label: "Have I Been Pwned",
  sourceKind: "breach_catalog",
  cadenceMinutes: 360,
  core: false,
  async run(ctx) {
    const res = await httpGet(HIBP_BREACHES, { etag: ctx.etag, fetchImpl: ctx.fetchImpl, signal: ctx.signal });
    if (res.notModified) return { items: [], cursor: ctx.cursor, etag: res.etag, httpStatus: 304, notModified: true };
    const { items, cursor } = mapHibp(parseJson(res.body, z.array(BreachSchema), "hibp_breaches"), ctx.cursor, ctx.now);
    return { items, cursor, etag: res.etag, httpStatus: res.status, notModified: false };
  },
};
