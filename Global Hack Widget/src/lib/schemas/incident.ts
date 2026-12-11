import { z } from "zod";

/** 3-tier verification taxonomy (plan §1.2 G4) plus DISPUTED for denials (plan §4.2). */
export const VerificationTierSchema = z.enum([
  "CONFIRMED_OFFICIAL",
  "CREDIBLE_INTEL",
  "UNVERIFIED_CLAIM",
  "DISPUTED",
]);
export type VerificationTier = z.infer<typeof VerificationTierSchema>;

/** Rank used for monotonic promotion. DISPUTED sits outside the ladder. */
export const TIER_RANK: Record<Exclude<VerificationTier, "DISPUTED">, number> = {
  UNVERIFIED_CLAIM: 0,
  CREDIBLE_INTEL: 1,
  CONFIRMED_OFFICIAL: 2,
};

export const JurisdictionTagSchema = z.enum([
  "AU_DOMESTIC",
  "UK_DOMESTIC",
  "US_GLOBAL_AU_IMPACT",
  "US_GLOBAL_UK_IMPACT",
  "NOISE_EXCLUDED",
]);
export type JurisdictionTag = z.infer<typeof JurisdictionTagSchema>;

export const IncidentTypeSchema = z.enum([
  "ransomware",
  "data_breach",
  "vulnerability",
  "advisory",
  "enforcement",
  "outage",
  "other",
]);
export type IncidentType = z.infer<typeof IncidentTypeSchema>;

export const DataClassSchema = z.enum([
  "credentials",
  "pii_gov_id",
  "financial_payment",
  "health_medical",
  "source_code_keys",
]);
export type DataClass = z.infer<typeof DataClassSchema>;

export const CollectorNameSchema = z.enum([
  "asd_acsc_rss",
  "uk_ncsc_rss",
  "cisa_kev_json",
  "ransomware_live_pro",
  "ransomlook_api",
  "hibp_breaches",
  "uk_ico_enforcement",
  "au_oaic_media",
  "itnews_au_rss",
  "bleepingcomputer_rss",
  "globalhackmap_snapshot",
]);
export type CollectorName = z.infer<typeof CollectorNameSchema>;

export const SourceKindSchema = z.enum([
  "official_regulator",
  "official_cert",
  "press",
  "breach_catalog",
  "vuln_catalog",
  "leak_site_aggregator",
  "aggregator",
]);
export type SourceKind = z.infer<typeof SourceKindSchema>;

const isoDate = z.string().datetime({ offset: true });
const countryCode = z.string().regex(/^[A-Z]{2}$/);
const cveId = z.string().regex(/^CVE-\d{4}-\d{4,}$/);

/** Facts from official or credible sources only. Never filled from a leak-site claim. */
export const VerifiedFactsSchema = z.object({
  recordsAffected: z.number().int().nonnegative().nullable(),
  dataClasses: z.array(DataClassSchema),
  statement: z.string().max(1000).nullable(),
  disclosedAt: isoDate.nullable(),
  sourceUrls: z.array(z.string().url()),
});
export type VerifiedFacts = z.infer<typeof VerifiedFactsSchema>;

/** Threat-actor assertions. Shown only with attribution and quarantined in briefs. */
export const ClaimedFactsSchema = z.object({
  claimingActor: z.string().max(120).nullable(),
  recordsClaimed: z.number().int().nonnegative().nullable(),
  dataClassesClaimed: z.array(DataClassSchema),
  extortionDeadline: isoDate.nullable(),
  claimSource: z.string().max(200).nullable(),
  claimedAt: isoDate.nullable(),
});
export type ClaimedFacts = z.infer<typeof ClaimedFactsSchema>;

export const emptyVerifiedFacts = (): VerifiedFacts => ({
  recordsAffected: null,
  dataClasses: [],
  statement: null,
  disclosedAt: null,
  sourceUrls: [],
});
export const emptyClaimedFacts = (): ClaimedFacts => ({
  claimingActor: null,
  recordsClaimed: null,
  dataClassesClaimed: [],
  extortionDeadline: null,
  claimSource: null,
  claimedAt: null,
});

/**
 * One item as a collector emits it, after sanitizing and before relevance and dedup.
 * `claimed*` fields hold leak-site assertions; `confirmed*` fields hold official or credible facts.
 */
