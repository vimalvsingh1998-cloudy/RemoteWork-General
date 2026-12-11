import type { CollectorName, EntityFootprint, JurisdictionTag } from "@/lib/schemas/incident";
import { normalizeDomain } from "./deduplicator";

export const INCLUDE_THRESHOLD = 60;
export const STAGE_B_RANGE = [20, 69] as const;

export interface RelevanceInput {
  sourceName: CollectorName;
  victimName: string | null;
  victimDomain: string | null;
  country: string | null;
  title: string;
  summary: string;
}

export interface RelevanceResult {
  score: number;
  tags: JurisdictionTag[];
  reasons: string[];
  included: boolean;
  /** True when Stage B (LLM) may refine the decision. */
  needsStageB: boolean;
  hardNoise: boolean;
}

const AU_SUFFIXES = [".au"];
const UK_SUFFIXES = [".uk"];
const AU_SOURCES: CollectorName[] = ["asd_acsc_rss", "au_oaic_media", "itnews_au_rss"];
const UK_SOURCES: CollectorName[] = ["uk_ncsc_rss", "uk_ico_enforcement"];

const AU_SIGNALS: Array<[RegExp, string]> = [
  [/\bOAIC\b/, "mentions OAIC"],
  [/\b(ACSC|ASD)\b/, "mentions ACSC/ASD"],
  [/\bASIC\b/, "mentions ASIC"],
  [/\bAPRA\b/, "mentions APRA"],
  [/\bAUD\b|\bA\$\d/, "mentions AUD"],
  [/\bAustralian (customers|users|clients|subsidiary|arm|operations|businesses|organisations|patients|members)\b/i, "names Australian customers or subsidiary"],
  [/\b(in|across|throughout) Australia\b/i, "names Australian presence"],
];
const UK_SIGNALS: Array<[RegExp, string]> = [
  [/\bICO\b|Information Commissioner/, "mentions ICO"],
  [/\bNCSC\b/, "mentions NCSC"],
  [/\bFCA\b/, "mentions FCA"],
  [/\bNHS\b/, "mentions NHS"],
  [/\bGBP\b|£\d/, "mentions GBP"],
  [/\b(UK|British) (customers|users|clients|subsidiary|arm|operations|businesses|organisations|patients|members)\b/i, "names UK customers or subsidiary"],
  [/\b(in|across|throughout) the (UK|United Kingdom)\b/i, "names UK presence"],
];

/** Purely local US entity dictionary (plan §2.3 hard noise rejection). */
const LOCAL_US_ENTITY =
  /\b(county|city of|town of|township|village of|borough of|school district|unified school|public schools|independent school district|\bISD\b|community college|sheriff|police department|fire department|municipal|state university of|credit union|family (?:clinic|practice|dental)|medical clinic|dental clinic|chiropractic|parish|water district|state (?:agency|department) of)\b/i;

function domainCountry(domain: string | null): "AU" | "GB" | null {
  const d = domain?.toLowerCase() ?? "";
  if (AU_SUFFIXES.some((s) => d.endsWith(s))) return "AU";
  if (UK_SUFFIXES.some((s) => d.endsWith(s))) return "GB";
  return null;
}

/** Stage A deterministic scoring (plan §2.3). Pure and synchronous. */
export function scoreStageA(input: RelevanceInput, footprint: EntityFootprint | null): RelevanceResult {
  const reasons: string[] = [];
  const tags = new Set<JurisdictionTag>();
  let score = 0;
  const domain = normalizeDomain(input.victimDomain);
  const text = `${input.title}\n${input.summary}`;

  // 1. Direct domestic match (+90).
  const dc = domainCountry(domain);
  let domestic = false;
  if (dc) {
    domestic = true;
    tags.add(dc === "AU" ? "AU_DOMESTIC" : "UK_DOMESTIC");
    reasons.push(`Victim domain ${domain} is ${dc === "AU" ? "Australian" : "UK"}`);
  }
  if (AU_SOURCES.includes(input.sourceName)) {
    domestic = true;
    tags.add("AU_DOMESTIC");
    reasons.push("Reported by an Australian official or press source");
  }
  if (UK_SOURCES.includes(input.sourceName)) {
    domestic = true;
    tags.add("UK_DOMESTIC");
    reasons.push("Reported by a UK official source");
  }
  if (input.country === "AU" || input.country === "GB" || footprint?.hqCountry === "AU" || footprint?.hqCountry === "GB") {
    const c = input.country === "AU" || input.country === "GB" ? input.country : footprint?.hqCountry;
    domestic = true;
    tags.add(c === "AU" ? "AU_DOMESTIC" : "UK_DOMESTIC");
    reasons.push(`Headquartered or located in ${c === "AU" ? "Australia" : "the UK"}`);
  }
  if (domestic) score += 90;

  // 2. Curated global vendor footprint (+75).
  if (footprint && (footprint.operatesInAU || footprint.operatesInUK)) {
    score += 75;
    if (footprint.operatesInAU && !tags.has("AU_DOMESTIC")) tags.add("US_GLOBAL_AU_IMPACT");
    if (footprint.operatesInUK && !tags.has("UK_DOMESTIC")) tags.add("US_GLOBAL_UK_IMPACT");
    reasons.push(`${footprint.name} is in the AU/UK vendor footprint registry`);
  }

  // 3. Explicit textual signals (+30 each, max +60).
  const auHits = AU_SIGNALS.filter(([re]) => re.test(text)).map(([, r]) => r);
  const ukHits = UK_SIGNALS.filter(([re]) => re.test(text)).map(([, r]) => r);
  const hits = [...auHits, ...ukHits];
  if (hits.length) {
    score += Math.min(hits.length * 30, 60);
    reasons.push(...hits.slice(0, 4));
    // With no known home country, an AU/UK regulator or customer mention most likely means a local organisation.
    const foreign = (!!input.country && input.country !== "AU" && input.country !== "GB") || !!footprint;
    if (auHits.length && !tags.has("AU_DOMESTIC")) tags.add(foreign ? "US_GLOBAL_AU_IMPACT" : "AU_DOMESTIC");
    if (ukHits.length && !tags.has("UK_DOMESTIC")) tags.add(foreign ? "US_GLOBAL_UK_IMPACT" : "UK_DOMESTIC");
  }

  // 4. Hard noise rejection: a purely local US entity with no AU/UK signal at all.
  const victimText = `${input.victimName ?? ""} ${input.title}`;
  const hardNoise = input.country === "US" && !domestic && !footprint && hits.length === 0 && LOCAL_US_ENTITY.test(victimText);
  if (hardNoise) {
    return { score: 0, tags: ["NOISE_EXCLUDED"], reasons: ["Local US entity with no AU/UK link"], included: false, needsStageB: false, hardNoise: true };
  }

  score = Math.min(score, 100);
  const included = score >= INCLUDE_THRESHOLD;
  if (!included) {
    tags.clear();
    tags.add("NOISE_EXCLUDED");
    if (!reasons.length) reasons.push("No AU/UK signal found");
  }
  const needsStageB = score >= STAGE_B_RANGE[0] && score <= STAGE_B_RANGE[1] && !domestic && !footprint;
  return { score, tags: [...tags], reasons, included, needsStageB, hardNoise: false };
}
