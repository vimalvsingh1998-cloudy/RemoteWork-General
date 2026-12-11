"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { CommandBar, type QueryResult, type QuickFilter } from "@/components/layout/CommandBar";
import { SignalStream, DAY_OPTIONS, type DaysFilter, type JurisdictionFilter } from "@/components/layout/SignalStream";
import { GenUIRenderer } from "@/components/genui/GenUIRenderer";
import { GenerativeUIPayloadSchema, type GenerativeUIPayload, type Lens } from "@/lib/schemas/genui";
import { IncidentTypeSchema, VerificationTierSchema } from "@/lib/schemas/incident";

const LENSES: { value: Lens; label: string }[] = [
  { value: "default", label: "Default" },
  { value: "ciso", label: "CISO" },
  { value: "dpo", label: "DPO" },
  { value: "supply_chain", label: "Supply chain" },
];

const JURISDICTIONS: ReadonlySet<string> = new Set(["ALL", "AU", "UK", "US_CROSS_BORDER"]);
const FALLBACK_NOTICE = "Search assistant unavailable — showing keyword matches.";
const DEFAULT_DAYS: DaysFilter = 30;

type MobileTab = "signals" | "detail";

/** Snap any day count from the query assistant onto the timeframes the rail offers. */
function snapDays(days: number): DaysFilter {
  const found = DAY_OPTIONS.find((d) => d >= days);
  return found ?? 90;
}

