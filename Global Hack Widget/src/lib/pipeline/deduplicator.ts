import { getDomain } from "tldts";
import { TIER_RANK, type IncidentType, type VerificationTier } from "@/lib/schemas/incident";

export const DEDUP_WINDOW_DAYS = 14;
export const FUZZY_THRESHOLD = 0.92;
const WINDOW_MS = DEDUP_WINDOW_DAYS * 86_400_000;

/** Lowercase, strip `www.`, reduce to eTLD+1 (plan §4.3 step 1). */
export function normalizeDomain(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const host = raw.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").split(/[/?#:]/)[0]?.replace(/^www\./, "") ?? "";
  if (!host || !host.includes(".")) return null;
  return getDomain(host) ?? host;
}

const SUFFIXES = /\b(pty\.?\s*ltd|pty|ltd|limited|plc|inc|incorporated|llc|corp|corporation|co|company|group|holdings|gmbh|sa|ag)\b\.?/gi;

/** Strip legal suffixes and punctuation (plan §4.3 step 3). */
export function normalizeVictimName(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\.(com|net|org)(\.[a-z]{2})?$/, "")
    .replace(SUFFIXES, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** Jaro-Winkler similarity in [0, 1]. */
export function jaroWinkler(a: string, b: string): number {
  if (a === b) return a.length ? 1 : 0;
  if (!a.length || !b.length) return 0;
  const range = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const aMatch = new Array<boolean>(a.length).fill(false);
  const bMatch = new Array<boolean>(b.length).fill(false);
  let matches = 0;
  for (let i = 0; i < a.length; i += 1) {
    const lo = Math.max(0, i - range);
    const hi = Math.min(i + range + 1, b.length);
    for (let j = lo; j < hi; j += 1) {
      if (bMatch[j] || a[i] !== b[j]) continue;
      aMatch[i] = true;
      bMatch[j] = true;
      matches += 1;
      break;
    }
  }
  if (!matches) return 0;
  let k = 0;
  let transpositions = 0;
  for (let i = 0; i < a.length; i += 1) {
    if (!aMatch[i]) continue;
    while (!bMatch[k]) k += 1;
    if (a[i] !== b[k]) transpositions += 1;
    k += 1;
  }
  const jaro = (matches / a.length + matches / b.length + (matches - transpositions / 2) / matches) / 3;
  let prefix = 0;
  while (prefix < 4 && a[prefix] === b[prefix]) prefix += 1;
  return jaro + prefix * 0.1 * (1 - jaro);
}

const COMPATIBLE: Record<IncidentType, IncidentType[]> = {
  ransomware: ["ransomware", "data_breach", "outage", "other", "enforcement"],
  data_breach: ["data_breach", "ransomware", "other", "enforcement"],
  vulnerability: ["vulnerability", "advisory", "other"],
  advisory: ["advisory", "vulnerability", "other"],
  enforcement: ["enforcement", "data_breach", "ransomware", "other"],
  outage: ["outage", "ransomware", "other"],
  other: ["ransomware", "data_breach", "vulnerability", "advisory", "enforcement", "outage", "other"],
};

export function typesCompatible(a: IncidentType, b: IncidentType): boolean {
  return COMPATIBLE[a].includes(b);
}

export interface DedupCandidate {
  id: string;
  normalizedDomain: string | null;
  victimName: string | null;
  sector: string | null;
  cves: string[];
  incidentType: IncidentType;
  firstSeenAt: string;
}

export interface DedupProbe {
  normalizedDomain: string | null;
  victimName: string | null;
  sector: string | null;
  cves: string[];
  incidentType: IncidentType;
  publishedAt: string;
}

export type MatchKind = "exact_domain" | "fuzzy_name" | "cve";

const withinWindow = (a: string, b: string) => Math.abs(new Date(a).getTime() - new Date(b).getTime()) <= WINDOW_MS;

/** Find the incident a new item belongs to (plan §4.3 steps 2–3). */
export function findMatch(probe: DedupProbe, candidates: DedupCandidate[]): { id: string; kind: MatchKind } | null {
  const active = candidates.filter((c) => withinWindow(c.firstSeenAt, probe.publishedAt) && typesCompatible(c.incidentType, probe.incidentType));
  if (probe.normalizedDomain) {
    const hit = active.find((c) => c.normalizedDomain === probe.normalizedDomain);
    if (hit) return { id: hit.id, kind: "exact_domain" };
  }
  const name = normalizeVictimName(probe.victimName);
  if (name) {
    let best: { id: string; score: number } | null = null;
    for (const c of active) {
      // A different known domain means a different organisation, however similar the names look.
      if (probe.normalizedDomain && c.normalizedDomain && probe.normalizedDomain !== c.normalizedDomain) continue;
      const score = jaroWinkler(name, normalizeVictimName(c.victimName));
      if (score < FUZZY_THRESHOLD) continue;
      const sameSector = !!probe.sector && !!c.sector && probe.sector === c.sector;
      const sharedCve = probe.cves.some((cve) => c.cves.includes(cve));
      if (!sameSector && !sharedCve) continue;
      if (!best || score > best.score) best = { id: c.id, score };
    }
    if (best) return { id: best.id, kind: "fuzzy_name" };
  }
  // A vulnerability with no victim merges on its CVE id.
  if (!name && !probe.normalizedDomain && probe.cves.length) {
    const hit = active.find((c) => !c.normalizedDomain && probe.cves.some((cve) => c.cves.includes(cve)));
    if (hit) return { id: hit.id, kind: "cve" };
  }
  return null;
}

/**
 * Monotonic promotion (plan §4.3 step 4). A denial or regulator closure moves the incident to DISPUTED;
 * only an official confirmation lifts it back out.
 */
export function promoteTier(current: VerificationTier, incoming: VerificationTier, denial: boolean): VerificationTier {
  if (denial || incoming === "DISPUTED") return current === "CONFIRMED_OFFICIAL" ? current : "DISPUTED";
  if (current === "DISPUTED") return incoming === "CONFIRMED_OFFICIAL" ? incoming : current;
  return TIER_RANK[incoming] > TIER_RANK[current] ? incoming : current;
}

export function tierRank(tier: VerificationTier): number {
  return tier === "DISPUTED" ? -1 : TIER_RANK[tier];
}

/** Stable idempotency key for an incident's first observation. */
export function canonicalKey(probe: DedupProbe & { sourceName: string; externalId: string }): string {
  const day = probe.publishedAt.slice(0, 10);
  if (probe.normalizedDomain) return `d:${probe.normalizedDomain}:${probe.incidentType}:${day}`;
  const name = normalizeVictimName(probe.victimName);
  if (name) return `n:${name}:${probe.incidentType}:${day}`;
  if (probe.cves.length) return `c:${[...probe.cves].sort().join(",")}`;
  return `s:${probe.sourceName}:${probe.externalId}`;
}
