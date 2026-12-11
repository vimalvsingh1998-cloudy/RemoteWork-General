import { randomUUID } from "node:crypto";
import { and, eq, gte, lte } from "drizzle-orm";
import type { DB } from "@/db";
import { incidents, sourceObservations } from "@/db/schema";
import {
  emptyClaimedFacts,
  emptyVerifiedFacts,
  type ClaimedFacts,
  type JurisdictionTag,
  type NormalizedItem,
  type VerifiedFacts,
} from "@/lib/schemas/incident";
import { canonicalKey, findMatch, normalizeDomain, promoteTier, tierRank } from "./deduplicator";
import { findVendorInText, matchFootprint, type FootprintIndex } from "./footprint-resolver";
import { scoreStageA, type RelevanceResult } from "./relevance-engine";
import { applyStageB, classifyFootprint, type ClassifyOptions } from "./stage-b";

const WINDOW_MS = 14 * 86_400_000;
const SOURCE_LABEL: Record<NormalizedItem["sourceName"], string> = {
  asd_acsc_rss: "ASD / ACSC",
  uk_ncsc_rss: "UK NCSC",
  cisa_kev_json: "CISA KEV",
  ransomware_live_pro: "Ransomware.live",
  ransomlook_api: "RansomLook",
  hibp_breaches: "Have I Been Pwned",
  uk_ico_enforcement: "UK ICO",
  au_oaic_media: "OAIC",
  itnews_au_rss: "iTnews",
  bleepingcomputer_rss: "BleepingComputer",
  globalhackmap_snapshot: "Global Hack Map",
};

export interface IngestCounts {
  fetched: number;
  inserted: number;
  merged: number;
  duplicates: number;
}

/** Leak-site assertions go only to claimedFacts; official/credible facts only to verifiedFacts (plan §4.2). */
export function splitFacts(item: NormalizedItem): { verified: VerifiedFacts; claimed: ClaimedFacts } {
  const verified = emptyVerifiedFacts();
  const claimed = emptyClaimedFacts();
  if (item.tierHint === "UNVERIFIED_CLAIM") {
    claimed.claimingActor = item.claimingActor;
    claimed.recordsClaimed = item.recordsClaimed;
    claimed.dataClassesClaimed = item.dataClasses;
    claimed.claimSource = SOURCE_LABEL[item.sourceName];
    claimed.claimedAt = item.publishedAt;
  } else if (item.tierHint !== "DISPUTED") {
    verified.recordsAffected = item.recordsConfirmed;
    verified.dataClasses = item.dataClasses;
    verified.statement = item.summary ? item.summary.slice(0, 600) : null;
    verified.disclosedAt = item.publishedAt;
    verified.sourceUrls = item.url ? [item.url] : [];
    // A credible source may still report what the actor claims; that stays a claim.
    if (item.claimingActor || item.recordsClaimed !== null) {
      claimed.claimingActor = item.claimingActor;
      claimed.recordsClaimed = item.recordsClaimed;
      claimed.claimSource = SOURCE_LABEL[item.sourceName];
      claimed.claimedAt = item.publishedAt;
    }
  }
  return { verified, claimed };
}

function mergeVerified(cur: VerifiedFacts, inc: VerifiedFacts, incomingOfficial: boolean): VerifiedFacts {
  return {
    recordsAffected: incomingOfficial && inc.recordsAffected !== null ? inc.recordsAffected : cur.recordsAffected ?? inc.recordsAffected,
    dataClasses: [...new Set([...cur.dataClasses, ...inc.dataClasses])],
    statement: cur.statement ?? inc.statement,
    disclosedAt: cur.disclosedAt ?? inc.disclosedAt,
    sourceUrls: [...new Set([...cur.sourceUrls, ...inc.sourceUrls])].slice(0, 12),
  };
}