export function Workspace() {
  const [jurisdiction, setJurisdiction] = useState<JurisdictionFilter>("ALL");
  const [days, setDays] = useState<DaysFilter>(DEFAULT_DAYS);
  const [q, setQ] = useState<string | null>(null);
  const [tier, setTier] = useState<string | null>(null);
  const [type, setType] = useState<string | null>(null);
  const [restrictIds, setRestrictIds] = useState<string[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [lens, setLens] = useState<Lens>("default");
  const [payload, setPayload] = useState<GenerativeUIPayload | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>("signals");
  const [detailNonce, setDetailNonce] = useState(0);
  const detailController = useRef<AbortController | null>(null);

  // Fetch the intelligence view whenever the selected incident or the lens changes; stale requests are aborted.
  useEffect(() => {
    if (!selectedId) return;
    detailController.current?.abort();
    const controller = new AbortController();
    detailController.current = controller;
    setDetailLoading(true);
    setDetailError(null);
    (async () => {
      try {
        const res = await fetch(`/api/incidents/${encodeURIComponent(selectedId)}/ui?lens=${lens}`, { signal: controller.signal });
        if (!res.ok) throw new Error(String(res.status));
        const parsed = GenerativeUIPayloadSchema.safeParse(await res.json());
        if (!parsed.success) throw new Error("invalid payload");
        setPayload(parsed.data);
        setDetailLoading(false);
      } catch {
        if (controller.signal.aborted) return;
        setPayload(null);
        setDetailError("The intelligence view for this incident could not be loaded. Select it again to retry.");
        setDetailLoading(false);
      }
    })();
    return () => controller.abort();
  }, [selectedId, lens, detailNonce]);

  const openCommand = useCallback(() => setCommandOpen(true), []);

  const clearSearch = useCallback(() => {
    setQ(null);
    setTier(null);
    setType(null);
    setRestrictIds(null);
    setSearchNotice(null);
  }, []);

  const clearFilters = useCallback(() => {
    clearSearch();
    setJurisdiction("ALL");
    setDays(DEFAULT_DAYS);
  }, [clearSearch]);

  const selectIncident = useCallback((id: string) => {
    setSelectedId(id);
    setDetailNonce((n) => n + 1);
    setMobileTab("detail");
  }, []);

  const handleResult = useCallback((result: QueryResult) => {
    const f = result.filters;
    setJurisdiction(f.jurisdiction && JURISDICTIONS.has(f.jurisdiction) ? (f.jurisdiction as JurisdictionFilter) : "ALL");
    setDays(typeof f.days === "number" ? snapDays(f.days) : DEFAULT_DAYS);
    setTier(f.tier && VerificationTierSchema.safeParse(f.tier).success ? f.tier : null);
    setType(f.type && IncidentTypeSchema.safeParse(f.type).success ? f.type : null);
    setQ(f.q?.trim() ? f.q.trim().slice(0, 100) : null);
    setRestrictIds(result.matchedIncidentIds);
    detailController.current?.abort();
    setSelectedId(null);
    setDetailLoading(false);
    setDetailError(null);
    setPayload(result.uiPayload);
    setSearchNotice(result.notice);
  }, []);

  const handleFallback = useCallback((prompt: string) => {
    setRestrictIds(null);
    setTier(null);
    setType(null);
    setQ(prompt.trim().slice(0, 100) || null);
    setSearchNotice(FALLBACK_NOTICE);
    setMobileTab("signals");
  }, []);

  const handleQuickFilter = useCallback((filter: QuickFilter) => {
    setRestrictIds(null);
    setSearchNotice(null);
    if (filter === "AU" || filter === "UK" || filter === "US_CROSS_BORDER") setJurisdiction(filter);
    else if (filter === "UNVERIFIED_CLAIM") setTier("UNVERIFIED_CLAIM");
    else if (filter === "LAST_7_DAYS") setDays(7);
    setMobileTab("signals");
  }, []);

  return (
    <AppShell
      onOpenCommand={openCommand}
      commandBar={
        <CommandBar
          open={commandOpen}
          onOpenChange={setCommandOpen}
          onResult={handleResult}
          onFallback={handleFallback}
          onQuickFilter={handleQuickFilter}
        />
      }
    >
      <div role="tablist" aria-label="Workspace view" className="flex shrink-0 border-b border-line bg-surface lg:hidden">
        {(
          [
            { value: "signals", label: "Signals" },
            { value: "detail", label: "Detail" },
          ] as const
        ).map((t) => {
          const active = mobileTab === t.value;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              id={`mobile-tab-${t.value}`}
              data-testid={`mobile-tab-${t.value}`}
              aria-selected={active}
              aria-controls={`panel-${t.value}`}
              onClick={() => setMobileTab(t.value)}
              className={`flex-1 border-b-2 px-4 py-2.5 text-[13px] ${
                active ? "border-accent font-semibold text-ink" : "border-transparent text-ink-2 hover:text-ink"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row">
        <aside
          id="panel-signals"
          aria-labelledby="mobile-tab-signals"
          className={`${mobileTab === "signals" ? "flex" : "hidden"} min-h-0 min-w-0 flex-1 flex-col bg-surface lg:flex lg:w-[380px] lg:flex-none lg:shrink-0 lg:border-r lg:border-line`}
        >
          {searchNotice ? (
            <p data-testid="search-notice" role="status" className="border-b border-line px-4 py-2 text-[12px] text-ink-2">
              {searchNotice}
            </p>
          ) : null}
          <SignalStream
            jurisdiction={jurisdiction}
            onJurisdictionChange={(v) => {
              setJurisdiction(v);
              setRestrictIds(null);
            }}
            days={days}
            onDaysChange={setDays}
            q={q}
            tier={tier}
            type={type}
            restrictIds={restrictIds}
            selectedId={selectedId}
            onSelect={selectIncident}
            onClearFilters={clearFilters}
          />
        </aside>

        <main
          id="panel-detail"
          aria-labelledby="mobile-tab-detail"
          className={`${mobileTab === "detail" ? "flex" : "hidden"} min-h-0 min-w-0 flex-1 flex-col overflow-y-auto lg:flex`}
        >
          <div className="sticky top-0 z-10 flex min-w-0 flex-wrap items-center gap-2 border-b border-line bg-canvas px-4 py-2.5">
            <span id="lens-label" className="text-[11px] uppercase tracking-wider text-ink-2">
              Lens
            </span>
            <div role="group" aria-labelledby="lens-label" className="flex flex-wrap gap-1.5">
              {LENSES.map((l) => {
                const active = l.value === lens;
                return (
                  <button
                    key={l.value}
                    type="button"
                    data-testid={`lens-${l.value}`}
                    aria-pressed={active}
                    onClick={() => setLens(l.value)}
                    className={`rounded-md border px-2.5 py-1 text-[13px] ${
                      active ? "border-accent bg-surface-2 font-semibold text-ink" : "border-line text-ink-2 hover:bg-surface-2 hover:text-ink"
                    }`}
                  >
                    {l.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="min-w-0 p-4 sm:p-6">
            <GenUIRenderer payload={payload} loading={detailLoading} error={detailError} />
          </div>
        </main>
      </div>
    </AppShell>
  );
}
