import type { NormalizedItem } from "@/lib/schemas/incident";

export function makeItem(overrides: Partial<NormalizedItem> = {}): NormalizedItem {
  return {
    sourceName: "bleepingcomputer_rss",
    sourceKind: "press",
    externalId: `ext-${Math.random().toString(36).slice(2)}`,
    url: null,
    title: "Untitled",
    summary: "",
    publishedAt: "2026-12-01T00:00:00.000Z",
    victimName: null,
    victimDomain: null,
    country: null,
    sector: null,
    incidentType: "data_breach",
    cves: [],
    tierHint: "CREDIBLE_INTEL",
    claimingActor: null,
    recordsClaimed: null,
    recordsConfirmed: null,
    dataClasses: [],
    denial: false,
    ...overrides,
  };
}
