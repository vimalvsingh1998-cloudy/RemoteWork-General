import { describe, expect, it } from "vitest";
import { computeTimers } from "@/lib/pipeline/regulatory-timers";
import { RegulatoryTimerSchema } from "@/lib/schemas/genui";

const start = "2026-12-01T00:00:00.000Z";

describe("regulatory timers", () => {
  it("UK personal data breach gets the ICO 72-hour window", () => {
    const t = computeTimers({ jurisdictionTags: ["UK_DOMESTIC"], incidentType: "data_breach", dataClasses: ["credentials"], awareAt: start, firstSeenAt: start }, new Date("2026-12-02T00:00:00Z"));
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ regime: "UK_ICO_72H", deadlineAt: "2026-12-04T00:00:00.000Z", elapsedNote: "48 hours remaining" });
    expect(() => RegulatoryTimerSchema.parse(t[0])).not.toThrow();
  });

  it("AU ransomware with personal data gets both the OAIC 30-day and the s.27 72-hour timers", () => {
    const t = computeTimers({ jurisdictionTags: ["AU_DOMESTIC"], incidentType: "ransomware", dataClasses: ["pii_gov_id"], awareAt: null, firstSeenAt: start }, new Date("2026-12-10T00:00:00Z"));
    expect(t.map((x) => x.regime)).toEqual(["AU_OAIC_30D", "AU_RANSOM_72H"]);
    expect(t[0]?.deadlineAt).toBe("2026-12-31T00:00:00.000Z");
    expect(t[1]?.elapsedNote).toMatch(/elapsed/i);
    expect(t[1]?.basis).toMatch(/payment time unknown/);
  });

  it("a cross-border vendor breach affecting both countries gets ICO and OAIC timers", () => {
    const t = computeTimers({ jurisdictionTags: ["US_GLOBAL_AU_IMPACT", "US_GLOBAL_UK_IMPACT"], incidentType: "data_breach", dataClasses: [], awareAt: start, firstSeenAt: start });
    expect(t.map((x) => x.regime).sort()).toEqual(["AU_OAIC_30D", "UK_ICO_72H"]);
  });

  it("a vulnerability advisory gets no timers", () => {
    expect(computeTimers({ jurisdictionTags: ["AU_DOMESTIC"], incidentType: "vulnerability", dataClasses: [], awareAt: start, firstSeenAt: start })).toEqual([]);
  });
});
