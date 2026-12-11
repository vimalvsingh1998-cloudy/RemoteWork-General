"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Search, X } from "lucide-react";
import { z } from "zod";
import { GenerativeUIPayloadSchema, type GenerativeUIPayload } from "@/lib/schemas/genui";

export type QueryFilters = { jurisdiction?: string; tier?: string; type?: string; days?: number; q?: string };

export type QueryResult = {
  matchedIncidentIds: string[];
  uiPayload: GenerativeUIPayload;
  filters: QueryFilters;
  notice: string | null;
};

export type QuickFilter = "AU" | "UK" | "US_CROSS_BORDER" | "UNVERIFIED_CLAIM" | "LAST_7_DAYS";

const QUICK_FILTERS: { value: QuickFilter; label: string }[] = [
  { value: "AU", label: "AU" },
  { value: "UK", label: "UK" },
  { value: "US_CROSS_BORDER", label: "Cross-border" },
  { value: "UNVERIFIED_CLAIM", label: "Unverified claims" },
  { value: "LAST_7_DAYS", label: "Last 7 days" },
];

/** Runtime guard for the /api/query response. Anything that does not match falls back to keyword search. */
const QueryResultSchema = z.object({
  matchedIncidentIds: z.array(z.string()).max(200),
  uiPayload: GenerativeUIPayloadSchema,
  filters: z
    .object({
      jurisdiction: z.string().max(40).optional(),
      tier: z.string().max(40).optional(),
      type: z.string().max(40).optional(),
      days: z.number().int().positive().optional(),
      q: z.string().max(100).optional(),
    })
    .default({}),
  notice: z.string().max(400).nullable().default(null),
});

export function CommandBar({
  open,
  onOpenChange,
  onResult,
  onFallback,
  onQuickFilter,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onResult: (result: QueryResult) => void;
  onFallback: (prompt: string) => void;
  onQuickFilter: (filter: QuickFilter) => void;
}) {
  const inputId = useId();
  const hintId = useId();
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      abortRef.current = null;
      setBusy(false);
      setHint(null);
    }
  }, [open]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = prompt.trim();
    if (!text) {
      setHint("Type a question to search, for example a sector, a country or a timeframe.");
      return;
    }
    setHint(null);
    setBusy(true);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch("/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: text.slice(0, 300) }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`Query failed with ${res.status}`);
      const parsed = QueryResultSchema.safeParse(await res.json());
      if (!parsed.success) throw new Error("Unexpected query response");
      onResult(parsed.data);
    } catch {
      if (controller.signal.aborted) return;
      onFallback(text.slice(0, 100));
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setBusy(false);
    }
    onOpenChange(false);
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-canvas/80" />
        <Dialog.Content
          data-testid="command-bar"
          aria-describedby={hintId}
          className="fixed left-1/2 top-[12vh] z-50 w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 rounded-lg border border-line bg-surface p-4 text-ink"
        >
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Dialog.Title className="text-[15px] font-semibold text-ink">Search incidents</Dialog.Title>
              <Dialog.Description id={hintId} className="text-[13px] text-ink-2">
                Ask in plain language, or pick a quick filter.
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Close search"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line text-ink-2 hover:bg-surface-2 hover:text-ink"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="grid gap-3">
            <label htmlFor={inputId} className="text-[11px] font-semibold uppercase tracking-wider text-ink-2">
              Ask about incidents
            </label>
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
              <input
                id={inputId}
                type="text"
                autoComplete="off"
                maxLength={300}
                value={prompt}
                onChange={(e) => {
                  setPrompt(e.target.value);
                  if (hint) setHint(null);
                }}
                placeholder="UK healthcare breaches in the last 30 days"
                aria-invalid={hint ? true : undefined}
                aria-errormessage={hint ? `${inputId}-hint` : undefined}
                className="min-w-0 flex-1 rounded-md border border-line bg-canvas px-3 py-2 text-[13px] text-ink placeholder:text-ink-3"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-accent bg-accent px-4 py-2 text-[13px] font-semibold text-canvas hover:bg-accent/90 disabled:cursor-wait disabled:opacity-80"
              >
                <Search aria-hidden="true" className="h-4 w-4" />
                {busy ? "Searching" : "Search"}
              </button>
            </div>
            {hint ? (
              <p id={`${inputId}-hint`} role="status" className="text-[13px] text-ink-2">
                {hint}
              </p>
            ) : null}
          </form>

          <div className="mt-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-2">Quick filters</p>
            <div className="flex flex-wrap gap-2">
              {QUICK_FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  data-testid={`quick-filter-${f.value}`}
                  onClick={() => {
                    onQuickFilter(f.value);
                    onOpenChange(false);
                  }}
                  className="rounded-full border border-line bg-surface-2 px-3 py-1 text-[13px] text-ink hover:border-accent"
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
