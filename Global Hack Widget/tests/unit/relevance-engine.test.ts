import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { loadSeedIndex } from "@/lib/pipeline/footprint-resolver";
import { assessItem } from "@/lib/pipeline/ingest";
import { scoreStageA } from "@/lib/pipeline/relevance-engine";
import type { CollectorName } from "@/lib/schemas/incident";
import { makeItem } from "./helpers";

interface GoldenCase {
  id: string;
  label: "AU" | "UK" | "US_SERVICING" | "US_NOISE";
  expectRelevant: boolean;
  input: { sourceName: CollectorName; victimName: string | null; victimDomain: string | null; country: string | null; title: string; summary: string };
}

const golden = JSON.parse(readFileSync(resolve(__dirname, "../fixtures/au-uk-relevance-golden.json"), "utf8")) as { cases: GoldenCase[] };
const index = loadSeedIndex();

function run(c: GoldenCase) {
  const kind = c.input.sourceName === "cisa_kev_json" ? "vuln_catalog" : "press";
  return assessItem(makeItem({ ...c.input, sourceKind: kind, externalId: c.id }), index).relevance;
}

describe("seed footprint registry", () => {
  it("holds at least 250 vendors", () => {
    expect(index.size).toBeGreaterThanOrEqual(250);
  });
});

describe("Stage A relevance on the 40-case golden fixture", () => {
  const results = golden.cases.map((c) => ({ c, r: run(c) }));
  const tp = results.filter(({ c, r }) => c.expectRelevant && r.included).length;
  const fp = results.filter(({ c, r }) => !c.expectRelevant && r.included).length;
  const fn = results.filter(({ c, r }) => c.expectRelevant && !r.included).length;
  const precision = tp / (tp + fp || 1);
  const recall = tp / (tp + fn || 1);

  it("has 10 cases in each of the four groups", () => {
    for (const label of ["AU", "UK", "US_SERVICING", "US_NOISE"]) {
      expect(golden.cases.filter((c) => c.label === label)).toHaveLength(10);
    }
  });

  it(`meets precision >= 0.90 and recall >= 0.85 (precision ${precision.toFixed(3)}, recall ${recall.toFixed(3)})`, () => {
    const misses = results.filter(({ c, r }) => c.expectRelevant !== r.included).map(({ c, r }) => `${c.id}:${r.score}`);
    console.info(`golden metrics: tp=${tp} fp=${fp} fn=${fn} precision=${precision.toFixed(3)} recall=${recall.toFixed(3)} misclassified=[${misses.join(", ")}]`);
    expect(precision).toBeGreaterThanOrEqual(0.9);
    expect(recall).toBeGreaterThanOrEqual(0.85);
  });

  it("tags domestic cases with the right jurisdiction", () => {
    for (const { c, r } of results) {
      if (c.label === "AU" && r.included) expect(r.tags).toContain("AU_DOMESTIC");
      if (c.label === "UK" && r.included) expect(r.tags.some((t) => t === "UK_DOMESTIC" || t === "US_GLOBAL_UK_IMPACT")).toBe(true);
    }
  });

  it("tags cross-border cases as US/global impact, not domestic", () => {
    const kev = results.find(({ c }) => c.id === "us-au-01");
    expect(kev?.r.tags).toEqual(expect.arrayContaining(["US_GLOBAL_AU_IMPACT", "US_GLOBAL_UK_IMPACT"]));
    expect(kev?.r.tags).not.toContain("AU_DOMESTIC");
  });
});

describe("Stage A rules", () => {
  it("rejects a local US entity with no AU/UK link as hard noise", () => {
    const r = scoreStageA({ sourceName: "ransomlook_api", victimName: "Elm County Public Schools", victimDomain: null, country: "US", title: "Elm County Public Schools listed", summary: "" }, null);
    expect(r).toMatchObject({ score: 0, hardNoise: true, included: false, tags: ["NOISE_EXCLUDED"] });
  });

  it("keeps a local-sounding US entity when the text names an AU/UK signal", () => {
    const r = scoreStageA({ sourceName: "bleepingcomputer_rss", victimName: "Elm County Credit Union", victimDomain: null, country: "US", title: "Breach", summary: "Members include Australian customers; the OAIC was told." }, null);
    expect(r.hardNoise).toBe(false);
    expect(r.score).toBe(60);
    expect(r.included).toBe(true);
  });

  it("caps textual signals at +60 and the total at 100", () => {
    const r = scoreStageA({ sourceName: "ransomlook_api", victimName: "Acme", victimDomain: "acme.com.au", country: null, title: "OAIC APRA ASIC ICO NCSC FCA", summary: "" }, null);
    expect(r.score).toBe(100);
  });

  it("marks the 20–69 ambiguous zone for Stage B", () => {
    const r = scoreStageA({ sourceName: "bleepingcomputer_rss", victimName: "Nowhere SaaS", victimDomain: "nowhere.io", country: null, title: "Breach", summary: "Notified the OAIC." }, null);
    expect(r.score).toBe(30);
    expect(r.needsStageB).toBe(true);
    expect(r.included).toBe(false);
  });

  it("runs well under 5ms per incident", () => {
    const input = { sourceName: "bleepingcomputer_rss" as const, victimName: "Microsoft", victimDomain: null, country: null, title: "Microsoft patches exploited flaw", summary: "" };
    const t0 = performance.now();
    for (let i = 0; i < 1000; i += 1) scoreStageA(input, null);
    expect((performance.now() - t0) / 1000).toBeLessThan(5);
  });
});
