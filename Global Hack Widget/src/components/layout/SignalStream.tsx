"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { displayTitle, IncidentSchema, type Incident, type JurisdictionTag, type VerificationTier } from "@/lib/schemas/incident";

export type JurisdictionFilter = "ALL" | "AU" | "UK" | "US_CROSS_BORDER";
export type DaysFilter = 1 | 7 | 30 | 90;

export const JURISDICTION_FILTERS: { value: JurisdictionFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "AU", label: "AU" },
  { value: "UK", label: "UK" },
  { value: "US_CROSS_BORDER", label: "Cross-border" },
];

export const DAY_OPTIONS: DaysFilter[] = [1, 7, 30, 90];

/** Only the fields the rail shows; the rest of the incident is fetched with its UI payload. */
const SignalItemSchema = IncidentSchema.pick({
  id: true,
  title: true,
  verificationTier: true,
  jurisdictionTags: true,
  relevanceScore: true,
  lastUpdatedAt: true,
}).passthrough();
type SignalItem = Pick<Incident, "id" | "title" | "verificationTier" | "jurisdictionTags" | "relevanceScore" | "lastUpdatedAt">;

const ListResponseSchema = z.object({
  items: z.array(z.unknown()),
  nextCursor: z.string().nullable().optional(),
  totalCount: z.number().optional(),
  lastIngestedAt: z.string().nullable().optional(),
});

const TIER_BADGE: Record<VerificationTier, { label: string; className: string }> = {
  CONFIRMED_OFFICIAL: { label: "Confirmed", className: "border-confirmed text-confirmed" },
  CREDIBLE_INTEL: { label: "Credible intel", className: "border-credible text-credible" },
  UNVERIFIED_CLAIM: { label: "Unverified claim", className: "border-dashed border-claim text-claim" },
  DISPUTED: { label: "Disputed", className: "border-ink-2 text-ink-2" },
};

const TAG_PILL: Partial<Record<JurisdictionTag, { label: string; title: string }>> = {
  AU_DOMESTIC: { label: "AU", title: "Australian incident" },
  UK_DOMESTIC: { label: "UK", title: "UK incident" },
  US_GLOBAL_AU_IMPACT: { label: "Global → AU", title: "US or global incident with Australian impact" },
  US_GLOBAL_UK_IMPACT: { label: "Global → UK", title: "US or global incident with UK impact" },
};

const TIER_LABEL: Record<string, string> = {
  CONFIRMED_OFFICIAL: "Confirmed",
  CREDIBLE_INTEL: "Credible intel",
  UNVERIFIED_CLAIM: "Unverified claims",
  DISPUTED: "Disputed",
};

