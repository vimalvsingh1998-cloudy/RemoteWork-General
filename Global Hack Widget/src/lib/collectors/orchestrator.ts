import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { DB } from "@/db";
import { collectorState, ingestionRuns } from "@/db/schema";
import type { CollectorName } from "@/lib/schemas/incident";
import { ingestItems } from "@/lib/pipeline/ingest";
import { loadSeedIndex } from "@/lib/pipeline/footprint-resolver";
import { asdAcscCollector } from "./asd-acsc";
import { auOaicCollector } from "./au-oaic";
import { cisaKevCollector } from "./cisa-kev";
import { globalHackMapCollector } from "./globalhackmap";
import { hibpCollector } from "./hibp-breaches";
import { bleepingCollector, itnewsCollector } from "./news-rss";
import { ransomLookCollector } from "./ransomlook";
import { ransomwareLiveCollector } from "./ransomware-live";
import { ukIcoCollector } from "./uk-ico";
import { ukNcscCollector } from "./uk-ncsc";
import { CircuitBreaker, CollectorError, type BreakerSnapshot, type CircuitState, type Collector } from "./types";

export const COLLECTORS: Collector[] = [
  asdAcscCollector,
  ukNcscCollector,
  cisaKevCollector,
  ransomwareLiveCollector,
  ransomLookCollector,
  hibpCollector,
  ukIcoCollector,
  auOaicCollector,
  itnewsCollector,
  bleepingCollector,
  globalHackMapCollector,
];

export type RunStatus = "ok" | "skipped" | "error" | "circuit_open";

export interface SourceResult {
  fetched: number;
  inserted: number;
  merged: number;
  status: RunStatus;
  httpStatus: number | null;
  durationMs: number;
  error?: string;
  errorCode?: string;
}

export interface RunOptions {
  db?: DB;
  dryRun?: boolean;
  sources?: string[];
  now?: Date;
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
  /** Per-collector wall-clock limit so one slow source cannot hold up the run. */
  timeoutMs?: number;
  collectors?: Collector[];
}

const CLOSED: BreakerSnapshot = { consecutiveFailures: 0, circuitState: "closed", nextAttemptAt: null };

async function loadState(db: DB | undefined, name: CollectorName) {
  if (!db) return null;
  const [row] = await db.select().from(collectorState).where(eq(collectorState.sourceName, name)).limit(1);
  return row ?? null;
}

async function saveState(db: DB, name: CollectorName, values: Partial<typeof collectorState.$inferInsert>) {
  await db
    .insert(collectorState)
    .values({ sourceName: name, ...values })
    .onConflictDoUpdate({ target: collectorState.sourceName, set: values });
}

