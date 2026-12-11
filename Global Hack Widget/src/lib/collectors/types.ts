import { XMLParser } from "fast-xml-parser";
import { z } from "zod";
import {
  NormalizedItemSchema,
  type CollectorName,
  type DataClass,
  type IncidentType,
  type NormalizedItem,
  type SourceKind,
} from "@/lib/schemas/incident";

export const USER_AGENT = `AU-UK-CyberIntel-Monitor/1.0 (+${process.env.MONITOR_CONTACT?.trim() || "contact"})`;

export type CollectorErrorCode =
  | "HTTP_ERROR"
  | "RATE_LIMITED"
  | "TIMEOUT"
  | "NETWORK"
  | "SCHEMA_DRIFT"
  | "NOT_CONFIGURED";

export class CollectorError extends Error {
  constructor(
    public readonly code: CollectorErrorCode,
    message: string,
    public readonly httpStatus: number | null = null,
  ) {
    super(message);
    this.name = "CollectorError";
  }
}

export interface CollectorContext {
  /** Watermark persisted after the last successful batch (ISO date, id or opaque string). */
  cursor: string | null;
  etag: string | null;
  now: Date;
  env: NodeJS.ProcessEnv;
  fetchImpl: typeof fetch;
  signal?: AbortSignal;
}

export interface CollectorBatch {
  items: NormalizedItem[];
  cursor: string | null;
  etag: string | null;
  httpStatus: number | null;
  /** True when the source answered 304 Not Modified. */
  notModified: boolean;
}

export interface Collector {
  name: CollectorName;
  label: string;
  sourceKind: SourceKind;
  cadenceMinutes: number;
  /** Secondary sources never turn overall health red. */
  core: boolean;
  /** Return a reason to skip (for example a missing optional API key), or null to run. */
  skipReason?(env: NodeJS.ProcessEnv): string | null;
  run(ctx: CollectorContext): Promise<CollectorBatch>;
}

export interface HttpOptions {
  headers?: Record<string, string>;
  etag?: string | null;
  timeoutMs?: number;
  retries?: number;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}

export interface HttpResult {
  status: number;
  body: string;
  etag: string | null;
  notModified: boolean;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function backoffDelay(attempt: number, baseMs = 500): number {
  const exp = baseMs * 2 ** attempt;
  return exp / 2 + Math.random() * (exp / 2);
}

/**
 * Polite GET: honest User-Agent, timeout, conditional ETag, Retry-After, and at most 3 attempts
 * with jittered exponential backoff. 4xx other than 429 is never retried.
 */
export async function httpGet(url: string, opts: HttpOptions = {}): Promise<HttpResult> {
  const { timeoutMs = 15_000, fetchImpl = fetch } = opts;
  const attempts = Math.min(opts.retries ?? 3, 3);
  let last: CollectorError | null = null;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const onAbort = () => controller.abort();
    opts.signal?.addEventListener("abort", onAbort, { once: true });
    try {
      const res = await fetchImpl(url, {
        signal: controller.signal,
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "application/json, application/rss+xml, application/xml, text/xml, text/html;q=0.9, */*;q=0.5",
          ...(opts.etag ? { "If-None-Match": opts.etag } : {}),
          ...opts.headers,
        },
      });
      if (res.status === 304) return { status: 304, body: "", etag: opts.etag ?? null, notModified: true };
      if (res.ok) {
        return { status: res.status, body: await res.text(), etag: res.headers.get("etag"), notModified: false };
      }
      if (res.status === 429 || res.status >= 500) {
        last = new CollectorError(res.status === 429 ? "RATE_LIMITED" : "HTTP_ERROR", `HTTP ${res.status} from ${url}`, res.status);
        const retryAfter = Number(res.headers.get("retry-after"));
        if (attempt < attempts - 1) {
          // Respect Retry-After, but never block a run for more than 30s on one source.
          await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 30_000) : backoffDelay(attempt));
        }
        continue;
      }
      throw new CollectorError("HTTP_ERROR", `HTTP ${res.status} from ${url}`, res.status);
    } catch (err) {
      if (err instanceof CollectorError && err.code === "HTTP_ERROR" && err.httpStatus && err.httpStatus < 500) throw err;
      if (err instanceof CollectorError) {
        last = err;
      } else {
        const aborted = controller.signal.aborted;
        last = new CollectorError(aborted ? "TIMEOUT" : "NETWORK", `${aborted ? "Timeout" : "Network error"} for ${url}: ${(err as Error).message}`);
        if (opts.signal?.aborted) break;
      }
      if (attempt < attempts - 1) await sleep(backoffDelay(attempt));
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
    }
  }
  throw last ?? new CollectorError("NETWORK", `Request failed for ${url}`);
}

