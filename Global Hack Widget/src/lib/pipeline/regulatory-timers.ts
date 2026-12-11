import type { DataClass, IncidentType, JurisdictionTag } from "@/lib/schemas/incident";
import type { RegulatoryTimer } from "@/lib/schemas/genui";

const HOUR = 3_600_000;

export interface TimerInput {
  jurisdictionTags: JurisdictionTag[];
  incidentType: IncidentType;
  dataClasses: DataClass[];
  awareAt: string | null;
  firstSeenAt: string;
}

const PERSONAL: DataClass[] = ["credentials", "pii_gov_id", "financial_payment", "health_medical"];

const isUK = (t: JurisdictionTag[]) => t.includes("UK_DOMESTIC") || t.includes("US_GLOBAL_UK_IMPACT");
const isAU = (t: JurisdictionTag[]) => t.includes("AU_DOMESTIC") || t.includes("US_GLOBAL_AU_IMPACT");

function elapsedNote(deadline: Date, now: Date, elapsedText: string): string {
  const ms = deadline.getTime() - now.getTime();
  if (ms <= 0) return elapsedText;
  const h = Math.floor(ms / HOUR);
  return h > 72 ? `${Math.floor(h / 24)} days remaining` : `${h} hours remaining`;
}

/**
 * Statutory windows from research_notes §2.2. These track the public clock only:
 * the organisation's own awareness or payment time is not known to us.
 */
export function computeTimers(input: TimerInput, now: Date = new Date()): RegulatoryTimer[] {
  const personal = input.dataClasses.some((d) => PERSONAL.includes(d)) || input.incidentType === "data_breach";
  const startIso = input.awareAt ?? input.firstSeenAt;
  const start = new Date(startIso);
  const basis = input.awareAt ? "From the first official or credible report" : "From when this tracker first saw it";
  const timers: RegulatoryTimer[] = [];

  if (isUK(input.jurisdictionTags) && personal) {
    const deadline = new Date(start.getTime() + 72 * HOUR);
    timers.push({
      regime: "UK_ICO_72H",
      label: "ICO personal data breach report",
      authority: "ICO",
      startsAt: start.toISOString(),
      deadlineAt: deadline.toISOString(),
      windowHours: 72,
      basis,
      elapsedNote: elapsedNote(deadline, now, "Window elapsed — monitor ICO enforcement"),
    });
  }
  if (isAU(input.jurisdictionTags) && personal) {
    const deadline = new Date(start.getTime() + 30 * 24 * HOUR);
    timers.push({
      regime: "AU_OAIC_30D",
      label: "OAIC NDB assessment window",
      authority: "OAIC",
      startsAt: start.toISOString(),
      deadlineAt: deadline.toISOString(),
      windowHours: 720,
      basis: `${basis}; notify as soon as practicable once confirmed`,
      elapsedNote: elapsedNote(deadline, now, "Assessment window elapsed — notification due as soon as practicable"),
    });
  }
  if (isAU(input.jurisdictionTags) && input.incidentType === "ransomware") {
    const deadline = new Date(start.getTime() + 72 * HOUR);
    timers.push({
      regime: "AU_RANSOM_72H",
      label: "Ransomware payment report (s.27)",
      authority: "ASD / Home Affairs",
      startsAt: start.toISOString(),
      deadlineAt: deadline.toISOString(),
      windowHours: 72,
      basis: "Applies only if a payment is made; payment time unknown, shown from first report",
      elapsedNote: elapsedNote(deadline, now, "Window elapsed if a payment was made at first report"),
    });
  }
  return timers;
}
