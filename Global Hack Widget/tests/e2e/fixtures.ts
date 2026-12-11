import type { Page, Route } from "@playwright/test";
import { planGenUI } from "../../src/lib/pipeline/genui-planner";
import { LensSchema } from "../../src/lib/schemas/genui";
import {
  IncidentSchema,
  displayTitle,
  emptyClaimedFacts,
  emptyVerifiedFacts,
  type CollectorName,
  type Incident,
  type JurisdictionTag,
  type SourceKind,
  type VerificationTier,
} from "../../src/lib/schemas/incident";

/** Fixed clock for every fixture and planned view, so the rendered output never drifts. */
export const NOW = new Date("2026-12-10T09:00:00.000Z");

const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();

type ObservationSeed = {
  sourceName: CollectorName;
  sourceKind: SourceKind;
  title: string;
  hoursAgo: number;
  tier: VerificationTier;
};

type IncidentSeed = Omit<Partial<Incident>, "observations"> &
  Pick<Incident, "id" | "title" | "verificationTier" | "jurisdictionTags"> & { observations?: ObservationSeed[] };

/** Builds a schema-valid Incident; every field not given gets a neutral default. */
export function makeIncident(seed: IncidentSeed): Incident {
  const { observations = [], ...rest } = seed;
  return IncidentSchema.parse({
    canonicalKey: `e2e:${seed.id}`,
    victimName: null,
    normalizedDomain: null,
    country: null,
    sector: null,
    incidentType: "data_breach",
    relevanceScore: 50,
    relevanceReasons: [],
    summary: "",
    cves: [],
    firstSeenAt: hoursAgo(48),
    awareAt: null,
    lastUpdatedAt: hoursAgo(2),
    verifiedFacts: emptyVerifiedFacts(),
    claimedFacts: emptyClaimedFacts(),
    ...rest,
    observations: observations.map((o, i) => ({
      id: `${seed.id}-obs-${i}`,
      sourceName: o.sourceName,
      sourceKind: o.sourceKind,
      externalId: `${seed.id}-ext-${i}`,
      url: null,
      title: o.title,
      summary: "",
      publishedAt: hoursAgo(o.hoursAgo),
      observedAt: hoursAgo(o.hoursAgo),
      tier: o.tier,
    })),
  });
}

/* ------------------------------------------------------------ incidents (fictional organisations only) */

export const WATTLE_VALLEY = makeIncident({
  id: "e2e-au-wattle-valley",
  title: "Wattle Valley Health discloses patient data breach",
  victimName: "Wattle Valley Health",
  normalizedDomain: "wattlevalleyhealth.example",
  country: "AU",
  sector: "healthcare",
  incidentType: "data_breach",
  verificationTier: "CONFIRMED_OFFICIAL",
  jurisdictionTags: ["AU_DOMESTIC"],
  relevanceScore: 92,
  relevanceReasons: ["Australian healthcare provider", "OAIC notifiable data breach"],
  summary: "Regional health network confirmed unauthorised access to a patient records system.",
  firstSeenAt: hoursAgo(30),
  awareAt: hoursAgo(28),
  lastUpdatedAt: hoursAgo(1),
  verifiedFacts: {
    recordsAffected: 48_200,
    dataClasses: ["health_medical", "pii_gov_id"],
    statement: "Wattle Valley Health has notified affected patients and the OAIC.",
    disclosedAt: hoursAgo(26),
    sourceUrls: ["https://www.oaic.gov.au/"],
  },
  observations: [
    { sourceName: "itnews_au_rss", sourceKind: "press", title: "Wattle Valley Health hit by cyber incident", hoursAgo: 30, tier: "CREDIBLE_INTEL" },
    { sourceName: "au_oaic_media", sourceKind: "official_regulator", title: "Statement on Wattle Valley Health", hoursAgo: 26, tier: "CONFIRMED_OFFICIAL" },
  ],
});