/** Deterministic UTC formatting, identical on server and client. */
function formatUtc(iso: string | null | undefined): string {
  if (!iso) return "never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "unknown";
  return `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

function parseItems(raw: unknown[]): SignalItem[] {
  const out: SignalItem[] = [];
  for (const r of raw) {
    const p = SignalItemSchema.safeParse(r);
    if (p.success) out.push(p.data);
  }
  return out;
}

type LoadState =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; items: SignalItem[]; nextCursor: string | null; totalCount: number; lastIngestedAt: string | null };

export function SignalStream({
  jurisdiction,
  onJurisdictionChange,
  days,
  onDaysChange,
  q,
  tier,
  type,
  restrictIds,
  selectedId,
  onSelect,
  onClearFilters,
}: {
  jurisdiction: JurisdictionFilter;
  onJurisdictionChange: (value: JurisdictionFilter) => void;
  days: DaysFilter;
  onDaysChange: (value: DaysFilter) => void;
  q: string | null;
  tier: string | null;
  type: string | null;
  restrictIds: string[] | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onClearFilters: () => void;
}) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [loadingMore, setLoadingMore] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const controllerRef = useRef<AbortController | null>(null);

  const restrictKey = restrictIds ? restrictIds.join(",") : "";

  const buildUrl = useCallback(
    (cursor?: string) => {
      const params = new URLSearchParams({ jurisdiction, days: String(days), limit: "50" });
      if (q) params.set("q", q.slice(0, 100));
      if (tier) params.set("tier", tier);
      if (type) params.set("type", type);
      if (restrictKey) params.set("ids", restrictKey);
      if (cursor) params.set("cursor", cursor);
      return `/api/incidents?${params.toString()}`;
    },
    [jurisdiction, days, q, tier, type, restrictKey],
  );

  const restrictTo = useCallback(
    (items: SignalItem[]) => {
      if (!restrictKey) return items;
      const allowed = new Set(restrictKey.split(","));
      return items.filter((i) => allowed.has(i.id));
    },
    [restrictKey],
  );

  useEffect(() => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setState({ kind: "loading" });
    (async () => {
      try {
        const res = await fetch(buildUrl(), { signal: controller.signal });
        if (!res.ok) throw new Error(String(res.status));
        const body = ListResponseSchema.parse(await res.json());
        const items = restrictTo(parseItems(body.items));
        setState({
          kind: "ready",
          items,
          nextCursor: restrictKey ? null : (body.nextCursor ?? null),
          totalCount: restrictKey ? items.length : (body.totalCount ?? items.length),
          lastIngestedAt: body.lastIngestedAt ?? null,
        });
      } catch {
        if (!controller.signal.aborted) setState({ kind: "error" });
      }
    })();
    return () => controller.abort();
  }, [buildUrl, restrictTo, restrictKey, reloadToken]);

  async function loadMore() {
    if (state.kind !== "ready" || !state.nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetch(buildUrl(state.nextCursor));
      if (!res.ok) throw new Error(String(res.status));
      const body = ListResponseSchema.parse(await res.json());
      const more = parseItems(body.items);
      setState((prev) =>
        prev.kind === "ready"
          ? {
              ...prev,
              items: [...prev.items, ...more.filter((m) => !prev.items.some((p) => p.id === m.id))],
              nextCursor: body.nextCursor ?? null,
            }
          : prev,
      );
    } catch {
      // Keep the current list; the button stays available for another try.
    } finally {
      setLoadingMore(false);
    }
  }

  const activeExtras: string[] = [];
  if (restrictIds) activeExtras.push(`Search matches: ${restrictIds.length}`);
  if (q) activeExtras.push(`Keyword: ${q}`);
  if (tier) activeExtras.push(`Tier: ${TIER_LABEL[tier] ?? tier}`);
  if (type) activeExtras.push(`Type: ${type.replace(/_/g, " ")}`);

  return (
    <section data-testid="signal-stream" aria-label="Signal stream" className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="sticky top-0 z-10 grid min-w-0 gap-3 border-b border-line bg-surface p-4">
        <div role="group" aria-label="Jurisdiction" className="flex flex-wrap gap-2">
          {JURISDICTION_FILTERS.map((f) => {
            const active = f.value === jurisdiction;
            return (
              <button
                key={f.value}
                type="button"
                data-testid={`filter-${f.value}`}
                aria-pressed={active}
                onClick={() => onJurisdictionChange(f.value)}
                className={`rounded-full border px-3 py-1 text-[13px] ${
                  active ? "border-accent bg-surface-2 font-semibold text-ink" : "border-line text-ink-2 hover:bg-surface-2 hover:text-ink"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-[11px] uppercase tracking-wider text-ink-2" id="timeframe-label">
            Updated in
          </span>
          <div role="group" aria-labelledby="timeframe-label" className="inline-flex overflow-hidden rounded-md border border-line">
            {DAY_OPTIONS.map((d) => {
              const active = d === days;
              return (
                <button
                  key={d}
                  type="button"
                  data-testid={`days-${d}`}
                  aria-pressed={active}
                  aria-label={`Last ${d} ${d === 1 ? "day" : "days"}`}
                  onClick={() => onDaysChange(d)}
                  className={`border-l border-line px-2.5 py-1 font-mono text-[12px] tabular-nums first:border-l-0 ${
                    active ? "bg-surface-2 font-semibold text-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                  }`}
                >
                  {d}d
                </button>
              );
            })}
          </div>
        </div>
        {activeExtras.length > 0 ? (
          <div data-testid="active-filters" className="flex min-w-0 flex-wrap items-center gap-2">
            {activeExtras.map((t) => (
              <span key={t} className="min-w-0 break-words rounded border border-line bg-surface-2 px-2 py-0.5 text-[12px] text-ink-2">
                {t}
              </span>
            ))}
            <button type="button" onClick={onClearFilters} className="text-[12px] font-semibold text-accent hover:underline">
              Clear
            </button>
          </div>
        ) : null}
        {state.kind === "ready" ? (
          <p className="flex min-w-0 flex-wrap justify-between gap-x-3 text-[11px] text-ink-2">
            <span>
              <span className="font-mono tabular-nums">{state.totalCount}</span> {state.totalCount === 1 ? "incident" : "incidents"}
            </span>
            <span className="font-mono tabular-nums">Last ingest {formatUtc(state.lastIngestedAt)}</span>
          </p>
        ) : null}
      </div>

      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        {state.kind === "loading" ? (
          <ul aria-busy="true" aria-label="Loading incidents" className="grid gap-px">
            {[0, 1, 2, 3, 4].map((i) => (
              <li key={i} className="grid gap-2 border-b border-line px-4 py-3">
                <div className="h-4 w-11/12 rounded bg-surface-2" />
                <div className="h-3 w-1/2 rounded bg-surface-2" />
              </li>
            ))}
          </ul>
        ) : state.kind === "error" ? (
          <div role="alert" data-testid="stream-error" className="grid gap-3 p-4 text-[13px] text-ink-2">
            <p>Incidents could not be loaded right now.</p>
            <button
              type="button"
              data-testid="stream-retry"
              onClick={() => setReloadToken((n) => n + 1)}
              className="justify-self-start rounded-md border border-line px-3 py-1.5 text-[13px] font-semibold text-ink hover:bg-surface-2"
            >
              Try again
            </button>
          </div>
        ) : state.items.length === 0 ? (
          <div data-testid="empty-state" className="grid gap-3 p-4 text-[13px] text-ink-2">
            <p>No incidents match these filters.</p>
            <button
              type="button"
              data-testid="clear-filters"
              onClick={onClearFilters}
              className="justify-self-start rounded-md border border-line px-3 py-1.5 text-[13px] font-semibold text-ink hover:bg-surface-2"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <ul className="min-w-0">
              {state.items.map((incident) => {
                const selected = incident.id === selectedId;
                const badge = TIER_BADGE[incident.verificationTier];
                const pills = incident.jurisdictionTags.map((t) => ({ tag: t, pill: TAG_PILL[t] })).filter((p) => p.pill);
                return (
                  <li key={incident.id} className="min-w-0 border-b border-line">
                    <button
                      type="button"
                      data-testid="signal-item"
                      data-incident-id={incident.id}
                      aria-current={selected ? "true" : undefined}
                      onClick={() => onSelect(incident.id)}
                      className={`grid w-full min-w-0 gap-2 border-l-2 px-4 py-3 text-left ${
                        selected ? "border-accent bg-surface-2" : "border-transparent hover:bg-surface-2"
                      }`}
                    >
                      <span className="flex min-w-0 items-start justify-between gap-3">
                        <span className="min-w-0 break-words text-[13px] font-semibold leading-snug text-ink">
                          {displayTitle(incident)}
                        </span>
                        <span
                          className="shrink-0 font-mono text-[13px] tabular-nums text-ink"
                          title="Relevance score (0–100)"
                          aria-label={`Relevance ${Math.round(incident.relevanceScore)} out of 100`}
                        >
                          {Math.round(incident.relevanceScore)}
                        </span>
                      </span>
                      <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold ${badge.className}`}>{badge.label}</span>
                        {pills.map(({ tag, pill }) => (
                          <span key={tag} title={pill?.title} className="rounded-full border border-line px-1.5 py-0.5 text-[11px] text-ink-2">
                            {pill?.label}
                          </span>
                        ))}
                        <span className="ml-auto font-mono text-[11px] tabular-nums text-ink-2">
                          <time dateTime={incident.lastUpdatedAt}>{formatUtc(incident.lastUpdatedAt)}</time>
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {state.nextCursor ? (
              <div className="p-4">
                <button
                  type="button"
                  data-testid="load-more"
                  onClick={() => void loadMore()}
                  disabled={loadingMore}
                  className="w-full rounded-md border border-line px-3 py-2 text-[13px] font-semibold text-ink hover:bg-surface-2 disabled:cursor-wait"
                >
                  {loadingMore ? "Loading" : "Load more"}
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