function mergeClaimed(cur: ClaimedFacts, inc: ClaimedFacts): ClaimedFacts {
  return {
    claimingActor: cur.claimingActor ?? inc.claimingActor,
    recordsClaimed: cur.recordsClaimed ?? inc.recordsClaimed,
    dataClassesClaimed: [...new Set([...cur.dataClassesClaimed, ...inc.dataClassesClaimed])],
    extortionDeadline: cur.extortionDeadline ?? inc.extortionDeadline,
    claimSource: cur.claimSource ?? inc.claimSource,
    claimedAt: cur.claimedAt ?? inc.claimedAt,
  };
}

function mergeRelevance(cur: { score: number; tags: JurisdictionTag[]; reasons: string[]; included: boolean }, inc: RelevanceResult) {
  const included = cur.included || inc.included;
  const tags = included
    ? [...new Set([...cur.tags, ...inc.tags])].filter((t) => t !== "NOISE_EXCLUDED")
    : (["NOISE_EXCLUDED"] as JurisdictionTag[]);
  return { score: Math.max(cur.score, inc.score), tags, reasons: [...new Set([...cur.reasons, ...inc.reasons])].slice(0, 8), included };
}

/** Fill a missing victim from the registry when a headline names a known vendor. */
export function enrichVictim(item: NormalizedItem, index: FootprintIndex): NormalizedItem {
  if (item.victimName || item.sourceKind === "vuln_catalog") return item;
  const vendor = findVendorInText(index, item.title);
  return vendor ? { ...item, victimName: vendor.name, victimDomain: item.victimDomain ?? vendor.domain } : item;
}

/** Enrichment, footprint lookup and Stage A scoring for one item; shared by ingestion and the golden tests. */
export function assessItem(raw: NormalizedItem, index: FootprintIndex) {
  const item = enrichVictim(raw, index);
  const footprint = matchFootprint(index, item.victimDomain, item.victimName);
  const normalizedDomain = normalizeDomain(item.victimDomain ?? footprint?.domain ?? null);
  return { item, footprint, normalizedDomain, relevance: scoreStageA(item, footprint) };
}

export interface IngestOptions {
  /** Run Stage B for ambiguous items. Defaults to true; a no-key setup returns null and Stage A stands. */
  stageB?: boolean;
  /** Injectable LLM and env for Stage B (tests). */
  stageBOptions?: Omit<ClassifyOptions, "now">;
}

