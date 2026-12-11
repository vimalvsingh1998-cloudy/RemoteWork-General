# Research Notes: Global Hack Map & AU/UK Cyber-Incident Data Sources

**Research Date:** 11 December 2026
**Scope:** Live browser inspection of `https://globalhackmap.vercel.app/`, open-source repository audit (`yorkeccak/globalhackmap`), supplementary AU/UK/Global cyber-incident feed verification, and 30-day community signal pulse (11 Nov – 11 Dec 2026).
**Verification Policy:** Every URL, endpoint, schema field, and rate limit documented below was directly inspected via live browser actuation or verified web search results. Any detail not publicly verifiable is explicitly tagged `[UNVERIFIED]` with a stated operational assumption.

> Transcription note (added during build, 11 Dec 2026): this file was saved from the text Vimal pasted into Claude Duet. Tables were rebuilt from flattened text and bullet glyphs restored; wording is unchanged. One symbol lost in the paste is filled and marked `[FILLED]`.

## 1. Live Inspection of `https://globalhackmap.vercel.app/`

### 1.1 Product Architecture & Visual/UX Patterns

Inspected live via browser agent across `/`, `/check`, `/brief`, `/agents`, `/pricing`, `/country/AU`, `/country/GB`, `/feed.xml`, `/llms.txt`, and `/api/snapshot`, alongside its MIT-licensed repository (`https://github.com/yorkeccak/globalhackmap`).

- **Stack:** Next.js + `pnpm` + Mapbox 3D Globe (`NEXT_PUBLIC_MAPBOX_TOKEN`), backed by Valyu Search & DeepResearch APIs for news sweeps, AI briefs, and deep dossiers.
- **Visual Aesthetic:** Dark-mode threat-intelligence interface (charcoal/black canvas, high-contrast typography, semantic status dots: red = `Confirmed`/`Critical`, amber = `Reported`, white/grey outline = `Claimed`, crossed circle = `Disputed`, green = live heartbeat).
- **Layout Zones:**
  1. **Top Advisory Banner:** Dismissible critical alert bar with `Preview` dropdown and `Copy audit prompt` action.
  2. **Header Navigation:** Branding (`Global Hack Map · built on Valyu`), live `CVE WATCH` ticker pill, segmented nav (`Map`, `Am I affected?`, `Daily brief`, `Agents`, `Pricing`), GitHub link, and `Sign in`.
  3. **Collapsible Left Sidebar:** Live refresh indicator (`Live updated 12m ago`), timeframe toggles (`24h` / `7d` / `30d`), `ORGANISATIONS TRACKED` summary card with 14-day activity bar chart, clickable verification status filter pills, `⌘K` keyword search, quick actions (`What do you run?`, `Today's brief`, `Tour`), and 4 category tabs (`CVEs`, `Breaches`, `Malware`, `Outages`).
  4. **Main Canvas:** Full-viewport Mapbox 3D globe with pin callouts (victim name, status, record counts) and `Layers` controls.
  5. **Bottom `PATCH NOW` Carousel:** Collapsible horizontal strip of actively exploited flaws with plain-English attacker capability summaries and links to `/fix/<CVE-ID>` coding-agent runbooks.
- **Access & Quota Gating:** Anonymous users can view the map, CVE pages, RSS feed, MCP server, and 2 free dossiers per day (the `/pricing` and Medium docs mention 2–3 free dossiers/day; live UI showed `2 free dossiers left today`). Full dossiers and full `/check` results require a free Valyu account; AI DeepResearch reports consume Valyu credits (25 credits for fast report, 100 credits for standard PDF report). Direct navigation to `/incident/<id>` returned `PERMISSION_DENIED` in the unauthenticated browser session.

### 1.2 Verified Endpoints, Update Cadence & Underlying Data Schema

| Endpoint / Surface | Format | Auth | Observed Cadence / TTL | Verified Capabilities |
| --- | --- | --- | --- | --- |
| `https://globalhackmap.vercel.app/api/snapshot` | JSON | None | Revalidates ~10 min (`generatedAt` ISO timestamp) | Full live incident dataset (`id`, `victim`, `domain`, `sector`, `type`, `status`, `title`, `summary`, `actor`, `cves`, `country`, `city`, `lat`/`lon`, `geoBasis`, `date`/`updated`, `sources`, `origin`, `severity`, `confidence`, `records`/`recordsClaimed`) |
| `https://globalhackmap.vercel.app/feed.xml` | RSS 2.0 XML | None | `<ttl>10</ttl>` (10 minutes) | Recent incident feed linked from `/brief` |
| `https://globalhackmap.vercel.app/api/mcp` | Streamable HTTP MCP | None | Live against snapshot | 6 read-only tools: `get_situation`, `patch_now`, `search_incidents`, `get_incident`, `get_cve`, `check_stack` (supports `country` filter in `search_incidents`) |
| `https://globalhackmap.vercel.app/llms.txt` | Plain Text | None | Static/updated with releases | Machine-readable index of endpoints, statuses, and data sources |
| `https://globalhackmap.vercel.app/fix/<CVE-ID>` | Plain Text | None | Live | Plain-text remediation runbooks for Claude Code / Codex / Cursor |
| `https://globalhackmap.vercel.app/country/AU` & `/country/GB` | SSR HTML | None | Explicit UTC refresh timestamp | 30-day hit count, status breakdown, top sectors, named threat groups, dotted country map, newest-first incident list |

