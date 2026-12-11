# Implementation Plan: Global Hack Widget — AU/UK Cyber-Incident Intelligence & Generative UI Platform

**Document Status:** Ready for Execution (Self-Reviewed via 5-Stage EGM Goldfish Audit & Adversarial Critic Pass)
**Target Date Baseline:** 11 December 2026
**Target Repository & Root Directory:** `https://github.com/vimalvsingh1998-cloudy/RemoteWork-General` → `Global Hack Widget/` (all docs, app code, scripts, and configs live strictly inside this subdirectory so sibling projects in the monorepo remain isolated)
**Companion Artifact:** `Global Hack Widget/research_notes.md` (verified source inventory & live inspection log)

> **Transcription note (added during build, 11 Dec 2026):** this file was saved from the text Vimal pasted into Claude Duet. Tables were rebuilt and bullet glyphs restored; wording is otherwise unchanged. Four sections arrived empty (2.1, 2.5, 5.1, 5.3) and several symbols or numbers were lost. Every piece the build filled in is marked **`[FILLED]`** so it can be checked.

## Section 1: Context, Problem Definition, Goals & Non-Goals

### 1.1 Context & Problem Definition

Live inspection of `https://globalhackmap.vercel.app/` (`yorkeccak/globalhackmap`) confirms that it is a strong open-source aggregator for global CVEs, ransomware claims, and breaches, with an admirable 5-tier verification taxonomy and agent-ready surfaces (`/api/snapshot`, `/feed.xml`, `/api/mcp`). However, it leaves four structural gaps for Australian and UK security, risk, and compliance teams:

1. **Geographic Blindness for AU/UK & Cross-Border Vendors:** The main map sidebar lacks country filtering (country views exist only at isolated `/country/AU` and `/country/GB` routes), and geo-attribution pins each incident to a single country (`tld`, `stated`, or `hq`). A breach at a US-headquartered vendor actively servicing Australian or UK customers (e.g., cloud, payroll, SaaS, identity providers) is tagged `US`-only and invisible to AU/UK filters.
2. **Missing Primary AU/UK Official Feeds:** Global Hack Map ingests US SEC 8-K and CISA KEV, but omits ASD/ACSC (`cyber.gov.au`), UK NCSC (`ncsc.gov.uk`), OAIC (`oaic.gov.au`), and UK ICO (`ico.org.uk`).
3. **Zero Regulatory Context:** Incidents carry no mapping to UK GDPR/ICO 72-hour breach reporting, AU Privacy Act 1988 OAIC Notifiable Data Breaches (30-day assessment + "as soon as practicable" notification), or AU Cyber Security Act 2024 s.27 (72-hour mandatory ransomware payment reporting).
4. **Static Presentation & Login Friction:** Every incident renders inside the same generic card/table layout regardless of whether it is an unverified dark-web ransomware claim, a confirmed PII leak, or a cascading US supply-chain zero-day, and anonymous users hit a 2-dossier/day gate on the hosted service.

### 1.2 Goals

