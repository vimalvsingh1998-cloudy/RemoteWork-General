import { index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type {
  ClaimedFacts,
  CollectorName,
  DataClass,
  IncidentType,
  JurisdictionTag,
  SourceKind,
  VerificationTier,
  VerifiedFacts,
} from "@/lib/schemas/incident";

export const incidents = sqliteTable(
  "incidents",
  {
    id: text("id").primaryKey(),
    canonicalKey: text("canonical_key").notNull(),
    title: text("title").notNull(),
    victimName: text("victim_name"),
    normalizedDomain: text("normalized_domain"),
    country: text("country"),
    sector: text("sector"),
    incidentType: text("incident_type").$type<IncidentType>().notNull(),
    verificationTier: text("verification_tier").$type<VerificationTier>().notNull(),
    jurisdictionTags: text("jurisdiction_tags", { mode: "json" }).$type<JurisdictionTag[]>().notNull(),
    relevanceScore: integer("relevance_score").notNull(),
    relevanceReasons: text("relevance_reasons", { mode: "json" }).$type<string[]>().notNull(),
    included: integer("included", { mode: "boolean" }).notNull(),
    summary: text("summary").notNull(),
    cves: text("cves", { mode: "json" }).$type<string[]>().notNull(),
    firstSeenAt: text("first_seen_at").notNull(),
    awareAt: text("aware_at"),
    lastUpdatedAt: text("last_updated_at").notNull(),
    verifiedFacts: text("verified_facts", { mode: "json" }).$type<VerifiedFacts>().notNull(),
    claimedFacts: text("claimed_facts", { mode: "json" }).$type<ClaimedFacts>().notNull(),
  },
  (t) => [
    uniqueIndex("incidents_canonical_key_idx").on(t.canonicalKey),
    index("incidents_domain_idx").on(t.normalizedDomain),
    index("incidents_first_seen_idx").on(t.firstSeenAt),
  ],
);

export const sourceObservations = sqliteTable(
  "source_observations",
  {
    id: text("id").primaryKey(),
    incidentId: text("incident_id")
      .notNull()
      .references(() => incidents.id, { onDelete: "cascade" }),
    sourceName: text("source_name").$type<CollectorName>().notNull(),
    sourceKind: text("source_kind").$type<SourceKind>().notNull(),
    externalId: text("external_id").notNull(),
    url: text("url"),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    publishedAt: text("published_at").notNull(),
    observedAt: text("observed_at").notNull(),
    tier: text("tier").$type<VerificationTier>().notNull(),
    dataClasses: text("data_classes", { mode: "json" }).$type<DataClass[]>().notNull(),
  },
  (t) => [
    uniqueIndex("observations_source_external_idx").on(t.sourceName, t.externalId),
    index("observations_incident_idx").on(t.incidentId),
  ],
);

export const entityFootprints = sqliteTable("entity_footprints", {
  domain: text("domain").primaryKey(),
  name: text("name").notNull(),
  record: text("record", { mode: "json" }).notNull(),
  origin: text("origin").$type<"seed" | "llm">().notNull(),
  confidence: real("confidence").notNull(),
  cachedAt: text("cached_at").notNull(),
  expiresAt: text("expires_at"),
});

export const genuiCache = sqliteTable(
  "genui_cache",
  {
    incidentId: text("incident_id").notNull(),
    lastUpdatedAt: text("last_updated_at").notNull(),
    lens: text("lens").notNull(),
    payload: text("payload", { mode: "json" }).notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.incidentId, t.lastUpdatedAt, t.lens] })],
);

export const ingestionRuns = sqliteTable(
  "ingestion_runs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    runId: text("run_id").notNull(),
    sourceName: text("source_name").notNull(),
    startedAt: text("started_at").notNull(),
    durationMs: integer("duration_ms").notNull(),
    httpStatus: integer("http_status"),
    status: text("status").$type<"ok" | "skipped" | "error" | "circuit_open">().notNull(),
    itemsFetched: integer("items_fetched").notNull(),
    itemsInserted: integer("items_inserted").notNull(),
    itemsMerged: integer("items_merged").notNull(),
    errorCode: text("error_code"),
    errorMessage: text("error_message"),
  },
  (t) => [index("runs_source_idx").on(t.sourceName, t.startedAt)],
);

/** Per-collector cursor and circuit-breaker state (added; needed for per-batch cursor persistence). */
export const collectorState = sqliteTable("collector_state", {
  sourceName: text("source_name").primaryKey(),
  cursor: text("cursor"),
  etag: text("etag"),
  lastSuccessAt: text("last_success_at"),
  lastAttemptAt: text("last_attempt_at"),
  consecutiveFailures: integer("consecutive_failures").notNull().default(0),
  circuitState: text("circuit_state").$type<"closed" | "open" | "half_open">().notNull().default("closed"),
  nextAttemptAt: text("next_attempt_at"),
});
