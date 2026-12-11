import { describe, expect, it } from "vitest";
import { applyLayoutOrder, planForQuery, planGenUI } from "@/lib/pipeline/genui-planner";
import { GenerativeUIPayloadSchema, type GenUIModule, type GenerativeUIPayload, type Lens, type ModuleType } from "@/lib/schemas/genui";
import {
  LEGAL_DISCLAIMER,
  UNVERIFIED_DISCLAIMER,
  emptyClaimedFacts,
  emptyVerifiedFacts,
  type EntityFootprint,
  type Incident,
  type SourceObservation,
} from "@/lib/schemas/incident";

// All organisations below are fictional.
const NOW = new Date("2026-12-02T00:00:00.000Z");
const LENSES: Lens[] = ["default", "ciso", "dpo", "supply_chain"];

let obsSeq = 0;
function obs(overrides: Partial<SourceObservation> = {}): SourceObservation {
  obsSeq++;
  return {
    id: `obs-${obsSeq}`,
    sourceName: "bleepingcomputer_rss",
    sourceKind: "press",
    externalId: `ext-${obsSeq}`,
    url: null,
    title: "Report about a fictional incident",
    summary: "",
    publishedAt: "2026-12-01T00:00:00.000Z",
    observedAt: "2026-12-01T00:05:00.000Z",
    tier: "CREDIBLE_INTEL",
    ...overrides,
  };
}

function makeIncident(overrides: Partial<Incident> = {}): Incident {
  return {
    id: "inc-1",
    canonicalKey: "key-1",
    title: "Quokka Freight data security incident",
    victimName: "Quokka Freight",
    normalizedDomain: "quokkafreight.example",
    country: "AU",
    sector: "logistics",
    incidentType: "data_breach",
    verificationTier: "CREDIBLE_INTEL",
    jurisdictionTags: ["AU_DOMESTIC"],
    relevanceScore: 70,
    relevanceReasons: ["AU-headquartered organisation"],
    summary: "",
    cves: [],
    firstSeenAt: "2026-12-01T00:00:00.000Z",
    awareAt: null,
    lastUpdatedAt: "2026-12-01T06:00:00.000Z",
    verifiedFacts: emptyVerifiedFacts(),
    claimedFacts: emptyClaimedFacts(),
    observations: [obs()],
    ...overrides,
  };
}

const unverifiedClaim = () =>
  makeIncident({
    id: "inc-claim",
    title: "Bramblewick Health listed by NightHeron group",
    victimName: "Bramblewick Health",
    verificationTier: "UNVERIFIED_CLAIM",
    incidentType: "ransomware",
    jurisdictionTags: ["UK_DOMESTIC"],
    claimedFacts: {
      claimingActor: "NightHeron",
      recordsClaimed: 500000,
      dataClassesClaimed: ["health_medical", "pii_gov_id"],
      extortionDeadline: "2026-12-08T00:00:00.000Z",
      claimSource: "Leak-site aggregator",
      claimedAt: "2026-11-30T00:00:00.000Z",
    },
    observations: [obs({ sourceName: "ransomlook_api", sourceKind: "leak_site_aggregator", tier: "UNVERIFIED_CLAIM", title: "Bramblewick Health" })],
  });

const ukBreach = () =>
  makeIncident({
    id: "inc-uk",
    title: "Thistledown Lettings discloses data security incident",
    victimName: "Thistledown Lettings",
    country: "GB",
    jurisdictionTags: ["UK_DOMESTIC"],
    verificationTier: "CONFIRMED_OFFICIAL",
    awareAt: "2026-12-01T00:00:00.000Z",
    verifiedFacts: { ...emptyVerifiedFacts(), recordsAffected: 12000, dataClasses: ["credentials"], statement: "We identified unauthorised access to a customer portal." },
    claimedFacts: { ...emptyClaimedFacts(), claimingActor: "GreyMarten", recordsClaimed: 480000 },
    observations: [
      obs({ sourceName: "ransomlook_api", sourceKind: "leak_site_aggregator", tier: "UNVERIFIED_CLAIM", publishedAt: "2026-11-30T00:00:00.000Z" }),
      obs({ sourceName: "uk_ico_enforcement", sourceKind: "official_regulator", tier: "CONFIRMED_OFFICIAL", publishedAt: "2026-12-01T12:00:00.000Z" }),
    ],
  });