async function runOne(c: Collector, runId: string, opts: Required<Pick<RunOptions, "now" | "env" | "fetchImpl" | "timeoutMs">> & RunOptions): Promise<SourceResult> {
  const started = Date.now();
  const startedAt = new Date().toISOString();
  const db = opts.dryRun ? undefined : opts.db;
  const base = { fetched: 0, inserted: 0, merged: 0, httpStatus: null as number | null };
  const finish = async (r: SourceResult) => {
    if (db) {
      await db.insert(ingestionRuns).values({
        runId,
        sourceName: c.name,
        startedAt,
        durationMs: r.durationMs,
        httpStatus: r.httpStatus,
        status: r.status,
        itemsFetched: r.fetched,
        itemsInserted: r.inserted,
        itemsMerged: r.merged,
        errorCode: r.errorCode ?? null,
        errorMessage: r.error?.slice(0, 500) ?? null,
      });
    }
    return r;
  };

  const skip = c.skipReason?.(opts.env) ?? null;
  if (skip) return finish({ ...base, status: "skipped", durationMs: 0, error: skip, errorCode: "NOT_CONFIGURED" });

  const state = await loadState(db, c.name);
  const breaker: BreakerSnapshot = state
    ? { consecutiveFailures: state.consecutiveFailures, circuitState: state.circuitState as CircuitState, nextAttemptAt: state.nextAttemptAt }
    : CLOSED;
  if (!CircuitBreaker.canAttempt(breaker, opts.now)) {
    return finish({ ...base, status: "circuit_open", durationMs: 0, error: `Circuit open until ${breaker.nextAttemptAt}` });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
  try {
    const batch = await c.run({
      cursor: state?.cursor ?? null,
      etag: state?.etag ?? null,
      now: opts.now,
      env: opts.env,
      fetchImpl: opts.fetchImpl,
      signal: controller.signal,
    });
    let inserted = 0;
    let merged = 0;
    if (db) {
      const counts = await ingestItems(db, batch.items, loadSeedIndex(), opts.now);
      inserted = counts.inserted;
      merged = counts.merged;
      // Per-batch checkpoint: the cursor only moves after the batch is safely stored.
      await saveState(db, c.name, {
        cursor: batch.cursor,
        etag: batch.etag,
        lastSuccessAt: new Date().toISOString(),
        lastAttemptAt: startedAt,
        ...CircuitBreaker.onSuccess(),
      });
    }
    return finish({ fetched: batch.items.length, inserted, merged, httpStatus: batch.httpStatus, status: "ok", durationMs: Date.now() - started });
  } catch (err) {
    const e = err instanceof CollectorError ? err : new CollectorError("NETWORK", (err as Error).message);
    if (db) await saveState(db, c.name, { lastAttemptAt: startedAt, ...CircuitBreaker.onFailure(breaker, opts.now) });
    return finish({ ...base, httpStatus: e.httpStatus ?? null, status: "error", durationMs: Date.now() - started, error: e.message, errorCode: e.code });
  } finally {
    clearTimeout(timer);
  }
}

/** Runs every collector in isolation: one failing source never stops the others (plan §4.1). */
export async function runIngestion(opts: RunOptions = {}) {
  const runId = randomUUID();
  const all = opts.collectors ?? COLLECTORS;
  const selected = opts.sources?.length ? all.filter((c) => opts.sources?.includes(c.name)) : all;
  const full = { now: new Date(), env: process.env, fetchImpl: fetch, timeoutMs: 60_000, ...opts };
  const settled = await Promise.allSettled(selected.map((c) => runOne(c, runId, full)));
  const results: Record<string, SourceResult> = {};
  settled.forEach((s, i) => {
    const name = selected[i]?.name ?? `unknown_${i}`;
    results[name] =
      s.status === "fulfilled"
        ? s.value
        : { fetched: 0, inserted: 0, merged: 0, status: "error", httpStatus: null, durationMs: 0, error: String(s.reason), errorCode: "INTERNAL" };
  });
  return { runId, results };
}

/* ------------------------------------------------------------- health */

const STALL_MS = 6 * 3_600_000;

export type SourceHealthStatus = "fresh" | "stale" | "failing" | "skipped" | "never_run";

export interface SourceHealth {
  name: CollectorName;
  label: string;
  core: boolean;
  lastSuccessAt: string | null;
  consecutiveFailures: number;
  circuitState: CircuitState;
  status: SourceHealthStatus;
}

/** Green: all core feeds fresh. Amber: any feed degraded. Red: every core feed stalled for more than 6 hours. */
export async function getHealth(db: DB, now = new Date(), env: NodeJS.ProcessEnv = process.env) {
  const rows = await db.select().from(collectorState);
  const byName = new Map(rows.map((r) => [r.sourceName, r]));
  const sources: SourceHealth[] = COLLECTORS.map((c) => {
    const s = byName.get(c.name);
    const fresh = !!s?.lastSuccessAt && now.getTime() - new Date(s.lastSuccessAt).getTime() <= Math.max(c.cadenceMinutes * 2 * 60_000, 60 * 60_000);
    let status: SourceHealthStatus;
    if (c.skipReason?.(env)) status = "skipped";
    else if (!s) status = "never_run";
    else if (s.consecutiveFailures > 0) status = "failing";
    else status = fresh ? "fresh" : "stale";
    return {
      name: c.name,
      label: c.label,
      core: c.core,
      lastSuccessAt: s?.lastSuccessAt ?? null,
      consecutiveFailures: s?.consecutiveFailures ?? 0,
      circuitState: (s?.circuitState as CircuitState | undefined) ?? "closed",
      status,
    };
  });
  const core = sources.filter((s) => s.core);
  const allCoreStalled = core.every((s) => !s.lastSuccessAt || now.getTime() - new Date(s.lastSuccessAt).getTime() > STALL_MS);
  const anyDegraded = sources.some((s) => s.status === "failing" || s.status === "stale" || s.status === "never_run");
  const indicator: "green" | "amber" | "red" = allCoreStalled ? "red" : anyDegraded ? "amber" : "green";
  return { status: indicator === "green" ? ("ok" as const) : ("degraded" as const), indicator, checkedAt: now.toISOString(), sources };
}

/* ---------------------------------------------------------------- CLI */

function printTable(results: Record<string, SourceResult>) {
  const rows = Object.entries(results).map(([name, r]) => ({
    source: name,
    status: r.status,
    http: r.httpStatus ?? "-",
    fetched: r.fetched,
    inserted: r.inserted,
    merged: r.merged,
    ms: r.durationMs,
    note: (r.errorCode ? `${r.errorCode}: ` : "") + (r.error ?? "").slice(0, 90),
  }));
  console.table(rows);
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const sourcesArg = args.find((a) => a.startsWith("--sources="));
  const sources = sourcesArg ? sourcesArg.slice("--sources=".length).split(",").filter(Boolean) : undefined;
  let db: DB | undefined;
  if (!dryRun) {
    const { getDb } = await import("@/db");
    db = getDb();
  }
  const { runId, results } = await runIngestion({ db, dryRun, sources, timeoutMs: dryRun ? 30_000 : 60_000 });
  console.log(`${dryRun ? "Dry run" : "Run"} ${runId}: ${Object.keys(results).length} collectors${dryRun ? " (fetch and parse only, nothing written)" : ""}`);
  printTable(results);
  const ok = Object.values(results).filter((r) => r.status === "ok").length;
  const errored = Object.values(results).filter((r) => r.status === "error").length;
  const skipped = Object.values(results).filter((r) => r.status === "skipped").length;
  console.log(`Summary: ${ok} ok, ${errored} error, ${skipped} skipped. Failures are isolated per source; the run itself completed.`);
  if (!dryRun) (await import("@/db")).closeDb();
}

const isMain = typeof process !== "undefined" && process.argv[1] && /orchestrator\.(t|j)s$/.test(process.argv[1]);
if (isMain) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
