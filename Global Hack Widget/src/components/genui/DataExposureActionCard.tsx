import { CodeXml, CreditCard, HeartPulse, IdCard, KeyRound, type LucideIcon } from "lucide-react";
import type { ModuleProps } from "@/lib/schemas/genui";
import { ModuleFrame } from "@/components/genui/ModuleFrame";

type Item = ModuleProps<"data_exposure_card">["items"][number];

const DATA_CLASS: Record<Item["dataClass"], { icon: LucideIcon; name: string }> = {
  credentials: { icon: KeyRound, name: "Credentials" },
  pii_gov_id: { icon: IdCard, name: "Personal and government ID" },
  financial_payment: { icon: CreditCard, name: "Financial and payment" },
  health_medical: { icon: HeartPulse, name: "Health and medical" },
  source_code_keys: { icon: CodeXml, name: "Source code and keys" },
};

export function DataExposureActionCard(props: ModuleProps<"data_exposure_card">) {
  const { basis, items } = props;
  const claimed = basis === "claimed";
  const heading = claimed ? "Claimed by threat actor — not confirmed" : "Confirmed exposure";

  return (
    <ModuleFrame title="Data exposure actions" eyebrow="By data class" testId="data_exposure_card">
      <div
        data-testid="exposure-basis"
        data-basis={basis}
        className={`mb-3 min-w-0 rounded-md border px-3 py-2 ${
          claimed ? "border-dashed border-claim/70 bg-claim/10" : "border-confirmed/40 bg-confirmed/10"
        }`}
      >
        <h4 className={`break-words text-[13px] font-semibold ${claimed ? "text-claim" : "text-confirmed"}`}>{heading}</h4>
        {claimed ? (
          <p className="mt-0.5 text-[11px] text-ink-2">
            Data classes below reflect what the claimant asserts. Treat the steps as precautionary.
          </p>
        ) : null}
      </div>

      <ul className="flex min-w-0 flex-col gap-3">
        {items.map((item, i) => {
          const meta = DATA_CLASS[item.dataClass];
          const Icon = meta.icon;
          return (
            <li
              key={`${item.dataClass}-${i}`}
              data-testid="exposure-item"
              data-class={item.dataClass}
              className={`min-w-0 rounded-md border bg-surface-2 p-3 ${claimed ? "border-dashed border-claim/50" : "border-line"}`}
            >
              <section aria-label={item.label}>
                <div className="flex min-w-0 items-start gap-2">
                  <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-ink-2" strokeWidth={1.75} />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-ink-3">{meta.name}</p>
                    <h5 className="break-words text-[13px] font-semibold text-ink">{item.label}</h5>
                  </div>
                </div>
                <ol className="mt-2 list-decimal space-y-1 pl-10 text-[13px] text-ink-2 marker:font-mono marker:text-ink-3">
                  {item.steps.map((step, j) => (
                    <li key={`${j}-${step}`} className="break-words">
                      {step}
                    </li>
                  ))}
                </ol>
              </section>
            </li>
          );
        })}
      </ul>
    </ModuleFrame>
  );
}