const vulnAdvisory = () =>
  makeIncident({
    id: "inc-vuln",
    title: "Critical flaw in Wombatix Gateway",
    victimName: "Wombatix",
    incidentType: "vulnerability",
    verificationTier: "CONFIRMED_OFFICIAL",
    jurisdictionTags: ["AU_DOMESTIC"],
    cves: ["CVE-2026-12345"],
    observations: [obs({ sourceName: "cisa_kev_json", sourceKind: "vuln_catalog", tier: "CONFIRMED_OFFICIAL" })],
  });

const footprint: EntityFootprint = {
  domain: "kestrelcloud.example",
  name: "Kestrel Cloud",
  aliases: [],
  hqCountry: "US",
  operatesInAU: true,
  operatesInUK: true,
  serviceRelationship: "b2b_saas_vendor",
  sectors: ["software"],
  nexus: { auCustomers: true, ukCustomers: true, localEntity: true, cloudRegion: true, listedExposure: false },
  origin: "seed",
  confidence: 0.9,
  evidence: [],
  cachedAt: "2026-11-01T00:00:00.000Z",
};

const globalVendor = () =>
  makeIncident({
    id: "inc-global",
    title: "Kestrel Cloud reports unauthorised access",
    victimName: "Kestrel Cloud",
    country: "US",
    sector: "software",
    jurisdictionTags: ["US_GLOBAL_AU_IMPACT", "US_GLOBAL_UK_IMPACT"],
    relevanceReasons: ["Vendor serves AU and UK customers", "Picked up by ACSC"],
    verifiedFacts: { ...emptyVerifiedFacts(), dataClasses: ["source_code_keys"] },
    observations: [
      obs({ publishedAt: "2026-11-29T00:00:00.000Z" }),
      obs({ sourceName: "asd_acsc_rss", sourceKind: "official_cert", tier: "CONFIRMED_OFFICIAL", publishedAt: "2026-11-30T00:00:00.000Z" }),
    ],
  });

const fixtures = () => [unverifiedClaim(), ukBreach(), vulnAdvisory(), globalVendor()];
const types = (p: GenerativeUIPayload) => p.modules.map((m) => m.type);
function mod<T extends ModuleType>(p: GenerativeUIPayload, t: T): Extract<GenUIModule, { type: T }> | undefined {
  return p.modules.find((m): m is Extract<GenUIModule, { type: T }> => m.type === t);
}