/** Validate JSON at the edge; drift becomes a SCHEMA_DRIFT error instead of partial data. */
export function parseJson<S extends z.ZodTypeAny>(body: string, schema: S, source: string): z.output<S> {
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    throw new CollectorError("SCHEMA_DRIFT", `${source}: response is not JSON`);
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new CollectorError("SCHEMA_DRIFT", `${source}: ${parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
  }
  return parsed.data;
}

/** Validate mapped items; one bad item is dropped, but a batch where every item fails is drift. */
export function validateItems(items: unknown[], source: string): NormalizedItem[] {
  const ok: NormalizedItem[] = [];
  let failed = 0;
  for (const item of items) {
    const r = NormalizedItemSchema.safeParse(item);
    if (r.success) ok.push(r.data);
    else failed += 1;
  }
  if (items.length > 0 && ok.length === 0) {
    throw new CollectorError("SCHEMA_DRIFT", `${source}: all ${failed} items failed validation`);
  }
  return ok;
}

export function toIso(value: unknown, fallback: Date): string {
  if (typeof value === "string" || typeof value === "number" || value instanceof Date) {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return fallback.toISOString();
}

export const CVE_RE = /CVE-\d{4}-\d{4,}/gi;
export function extractCves(...texts: Array<string | null | undefined>): string[] {
  const set = new Set<string>();
  for (const t of texts) for (const m of (t ?? "").matchAll(CVE_RE)) set.add(m[0].toUpperCase());
  return [...set];
}

/* ---------------------------------------------------------------- circuit breaker */

export type CircuitState = "closed" | "open" | "half_open";

export interface BreakerSnapshot {
  consecutiveFailures: number;
  circuitState: CircuitState;
  nextAttemptAt: string | null;
}

/** Backoff ladder from plan §4.1: 15m → 1h → 4h (and 4h thereafter). */
export const BREAKER_LADDER_MS = [15 * 60_000, 60 * 60_000, 4 * 60 * 60_000] as const;

export const CircuitBreaker = {
  canAttempt(s: BreakerSnapshot, now: Date): boolean {
    if (s.circuitState !== "open") return true;
    return !s.nextAttemptAt || new Date(s.nextAttemptAt).getTime() <= now.getTime();
  },
  onSuccess(): BreakerSnapshot {
    return { consecutiveFailures: 0, circuitState: "closed", nextAttemptAt: null };
  },
  onFailure(s: BreakerSnapshot, now: Date): BreakerSnapshot {
    const failures = s.consecutiveFailures + 1;
    const step = BREAKER_LADDER_MS[Math.min(failures - 1, BREAKER_LADDER_MS.length - 1)] ?? BREAKER_LADDER_MS[2];
    return { consecutiveFailures: failures, circuitState: "open", nextAttemptAt: new Date(now.getTime() + step).toISOString() };
  },
};

/* ---------------------------------------------------------------- RSS */


export interface RssItem {
  title: string;
  link: string | null;
  description: string;
  pubDate: string | null;
  guid: string | null;
}

const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", textNodeName: "#text", trimValues: true });

function textOf(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string" || typeof v === "number") return String(v);
  if (typeof v === "object" && "#text" in (v as Record<string, unknown>)) return String((v as Record<string, unknown>)["#text"] ?? "");
  if (typeof v === "object" && "@_href" in (v as Record<string, unknown>)) return String((v as Record<string, unknown>)["@_href"] ?? "");
  return "";
}

/** Parses RSS 2.0 and Atom. Throws SCHEMA_DRIFT when the document has no channel or feed. */
export function parseRss(body: string, source: string): RssItem[] {
  let doc: Record<string, unknown>;
  try {
    doc = xml.parse(body) as Record<string, unknown>;
  } catch {
    throw new CollectorError("SCHEMA_DRIFT", `${source}: response is not XML`);
  }
  const rss = doc.rss as { channel?: { item?: unknown } } | undefined;
  const feed = doc.feed as { entry?: unknown } | undefined;
  const raw = rss?.channel ? rss.channel.item : feed ? feed.entry : undefined;
  if (!rss?.channel && !feed) throw new CollectorError("SCHEMA_DRIFT", `${source}: no RSS channel or Atom feed`);
  const list = (Array.isArray(raw) ? raw : raw ? [raw] : []) as Array<Record<string, unknown>>;
  return list.map((it) => {
    const link = textOf(Array.isArray(it.link) ? it.link[0] : it.link) || null;
    return {
      title: textOf(it.title),
      link,
      description: textOf(it.description ?? it.summary ?? it.content),
      pubDate: textOf(it.pubDate ?? it.published ?? it.updated ?? it["dc:date"]) || null,
      guid: textOf(it.guid ?? it.id) || link,
    };
  });
}

/* ---------------------------------------------------------------- robots.txt */

/** Minimal robots.txt check for the `*` group. Unreachable robots.txt counts as allowed. */
export async function isAllowedByRobots(pageUrl: string, fetchImpl: typeof fetch = fetch): Promise<boolean> {
  const u = new URL(pageUrl);
  try {
    const res = await httpGet(`${u.origin}/robots.txt`, { retries: 1, timeoutMs: 8000, fetchImpl });
    let applies = false;
    const disallow: string[] = [];
    const allow: string[] = [];
    for (const line of res.body.split(/\r?\n/)) {
      const [k, ...rest] = line.split(":");
      const key = k?.trim().toLowerCase();
      const value = rest.join(":").split("#")[0]?.trim() ?? "";
      if (key === "user-agent") applies = value === "*";
      else if (applies && key === "disallow" && value) disallow.push(value);
      else if (applies && key === "allow" && value) allow.push(value);
    }
    const path = u.pathname;
    const longest = (rules: string[]) => Math.max(-1, ...rules.filter((r) => path.startsWith(r)).map((r) => r.length));
    return longest(allow) >= longest(disallow);
  } catch {
    return true;
  }
}

/* ---------------------------------------------------------------- inference helpers */

const DATA_CLASS_RULES: Array<[DataClass, RegExp]> = [
  ["credentials", /password|credential|login|auth token|session token|hash/i],
  ["pii_gov_id", /passport|driver'?s? licen[cs]e|medicare|tax file|\bTFN\b|national insurance|government issued|social security|identity document|\bID numbers?\b/i],
  ["financial_payment", /credit card|card number|payment|bank account|financial|\bIBAN\b|BSB/i],
  ["health_medical", /health|medical|patient|clinical|\bNHS\b|prescription/i],
  ["source_code_keys", /source code|api key|private key|signing key|secret key|access key|\btokens?\b/i],
];

export function inferDataClasses(...texts: Array<string | null | undefined>): DataClass[] {
  const t = texts.filter(Boolean).join(" \n ");
  return DATA_CLASS_RULES.filter(([, re]) => re.test(t)).map(([dc]) => dc);
}

export function inferIncidentType(text: string, fallback: IncidentType = "other"): IncidentType {
  if (/ransomware|extortion|leak site|ransom/i.test(text)) return "ransomware";
  if (/breach|data (?:leak|exposure)|stolen data|exposed|compromised (?:customer|personal)|records/i.test(text)) return "data_breach";
  if (/CVE-\d{4}-\d+|vulnerab|zero-day|0-day|exploit|patch/i.test(text)) return "vulnerability";
  if (/outage|disruption|offline|downtime/i.test(text)) return "outage";
  if (/fine|penalt|reprimand|enforcement|monetary/i.test(text)) return "enforcement";
  if (/advisory|alert|guidance/i.test(text)) return "advisory";
  return fallback;
}

/** Press feeds carry everything from deals to reviews; keep only incident-shaped headlines. */
export const INCIDENT_HEADLINE =
  /breach|hack|ransomware|cyber ?attack|attack|leak|stolen|exposed|vulnerab|zero-day|0-day|exploit|outage|compromis|extort|malware|phishing|data theft/i;

export function newerThan(iso: string, cursor: string | null): boolean {
  return !cursor || new Date(iso).getTime() > new Date(cursor).getTime();
}

export function maxIso(values: string[], fallback: string | null): string | null {
  return values.reduce<string | null>((acc, v) => (!acc || v > acc ? v : acc), fallback);
}

export function domainFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url.includes("://") ? url : `https://${url}`).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export const DAY_MS = 86_400_000;