- **Underlying Upstream Sources Used by Global Hack Map:** CISA KEV, NVD, CVE.org, CIRCL, FIRST EPSS, GitHub Advisory Database, OSV, RansomLook (CC BY 4.0), SEC EDGAR 8-K filings, Georgia Tech IODA, Wikidata, and Valyu news sweep (runs every 6 hours; Daily Brief generated at `05:30 UTC`).
- **Verification Taxonomy (5 States):** `Confirmed` (acknowledged by victim, regulator, or filing), `Reported` (press coverage without official confirmation), `Claimed` (unverified threat-actor/leak-site claim), `Precautionary` (systems taken offline, no compromise stated), `Disputed` (reported and denied by organization).
- **Rate Limits / ToS on `globalhackmap.vercel.app/api/snapshot`:** `[UNVERIFIED]` No explicit rate-limit headers or commercial SLA are documented for the hosted Vercel endpoint. *Assumption:* Treat the hosted snapshot as a secondary/enrichment source polled conservatively (every 15 minutes with `If-None-Match` / `ETag` caching), and never as a single point of failure; self-host or ingest primary upstream feeds directly for production reliability.

### 1.3 Key Gaps Relative to AU/UK & Global-Vendor-Impact Use Cases

1. **No Combined AU + UK + Global-US-Servicing-AU/UK View:** The main globe sidebar has no country/region filter. Country views exist only as isolated static pages (`/country/AU`, `/country/GB`) that miss US-headquartered SaaS/cloud/enterprise vendors serving AU/UK customers.
2. **Single-Country Geo-Attribution (`geoBasis`: `tld` | `stated` | `hq`):** An incident at a US-headquartered vendor (e.g., Snowflake, CrowdStrike, Change Healthcare, DoorDash, HashiCorp) is pinned solely to `US`. Australian and UK teams cannot see whether a US breach impacts their local operations or customers.
3. **Zero Regulatory Compliance Context:** Neither the UI nor `/api/snapshot` models UK GDPR / ICO 72-hour breach reporting, Australian Privacy Act 1988 OAIC Notifiable Data Breaches (30-day assessment + "as soon as practicable" notification), or Australian Cyber Security Act 2024 s.27 (72-hour mandatory ransomware payment reporting).
4. **No Automated Supply-Chain Blast-Radius Mapping:** `/check` (`Am I affected?`) requires manual stack selection and does not visualize downstream vendor-to-customer cascading risk across AU/UK enterprises.
5. **Missing Primary AU/UK Government Feeds:** Ingests US SEC 8-K and CISA KEV, but omits ASD/ACSC (`cyber.gov.au`), OAIC (`oaic.gov.au`), UK NCSC (`ncsc.gov.uk`), and UK ICO (`ico.org.uk`).
6. **Static UI & Login Friction:** Uses fixed card/table/globe views regardless of incident type (a ransomware leak claim renders with the same layout structure as a critical zero-day or a confirmed PII breach) and gates anonymous users at 2 dossiers/day.

## 2. Verified Supplementary Data Sources (AU, UK & Global)

### 2.1 Source Verification Matrix