export const KOOKABURRA_CLAIM = {
  actor: "Nightjar Collective",
  recordsClaimed: 1_234_567,
} as const;

/** Leak-site listing only: nothing verified, everything about the claim sits in claimedFacts. */
export const KOOKABURRA_UNVERIFIED = makeIncident({
  id: "e2e-au-kookaburra-unverified",
  title: "Kookaburra Freight Logistics listed on extortion site",
  victimName: "Kookaburra Freight Logistics",
  normalizedDomain: "kookaburrafreight.example",
  country: "AU",
  sector: "logistics",
  incidentType: "ransomware",
  verificationTier: "UNVERIFIED_CLAIM",
  jurisdictionTags: ["AU_DOMESTIC"],
  relevanceScore: 61,
  relevanceReasons: ["Australian logistics company named on a leak-site aggregator"],
  firstSeenAt: hoursAgo(10),
  lastUpdatedAt: hoursAgo(3),
  claimedFacts: {
    claimingActor: KOOKABURRA_CLAIM.actor,
    recordsClaimed: KOOKABURRA_CLAIM.recordsClaimed,
    dataClassesClaimed: ["pii_gov_id", "financial_payment"],
    extortionDeadline: new Date(NOW.getTime() + 5 * 86_400_000).toISOString(),
    claimSource: "Leak-site aggregator listing",
    claimedAt: hoursAgo(10),
  },
  observations: [
    { sourceName: "ransomware_live_pro", sourceKind: "leak_site_aggregator", title: "Kookaburra Freight Logistics", hoursAgo: 10, tier: "UNVERIFIED_CLAIM" },
  ],
});

export const THAMES_HARBOUR = makeIncident({
  id: "e2e-uk-thames-harbour",
  title: "Thames Harbour Building Society reports ransomware incident",
  victimName: "Thames Harbour Building Society",
  normalizedDomain: "thamesharbour.example",
  country: "GB",
  sector: "financial services",
  incidentType: "ransomware",
  verificationTier: "CREDIBLE_INTEL",
  jurisdictionTags: ["UK_DOMESTIC"],
  relevanceScore: 84,
  relevanceReasons: ["UK building society", "FCA-regulated firm"],
  firstSeenAt: hoursAgo(20),
  awareAt: hoursAgo(18),
  lastUpdatedAt: hoursAgo(4),
  verifiedFacts: {
    recordsAffected: null,
    dataClasses: ["financial_payment"],
    statement: "Thames Harbour Building Society is investigating a ransomware incident affecting some systems.",
    disclosedAt: hoursAgo(18),
    sourceUrls: [],
  },
  observations: [
    { sourceName: "bleepingcomputer_rss", sourceKind: "press", title: "UK building society confirms ransomware attack", hoursAgo: 18, tier: "CREDIBLE_INTEL" },
    { sourceName: "uk_ncsc_rss", sourceKind: "official_cert", title: "NCSC aware of incident at a UK building society", hoursAgo: 12, tier: "CREDIBLE_INTEL" },
  ],
});

export const PENNINE_RAIL = makeIncident({
  id: "e2e-uk-pennine-rail",
  title: "Pennine Rail Ticketing fined over customer data exposure",
  victimName: "Pennine Rail Ticketing",
  country: "GB",
  sector: "transport",
  incidentType: "enforcement",
  verificationTier: "CONFIRMED_OFFICIAL",
  jurisdictionTags: ["UK_DOMESTIC"],
  relevanceScore: 70,
  relevanceReasons: ["UK ICO enforcement action"],
  lastUpdatedAt: hoursAgo(6),
  verifiedFacts: {
    recordsAffected: 9_100,
    dataClasses: ["credentials"],
    statement: "The ICO issued a penalty notice to Pennine Rail Ticketing.",
    disclosedAt: hoursAgo(8),
    sourceUrls: ["https://ico.org.uk/"],
  },
  observations: [
    { sourceName: "uk_ico_enforcement", sourceKind: "official_regulator", title: "Penalty notice: Pennine Rail Ticketing", hoursAgo: 8, tier: "CONFIRMED_OFFICIAL" },
  ],
});

