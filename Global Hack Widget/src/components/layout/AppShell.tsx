"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Command } from "lucide-react";

type Indicator = "green" | "amber" | "red";

type SourceHealth = {
  name: string;
  label: string;
  core: boolean;
  lastSuccessAt: string | null;
  consecutiveFailures: number;
  circuitState: string;
  status: string;
};

type HealthState = { indicator: Indicator | null; checkedAt: string | null; sources: SourceHealth[] };

const HEALTH_TEXT: Record<Indicator, string> = {
  green: "Feeds healthy",
  amber: "Some feeds degraded",
  red: "Ingestion stalled",
};

const DOT_CLASS: Record<Indicator, string> = {
  green: "bg-confirmed",
  amber: "bg-credible",
  red: "bg-danger",
};

const HEALTH_POLL_MS = 60_000;

function isIndicator(v: unknown): v is Indicator {
  return v === "green" || v === "amber" || v === "red";
}

function parseSources(raw: unknown): SourceHealth[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s): s is Record<string, unknown> => typeof s === "object" && s !== null)
    .map((s) => ({
      name: String(s.name ?? ""),
      label: String(s.label ?? s.name ?? ""),
      core: s.core === true,
      lastSuccessAt: typeof s.lastSuccessAt === "string" ? s.lastSuccessAt : null,
      consecutiveFailures: typeof s.consecutiveFailures === "number" ? s.consecutiveFailures : 0,
      circuitState: String(s.circuitState ?? "closed"),
      status: String(s.status ?? "unknown"),
    }));
}

/** Deterministic UTC formatting so server and client render the same string. */
export function formatUtc(iso: string | null): string {
  if (!iso) return "never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "unknown";
  return `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

function HealthIndicator({ health }: { health: HealthState }) {
  const [open, setOpen] = useState(false);
  const text = health.indicator ? HEALTH_TEXT[health.indicator] : "Checking feeds";

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const summary = health.sources.map((s) => `${s.label}: ${s.status.replace("_", " ")}`).join("\n");
  return (
    <div className="relative">
      <button
        type="button"
        data-testid="health-indicator"
        data-indicator={health.indicator ?? undefined}
        aria-expanded={open}
        aria-controls="health-popover"
        title={summary || text}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 rounded-md border border-line px-2.5 py-1.5 text-[13px] text-ink-2 hover:bg-surface-2"
      >
        <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${health.indicator ? DOT_CLASS[health.indicator] : "bg-ink-3"}`} />
        <span className="hidden sm:inline">{text}</span>
        <span className="sr-only sm:hidden">{text}</span>
      </button>
      {open ? (
        <div
          id="health-popover"
          role="dialog"
          aria-label="Feed status"
          className="absolute right-0 top-full z-30 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-md border border-line bg-surface p-3"
        >
          <p className="text-[13px] font-semibold text-ink">{text}</p>
          <p className="mb-2 font-mono text-[11px] tabular-nums text-ink-2">Checked {formatUtc(health.checkedAt)}</p>
          {health.sources.length === 0 ? (
            <p className="text-[13px] text-ink-2">No source status available.</p>
          ) : (
            <ul className="grid max-h-72 gap-1 overflow-y-auto">
              {health.sources.map((s) => (
                <li key={s.name} className="flex min-w-0 items-baseline justify-between gap-3 text-[13px]">
                  <span className="min-w-0 break-words text-ink">
                    {s.label}
                    {s.core ? <span className="ml-1 text-[11px] text-ink-2">(core)</span> : null}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-ink-2">{s.status.replace("_", " ")}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function AppShell({
  children,
  onOpenCommand,
  commandBar,
}: {
  children: ReactNode;
  onOpenCommand: () => void;
  commandBar?: ReactNode;
}) {
  const [health, setHealth] = useState<HealthState>({ indicator: null, checkedAt: null, sources: [] });

  const loadHealth = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch("/api/health", { cache: "no-store", signal });
      const body: unknown = await res.json().catch(() => null);
      const obj = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
      const indicator: Indicator = !res.ok || !isIndicator(obj.indicator) ? "red" : obj.indicator;
      setHealth({
        indicator,
        checkedAt: typeof obj.checkedAt === "string" ? obj.checkedAt : new Date().toISOString(),
        sources: parseSources(obj.sources),
      });
    } catch {
      if (signal?.aborted) return;
      setHealth({ indicator: "red", checkedAt: new Date().toISOString(), sources: [] });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadHealth(controller.signal);
    const timer = window.setInterval(() => void loadHealth(controller.signal), HEALTH_POLL_MS);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [loadHealth]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenCommand();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onOpenCommand]);

  return (
    <div className="flex h-dvh min-h-0 w-full min-w-0 flex-col overflow-x-hidden bg-canvas text-ink">
      <header className="flex min-w-0 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3">
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold text-ink sm:text-xl">Global Hack Widget</h1>
          <p className="truncate text-[11px] uppercase tracking-wider text-ink-2">AU / UK cyber incident intelligence</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            data-testid="command-trigger"
            onClick={onOpenCommand}
            aria-keyshortcuts="Control+K Meta+K"
            className="inline-flex items-center gap-2 rounded-md border border-line bg-canvas px-2.5 py-1.5 text-[13px] text-ink-2 hover:bg-surface-2 hover:text-ink"
          >
            <span>Search</span>
            <kbd className="hidden items-center gap-0.5 rounded border border-line px-1 font-mono text-[11px] text-ink-2 sm:inline-flex">
              <Command aria-hidden="true" className="h-3 w-3" />K
            </kbd>
          </button>
          <HealthIndicator health={health} />
        </div>
      </header>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
      {commandBar}
    </div>
  );
}