- **G1 — High-Signal AU/UK/Cross-Border Coverage:** Track and classify cyber incidents and data breaches affecting (a) Australian companies, (b) UK companies, and (c) global US companies that actively operate in or service Australia and/or the UK, while aggressively suppressing US-only/non-AU/UK noise.
- **G2 — Multi-Source Verified Ingestion:** Combine structured RSS/JSON feeds (ASD/ACSC, UK NCSC, CISA KEV, Ransomware.live API-PRO, RansomLook, HIBP breach catalog, iTnews AU, BleepingComputer, and Global Hack Map's `/api/snapshot` as a non-critical enrichment source) with polite HTML monitors for UK ICO Enforcement and OAIC Media Centre.
- **G3 — Typed Generative UI Architecture:** Replace static tables with a Zod-validated Generative UI Component Registry that dynamically selects and composes the most relevant visual modules for each incident or analyst query in a dark-mode-first, high-signal, zero-clutter workspace.
- **G4 — Defamation-Safe Verification Discipline:** Enforce a strict 3-tier verification taxonomy (`CONFIRMED_OFFICIAL`, `CREDIBLE_INTEL`, `UNVERIFIED_CLAIM`) with hard schema separation between verified facts and unverified threat-actor claims.
- **G5 — Local-First & Cloud-Ready Monorepo Isolation:** Confine all project assets inside `Global Hack Widget/` with zero root-repo pollution, running cleanly on Windows PowerShell, macOS, Linux, or remote cloud sandboxes via `pnpm dev` using local SQLite/libSQL by default and Turso/Vercel in production.

### 1.3 Non-Goals

- **NG1:** Not a SIEM, EDR, or internal vulnerability scanner (no ingestion of private customer logs, credentials, or internal asset telemetry).
- **NG2:** No dark-web `.onion` scraping directly from this app (rely strictly on verified clearnet aggregators like Ransomware.live API-PRO and RansomLook).
- **NG3:** Never host, download, cache, or display leaked PII samples, credential dumps, or stolen files.
- **NG4:** No automated legal advice or automated filing with ICO/OAIC/ASD (regulatory countdowns are operational decision-support timers with explicit legal disclaimers).
- **NG5:** No arbitrary LLM-generated HTML/JSX/JS execution in the browser (Generative UI is strictly bounded to pre-audited, typed React components).

### 1.4 Measurable Success Criteria

- **SC1 (AU/UK Filter Precision):** `[FILLED]` ≥ 90% precision and ≥ 85% recall on a curated 40-incident golden test fixture (10 AU-only, 10 UK-only, 10 US-servicing-AU/UK, 10 US-only noise).
- **SC2 (Deduplication Accuracy):** Cross-feed duplicates (e.g., same breach reported by RansomLook, BleepingComputer, and Global Hack Map within 14 days) merge into 1 canonical `Incident` with all provenance records preserved in `source_observations`.
- **SC3 (Generative UI Determinism):** `[FILLED]` 100% of rendered incident payloads pass strict Zod schema validation; if LLM orchestration times out or fails, the deterministic rule-based layout selector renders a complete view in `[FILLED]` < 150ms.
- **SC4 (Resilience):** Disabling `globalhackmap.vercel.app/api/snapshot` (simulated HTTP 500/404 or schema change) causes zero UI crash and preserves `[FILLED]` 100% of AU/UK incident ingestion via primary feeds.
- **SC5 (Responsive UX):** Zero horizontal overflow, zero clipped text, and full keyboard navigation (`⌘K` / `Ctrl+K`, `j`/`k` list nav) at both `375px` (mobile) and `1440px` (desktop).

## Section 2: Architecture & Technical Plan

### 2.1 System Boundary Diagram `[FILLED]`

This section arrived empty. Drawn from Sections 2.3–2.6 and 4.

```mermaid
flowchart LR
  subgraph Upstream["Upstream feeds (verified in research_notes.md)"]
    ACSC[ASD/ACSC RSS]
    NCSC[UK NCSC RSS]
    KEV[CISA KEV JSON + GitHub mirror]
    RL[Ransomware.live API-PRO]
    RLK[RansomLook API]
    HIBP[HIBP breach catalog]
    ICO[UK ICO enforcement HTML]
    OAIC[OAIC media centre HTML]
    NEWS[iTnews AU + BleepingComputer RSS]
    GHM[Global Hack Map /api/snapshot]
  end
  subgraph Server["Next.js server (Global Hack Widget/)"]
    ORCH[orchestrator.ts\ncircuit breakers + cursors]
    PII[pii-sanitizer.ts]
    FP[footprint-resolver.ts]
    REL[relevance-engine.ts\nStage A rules / Stage B LLM]
    DEDUP[deduplicator.ts]
    TIMERS[regulatory-timers.ts]
    PLAN[genui-planner.ts]
    API["/api/incidents · /api/incidents/[id]/ui · /api/query · /api/ingest/run · /api/health"]
  end
  DB[(libSQL / SQLite\n./data/intel.db)]
  LLM[[Optional LLM provider\nZod-bounded output only]]
  UI[Browser workspace\nAppShell · SignalStream · CommandBar · GenUIRenderer]
  Upstream --> ORCH --> PII --> FP --> REL --> DEDUP --> DB
  REL -. ambiguous 20–69 .-> LLM
  DB --> TIMERS --> PLAN --> API
  PLAN -. optional module order .-> LLM
  API --> UI
```

Trust boundaries: upstream text is untrusted and is sanitized before storage; LLM output is accepted only after Zod validation and never as HTML/JSX; API keys stay server-side.

### 2.2 Recommended Tech Stack & Rationale

| Layer | Technology | Rationale |
| --- | --- | --- |
| Framework | Next.js 15 (App Router) + TypeScript (strict) | Unified full-stack TypeScript, React Server Components for fast initial paint, route handlers for API/cron, zero separate backend service required for MVP. |
| Styling & Motion | Tailwind CSS v4 + Radix UI Primitives + Lucide Icons | Dark-mode-first token system (`#090B10` obsidian canvas, `#11151E` surface, crisp 1px borders), accessible primitives, zero heavy component-library bloat. |
| Data Validation | Zod v3 | Single source of truth for external feed parsers, API contracts, and Generative UI component prop schemas. |
| Database & ORM | Drizzle ORM + `@libsql/client` (SQLite local file `./data/intel.db` / Turso remote) | Zero-Docker local setup on Windows/macOS/Linux/cloud; FTS5 full-text search built in; clean migration path to Turso or Postgres without rewriting queries. |
| LLM Integration | Vercel AI SDK (`ai`) + OpenAI/Gemini/Anthropic provider adapter | Structured JSON output (`generateObject`) constrained strictly to Zod schemas; supports local fallback mode when `LLM_API_KEY` is unset. |
| RSS / HTML Parsing | `fast-xml-parser` + `cheerio` | Lightweight, deterministic XML/RSS and HTML parsing without heavy headless-browser dependencies in the ingestion worker. |
| Testing & QA | Vitest + Playwright | Fast unit/fixture tests for relevance scoring & deduplication; Playwright for 375px and 1440px visual/functional QA. |

### 2.3 AU/UK Relevance Engine (Deterministic + LLM-Assisted Pipeline)

Every normalized incident passes through a two-stage scoring pipeline producing `relevanceScore` (`0–100`) and `jurisdictionTags` (`AU_DOMESTIC`, `UK_DOMESTIC`, `US_GLOBAL_AU_IMPACT`, `US_GLOBAL_UK_IMPACT`, `NOISE_EXCLUDED`):

1. **Stage A — Deterministic Fast-Path (0 LLM Cost, `[FILLED]` < 5ms per incident):**
   - **Direct Domestic Match (+90 pts):** Victim domain ends in `.au`, `.gov.au`, `.com.au`, `.uk`, `.co.uk`, `.gov.uk`, `.nhs.uk`, `.ac.uk`; OR official source is ASD/ACSC, OAIC, UK NCSC, UK ICO, or iTnews AU; OR verified HQ country is `AU` or `GB`.
   - **Curated Global Vendor Footprint Match (+75 pts):** Victim matches the local `entity_footprints` seed registry (initial curated JSON of 250+ major US/global SaaS, cloud, identity, finance, healthcare, and retail vendors with verified AU/UK operations, local subsidiaries, `ap-southeast-2`/`eu-west-2` regions, or ASX/FTSE enterprise penetration).
   - **Explicit Textual Signal (+30 pts each, capped at +60):** Incident summary mentions Australian/UK regulators (`OAIC`, `ACSC`, `ASIC`, `APRA`, `ICO`, `NCSC`, `FCA`, `NHS`), currencies (`AUD`, `GBP`), or named AU/UK subsidiaries/customers.
   - **Hard Noise Rejection (Score = 0):** If `country === 'US'` AND entity is a purely local US entity (e.g., US municipal government, county school district, single-state US clinic/credit union matched via regex/entity-type dictionary) with zero AU/UK signals → classify `NOISE_EXCLUDED` immediately without calling LLM.
2. **Stage B — Bounded LLM-Assisted Classification (Ambiguous Zone: Score `20–69` only):**
   - Triggered only when Stage A cannot definitively include or exclude a US/global commercial entity.
   - Prompt receives only sanitized incident metadata + cached public company footprint snippet (never raw untrusted HTML).
   - Outputs strict Zod schema: `{ operatesInAU: boolean, operatesInUK: boolean, serviceRelationship: 'direct_consumer' | 'b2b_saas_vendor' | 'supply_chain_infra' | 'none', confidence: number, rationale: string, evidenceUrls: string[] }`.
   - **Inclusion Threshold:** Incident enters the active feed if `relevanceScore >= 60` OR `(operatesInAU || operatesInUK) && confidence >= 0.70`. Results are cached per `normalizedDomain` in `entity_footprints` for 30 days so repeat alerts cost zero LLM tokens.

### 2.4 Generative UI Architecture & Typed Component Registry

Instead of a static table or a risky LLM-writes-React approach, the app uses a **Typed Generative UI Component Registry** (`src/components/genui/registry.ts`). For any selected incident or natural-language analyst query (e.g., "Show unverified ransomware claims hitting UK supply-chain vendors this week"), the Generative UI Planner emits a `GenerativeUIPayload` containing an ordered array of typed module descriptors.

#### Core 4 Required Visual Modules

1. **`VerificationConfidenceMeter` (`verification_meter`):**
   - Renders the 3-tier verification badge (`CONFIRMED_OFFICIAL` = Emerald/Red severity lock, `CREDIBLE_INTEL` = Amber corroborated, `UNVERIFIED_CLAIM` = Slate dashed border with mandatory defamation-safe banner).
   - Shows source corroboration breakdown (e.g., `1 Official Regulator + 2 Press + 0 Leak Sites`) and explicit contradiction callouts if actor claims diverge from official disclosures.
2. **`RegulatoryCountdownStrip` (`regulatory_countdown`):**
   - Dynamically mounts whenever an incident involves PII/personal data or ransomware affecting AU or UK jurisdictions.
   - Displays live operational timers grounded in verified statutory rules:
     - **UK ICO (UK GDPR / DPA 2018 & PECR):** `72-hour` notification window from `awareAt` / `firstReportedAt` (displays elapsed time, remaining window, or "Window Elapsed — Monitor ICO Enforcement").
     - **AU OAIC (Privacy Act 1988 NDB):** `30-day` maximum assessment window + "as soon as practicable" notification status.
     - **AU ASD/Home Affairs (Cyber Security Act 2024 s.27):** `72-hour` mandatory ransomware/extortion payment reporting trigger (rendered only when `incidentType === 'ransomware'`).
   - Includes a non-removable micro-disclaimer: "Operational tracking aid only — not legal advice."
3. **`SupplyChainBlastRadiusTree` (`blast_radius_tree`):**
   - Automatically mounts for `US_GLOBAL_AU_IMPACT` / `US_GLOBAL_UK_IMPACT` vendor breaches or actively exploited enterprise CVEs (CISA KEV / ACSC / NCSC).
   - Interactive SVG node-edge tree: `[Breached US/Global Vendor or CVE]` → `[Affected Product / Cloud Region]` → `[Exposed AU/UK Sectors & Known Downstream Entities]` → `[Immediate Containment Actions]`. Clicking any node filters the right-hand action checklist.
4. **`DataExposureActionCard` (`data_exposure_card`):**
   - Adapts dynamically to the exact `dataClasses` exposed (`credentials`, `pii_gov_id`, `financial_payment`, `health_medical`, `source_code_keys`).
   - Renders tailored, actionable playbooks (e.g., AU IDCARE / credit ban guidance for exposed Medicare/Driver Licence numbers; UK NCSC/Action Fraud & credential-stuffing mitigations for password dumps; secret rotation commands for exposed API/signing keys).

#### 3 Additional Original High-Utility Interactive Concepts

1. **`JurisdictionNexusMatrix` (`jurisdiction_nexus`):**
   - Explains why a global US breach crossed the AU/UK relevance threshold. Displays a compact 2x3 visual matrix of nexus signals (AU/UK Customer Base, Local Subsidiary/Registration, Cloud Data Residency, Regulatory Nexus, ASX/FTSE Vendor Exposure, Local Press/CERT Pickup) with a toggleable "Deterministic vs. LLM Reasoning Trace" inspector so analysts can audit and override false positives.
2. **`SignalVelocityTimeline` (`signal_velocity_timeline`):**
   - Plots the chronological lifecycle of an incident across sources (`Dark-Web Claim` → `OSINT/Press` → `Vendor Statement` → `CERT/Regulator Advisory`), computing Time-to-Confirmation lag and highlighting claim-vs-reality deltas (e.g., Actor claimed 500k records; Vendor confirmed 12k).
3. **`ExecutiveBriefComposer` (`executive_brief_composer`):**
   - Interactive 3-tab copy-ready briefing studio (CISO Technical Triage | DPO / Legal Regulatory Brief | Customer / Stakeholder Holding Note). Auto-populates strictly from `verifiedFacts` and visually quarantines `claimedFacts` in strikethrough/amber boxes so unverified threat-actor propaganda never leaks into outbound executive comms.

### 2.5 Concrete Data Schemas (TypeScript + Zod) `[FILLED]`

This section arrived empty. The schemas below were written during the build from Sections 2.3, 2.4, 2.6 and 4; the code in `src/lib/schemas/incident.ts` and `src/lib/schemas/genui.ts` is the source of truth.

```ts
// src/lib/schemas/incident.ts (summary)
VerificationTier = 'CONFIRMED_OFFICIAL' | 'CREDIBLE_INTEL' | 'UNVERIFIED_CLAIM' | 'DISPUTED'
JurisdictionTag  = 'AU_DOMESTIC' | 'UK_DOMESTIC' | 'US_GLOBAL_AU_IMPACT' | 'US_GLOBAL_UK_IMPACT' | 'NOISE_EXCLUDED'
IncidentType     = 'ransomware' | 'data_breach' | 'vulnerability' | 'advisory' | 'enforcement' | 'outage' | 'other'
DataClass        = 'credentials' | 'pii_gov_id' | 'financial_payment' | 'health_medical' | 'source_code_keys'

VerifiedFacts = { recordsAffected: number | null, dataClasses: DataClass[], statement: string | null,
                  disclosedAt: string | null, sourceUrls: string[] }      // official / credible sources only
ClaimedFacts  = { claimingActor: string | null, recordsClaimed: number | null, dataClassesClaimed: DataClass[],
                  extortionDeadline: string | null, claimSource: string | null, claimedAt: string | null }

Incident = { id, canonicalKey, title, victimName, normalizedDomain, country, sector, incidentType,
             verificationTier, jurisdictionTags, relevanceScore, relevanceReasons, summary, cves,
             firstSeenAt, awareAt, lastUpdatedAt, verifiedFacts, claimedFacts, observations: SourceObservation[] }

SourceObservation = { id, sourceName, sourceKind, externalId, url, title, summary, publishedAt, observedAt, tier }
EntityFootprint   = { domain, name, aliases, hqCountry, operatesInAU, operatesInUK, serviceRelationship,
                      sectors, nexus: { auCustomers, ukCustomers, localEntity, cloudRegion, listedExposure }, origin: 'seed' | 'llm',
                      confidence, evidence, cachedAt }

// src/lib/schemas/genui.ts (summary)
ModuleType = 'verification_meter' | 'regulatory_countdown' | 'blast_radius_tree' | 'data_exposure_card'
           | 'jurisdiction_nexus' | 'signal_velocity_timeline' | 'executive_brief_composer'
GenerativeUIPayload = { incidentId: string | null, lens: 'default' | 'ciso' | 'dpo' | 'supply_chain',
                        generatedBy: 'rules' | 'llm', generatedAt: string, title: string, notice: string | null,
                        modules: Array<{ type: ModuleType, priority: number, props: <per-module Zod schema> }> }
```

### 2.6 API Contracts & Caching / Polling Strategy

| Endpoint | Method | Query / Body Parameters | Response Contract | Cache / Rate Strategy |
| --- | --- | --- | --- | --- |
| `/api/incidents` | GET | `jurisdiction` (`ALL`\|`AU`\|`UK`\|`US_CROSS_BORDER`), `tier`, `type`, `q`, `days` (`1`\|`7`\|`30`\|`90`), `cursor`, `limit` (`<=50`) | `{ items: Incident[], nextCursor: string \| null, totalCount: number, lastIngestedAt: string }` | `Cache-Control: s-maxage=60, stale-while-revalidate=300` |
| `/api/incidents/[id]/ui` | GET | `lens` (`default`\|`ciso`\|`dpo`\|`supply_chain`) | `GenerativeUIPayload` (validated via Zod) | Cached in DB `genui_cache` keyed by `(incidentId, lastUpdatedAt, lens)` |
| `/api/query` | POST | `{ prompt: string, filters?: {...} }` | `{ matchedIncidentIds: string[], uiPayload: GenerativeUIPayload }` | Rate-limited 20 req/min/IP; deterministic fallback if LLM unavailable |
| `/api/ingest/run` | POST | Header `Authorization: Bearer <CRON_SECRET>`, optional `{ sources?: string[] }` | `{ runId: string, results: Record<string, { fetched, inserted, merged, status, error? }> }` | Protected internal cron endpoint; idempotent via `canonicalKey` |
| `/api/health` | GET | None | `{ status: 'ok'\|'degraded', sources: Array<{ name, lastSuccessAt, consecutiveFailures, circuitState }> }` | No-store; powers UI Data Freshness indicator |

**Polling Cadence (Per-Source Schedule):**

- **Every 15 minutes:** `globalhackmap_snapshot` (conditional `ETag`), `bleepingcomputer_rss`, `itnews_au_rss`.
- **Every 30 minutes:** `ransomware_live_pro` (with `X-API-KEY`), `ransomlook_api` (`GET /posts?days=7`), `asd_acsc_rss`, `uk_ncsc_rss`.
- **Every 2 hours:** `cisa_kev_json` (conditional `ETag` against `cisa.gov` with GitHub mirror fallback).
- **Every 6 hours:** `hibp_breaches`, `uk_ico_enforcement` (polite HTML), `au_oaic_media` (polite HTML).

## Section 3: Alternatives Considered & Trade-Offs

### 3.1 Ingestion Architecture: Live Client-Side Aggregation vs. Scheduled Backend Ingestion Pipeline

| Criterion | Alt A: Live Client-Side Aggregation | Alt B: Scheduled Backend Pipeline + Local DB (Chosen) |
| --- | --- | --- |
| CORS & Auth Security | Fails on HIBP, Ransomware.live API-PRO (`X-API-KEY` exposed in browser), and government RSS/HTML sites lacking CORS headers. | Secrets remain server-side; zero CORS blockers; single outbound request shared across all users. |
| Rate-Limit Resilience | Every user page load hits upstream APIs, rapidly triggering HTTP 429 bans (especially on Ransomware.live/RansomLook). | Strict per-source polling cadence + `ETag` caching + circuit breakers protect upstream quotas. |
| Cross-Feed Deduplication | Impossible to maintain stable incident IDs, historical timelines, or 72-hour regulatory countdowns across refreshes. | Persistent `incidents` + `source_observations` tables enable deterministic merging and timeline velocity tracking. |
| Operational Complexity | Zero backend state. | Requires SQLite/libSQL DB + cron trigger (mitigated by single Next.js deployment + Vercel Cron or local `node-cron`). |

**Decision:** Alternative B (Scheduled Backend Pipeline) is mandatory for API key protection, cross-source deduplication, regulatory countdown persistence, and rate-limit compliance.

### 3.2 Frontend Architecture: Static Dashboard vs. Typed Generative UI Registry vs. Raw LLM Code-Gen UI

| Criterion | Alt A: Static Table/Card Dashboard | Alt B: Typed Generative UI Component Registry (Chosen) | Alt C: Raw LLM HTML/JSX Generation |
| --- | --- | --- | --- |
| Signal-to-Noise | Low — forces ransomware claims, CVEs, and regulator notices into identical generic columns. | High — dynamically mounts only contextually relevant modules (e.g., Blast-Radius Tree for US SaaS CVEs; Countdown Strip for PII breaches). | Variable — prone to layout breakage and inconsistent dark-mode styling. |
| Security & Reliability | Completely deterministic; zero XSS from LLM output. | Completely XSS-safe; Zod validates every prop; deterministic rule engine acts as 0ms fallback if LLM is down. | High XSS risk, unpredictable rendering latency, broken responsive breakpoints. |
| Engineering Maintainability | Easy to build, hard to adapt to diverse incident types without tab sprawl. | Clean separation: 7 audited React modules + 1 typed manifest planner. | Difficult to test or guarantee accessibility/contrast. |

**Decision:** Alternative B (Typed Generative UI Component Registry) delivers genuine adaptive UX with zero XSS risk and guaranteed deterministic fallback.

## Section 4: Security, Observability & Edge Cases

### 4.1 Scraper & Upstream Feed Resilience (Including `globalhackmap.vercel.app` Drift)

- **Adapter Isolation & Schema Guard:** Every source lives in `src/lib/collectors/<source>.ts` with its own Zod response parser. If `globalhackmap.vercel.app/api/snapshot` changes field names, returns HTML/403, or disappears, its Zod parser catches the drift, logs a structured `SCHEMA_DRIFT` alert to `ingestion_runs`, trips that collector's circuit breaker (exponential backoff: 15m → 1h → 4h), and leaves all other 10 primary collectors unaffected.
- **Polite HTML Monitoring (ICO & OAIC):** Send an explicit, honest `User-Agent` (`AU-UK-CyberIntel-Monitor/1.0 (+contact)`), respect `robots.txt` and `Retry-After`, parse only semantic headings/dates/links (`cheerio`), and never hammer pages (6-hour minimum interval).
- **CISA KEV Dual-Origin Fallback:** Attempt `https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json` first; on 5xx/timeout, automatically fall back to the official GitHub raw mirror (`cisagov/kev-data`).

### 4.2 Defamation, Accuracy & Legal Guardrails

- **Hard Schema Separation:** Threat-actor assertions (victim name from leak site, claimed record volume, extortion deadline) are written only to `claimedFacts`, never to `verifiedFacts`.
- **Mandatory UI Framing for `UNVERIFIED_CLAIM`:** Any incident in `UNVERIFIED_CLAIM` renders with:
  1. Prefix `"Unverified Claim:"` in titles/cards (never stating "Company X was breached" as fact).
  2. Non-dismissible amber/slate disclaimer inside `VerificationConfidenceMeter`: "This entry reflects an unverified assertion by a threat actor and has not been confirmed by the named organisation or a regulator."
  3. Quarantined copy inside `ExecutiveBriefComposer` so unverified allegations cannot be accidentally pasted into external statements.
- **Automatic Retraction / Dispute Support:** If a subsequent observation indicates a vendor denial or regulator closure, verification status transitions cleanly to `DISPUTED` / downgraded confidence while preserving the audit trail.
- **No Leaked PII Storage:** Ingestion strips and rejects any accidentally embedded email lists, phone numbers, or sample leak links (`regex` sanitizer on `rawSummary`).

### 4.3 Multi-Feed Deduplication, Rate Limiting & Failure Recovery

- **Deduplication Algorithm (Idempotent & Provenance-Preserving):**
  1. Normalize victim domain (strip `www.`, lowercase, extract eTLD+1 via `tldts`) and bucket `firstSeenAt` into rolling 14-day windows.
  2. **Exact Match:** Same `normalizedDomain` + overlapping 14-day window + compatible `incidentType` → attach new `SourceObservation` to existing `Incident`.
  3. **Fuzzy Fallback (when domain missing):** Compare normalized `victimName` (stripped of `Ltd`, `Pty Ltd`, `PLC`, `Inc`, `Group`) against active 14-day incidents using Jaro-Winkler similarity `[FILLED]` ≥ 0.92 AND matching sector or CVE ID.
  4. **Monotonic Status Promotion:** Merging a higher-authority observation (e.g., ACSC/NCSC/ICO or official press) promotes `verificationTier` upward (`UNVERIFIED_CLAIM` → `CREDIBLE_INTEL` → `CONFIRMED_OFFICIAL`) and updates `lastUpdatedAt`, while never overwriting existing `verifiedFacts` with lower-authority claims.
- **Observability:**
  - `ingestion_runs` SQLite table logs `{ runId, sourceName, startedAt, durationMs, httpStatus, itemsFetched, itemsInserted, itemsMerged, errorCode, errorMessage }`.
  - `/api/health` surfaces per-source freshness and circuit-breaker state directly to a subtle status dot in the app header (green = all core feeds fresh, amber = 1+ secondary feed degraded, red = ingestion stalled `[FILLED]` for more than 6 hours on every core feed).
- **Self-Healing Checkpoint:** Unlike the OpenCTI Ransomware.live 429 failure loop documented in `research_notes.md`, each collector persists its cursor/watermark per batch and caps retries at `3` with jittered backoff before yielding to the next source.

## Section 5: Implementation Checklist & Verification Plan

### 5.1 Exact Directory Tree & File List (Monorepo-Scoped under `Global Hack Widget/`) `[FILLED]`

All files MUST be created inside `Global Hack Widget/` at the root of `RemoteWork-General` so sibling projects remain untouched. This tree arrived empty in the plan and is taken from the layout Vimal sent separately:

```text
RemoteWork-General/
└── Global Hack Widget/
    ├── CLAUDE.md                                # Project-scoped instructions for Claude Duet
    ├── research_notes.md                        # Verified live feed & Global Hack Map audit
    ├── implementation_plan.md                   # This specification
    ├── .claude/
    │   └── skills/
    │       ├── dark-intel-ui/SKILL.md           # High-signal dark-mode typography & spacing rules
    │       ├── feed-collector-guard/SKILL.md    # Zod + circuit-breaker + PII-sanitization checklist
    │       └── defamation-safe-copy/SKILL.md    # Enforces verifiedFacts vs claimedFacts UI framing
    ├── package.json
    ├── pnpm-lock.yaml
    ├── next.config.ts
    ├── tsconfig.json
    ├── tailwind.config.ts
    ├── drizzle.config.ts
    ├── .env.example
    ├── data/
    │   └── seed-entity-footprints.json          # Curated 250+ US/Global vendors operating in AU/UK
    ├── src/
    │   ├── db/
    │   │   ├── index.ts                         # libSQL / SQLite client initialization
    │   │   ├── schema.ts                        # Drizzle tables: incidents, source_observations, entity_footprints, genui_cache, ingestion_runs
    │   │   └── migrate.ts                       # Programmatic migration runner
    │   ├── lib/
    │   │   ├── schemas/
    │   │   │   ├── incident.ts                  # Zod schemas: Incident, VerificationTier, EntityFootprint
    │   │   │   └── genui.ts                     # Zod schemas: GenerativeUIPayload & 7 module prop contracts
    │   │   ├── collectors/
    │   │   │   ├── types.ts                     # Collector interface, CircuitBreaker, HTTP helper with User-Agent
    │   │   │   ├── asd-acsc.ts                  # cyber.gov.au RSS (/rss/alerts, /rss/advisories)
    │   │   │   ├── uk-ncsc.ts                   # ncsc.gov.uk RSS (all-rss-feed.xml, report-rss-feed.xml)
    │   │   │   ├── cisa-kev.ts                  # cisa.gov JSON + GitHub kev-data fallback
    │   │   │   ├── ransomware-live.ts           # api-pro.ransomware.live (X-API-KEY)
    │   │   │   ├── ransomlook.ts                # ransomlook.io/api/posts?days=7
    │   │   │   ├── hibp-breaches.ts             # haveibeenpwned.com/api/v3/breaches (cached 6h)
    │   │   │   ├── uk-ico.ts                    # ico.org.uk/action-weve-taken/enforcement/ polite HTML parser
    │   │   │   ├── au-oaic.ts                   # oaic.gov.au/news/media-centre polite HTML parser
    │   │   │   ├── news-rss.ts                  # iTnews AU & BleepingComputer RSS metadata collectors
    │   │   │   ├── globalhackmap.ts             # globalhackmap.vercel.app/api/snapshot (secondary enrichment)
    │   │   │   └── orchestrator.ts              # Runs all collectors with isolation & ingestion_runs logging
    │   │   ├── pipeline/
    │   │   │   ├── deduplicator.ts              # Canonical key + Jaro-Winkler merge + monotonic promotion
    │   │   │   ├── footprint-resolver.ts        # Seed registry + TLD rules + cached LLM lookup
    │   │   │   ├── relevance-engine.ts          # Stage A deterministic + Stage B bounded LLM classifier
    │   │   │   ├── regulatory-timers.ts         # UK ICO 72h, AU OAIC 30d, AU Ransomware 72h calculator
    │   │   │   └── genui-planner.ts             # Deterministic rule planner + optional LLM layout composer
    │   │   └── security/
    │   │       └── pii-sanitizer.ts             # Strips accidental emails/phones/leak links from raw summaries
    │   ├── components/
    │   │   ├── layout/
    │   │   │   ├── AppShell.tsx                 # Dark-mode workspace shell, header health indicator, keyboard shortcuts
    │   │   │   ├── CommandBar.tsx               # ⌘K / Ctrl+K natural-language query & quick filter bar
    │   │   │   └── SignalStream.tsx             # High-signal left rail feed with AU/UK/Cross-Border pills
    │   │   └── genui/
    │   │       ├── registry.ts                  # Typed component map + Zod runtime guard + error boundary
    │   │       ├── GenUIRenderer.tsx            # Renders GenerativeUIPayload modules in priority order
    │   │       ├── VerificationConfidenceMeter.tsx
    │   │       ├── RegulatoryCountdownStrip.tsx
    │   │       ├── SupplyChainBlastRadiusTree.tsx
    │   │       ├── DataExposureActionCard.tsx
    │   │       ├── JurisdictionNexusMatrix.tsx
    │   │       ├── SignalVelocityTimeline.tsx
    │   │       └── ExecutiveBriefComposer.tsx
    │   └── app/
    │       ├── layout.tsx                       # Dark-mode root layout, Inter + JetBrains Mono fonts
    │       ├── page.tsx                         # Main adaptive intelligence workspace
    │       └── api/
    │           ├── incidents/route.ts           # GET /api/incidents
    │           ├── incidents/[id]/ui/route.ts   # GET /api/incidents/[id]/ui
    │           ├── query/route.ts               # POST /api/query
    │           ├── ingest/run/route.ts          # POST /api/ingest/run
    │           └── health/route.ts              # GET /api/health
    └── tests/
        ├── fixtures/
        │   └── au-uk-relevance-golden.json      # 40 labeled incidents (10 AU, 10 UK, 10 US->AU/UK, 10 US-noise)
        ├── unit/
        │   ├── relevance-engine.test.ts
        │   ├── deduplicator.test.ts
        │   ├── regulatory-timers.test.ts
        │   └── genui-planner.test.ts
        └── e2e/
            └── workspace.spec.ts                # Playwright checks at 375px & 1440px + empty/error states
```

Files the frameworks need that are not in this tree (added during the build and listed in `CLAUDE.md`): see the "Additions to the planned tree" section of `CLAUDE.md`.

### 5.2 Phased Build Milestones

- **Milestone 1 — Core Data & Ingestion MVP (Days 1–2):**
  - Initialize Next.js 15 + Tailwind v4 + Drizzle/libSQL schema + `seed-entity-footprints.json` inside `Global Hack Widget/`.
  - Implement all 10 collectors with Zod validation, circuit breakers, and `orchestrator.ts`.
  - Implement `deduplicator.ts`, `relevance-engine.ts` (Stage A deterministic), and `regulatory-timers.ts`.
  - Ship `/api/incidents`, `/api/ingest/run`, and `/api/health`, passing unit tests on the 40-incident golden fixture.
- **Milestone 2 — Generative UI Registry & Workspace (Days 3–4):**
  - Implement `genui-planner.ts` (deterministic layout rules) and all 7 typed React modules in `src/components/genui/`.
  - Build dark-mode-first `AppShell`, `SignalStream`, `CommandBar` (`⌘K`), and `GenUIRenderer` with strict error boundaries and defamation-safe framing.
  - Wire `/api/incidents/[id]/ui` with DB caching.
- **Milestone 3 — LLM Enrichment, Natural-Language Query & QA Hardening (Days 5–6):**
  - Add Stage B bounded LLM classification in `relevance-engine.ts` and `footprint-resolver.ts` (with 30-day cache and graceful no-key fallback).
  - Enable `POST /api/query` for analyst natural-language Generative UI composition (e.g., "UK healthcare breaches in last 30 days").
  - Run full Vitest + Playwright E2E suite across `375px` and `1440px`, plus simulated upstream failure tests.

### 5.3 Concrete Verification Commands & Browser-Agent QA Checks

Run all commands from inside `Global Hack Widget/`. `[FILLED]` The command list arrived empty; these come from Vimal's build prompt:

```bash
pnpm tsc --noEmit                      # must exit 0
pnpm lint                              # must exit 0
pnpm vitest run tests/unit/            # >= 90% precision / >= 85% recall on golden fixture, dedup, timers, Zod GenUI
pnpm tsx src/db/migrate.ts && pnpm tsx src/lib/collectors/orchestrator.ts --dry-run
pnpm build                             # must exit 0
pnpm playwright test tests/e2e/workspace.spec.ts
```

**Browser-Agent QA Verification Checklist (Execute Against Running App):**

1. **Desktop (`1440x900`):** Verify dark-mode surfaces render with WCAG `[FILLED]` ≥ 4.5:1 contrast, left `SignalStream` and right `GenUIRenderer` canvas align cleanly with zero horizontal scrollbar, and clicking an incident swaps modules dynamically.
2. **Mobile (`375x812`):** Verify `SignalStream` collapses cleanly into a drawer/tab view, `RegulatoryCountdownStrip` stacks vertically without clipping timers, and `SupplyChainBlastRadiusTree` supports horizontal pan/scroll inside its container without breaking viewport width.
3. **AU/UK Filter Accuracy:** Toggle `AU Domestic`, `UK Domestic`, and `US Global -> AU/UK` filters; confirm zero US-only municipal/local noise appears and every cross-border US incident renders a `JurisdictionNexusMatrix` citing concrete AU/UK evidence.
4. **Defamation Guardrail Check:** Open an `UNVERIFIED_CLAIM` ransomware record; confirm the title prefixes `"Unverified Claim:"`, the disclaimer banner is visible, and `ExecutiveBriefComposer` quarantines unverified actor numbers.
5. **Empty, Error & Degraded States:**
   - Search an impossible string (`"zzzz-nonexistent-corp-999"`) → verify clean empty state with reset filter button.
   - Simulate `globalhackmap_snapshot` failure in `/api/health` → verify header status badge turns amber (degraded) while primary AU/UK feeds continue rendering normally.
   - Simulate `/api/query` timeout → verify deterministic fallback UI renders cleanly with a subtle non-blocking notice.

## Section 6: Claude Duet Build Handoff & Self-Augmentation Playbook

### 6.1 Step 0 — Create `Global Hack Widget/CLAUDE.md`

Create a concise `CLAUDE.md` inside `Global Hack Widget/` encoding hard invariants so every sub-turn or parallel agent stays aligned:

- **Directory Boundary:** Never read, modify, or create files outside `Global Hack Widget/` unless explicitly asked.
- **No Unverified Endpoints:** Only call the verified URLs in `research_notes.md`; never invent RSS/API paths.
- **Defamation Invariant:** `UNVERIFIED_CLAIM` records must never populate `verifiedFacts` or omit the `"Unverified Claim:"` prefix.
- **Visual Bar:** Dark-mode obsidian aesthetic (`#090B10` canvas, `#11151E` cards, `#1E2533` 1px borders, `Inter` + `JetBrains Mono` for timestamps/CVE IDs/countdowns, zero generic SaaS gradients or dashboard bloat).

### 6.2 Recommended Project-Local Skills to Add (`.claude/skills/`)

Have Claude Duet author and load these 3 lightweight skills before Milestone 2:

1. **`.claude/skills/dark-intel-ui/SKILL.md` (Frontend Design Craft):** Defines exact dark-mode color tokens, typographic scale, tabular-nums (`font-variant-numeric: tabular-nums`) for live regulatory countdowns, interactive SVG styling for `SupplyChainBlastRadiusTree`, and WCAG `[FILLED]` ≥ 4.5:1 contrast rules. Prevents generic "AI slop" cards.
2. **`.claude/skills/feed-collector-guard/SKILL.md` (Ingestion Reliability):** Enforces that every collector implements Zod parsing, `3`-retry capped exponential backoff, per-batch cursor persistence, explicit `User-Agent`, and `pii-sanitizer.ts` scrubbing.
3. **`.claude/skills/defamation-safe-copy/SKILL.md` (Legal & Tone Guardrail):** Audits every rendered string in `VerificationConfidenceMeter`, `ExecutiveBriefComposer`, and `SignalStream` to ensure threat-actor allegations are framed neutrally and attributed strictly to the claiming source.

### 6.3 Recommended MCP Servers & Tooling to Wire In

If Claude Duet supports MCP servers in its cloud environment, connect these read-only tools during build & QA:

- **Global Hack Map MCP (`https://globalhackmap.vercel.app/api/mcp`):** Free, unauthenticated Streamable HTTP MCP server—lets Claude Duet inspect live AU/UK incident payloads (`search_incidents(country="AU")`, `search_incidents(country="GB")`) to build realistic test fixtures without guessing schemas.
- **Playwright MCP (or headless Playwright CLI):** Lets Claude Duet take live screenshots at `1440x900` and `375x812` after Milestone 2 and visually critique its own layout, typography, contrast, and SVG blast-radius tree before handing the app back.
- **Context7 MCP (Docs Lookup):** Keeps Next.js 15 App Router, Tailwind CSS v4, Drizzle ORM, and Vercel AI SDK APIs 100% up-to-date so zero deprecated APIs slip in.

### 6.4 Automated Quality Hooks & Subagent Split

- **Post-Edit Hook:** Configure a lightweight hook running `pnpm tsc --noEmit` on modified `.ts`/`.tsx` files so type errors are caught immediately rather than compounding.
- **Suggested Parallel Build Split (if running multi-agent / Duet mode):**
  - **Track A (Data & Pipeline):** Drizzle schema, 10 collectors, deduplicator, `seed-entity-footprints.json`, AU/UK relevance engine, and Vitest golden fixture tests.
  - **Track B (Generative UI & Visual Craft):** Zod `genui.ts` contracts, `GenUIRenderer`, all 7 visual modules (starting with mocked `Incident` fixtures), dark-mode `AppShell`, and `CommandBar`.
  - **Track C (Adversarial QA):** Playwright responsive visual audit (`375px` / `1440px`), simulated `globalhackmap` outage test, and defamation-framing verification.

## Appendix: Adversarial Self-Review Changelog (`@egm-review` + `@runauto`)

Before finalizing this plan, a 5-stage EGM Goldfish audit and adversarial critic pass identified and resolved four high-severity risks directly inside the specification above:

1. **Eliminated Ransomware.live Free v2 429 Trap:** Replaced legacy `api.ransomware.live/v2` with verified `api-pro.ransomware.live` (`X-API-KEY`, 500k/mo) and added per-batch cursor persistence so a rate-limited source never enters an infinite backfill loop.
2. **Removed Unverified ICO/OAIC RSS Assumptions:** Replaced assumed regulator RSS feeds with verified HTML monitors (`ico.org.uk/action-weve-taken/enforcement/` and `oaic.gov.au/news/media-centre`) after confirming ICO discontinued its Enforcement RSS and OAIC lacks a per-breach API.
3. **Eliminated LLM XSS & Latency Failure Modes in Generative UI:** Constrained Generative UI strictly to a Zod-validated 7-component registry with a deterministic rule-based fallback (`< 150ms`) whenever LLM keys are absent or rate-limited.
4. **Enforced Hard Defamation Separation at the Schema Layer:** Split `verifiedFacts` and `claimedFacts` into distinct Zod sub-objects and added PII sanitization on ingestion so unverified threat-actor assertions cannot silently contaminate official metrics or executive holding statements.