/** US vendor with Australian customers: the cross-border case. */
export const ACME_CLOUDWORKS = makeIncident({
  id: "e2e-us-acme-cloudworks",
  title: "Acme Cloudworks discloses access-token compromise affecting customers",
  victimName: "Acme Cloudworks",
  normalizedDomain: "acmecloudworks.example",
  country: "US",
  sector: "cloud software",
  incidentType: "vulnerability",
  verificationTier: "CREDIBLE_INTEL",
  jurisdictionTags: ["US_GLOBAL_AU_IMPACT"],
  relevanceScore: 77,
  relevanceReasons: ["US SaaS vendor with Australian customers", "ACSC advisory references the vendor"],
  cves: ["CVE-2026-41234"],
  lastUpdatedAt: hoursAgo(5),
  verifiedFacts: {
    recordsAffected: null,
    dataClasses: ["credentials", "source_code_keys"],
    statement: "Acme Cloudworks has revoked affected access tokens and published guidance.",
    disclosedAt: hoursAgo(9),
    sourceUrls: [],
  },
  observations: [
    { sourceName: "bleepingcomputer_rss", sourceKind: "press", title: "Acme Cloudworks warns of token theft", hoursAgo: 11, tier: "CREDIBLE_INTEL" },
    { sourceName: "asd_acsc_rss", sourceKind: "official_cert", title: "ACSC advisory on Acme Cloudworks tokens", hoursAgo: 7, tier: "CONFIRMED_OFFICIAL" },
  ],
});

/** Newest first, the order the real list endpoint returns. */
export const FIXTURE_INCIDENTS: Incident[] = [WATTLE_VALLEY, KOOKABURRA_UNVERIFIED, THAMES_HARBOUR, ACME_CLOUDWORKS, PENNINE_RAIL].sort((a, b) =>
  b.lastUpdatedAt.localeCompare(a.lastUpdatedAt),
);

export type JurisdictionParam = "ALL" | "AU" | "UK" | "US_CROSS_BORDER";

/** Mirrors the jurisdiction filter in `listIncidents` (src/lib/incident-repo.ts). */
const JURISDICTION_TAGS: Record<Exclude<JurisdictionParam, "ALL">, JurisdictionTag[]> = {
  AU: ["AU_DOMESTIC", "US_GLOBAL_AU_IMPACT"],
  UK: ["UK_DOMESTIC", "US_GLOBAL_UK_IMPACT"],
  US_CROSS_BORDER: ["US_GLOBAL_AU_IMPACT", "US_GLOBAL_UK_IMPACT"],
};

export function filterByJurisdiction(items: Incident[], jurisdiction: string | null): Incident[] {
  if (!jurisdiction || jurisdiction === "ALL") return items;
  const wanted = JURISDICTION_TAGS[jurisdiction as Exclude<JurisdictionParam, "ALL">];
  if (!wanted) return [];
  return items.filter((i) => i.jurisdictionTags.some((t) => wanted.includes(t)));
}

