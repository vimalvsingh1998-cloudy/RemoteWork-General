import { and, desc, eq, gte, inArray, like, lt, or, sql, type SQL } from "drizzle-orm";
import type { DB } from "@/db";
import { collectorState, incidents, ingestionRuns, sourceObservations } from "@/db/schema";
import type { Incident, IncidentType, SourceObservation, VerificationTier } from "@/lib/schemas/incident";

export type JurisdictionFilter = "ALL" | "AU" | "UK" | "US_CROSS_BORDER";

export interface IncidentQuery {
  jurisdiction?: JurisdictionFilter;
  tier?: VerificationTier;
  type?: IncidentType;
  q?: string;
  days?: 1 | 7 | 30 | 90;
  cursor?: string | null;
  limit?: number;
  ids?: string[];
}

type IncidentRow = typeof incidents.$inferSelect;
type ObservationRow = typeof sourceObservations.$inferSelect;

export function rowToIncident(row: IncidentRow, observations: ObservationRow[]): Incident {
  return {
    id: row.id,
    canonicalKey: row.canonicalKey,
    title: row.title,
    victimName: row.victimName,
    normalizedDomain: row.normalizedDomain,
    country: row.country,
    sector: row.sector,
    incidentType: row.incidentType,
    verificationTier: row.verificationTier,
    jurisdictionTags: row.jurisdictionTags,
    relevanceScore: row.relevanceScore,
    relevanceReasons: row.relevanceReasons,
    summary: row.summary,
    cves: row.cves,
    firstSeenAt: row.firstSeenAt,
    awareAt: row.awareAt,
    lastUpdatedAt: row.lastUpdatedAt,
    verifiedFacts: row.verifiedFacts,
    claimedFacts: row.claimedFacts,
    observations: observations
      .map(
        (o): SourceObservation => ({
          id: o.id,
          sourceName: o.sourceName,
          sourceKind: o.sourceKind,
          externalId: o.externalId,
          url: o.url,
          title: o.title,
          summary: o.summary,
          publishedAt: o.publishedAt,
          observedAt: o.observedAt,
          tier: o.tier,
        }),
      )
      .sort((a, b) => a.publishedAt.localeCompare(b.publishedAt)),
  };
}

const tagLike = (tag: string) => like(incidents.jurisdictionTags, `%"${tag}"%`);

export function encodeCursor(row: { lastUpdatedAt: string; id: string }): string {
  return Buffer.from(`${row.lastUpdatedAt}|${row.id}`).toString("base64url");
}
export function decodeCursor(cursor: string): { lastUpdatedAt: string; id: string } | null {
  const [lastUpdatedAt, id] = Buffer.from(cursor, "base64url").toString("utf8").split("|");
  return lastUpdatedAt && id && !Number.isNaN(Date.parse(lastUpdatedAt)) ? { lastUpdatedAt, id } : null;
}

async function withObservations(db: DB, rows: IncidentRow[]): Promise<Incident[]> {
  if (!rows.length) return [];
  const obs = await db.select().from(sourceObservations).where(inArray(sourceObservations.incidentId, rows.map((r) => r.id)));
  const byIncident = new Map<string, ObservationRow[]>();
  for (const o of obs) byIncident.set(o.incidentId, [...(byIncident.get(o.incidentId) ?? []), o]);
  return rows.map((r) => rowToIncident(r, byIncident.get(r.id) ?? []));
}

export async function listIncidents(db: DB, query: IncidentQuery, now = new Date()) {
  const limit = Math.min(Math.max(query.limit ?? 25, 1), 50);
  const where: SQL[] = [eq(incidents.included, true)];
  if (query.jurisdiction === "AU") where.push(or(tagLike("AU_DOMESTIC"), tagLike("US_GLOBAL_AU_IMPACT")) as SQL);
  if (query.jurisdiction === "UK") where.push(or(tagLike("UK_DOMESTIC"), tagLike("US_GLOBAL_UK_IMPACT")) as SQL);
  if (query.jurisdiction === "US_CROSS_BORDER") where.push(or(tagLike("US_GLOBAL_AU_IMPACT"), tagLike("US_GLOBAL_UK_IMPACT")) as SQL);
  if (query.tier) where.push(eq(incidents.verificationTier, query.tier));
  if (query.type) where.push(eq(incidents.incidentType, query.type));
  if (query.days) where.push(gte(incidents.lastUpdatedAt, new Date(now.getTime() - query.days * 86_400_000).toISOString()));
  if (query.ids?.length) where.push(inArray(incidents.id, query.ids));
  if (query.q?.trim()) {
    const term = `%${query.q.trim().slice(0, 100).replace(/[%_]/g, "")}%`;
    where.push(or(like(incidents.title, term), like(incidents.victimName, term), like(incidents.summary, term), like(incidents.cves, term)) as SQL);
  }
  const filterWhere = and(...where);
  const page: SQL[] = [...where];
  const cur = query.cursor ? decodeCursor(query.cursor) : null;
  if (cur) {
    page.push(or(lt(incidents.lastUpdatedAt, cur.lastUpdatedAt), and(eq(incidents.lastUpdatedAt, cur.lastUpdatedAt), lt(incidents.id, cur.id))) as SQL);
  }
  const rows = await db
    .select()
    .from(incidents)
    .where(and(...page))
    .orderBy(desc(incidents.lastUpdatedAt), desc(incidents.id))
    .limit(limit + 1);
  const [countRow] = await db.select({ n: sql<number>`count(*)` }).from(incidents).where(filterWhere);
  const hasMore = rows.length > limit;
  const pageRows = rows.slice(0, limit);
  const last = pageRows[pageRows.length - 1];
  return {
    items: await withObservations(db, pageRows),
    nextCursor: hasMore && last ? encodeCursor(last) : null,
    totalCount: Number(countRow?.n ?? 0),
    lastIngestedAt: await lastIngestedAt(db),
  };
}

export async function getIncident(db: DB, id: string): Promise<Incident | null> {
  const rows = await db.select().from(incidents).where(eq(incidents.id, id)).limit(1);
  const [incident] = await withObservations(db, rows);
  return incident ?? null;
}

export async function lastIngestedAt(db: DB): Promise<string | null> {
  const [row] = await db
    .select({ at: sql<string | null>`max(${collectorState.lastSuccessAt})` })
    .from(collectorState);
  return row?.at ?? null;
}

export async function recentRuns(db: DB, limit = 50) {
  return db.select().from(ingestionRuns).orderBy(desc(ingestionRuns.startedAt)).limit(limit);
}