export const NormalizedItemSchema = z.object({
  sourceName: CollectorNameSchema,
  sourceKind: SourceKindSchema,
  externalId: z.string().min(1).max(300),
  url: z.string().url().nullable(),
  title: z.string().min(1).max(400),
  summary: z.string().max(2000),
  publishedAt: isoDate,
  victimName: z.string().max(200).nullable(),
  victimDomain: z.string().max(253).nullable(),
  country: countryCode.nullable(),
  sector: z.string().max(80).nullable(),
  incidentType: IncidentTypeSchema,
  cves: z.array(cveId),
  tierHint: VerificationTierSchema,
  claimingActor: z.string().max(120).nullable(),
  recordsClaimed: z.number().int().nonnegative().nullable(),
  recordsConfirmed: z.number().int().nonnegative().nullable(),
  dataClasses: z.array(DataClassSchema),
  /** True when the source reports the organisation denied the incident. */
  denial: z.boolean(),
});
export type NormalizedItem = z.infer<typeof NormalizedItemSchema>;

export const SourceObservationSchema = z.object({
  id: z.string(),
  sourceName: CollectorNameSchema,
  sourceKind: SourceKindSchema,
  externalId: z.string(),
  url: z.string().url().nullable(),
  title: z.string(),
  summary: z.string(),
  publishedAt: isoDate,
  observedAt: isoDate,
  tier: VerificationTierSchema,
});
export type SourceObservation = z.infer<typeof SourceObservationSchema>;

export const IncidentSchema = z.object({
  id: z.string(),
  canonicalKey: z.string(),
  title: z.string(),
  victimName: z.string().nullable(),
  normalizedDomain: z.string().nullable(),
  country: countryCode.nullable(),
  sector: z.string().nullable(),
  incidentType: IncidentTypeSchema,
  verificationTier: VerificationTierSchema,
  jurisdictionTags: z.array(JurisdictionTagSchema),
  relevanceScore: z.number().min(0).max(100),
  relevanceReasons: z.array(z.string()),
  summary: z.string(),
  cves: z.array(cveId),
  firstSeenAt: isoDate,
  awareAt: isoDate.nullable(),
  lastUpdatedAt: isoDate,
  verifiedFacts: VerifiedFactsSchema,
  claimedFacts: ClaimedFactsSchema,
  observations: z.array(SourceObservationSchema),
});
export type Incident = z.infer<typeof IncidentSchema>;

export const ServiceRelationshipSchema = z.enum([
  "direct_consumer",
  "b2b_saas_vendor",
  "supply_chain_infra",
  "none",
]);
export type ServiceRelationship = z.infer<typeof ServiceRelationshipSchema>;

export const EntityFootprintSchema = z.object({
  domain: z.string().min(3),
  name: z.string().min(1),
  aliases: z.array(z.string()),
  hqCountry: countryCode,
  operatesInAU: z.boolean(),
  operatesInUK: z.boolean(),
  serviceRelationship: ServiceRelationshipSchema,
  sectors: z.array(z.string()),
  nexus: z.object({
    auCustomers: z.boolean(),
    ukCustomers: z.boolean(),
    localEntity: z.boolean(),
    cloudRegion: z.boolean(),
    listedExposure: z.boolean(),
  }),
  origin: z.enum(["seed", "llm"]),
  confidence: z.number().min(0).max(1),
  evidence: z.array(z.string()),
  cachedAt: isoDate,
});
export type EntityFootprint = z.infer<typeof EntityFootprintSchema>;

/** The only way to build a title for display. Enforces the defamation-safe prefix (plan §4.2). */
export function displayTitle(incident: Pick<Incident, "title" | "verificationTier">): string {
  const prefix = "Unverified Claim: ";
  if (incident.verificationTier === "UNVERIFIED_CLAIM" && !incident.title.startsWith(prefix)) {
    return `${prefix}${incident.title}`;
  }
  return incident.title;
}

export const UNVERIFIED_DISCLAIMER =
  "This entry reflects an unverified assertion by a threat actor and has not been confirmed by the named organisation or a regulator.";

export const LEGAL_DISCLAIMER = "Operational tracking aid only — not legal advice.";