/** Matches the start of a rendered signal item, whose text begins with its display title. */
export function titlePattern(incident: Incident): RegExp {
  return new RegExp(`^${displayTitle(incident).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);
}

/* ------------------------------------------------------------ health */

const SOURCES: { name: CollectorName; label: string; core: boolean }[] = [
  { name: "asd_acsc_rss", label: "ASD / ACSC", core: true },
  { name: "uk_ncsc_rss", label: "UK NCSC", core: true },
  { name: "cisa_kev_json", label: "CISA KEV", core: true },
  { name: "ransomware_live_pro", label: "Ransomware.live PRO", core: false },
  { name: "ransomlook_api", label: "RansomLook", core: false },
  { name: "hibp_breaches", label: "Have I Been Pwned", core: false },
  { name: "uk_ico_enforcement", label: "UK ICO enforcement", core: false },
  { name: "au_oaic_media", label: "OAIC media centre", core: false },
  { name: "itnews_au_rss", label: "iTnews AU", core: true },
  { name: "bleepingcomputer_rss", label: "BleepingComputer", core: false },
  { name: "globalhackmap_snapshot", label: "Global Hack Map", core: false },
];

export type HealthScenario = "green" | "globalhackmap_outage";

/** Same shape as `getHealth` in src/lib/collectors/orchestrator.ts. */
export function healthPayload(scenario: HealthScenario) {
  const sources = SOURCES.map((s) => {
    const down = scenario === "globalhackmap_outage" && s.name === "globalhackmap_snapshot";
    return {
      name: s.name,
      label: s.label,
      core: s.core,
      lastSuccessAt: down ? hoursAgo(6) : new Date(NOW.getTime() - 10 * 60_000).toISOString(),
      consecutiveFailures: down ? 5 : 0,
      circuitState: down ? "open" : "closed",
      status: down ? "failing" : "fresh",
    };
  });
  const degraded = scenario === "globalhackmap_outage";
  return {
    status: degraded ? "degraded" : "ok",
    indicator: degraded ? "amber" : "green",
    checkedAt: NOW.toISOString(),
    sources,
  };
}

/* ------------------------------------------------------------ API mocks */

export type MockOptions = {
  health?: HealthScenario;
  /** Incidents the list endpoint serves; pass [] for the empty state. */
  incidents?: Incident[];
};

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: "application/json", headers: { "Cache-Control": "no-store" }, body: JSON.stringify(body) });

const UI_PATH = /^\/api\/incidents\/([^/]+)\/ui$/;

/**
 * Routes every /api call the page makes to deterministic fixtures, so the specs need no
 * upstream network and no seeded database. Later registrations win, so the catch-all goes first.
 */
export async function mockApis(page: Page, options: MockOptions = {}): Promise<void> {
  const incidents = options.incidents ?? FIXTURE_INCIDENTS;
  const health = options.health ?? "green";

  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    (route) => json(route, { error: "Not mocked in e2e" }, 404),
  );

  // Natural-language search is out of scope here; a 503 sends the command bar to its keyword fallback.
  await page.route(
    (url) => url.pathname === "/api/query",
    (route) => json(route, { error: "Search assistant unavailable" }, 503),
  );

  await page.route(
    (url) => url.pathname === "/api/health",
    (route) => json(route, healthPayload(health)),
  );

  await page.route(
    (url) => url.pathname === "/api/incidents",
    (route) => {
      const params = new URL(route.request().url()).searchParams;
      let items = filterByJurisdiction(incidents, params.get("jurisdiction"));
      const tier = params.get("tier");
      if (tier) items = items.filter((i) => i.verificationTier === tier);
      const ids = params.get("ids");
      if (ids) {
        const allowed = new Set(ids.split(","));
        items = items.filter((i) => allowed.has(i.id));
      }
      return json(route, {
        items,
        nextCursor: null,
        totalCount: items.length,
        lastIngestedAt: incidents.length > 0 ? NOW.toISOString() : null,
      });
    },
  );

  await page.route(
    (url) => UI_PATH.test(url.pathname),
    (route) => {
      const url = new URL(route.request().url());
      const id = decodeURIComponent(url.pathname.match(UI_PATH)?.[1] ?? "");
      const incident = incidents.find((i) => i.id === id);
      if (!incident) return json(route, { error: "Not found" }, 404);
      const lens = LensSchema.safeParse(url.searchParams.get("lens") ?? "default");
      if (!lens.success) return json(route, { error: "Invalid lens" }, 400);
      return json(route, planGenUI(incident, { lens: lens.data, now: NOW }));
    },
  );
}
