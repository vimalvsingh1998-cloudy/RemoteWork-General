"use client";

import { useEffect, useRef, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { Check, Copy, ShieldAlert } from "lucide-react";
import type { ModuleProps } from "@/lib/schemas/genui";
import { ModuleFrame } from "@/components/genui/ModuleFrame";

type TabKey = keyof ModuleProps<"executive_brief_composer">["tabs"];

const TAB_ORDER: { key: TabKey; label: string }[] = [
  { key: "ciso", label: "CISO triage" },
  { key: "dpo", label: "DPO / legal" },
  { key: "stakeholder", label: "Stakeholder note" },
];

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface";

function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  async function handleCopy() {
    if (timer.current) clearTimeout(timer.current);
    let next: "copied" | "failed" = "failed";
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        next = "copied";
      } catch {
        next = "failed";
      }
    }
    setState(next);
    timer.current = setTimeout(() => setState("idle"), 2000);
  }

  return (
    <button
      type="button"
      data-testid="copy-brief"
      onClick={handleCopy}
      className={`inline-flex items-center gap-1.5 rounded-md border border-line bg-surface-2 px-3 py-1.5 text-[12px] font-medium text-ink-2 hover:text-ink ${focusRing}`}
    >
      {state === "copied" ? (
        <Check aria-hidden="true" className="h-3.5 w-3.5 text-confirmed" />
      ) : (
        <Copy aria-hidden="true" className="h-3.5 w-3.5" />
      )}
      <span aria-live="polite">
        {state === "copied" ? "Copied" : state === "failed" ? "Copy unavailable" : "Copy text"}
      </span>
    </button>
  );
}

export function ExecutiveBriefComposer(props: ModuleProps<"executive_brief_composer">) {
  const { isUnverified, tabs, quarantinedClaims } = props;

  return (
    <ModuleFrame testId="executive_brief_composer" title="Executive brief" eyebrow="Ready-to-send drafts">
      <div className="min-w-0 space-y-3">
        {isUnverified ? (
          <p
            data-testid="brief-verified-only-note"
            className="flex min-w-0 items-start gap-2 rounded-md border border-dashed border-claim/60 bg-surface-2 px-3 py-2 text-[12px] text-ink-2"
          >
            <ShieldAlert aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-claim" />
            <span className="min-w-0 break-words">Built from verified facts only. Claims stay quarantined below.</span>
          </p>
        ) : null}

        <Tabs.Root defaultValue="ciso" className="min-w-0">
          <div className="min-w-0 overflow-x-auto">
            <Tabs.List aria-label="Brief audience" className="flex min-w-max gap-1 border-b border-line">
              {TAB_ORDER.map((tab) => (
                <Tabs.Trigger
                  key={tab.key}
                  value={tab.key}
                  className={`-mb-px rounded-t-md border-b-2 border-transparent px-3 py-2 text-[13px] font-medium text-ink-2 hover:text-ink data-[state=active]:border-accent data-[state=active]:text-ink ${focusRing}`}
                >
                  {tab.label}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          </div>

          {TAB_ORDER.map((tab) => (
            <Tabs.Content
              key={tab.key}
              value={tab.key}
              className={`mt-3 min-w-0 space-y-2 rounded-md ${focusRing}`}
            >
              <div className="flex justify-end">
                <CopyButton text={tabs[tab.key]} />
              </div>
              <div
                data-testid={`brief-text-${tab.key}`}
                className="max-h-96 min-w-0 overflow-y-auto whitespace-pre-wrap break-words rounded-md border border-line bg-canvas p-3 text-[13px] leading-relaxed text-ink"
              >
                {tabs[tab.key]}
              </div>
            </Tabs.Content>
          ))}
        </Tabs.Root>

        {quarantinedClaims.length > 0 ? (
          <aside
            data-testid="quarantined-claims"
            aria-label="Not for external use — unverified claims"
            className="min-w-0 rounded-md border border-credible/50 bg-credible/10 p-3"
          >
            <h4 className="flex items-center gap-1.5 text-[12px] font-semibold text-credible">
              <ShieldAlert aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              Not for external use — unverified claims
            </h4>
            <ul className="mt-2 space-y-1">
              {quarantinedClaims.map((claim, i) => (
                <li key={`${i}-${claim}`} className="break-words text-[12px] text-ink-2 line-through">
                  <span className="sr-only">Unverified claim, not for external use: </span>
                  {claim}
                </li>
              ))}
            </ul>
          </aside>
        ) : null}
      </div>
    </ModuleFrame>
  );
}