describe("genui planner", () => {
  it("puts the meter first and the brief last for every lens, with priorities 0..n-1", () => {
    for (const inc of fixtures()) {
      for (const lens of LENSES) {
        const p = planGenUI(inc, { lens, now: NOW, footprint });
        const t = types(p);
        expect(t[0]).toBe("verification_meter");
        expect(t.at(-1)).toBe("executive_brief_composer");
        expect(p.modules.map((m) => m.priority)).toEqual(t.map((_, i) => i));
        expect(p.lens).toBe(lens);
        expect(p.generatedBy).toBe("rules");
      }
    }
  });

  it("orders modules by lens", () => {
    const inc = { ...globalVendor(), verifiedFacts: { ...emptyVerifiedFacts(), dataClasses: ["credentials" as const] } };
    expect(types(planGenUI(inc, { lens: "supply_chain", now: NOW, footprint }))).toEqual([
      "verification_meter", "blast_radius_tree", "jurisdiction_nexus", "signal_velocity_timeline", "data_exposure_card", "regulatory_countdown", "executive_brief_composer",
    ]);
    expect(types(planGenUI(inc, { lens: "dpo", now: NOW, footprint }))).toEqual([
      "verification_meter", "regulatory_countdown", "data_exposure_card", "signal_velocity_timeline", "jurisdiction_nexus", "blast_radius_tree", "executive_brief_composer",
    ]);
  });

  it("gives an unverified claim the exact disclaimer and the title prefix", () => {
    const p = planGenUI(unverifiedClaim(), { now: NOW });
    const meter = mod(p, "verification_meter");
    expect(meter?.props.disclaimer).toBe(UNVERIFIED_DISCLAIMER);
    expect(meter?.props.title.startsWith("Unverified Claim: ")).toBe(true);
    expect(p.title.startsWith("Unverified Claim: ")).toBe(true);
    expect(mod(p, "executive_brief_composer")?.props.isUnverified).toBe(true);
    expect(mod(planGenUI(ukBreach(), { now: NOW }), "verification_meter")?.props.disclaimer).toBeNull();
  });

  it("keeps claimed numbers and the actor name out of the brief tabs but in quarantine", () => {
    for (const inc of [unverifiedClaim(), ukBreach()]) {
      const brief = mod(planGenUI(inc, { now: NOW }), "executive_brief_composer");
      expect(brief).toBeDefined();
      const text = Object.values(brief!.props.tabs).join("\n");
      const actor = inc.claimedFacts.claimingActor!;
      const n = inc.claimedFacts.recordsClaimed!;
      expect(text).not.toContain(actor);
      expect(text).not.toContain(n.toLocaleString("en-AU"));
      expect(text).not.toContain(String(n));
      const quarantine = brief!.props.quarantinedClaims.join("\n");
      expect(quarantine).toContain(actor);
      expect(quarantine).toContain(`${actor} claims to hold ${n.toLocaleString("en-AU")} records`);
    }
  });

  it("says nothing is confirmed and does not name the organisation when there are no verified facts", () => {
    const brief = mod(planGenUI(unverifiedClaim(), { now: NOW }), "executive_brief_composer");
    const text = Object.values(brief!.props.tabs).join("\n");
    expect(text).toMatch(/nothing has been confirmed/i);
    expect(text).not.toContain("Bramblewick");
  });

  it("adds an attributed contradiction when claimed and confirmed figures differ", () => {
    const meter = mod(planGenUI(ukBreach(), { now: NOW }), "verification_meter");
    expect(meter?.props.contradictions).toContain("Threat actor claims 480,000 records; confirmed figure is 12,000.");
    expect(meter?.props.corroboration).toEqual({ official: 1, press: 0, leakSites: 1, other: 0 });
    const disputed = mod(planGenUI(makeIncident({ verificationTier: "DISPUTED" }), { now: NOW }), "verification_meter");
    expect(disputed?.props.contradictions).toContain("The organisation or a regulator has disputed this report.");
  });

  it("shows a countdown for a UK personal-data breach and not for a vulnerability advisory", () => {
    const uk = mod(planGenUI(ukBreach(), { now: NOW }), "regulatory_countdown");
    expect(uk?.props.timers.map((t) => t.regime)).toEqual(["UK_ICO_72H"]);
    expect(uk?.props.disclaimer).toBe(LEGAL_DISCLAIMER);
    const dpo = mod(planGenUI(ukBreach(), { now: NOW }), "executive_brief_composer")?.props.tabs.dpo;
    expect(dpo).toContain(LEGAL_DISCLAIMER);
    expect(types(planGenUI(vulnAdvisory(), { now: NOW }))).not.toContain("regulatory_countdown");
  });

  it("adds the blast tree and nexus for US_GLOBAL tags", () => {
    const p = planGenUI(globalVendor(), { now: NOW, footprint });
    const blast = mod(p, "blast_radius_tree");
    const nexus = mod(p, "jurisdiction_nexus");
    expect(blast).toBeDefined();
    expect(nexus).toBeDefined();
    const labels = blast!.props.nodes.map((n) => n.label);
    expect(labels).toContain("AU/UK cloud region");
    expect(labels).toContain("AU software organisations");
    expect(labels).toContain("UK software organisations");
    const ids = new Set(blast!.props.nodes.map((n) => n.id));
    for (const a of blast!.props.actions) for (const id of a.appliesTo) expect(ids.has(id)).toBe(true);
    expect(nexus!.props.signals.map((s) => s.key)).toEqual(["customer_base", "local_entity", "cloud_residency", "regulatory_nexus", "listed_exposure", "local_pickup"]);
    const present = Object.fromEntries(nexus!.props.signals.map((s) => [s.key, s.present]));
    expect(present).toEqual({ customer_base: true, local_entity: true, cloud_residency: true, regulatory_nexus: true, listed_exposure: false, local_pickup: true });
    expect(nexus!.props.trace.deterministic).toEqual(globalVendor().relevanceReasons);

    const vuln = planGenUI(vulnAdvisory(), { now: NOW });
    expect(types(vuln)).toContain("blast_radius_tree");
    expect(types(vuln)).not.toContain("jurisdiction_nexus");
    expect(mod(vuln, "blast_radius_tree")!.props.nodes.some((n) => n.kind === "cve" && n.label === "CVE-2026-12345")).toBe(true);
    expect(types(planGenUI(ukBreach(), { now: NOW }))).not.toContain("blast_radius_tree");
  });

  it("adds the data exposure card with the right basis", () => {
    const verified = mod(planGenUI(ukBreach(), { now: NOW }), "data_exposure_card");
    expect(verified?.props.basis).toBe("verified");
    const claimed = mod(planGenUI(unverifiedClaim(), { now: NOW }), "data_exposure_card");
    expect(claimed?.props.basis).toBe("claimed");
    expect(claimed?.props.items.map((i) => i.dataClass)).toEqual(["health_medical", "pii_gov_id"]);
    for (const item of claimed!.props.items) expect(item.steps.length).toBeGreaterThanOrEqual(2);
    expect(types(planGenUI(vulnAdvisory(), { now: NOW }))).not.toContain("data_exposure_card");
  });

  it("adds the timeline only with two or more observations", () => {
    expect(types(planGenUI(unverifiedClaim(), { now: NOW }))).not.toContain("signal_velocity_timeline");
    const t = mod(planGenUI(ukBreach(), { now: NOW }), "signal_velocity_timeline");
    expect(t?.props.events.map((e) => e.stage)).toEqual(["claim", "official"]);
    expect(t?.props.timeToConfirmationHours).toBe(36);
    expect(t?.props.deltas[0]).toContain("GreyMarten claims 480,000 records");
  });

  it("applyLayoutOrder keeps the meter first and the brief last and never adds modules", () => {
    const base = planGenUI({ ...globalVendor(), incidentType: "outage" }, { now: NOW, footprint });
    expect(types(base)).not.toContain("regulatory_countdown");
    const out = applyLayoutOrder(base, ["executive_brief_composer", "regulatory_countdown", "signal_velocity_timeline", "verification_meter", "blast_radius_tree"]);
    expect(out.generatedBy).toBe("llm");
    expect(types(out)[0]).toBe("verification_meter");
    expect(types(out).at(-1)).toBe("executive_brief_composer");
    expect([...types(out)].sort()).toEqual([...types(base)].sort());
    expect(types(out)).not.toContain("regulatory_countdown");
    expect(types(out).slice(1, 3)).toEqual(["signal_velocity_timeline", "blast_radius_tree"]);
    expect(out.modules.map((m) => m.priority)).toEqual(out.modules.map((_, i) => i));
    expect(applyLayoutOrder(base, []).modules.map((m) => m.type)).toEqual(types(base));
  });

  it("planForQuery handles zero, one and several incidents", () => {
    const none = planForQuery([], { title: "UK ransomware this week", now: NOW });
    expect(none.incidentId).toBeNull();
    expect(none.modules).toEqual([]);
    expect(none.notice).toBe("No incidents matched this query.");

    const one = planForQuery([ukBreach()], { title: "q", now: NOW });
    expect(one.incidentId).toBe("inc-uk");
    expect(one.title).toBe(ukBreach().title);

    const many = planForQuery([globalVendor(), ukBreach(), vulnAdvisory(), unverifiedClaim()], { title: "Vendor incidents", now: NOW });
    expect(many.incidentId).toBe("inc-global");
    expect(many.title).toBe("Vendor incidents");
    expect(many.notice).toBe("Showing the top match of 4 incidents.");
  });

  it("every payload passes the schema, including oversized input", () => {
    const huge = makeIncident({
      title: "X".repeat(900),
      victimName: "Y".repeat(500),
      sector: "Z".repeat(300),
      jurisdictionTags: ["US_GLOBAL_AU_IMPACT", "US_GLOBAL_UK_IMPACT"],
      incidentType: "vulnerability",
      relevanceReasons: Array.from({ length: 30 }, (_, i) => `Reason ${i} ${"r".repeat(500)}`),
      cves: Array.from({ length: 25 }, (_, i) => `CVE-2026-${String(10000 + i)}`),
      verifiedFacts: { ...emptyVerifiedFacts(), statement: "S".repeat(1000), dataClasses: ["credentials", "pii_gov_id", "financial_payment", "health_medical", "source_code_keys"] },
      observations: Array.from({ length: 50 }, (_, i) => obs({ title: "T".repeat(600), publishedAt: new Date(Date.UTC(2026, 10, 1) + i * 3_600_000).toISOString() })),
    });
    for (const inc of [...fixtures(), huge]) {
      for (const lens of LENSES) {
        expect(GenerativeUIPayloadSchema.safeParse(planGenUI(inc, { lens, now: NOW, footprint })).success).toBe(true);
        expect(GenerativeUIPayloadSchema.safeParse(planGenUI(inc, { lens, now: NOW, footprint: null })).success).toBe(true);
      }
    }
  });

  it("plans 100 incidents in well under 150ms each", () => {
    const list = Array.from({ length: 100 }, (_, i) => ({ ...fixtures()[i % 4]!, id: `inc-${i}` }));
    const start = performance.now();
    for (const inc of list) planGenUI(inc, { now: NOW, footprint });
    const avg = (performance.now() - start) / list.length;
    expect(avg).toBeLessThan(150);
  });
});
