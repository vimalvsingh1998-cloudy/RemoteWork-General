import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import { EntityFootprintSchema, type EntityFootprint } from "@/lib/schemas/incident";
import { normalizeDomain, normalizeVictimName } from "./deduplicator";

export interface FootprintIndex {
  byDomain: Map<string, EntityFootprint>;
  byName: Map<string, EntityFootprint>;
  /** Names long enough to look for inside a headline, longest first. */
  headlineNames: Array<{ name: string; re: RegExp; footprint: EntityFootprint }>;
  size: number;
}

const SeedFileSchema = z.object({
  _note: z.string().optional(),
  vendors: z.array(EntityFootprintSchema),
});

/** Vendor names that are also everyday words; they only match a headline through a longer alias or the domain. */
const HEADLINE_STOPLIST = new Set(["block", "progress", "box", "epic", "snap", "shell", "sage", "notion", "deputy", "elastic", "discord", "valve", "zoom", "visa", "meta", "arm", "x", "chase", "citi", "delta", "united", "emerson", "cleo", "wipro"]);

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function buildIndex(footprints: EntityFootprint[]): FootprintIndex {
  const byDomain = new Map<string, EntityFootprint>();
  const byName = new Map<string, EntityFootprint>();
  const headline: FootprintIndex["headlineNames"] = [];
  for (const f of footprints) {
    const d = normalizeDomain(f.domain);
    if (d) byDomain.set(d, f);
    for (const n of [f.name, ...f.aliases]) {
      const key = normalizeVictimName(n);
      if (key) byName.set(key, f);
      if (n.length >= 4 && !HEADLINE_STOPLIST.has(n.toLowerCase())) headline.push({ name: n, re: new RegExp(`(^|[^A-Za-z0-9])${escapeRe(n)}(?=[^A-Za-z0-9]|$)`), footprint: f });
    }
    const d2 = normalizeDomain(f.domain);
    if (d2) headline.push({ name: d2, re: new RegExp(`(^|[^A-Za-z0-9.])${escapeRe(d2)}(?=[^A-Za-z0-9]|$)`, "i"), footprint: f });
  }
  headline.sort((a, b) => b.name.length - a.name.length);
  return { byDomain, byName, headlineNames: headline, size: footprints.length };
}

let seedIndex: FootprintIndex | null = null;

/** Loads `data/seed-entity-footprints.json` once per process. */
export function loadSeedIndex(path = resolve(process.cwd(), "data/seed-entity-footprints.json")): FootprintIndex {
  if (seedIndex) return seedIndex;
  const parsed = SeedFileSchema.parse(JSON.parse(readFileSync(path, "utf8")));
  seedIndex = buildIndex(parsed.vendors);
  return seedIndex;
}

export function matchFootprint(index: FootprintIndex, domain: string | null, name: string | null): EntityFootprint | null {
  const d = normalizeDomain(domain);
  if (d && index.byDomain.has(d)) return index.byDomain.get(d) ?? null;
  const n = normalizeVictimName(name);
  if (n && index.byName.has(n)) return index.byName.get(n) ?? null;
  return null;
}

/** Press headlines rarely carry a victim field; find a registry vendor named in the text instead. */
export function findVendorInText(index: FootprintIndex, text: string): EntityFootprint | null {
  for (const h of index.headlineNames) if (h.re.test(text)) return h.footprint;
  return null;
}