| Source | Jurisdiction / Scope | Verified Endpoint(s) | Format | Auth Required | Rate Limit / ToS / Operational Notes |
| --- | --- | --- | --- | --- | --- |
| ASD / ACSC (`cyber.gov.au`) | Australia (Official Alerts & Advisories) | `https://www.cyber.gov.au/rss/alerts`<br>`https://www.cyber.gov.au/rss/advisories`<br>`https://www.cyber.gov.au/rss/publications`<br>`https://www.cyber.gov.au/rss/news` | Structured RSS XML | None | Public government feeds (~1 post/week for alerts/advisories). Note: `/rss/threats` and `/rssfeed/2` observed stale/broken; use `/rss/alerts` and `/rss/advisories`. |
| OAIC (`oaic.gov.au`) | Australia (Privacy Regulator & NDB Scheme) | `https://www.oaic.gov.au/news/media-centre`<br>`https://www.oaic.gov.au/privacy/notifiable-data-breaches/notifiable-data-breaches-publications` | HTML (Media Releases) & Semi-annual Statistical Reports | None | No public per-breach real-time JSON API or verified RSS feed (`[UNVERIFIED]` whether undocumented RSS exists; assume HTML monitoring only). Media centre publishes formal investigation statements (e.g., VIQ Solutions, Latitude). |
| UK NCSC (`ncsc.gov.uk`) | United Kingdom (Official Threat Reports & Advisories) | `https://www.ncsc.gov.uk/api/1/services/v1/all-rss-feed.xml`<br>`https://www.ncsc.gov.au` (N/A — UK only)<br>`https://www.ncsc.gov.uk/api/1/services/v1/report-rss-feed.xml`<br>`https://www.ncsc.gov.uk/api/1/services/v1/news-rss-feed.xml`<br>`https://www.ncsc.gov.uk/api/1/services/v1/guidance-rss-feed.xml` | Structured RSS XML | None | Public UK Crown Copyright / Open Government Licence feeds (~2 posts/week on `all-rss-feed.xml`). Reliable, actively maintained. |
| UK ICO (`ico.org.uk`) | United Kingdom (Data Protection Regulator) | `https://ico.org.uk/action-weve-taken/enforcement/`<br>`https://ico.org.uk/action-weve-taken/complaints-and-concerns-data-sets/data-security-incident-trends/` | HTML (Enforcement) & Quarterly CSV/Excel datasets | None | Enforcement RSS is officially discontinued/unavailable (`ico.org.uk/global/rss-feeds/enforcement/` confirms redesign removal). Requires polite HTML polling for enforcement notices/reprimands (e.g., Ogi Networks, ACRO) and quarterly CSV ingest for sector trend baselines. |
| CISA KEV (`cisa.gov` / GitHub) | Global / US (Actively Exploited Vulnerabilities) | `https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json`<br>Mirror: `https://github.com/cisagov/kev-data` | Structured JSON & CSV | None | CC0 Public Domain. Updated weekdays during US Eastern hours; GitHub mirror syncs within minutes and provides git commit diff history. |
| Ransomware.live API-PRO | Global (Ransomware Leak Sites & Cyberattacks) | Base: `https://api-pro.ransomware.live`<br>Docs: `https://api-pro.ransomware.live/docs`<br>Verified paths: `GET /victims?year=YYYY&month=MM`, `GET /groups` | Structured JSON REST | Yes (`X-API-KEY` header; free registration at `ransomware.live/my`) | **Critical finding:** Legacy free `https://api.ransomware.live/v2/` is deprecated and returns aggressive HTTP 429 (verified via OpenCTI Issue #6911, Jul 2026). API-PRO provides 500,000 requests/month free per key. |
| RansomLook (`ransomlook.io`) | Global (Ransomware Leak Sites & Threat Actors) | Base: `https://www.ransomlook.io/api`<br>Docs: `https://www.ransomlook.io/doc/`<br>Verified paths: `GET /posts?days=7`, `GET /recent/500`, `GET /search?query=...`, `GET /group/<name>`, `GET /actor/<name>` | Structured JSON REST | None for read endpoints (Authorization key required only for `/export/{db_num}`) | CC BY 4.0. Exact unauthenticated rate limit `[UNVERIFIED]`. *Assumption:* Poll `GET /posts?days=7` at most once every 30 minutes with backoff. |
| Have I Been Pwned (HIBP) | Global (Verified Data Breach Catalog) | `https://haveibeenpwned.com/api/v3/breaches`<br>`https://haveibeenpwned.com/api/v3/breach/{name}`<br>RSS: `https://haveibeenpwned.com/feed/breaches/` | Structured JSON REST & RSS | None for public breach catalog & RSS (Paid `hibp-api-key` + `User-Agent` required for account/domain/stealer queries) | CC BY 4.0. Returns 19-property Breach schema (`DataClasses`, `PwnCount`, `Domain`, `IsVerified`). Exact rate limit on `/api/v3/breaches` `[UNVERIFIED]`; *Assumption:* Poll once every 6–24 hours with a descriptive `User-Agent` header. |
| iTnews Australia | Australia (Enterprise Tech & Breach News) | `https://www.itnews.com.au/RSS/rss.ashx` | Structured RSS XML | None | High-signal AU enterprise breach reporting (e.g., Woolworths, ASX-listed firms). Subject to standard editorial copyright (ingest metadata/headline/link only; never republish full article bodies). |
| BleepingComputer | Global / US / UK / AU (Breaking Cyber News) | `https://www.bleepingcomputer.com/feed/` | Structured RSS XML | None | High-frequency (~8 posts/day) breaking coverage of major breaches and zero-days. Ingest headline, timestamp, summary snippet, and canonical link only. |

### 2.2 Verified Regulatory Timelines (For Countdown & Compliance Modules)

- **UK GDPR / DPA 2018 & PECR (ICO):** Organizations must report notifiable personal data breaches to the ICO without undue delay and within **72 hours** of becoming aware of the breach (note: the UK Data (Use and Access) Act 2025 also harmonized PECR breach reporting from 24 hours to 72 hours as of August 2025). Source: `https://ico.org.uk/for-organisations/report-a-breach/personal-data-breach/personal-data-breaches-a-guide/`.
- **Australia Privacy Act 1988 — Notifiable Data Breaches (NDB) Scheme (OAIC):** Entities have a **30-day** maximum assessment window from reasonable grounds to suspect an eligible data breach to determine whether serious harm is likely, and must notify the OAIC and affected individuals **as soon as practicable** once confirmed. Source: `https://www.oaic.gov.au/privacy/notifiable-data-breaches/preventing-preparing-for-and-responding-to-data-breaches/data-breach-preparation-and-response/part-4-notifiable-data-breach-ndb-scheme`.
- **Australia Cyber Security Act 2024 (Section 27) — Mandatory Ransomware Payment Reporting (ASD/Home Affairs):** Reporting business entities (`[FILLED]` annual turnover above AUD $3 million — the threshold figure was lost in the paste, please check) or SOCI Act Part 2B critical infrastructure entities) must report any ransomware or cyber extortion payment within **72 hours** of making or becoming aware of the payment. Source: `https://www.cyber.gov.au/srp/ransomware-payment`.

