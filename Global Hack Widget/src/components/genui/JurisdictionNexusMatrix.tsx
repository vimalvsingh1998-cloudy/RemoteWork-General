"use client";

import { useId, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, CircleDashed } from "lucide-react";
import type { ModuleProps } from "@/lib/schemas/genui";
import { ModuleFrame } from "@/components/genui/ModuleFrame";

type Tag = ModuleProps<"jurisdiction_nexus">["tags"][number];

const TAG_META: Record<Tag, { label: string; className: string }> = {
  AU_DOMESTIC: { label: "AU domestic", className: "border-accent/40 bg-accent/10 text-accent" },
  UK_DOMESTIC: { label: "UK domestic", className: "border-accent/40 bg-accent/10 text-accent" },
  US_GLOBAL_AU_IMPACT: { label: "Global → AU impact", className: "border-credible/40 bg-credible/10 text-credible" },
  US_GLOBAL_UK_IMPACT: { label: "Global → UK impact", className: "border-credible/40 bg-credible/10 text-credible" },
  NOISE_EXCLUDED: { label: "Excluded", className: "border-dashed border-claim/60 bg-surface-2 text-ink-2" },
};

export function JurisdictionNexusMatrix(props: ModuleProps<"jurisdiction_nexus">) {
  const { tags, signals, trace } = props;
  const [showTrace, setShowTrace] = useState(false);
  const traceId = useId();
  const presentCount = signals.filter((s) => s.present).length;

  return (
    <ModuleFrame
      testId="jurisdiction_nexus"
      title="Jurisdiction nexus"
      eyebrow="Why this matters here"
      aside={
        <p className="text-[11px] text-ink-3">
          <span className="font-mono tabular-nums text-ink-2">
            {presentCount}/{signals.length}
          </span>{" "}
          signals present
        </p>
      }
    >
      <div className="min-w-0 space-y-4">
        <ul aria-label="Jurisdiction tags" className="flex min-w-0 flex-wrap gap-2">
          {tags.length === 0 ? (
            <li className="text-[13px] text-ink-3">No jurisdiction tag assigned.</li>
          ) : (
            tags.map((tag) => {
              const meta = TAG_META[tag];
              return (
                <li
                  key={tag}
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-medium ${meta.className}`}
                >
                  {meta.label}
                </li>
              );
            })
          )}
        </ul>

        <ul className="grid min-w-0 grid-cols-1 gap-2 min-[400px]:grid-cols-2 lg:grid-cols-3">
          {signals.map((signal) => (
            <li
              key={signal.key}
              data-present={signal.present ? "true" : "false"}
              className={`min-w-0 rounded-md border p-3 ${
                signal.present ? "border-confirmed/40 bg-confirmed/5" : "border-dashed border-line bg-surface-2"
              }`}
            >
              <p className="break-words text-[13px] font-semibold text-ink">{signal.label}</p>
              <p
                className={`mt-1 inline-flex items-center gap-1.5 text-[12px] font-medium ${
                  signal.present ? "text-confirmed" : "text-ink-2"
                }`}
              >
                {signal.present ? (
                  <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <CircleDashed aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                )}
                {signal.present ? "Present" : "Not found"}
              </p>
              {signal.present && signal.evidence ? (
                <p className="mt-1.5 break-words text-[12px] leading-snug text-ink-2">{signal.evidence}</p>
              ) : null}
            </li>
          ))}
        </ul>

        <div className="min-w-0">
          <button
            type="button"
            data-testid="trace-toggle"
            aria-pressed={showTrace}
            aria-controls={showTrace ? traceId : undefined}
            onClick={() => setShowTrace((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface-2 px-3 py-1.5 text-[12px] font-medium text-ink-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            {showTrace ? (
              <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
            )}
            {showTrace ? "Hide reasoning trace" : "Show reasoning trace"}
          </button>

          {showTrace ? (
            <div
              id={traceId}
              data-testid="reasoning-trace"
              role="region"
              aria-label="Reasoning trace"
              className="mt-3 min-w-0 space-y-3 rounded-md border border-line bg-canvas p-3"
            >
              <p className="text-[11px] font-medium uppercase tracking-wider text-ink-3">Reasoning trace</p>
              <div className="min-w-0">
                <h4 className="text-[12px] font-semibold text-ink">Deterministic rules</h4>
                {trace.deterministic.length === 0 ? (
                  <p className="mt-1 text-[12px] text-ink-2">No rules fired.</p>
                ) : (
                  <ol className="mt-1 list-decimal space-y-1 pl-5 font-mono text-[12px] text-ink-2">
                    {trace.deterministic.map((rule, i) => (
                      <li key={`${i}-${rule}`} className="break-words">
                        {rule}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
              <div className="min-w-0">
                <h4 className="text-[12px] font-semibold text-ink">Model reasoning</h4>
                <p className="mt-1 whitespace-pre-wrap break-words text-[12px] text-ink-2">
                  {trace.llm ?? "No model was used for this decision."}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </ModuleFrame>
  );
}