export async function ingestItems(
  db: DB,
  rawItems: NormalizedItem[],
  index: FootprintIndex,
  now = new Date(),
  options: IngestOptions = {},
): Promise<IngestCounts> {
  const counts: IngestCounts = { fetched: rawItems.length, inserted: 0, merged: 0, duplicates: 0 };
  const nowIso = now.toISOString();
  const stageB = options.stageB ?? true;
  for (const raw of rawItems) {
    const assessed = assessItem(raw, index);
    const { item, footprint, normalizedDomain } = assessed;
    let relevance = assessed.relevance;
    const seen = await db
      .select({ id: sourceObservations.id })
      .from(sourceObservations)
      .where(and(eq(sourceObservations.sourceName, item.sourceName), eq(sourceObservations.externalId, item.externalId)))
      .limit(1);
    if (seen.length) {
      counts.duplicates += 1;
      continue;
    }
    if (stageB && relevance.needsStageB && normalizedDomain) {
      const llmFootprint = await classifyFootprint(
        db,
        { domain: normalizedDomain, name: item.victimName, context: `${item.title}\n${item.summary}`, country: item.country },
        { ...options.stageBOptions, now },
      );
      relevance = applyStageB(relevance, llmFootprint);
    }
    const facts = splitFacts(item);
    const tier = item.denial ? "DISPUTED" : item.tierHint;
    const credible = tier === "CONFIRMED_OFFICIAL" || tier === "CREDIBLE_INTEL";

    const t = new Date(item.publishedAt).getTime();
    const candidates = await db
      .select({
        id: incidents.id,
        normalizedDomain: incidents.normalizedDomain,
        victimName: incidents.victimName,
        sector: incidents.sector,
        cves: incidents.cves,
        incidentType: incidents.incidentType,
        firstSeenAt: incidents.firstSeenAt,
      })
      .from(incidents)
      .where(and(gte(incidents.firstSeenAt, new Date(t - WINDOW_MS).toISOString()), lte(incidents.firstSeenAt, new Date(t + WINDOW_MS).toISOString())))
      .limit(5000);
    const probe = { normalizedDomain, victimName: item.victimName, sector: item.sector, cves: item.cves, incidentType: item.incidentType, publishedAt: item.publishedAt };
    const match = findMatch(probe, candidates);

    let incidentId: string;
    if (match) {
      incidentId = match.id;
      const [cur] = await db.select().from(incidents).where(eq(incidents.id, match.id)).limit(1);
      if (!cur) continue;
      const nextTier = promoteTier(cur.verificationTier, item.tierHint, item.denial);
      const upgraded = tierRank(item.tierHint) > tierRank(cur.verificationTier) && !item.denial;
      const rel = mergeRelevance(
        { score: cur.relevanceScore, tags: cur.jurisdictionTags, reasons: cur.relevanceReasons, included: cur.included },
        relevance,
      );
      const awareCandidates = [cur.awareAt, credible ? item.publishedAt : null].filter((v): v is string => !!v).sort();
      await db
        .update(incidents)
        .set({
          title: upgraded ? item.title : cur.title,
          summary: upgraded && item.summary ? item.summary : cur.summary,
          victimName: cur.victimName ?? item.victimName,
          normalizedDomain: cur.normalizedDomain ?? normalizedDomain,
          country: cur.country ?? item.country,
          sector: cur.sector ?? item.sector,
          incidentType: cur.incidentType === "other" ? item.incidentType : cur.incidentType,
          verificationTier: nextTier,
          jurisdictionTags: rel.tags,
          relevanceScore: rel.score,
          relevanceReasons: rel.reasons,
          included: rel.included,
          cves: [...new Set([...cur.cves, ...item.cves])],
          awareAt: awareCandidates[0] ?? null,
          lastUpdatedAt: nowIso,
          verifiedFacts: credible ? mergeVerified(cur.verifiedFacts, facts.verified, tier === "CONFIRMED_OFFICIAL") : cur.verifiedFacts,
          claimedFacts: mergeClaimed(cur.claimedFacts, facts.claimed),
        })
        .where(eq(incidents.id, match.id));
      counts.merged += 1;
    } else {
      incidentId = randomUUID();
      const key = canonicalKey({ ...probe, sourceName: item.sourceName, externalId: item.externalId });
      const inserted = await db
        .insert(incidents)
        .values({
          id: incidentId,
          canonicalKey: key,
          title: item.title,
          victimName: item.victimName,
          normalizedDomain,
          country: item.country,
          sector: item.sector ?? footprint?.sectors[0] ?? null,
          incidentType: item.incidentType,
          verificationTier: tier,
          jurisdictionTags: relevance.tags,
          relevanceScore: relevance.score,
          relevanceReasons: relevance.reasons,
          included: relevance.included,
          summary: item.summary,
          cves: item.cves,
          firstSeenAt: item.publishedAt,
          awareAt: credible ? item.publishedAt : null,
          lastUpdatedAt: nowIso,
          verifiedFacts: facts.verified,
          claimedFacts: facts.claimed,
        })
        .onConflictDoNothing({ target: incidents.canonicalKey })
        .returning({ id: incidents.id });
      if (!inserted.length) {
        const [existing] = await db.select({ id: incidents.id }).from(incidents).where(eq(incidents.canonicalKey, key)).limit(1);
        if (!existing) continue;
        incidentId = existing.id;
        counts.merged += 1;
      } else {
        counts.inserted += 1;
      }
    }
    await db
      .insert(sourceObservations)
      .values({
        id: randomUUID(),
        incidentId,
        sourceName: item.sourceName,
        sourceKind: item.sourceKind,
        externalId: item.externalId,
        url: item.url,
        title: item.title,
        summary: item.summary,
        publishedAt: item.publishedAt,
        observedAt: nowIso,
        tier: item.denial ? "DISPUTED" : item.tierHint,
        dataClasses: item.dataClasses,
      })
      .onConflictDoNothing();
  }
  return counts;
}