## 3. Last-30-Days Community & Ecosystem Pulse (11 Nov – 11 Dec 2026)

- **Global Hack Map Reception:** Featured on DEV Community (12 Nov 2026) and Hackers Arise (9 Dec 2026). Security practitioners praised its honest separation of `Confirmed` vs. `Claimed` incidents, plain-English risk summaries, and agent-friendly surfaces (`/api/mcp`, `/fix/<CVE>`).
- **Recurring Community Pain Points (`r/AskNetsec`, `r/selfhosted`, GitHub):**
  - **Alert Duplication & Ownership Context:** Practitioners note that multi-feed aggregation without strict deduplication and ownership/reachability context creates SOC fatigue ("same findings keep coming back with every scan").
  - **API Deprecation & Retry Loops:** Production threat-intel connectors (e.g., OpenCTI's Ransomware.live connector) suffered catastrophic 429 failure loops when upstream free APIs were deprecated without circuit breakers or checkpoint persistence.
  - **High-Velocity Exploitation:** December 2026 Patch Tuesday (8–9 Dec 2026) saw CISA KEV and ACSC issue same-week critical alerts (e.g., Microsoft `.NET Framework` `CVE-2026-142748` on 9–10 Dec 2026) alongside active AU-targeted social-engineering campaigns via Microsoft Teams (ACSC alert, 10 Dec 2026), reinforcing the need for fast correlation between global CVEs and regional AU/UK advisories.

## 4. Key Unverified Items & Explicit Assumptions

| Item | Status | Operational Assumption for Implementation |
| --- | --- | --- |
| `globalhackmap.vercel.app/api/snapshot` rate limits & SLA | `[UNVERIFIED]` | Poll every 15 minutes max with `ETag`/`If-None-Match`; degrade gracefully to direct primary feeds if unavailable or schema-changed. |
| OAIC per-breach RSS or JSON API | `[UNVERIFIED]` | Assume none exists; monitor `oaic.gov.au/news/media-centre` via polite HTML polling (every 6 hours) and ingest semi-annual NDB stats manually/periodically. |
| RansomLook unauthenticated rate limits | `[UNVERIFIED]` | Poll `GET /api/posts?days=7` at most every 30 minutes with exponential backoff and circuit breaker. |
| HIBP `/api/v3/breaches` unauthenticated rate limits | `[UNVERIFIED]` | Poll once every 6 hours with explicit application `User-Agent` and local JSON cache; never expose HIBP calls directly from browser clients. |
| Automated global-US-to-AU/UK customer overlap database | `[UNVERIFIED]` (no single free public API) | Use a hybrid 2-tier Entity Footprint Registry: curated deterministic seed list (top 250 global SaaS/cloud/enterprise vendors with verified AU/UK presence, ASX/FTSE links, ABN/Companies House indicators) + cached LLM-assisted extraction grounded in cited public evidence. |
