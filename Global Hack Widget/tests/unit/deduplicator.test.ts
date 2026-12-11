import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import type { DB } from "@/db";
import { canonicalKey, findMatch, jaroWinkler, normalizeDomain, normalizeVictimName, promoteTier } from "@/lib/pipeline/deduplicator";
import { loadSeedIndex } from "@/lib/pipeline/footprint-resolver";
import { ingestItems, splitFacts } from "@/lib/pipeline/ingest";
import { getIncident, listIncidents } from "@/lib/incident-repo";
import { makeItem } from "./helpers";

describe("normalisation", () => {
  it("reduces domains to eTLD+1", () => {
    expect(normalizeDomain("https://www.Portal.Example.com.au/login")).toBe("example.com.au");
    expect(normalizeDomain("mail.nhs.uk")).toBe("mail.nhs.uk");
    expect(normalizeDomain("Example Corp")).toBeNull();
  });
  it("strips legal suffixes from names", () => {
    expect(normalizeVictimName("Wattle Credit Pty Ltd")).toBe("wattle credit");
    expect(normalizeVictimName("Albion Games PLC")).toBe("albion games");
    expect(normalizeVictimName("Northwind Group Holdings Inc.")).toBe("northwind");
  });
  it("computes Jaro-Winkler like the reference values", () => {
    expect(jaroWinkler("martha", "marhta")).toBeCloseTo(0.961, 3);
    expect(jaroWinkler("dixon", "dicksonx")).toBeCloseTo(0.813, 3);
    expect(jaroWinkler("abc", "abc")).toBe(1);
  });
});

describe("matching", () => {
  const base = { id: "i1", normalizedDomain: "harbourline.com.au", victimName: "Harbourline Freight", sector: "logistics", cves: [], incidentType: "ransomware" as const, firstSeenAt: "2026-12-01T00:00:00Z" };
  const probe = { normalizedDomain: "harbourline.com.au", victimName: "Harbourline", sector: null, cves: [], incidentType: "data_breach" as const, publishedAt: "2026-12-05T00:00:00Z" };

  it("matches the same domain within 14 days with a compatible type", () => {
    expect(findMatch(probe, [base])).toEqual({ id: "i1", kind: "exact_domain" });
  });
  it("does not match outside the 14-day window", () => {
    expect(findMatch({ ...probe, publishedAt: "2026-12-20T00:00:00Z" }, [base])).toBeNull();
  });
  it("does not merge a vulnerability into a ransomware incident", () => {
    expect(findMatch({ ...probe, incidentType: "vulnerability" }, [base])).toBeNull();
  });
  it("fuzzy-matches names at >= 0.92 only with a shared sector or CVE", () => {
    const p = { normalizedDomain: null, victimName: "Harbourline Freight Pty Ltd", sector: "logistics", cves: [], incidentType: "ransomware" as const, publishedAt: "2026-12-03T00:00:00Z" };
    expect(findMatch(p, [base])).toEqual({ id: "i1", kind: "fuzzy_name" });
    expect(findMatch({ ...p, sector: "retail" }, [base])).toBeNull();
    expect(findMatch({ ...p, victimName: "Harbour Lights Cafe" }, [base])).toBeNull();
  });
  it("builds stable canonical keys", () => {
    const k = canonicalKey({ ...probe, sourceName: "x", externalId: "y" });
    expect(k).toBe("d:harbourline.com.au:data_breach:2026-12-05");
  });
});

describe("tier promotion", () => {
  it("only moves upward", () => {
    expect(promoteTier("UNVERIFIED_CLAIM", "CREDIBLE_INTEL", false)).toBe("CREDIBLE_INTEL");
    expect(promoteTier("CONFIRMED_OFFICIAL", "UNVERIFIED_CLAIM", false)).toBe("CONFIRMED_OFFICIAL");
  });
  it("moves to DISPUTED on a denial, and only an official confirmation lifts it back", () => {
    expect(promoteTier("UNVERIFIED_CLAIM", "CREDIBLE_INTEL", true)).toBe("DISPUTED");
    expect(promoteTier("DISPUTED", "CREDIBLE_INTEL", false)).toBe("DISPUTED");
    expect(promoteTier("DISPUTED", "CONFIRMED_OFFICIAL", false)).toBe("CONFIRMED_OFFICIAL");
  });
});

describe("fact separation", () => {
  it("writes leak-site assertions only to claimedFacts", () => {
    const { verified, claimed } = splitFacts(makeItem({ tierHint: "UNVERIFIED_CLAIM", claimingActor: "akira", recordsClaimed: 500000, dataClasses: ["pii_gov_id"] }));
    expect(verified).toEqual({ recordsAffected: null, dataClasses: [], statement: null, disclosedAt: null, sourceUrls: [] });
    expect(claimed).toMatchObject({ claimingActor: "akira", recordsClaimed: 500000, dataClassesClaimed: ["pii_gov_id"] });
  });
});

describe("ingest against a real libSQL database", () => {
  let dir: string;
  let db: DB;
  const index = loadSeedIndex();
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "ghw-"));
    const client = createClient({ url: `file:${join(dir, "t.db")}` });
    db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder: join(__dirname, "../../drizzle") });
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("merges a claim and a later confirmation into one incident, promoting the tier without losing the claim", async () => {
    const claim = makeItem({ sourceName: "ransomlook_api", sourceKind: "leak_site_aggregator", externalId: "c1", tierHint: "UNVERIFIED_CLAIM", incidentType: "ransomware", title: "Wattle Credit listed on leak site", victimName: "Wattle Credit", victimDomain: "wattlecredit.com.au", claimingActor: "akira", recordsClaimed: 500000, publishedAt: "2026-12-01T00:00:00.000Z" });
    const press = makeItem({ sourceName: "itnews_au_rss", externalId: "p1", tierHint: "CREDIBLE_INTEL", incidentType: "data_breach", title: "Wattle Credit confirms cyber attack", victimName: "Wattle Credit Pty Ltd", victimDomain: "wattlecredit.com.au", recordsConfirmed: 12000, dataClasses: ["pii_gov_id"], publishedAt: "2026-12-03T00:00:00.000Z" });
    const first = await ingestItems(db, [claim], index, new Date("2026-12-01T01:00:00Z"));
    const second = await ingestItems(db, [press, press], index, new Date("2026-12-03T01:00:00Z"));
    expect(first).toMatchObject({ inserted: 1, merged: 0 });
    expect(second).toMatchObject({ inserted: 0, merged: 1, duplicates: 1 });
    const page = await listIncidents(db, { jurisdiction: "AU" }, new Date("2026-12-04T00:00:00Z"));
    expect(page.totalCount).toBe(1);
    const inc = await getIncident(db, page.items[0]!.id);
    expect(inc).toMatchObject({ verificationTier: "CREDIBLE_INTEL", title: "Wattle Credit confirms cyber attack", awareAt: "2026-12-03T00:00:00.000Z" });
    expect(inc?.verifiedFacts.recordsAffected).toBe(12000);
    expect(inc?.claimedFacts).toMatchObject({ claimingActor: "akira", recordsClaimed: 500000 });
    expect(inc?.observations.map((o) => o.sourceName)).toEqual(["ransomlook_api", "itnews_au_rss"]);
  });

  it("stores noise but leaves it out of the feed", async () => {
    await ingestItems(db, [makeItem({ externalId: "n1", title: "Elm County Schools breach", victimName: "Elm County School District", country: "US" })], index);
    const page = await listIncidents(db, {});
    expect(page.items.some((i) => i.victimName === "Elm County School District")).toBe(false);
  });
});
