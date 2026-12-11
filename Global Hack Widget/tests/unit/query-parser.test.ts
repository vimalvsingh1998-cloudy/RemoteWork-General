import { describe, expect, it } from "vitest";
import { LlmQueryFiltersSchema, parseQueryDeterministic, parseQueryWithLlm, QueryFiltersSchema, type QueryLlm } from "@/lib/pipeline/query-parser";

describe("parseQueryDeterministic", () => {
  it("parses a UK sector query with a 30-day window", () => {
    expect(parseQueryDeterministic("UK healthcare breaches in the last 30 days")).toEqual({ jurisdiction: "UK", type: "data_breach", days: 30, q: "health" });
  });
  it("parses ransomware in Australia this week", () => {
    expect(parseQueryDeterministic("ransomware in Australia this week")).toEqual({ jurisdiction: "AU", type: "ransomware", days: 7 });
  });
  it("puts a CVE id into q and marks it a vulnerability", () => {
    expect(parseQueryDeterministic("CVE-2099-1234")).toEqual({ type: "vulnerability", q: "CVE-2099-1234" });
    expect(parseQueryDeterministic("anyone exploiting cve-2099-1234 in the uk?")).toMatchObject({ jurisdiction: "UK", q: "CVE-2099-1234" });
  });
  it("reads leak-site claims as unverified, not as a breach type", () => {
    expect(parseQueryDeterministic("unverified leak site claims")).toEqual({ tier: "UNVERIFIED_CLAIM" });
  });
  it("handles cross-border, confirmed and time words", () => {
    expect(parseQueryDeterministic("confirmed supply chain incidents this quarter")).toEqual({ jurisdiction: "US_CROSS_BORDER", tier: "CONFIRMED_OFFICIAL", days: 90 });
    expect(parseQueryDeterministic("NHS outages in the past 24 hours")).toMatchObject({ jurisdiction: "UK", days: 1 });
    expect(parseQueryDeterministic("OAIC notifiable breaches at banks last month")).toEqual({ jurisdiction: "AU", type: "data_breach", days: 30, q: "financ" });
  });
  it("leaves jurisdiction open when both AU and UK are named", () => {
    expect(parseQueryDeterministic("university breaches in Australia and the UK").jurisdiction).toBeUndefined();
  });
  it("uses a short leftover phrase as the keyword", () => {
    expect(parseQueryDeterministic("Harbourline breaches")).toEqual({ type: "data_breach", q: "harbourline" });
    expect(parseQueryDeterministic("show me the latest incidents")).toEqual({});
  });
  it("derives a window from a since-date", () => {
    expect(parseQueryDeterministic("ransomware since 2026-12-01", new Date("2026-12-10T00:00:00Z")).days).toBe(30);
  });
  it("always returns filters that pass the schema", () => {
    for (const p of ["", "%%%___", "a".repeat(500), "UK UK UK ransomware breach CVE-2024-12345 today"]) {
      expect(QueryFiltersSchema.safeParse(parseQueryDeterministic(p)).success).toBe(true);
    }
  });
  it("runs in well under 5 ms on average", () => {
    const prompts = [
      "UK healthcare breaches in the last 30 days",
      "ransomware in Australia this week",
      "CVE-2099-1234",
      "unverified leak site claims",
      "Show unverified ransomware claims hitting UK supply-chain vendors this week",
    ];
    for (const p of prompts) parseQueryDeterministic(p);
    const runs = 1000;
    const t0 = performance.now();
    for (let i = 0; i < runs; i++) parseQueryDeterministic(prompts[i % prompts.length]!);
    expect((performance.now() - t0) / runs).toBeLessThan(5);
  });
});

describe("parseQueryWithLlm", () => {
  it("returns null with no key", async () => {
    expect(await parseQueryWithLlm("ransomware in Australia", { env: { LLM_API_KEY: "" } })).toBeNull();
  });
  it("maps nulls away and cleans q", async () => {
    const llm: QueryLlm = async () => ({ jurisdiction: "AU", tier: null, type: "ransomware", days: 7, q: "50%_off" });
    expect(await parseQueryWithLlm("x", { llm })).toEqual({ jurisdiction: "AU", type: "ransomware", days: 7, q: "50off" });
  });
  it("returns null on invalid output or a thrown error", async () => {
    const bad = (async () => ({ jurisdiction: "FR", tier: null, type: null, days: 3, q: null })) as unknown as QueryLlm;
    expect(await parseQueryWithLlm("x", { llm: bad })).toBeNull();
    const boom: QueryLlm = async () => {
      throw new Error("down");
    };
    expect(await parseQueryWithLlm("x", { llm: boom })).toBeNull();
    expect(LlmQueryFiltersSchema.safeParse({ jurisdiction: null, tier: null, type: null, days: null, q: null }).success).toBe(true);
  });
});
