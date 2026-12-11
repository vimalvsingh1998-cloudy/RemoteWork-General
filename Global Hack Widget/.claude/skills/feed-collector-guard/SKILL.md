---
name: feed-collector-guard
description: Reliability checklist for Global Hack Widget feed collectors. Use when adding, changing or reviewing any file in src/lib/collectors/, the orchestrator, or the ingestion pipeline.
---
# Feed Collector Guard

Every collector in `src/lib/collectors/<source>.ts` must pass all of these before it is merged.

1. **Verified URL only.** The URL is listed in `research_notes.md` (sections 1.2 or 2.1). Copy it exactly. No guessed paths, no `.onion`, never `api.ransomware.live/v2`.
2. **Zod at the edge.** Raw JSON is parsed with a Zod schema in the collector. RSS and HTML are parsed with `fast-xml-parser` or `cheerio`, then the mapped item is validated with `NormalizedItemSchema`. A parse failure throws `CollectorError('SCHEMA_DRIFT')`; it never returns partial garbage.
3. **Polite HTTP.** Use `httpGet` from `types.ts`: honest `User-Agent` (`AU-UK-CyberIntel-Monitor/1.0 (+contact)`), timeout, conditional `ETag`/`If-None-Match` where the source supports it, `Retry-After` respected.
4. **Capped retries.** At most 3 attempts with jittered exponential backoff, then yield. No retry on 4xx except 429.
5. **Circuit breaker.** Failures move the breaker open with 15m → 1h → 4h backoff. An open breaker skips the source without touching the network. One source failing never stops the others.
6. **Cursor per batch.** The collector returns a new cursor (watermark date, last id or ETag); the orchestrator persists it in `collector_state` after each successful batch, so a crash never replays a full backfill.
7. **Secrets.** API keys come from env only and are never logged. A missing optional key returns status `skipped`, not an error.
8. **Sanitize.** Every title and summary goes through `sanitizeText` from `src/lib/security/pii-sanitizer.ts` before storage. Leak-site posts never carry sample data or leak links.
9. **Metadata only for press.** News feeds keep headline, timestamp, snippet and canonical link. Never full article bodies.
10. **Tier hint.** Official regulator or CERT → `CONFIRMED_OFFICIAL`; press and breach catalogs → `CREDIBLE_INTEL`; leak-site aggregators → `UNVERIFIED_CLAIM`. Leak-site victim details go to `claimed*` fields only.
11. **Tested.** Add a sample payload under `tests/fixtures/feeds/` and a parser test in `tests/unit/collectors.test.ts`.
