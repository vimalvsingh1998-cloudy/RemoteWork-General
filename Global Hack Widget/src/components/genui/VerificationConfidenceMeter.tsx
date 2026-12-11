import type { ModuleProps } from "@/lib/schemas/genui";
import { ModuleFrame } from "@/components/genui/ModuleFrame";

type Tier = ModuleProps<"verification_meter">["tier"];

const TIER_STYLES: Record<Tier, { label: string; badge: string }> = {
  CONFIRMED_OFFICIAL: {
    label: "Confirmed official",
    badge: "border border-confirmed/40 bg-confirmed/10 text-confirmed",
  },
  CREDIBLE_INTEL: {
    label: "Credible intel",
    badge: "border border-credible/40 bg-credible/10 text-credible",
  },
  UNVERIFIED_CLAIM: {
    label: "Unverified claim",
    badge: "border border-dashed border-claim/70 bg-claim/10 text-claim",
  },
  DISPUTED: {
    label: "Disputed",
    badge: "border border-danger/40 bg-danger/10 text-danger",
  },
};

const SEGMENTS = [
  { key: "official", label: "official", bar: "bg-confirmed" },
  { key: "press", label: "press", bar: "bg-credible" },
  { key: "leakSites", label: "leak sites", bar: "bg-claim" },
  { key: "other", label: "other", bar: "bg-ink-3" },
] as const;

export function TierBadge({ tier }: { tier: Tier }) {
  const style = TIER_STYLES[tier];
  return (
    <span
      data-testid="tier-badge"
      data-tier={tier}
      className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${style.badge}`}
    >
      {style.label}
    </span>
  );
}

export function VerificationConfidenceMeter(props: ModuleProps<"verification_meter">) {
  const { tier, title, corroboration, contradictions, disclaimer } = props;
  const total = corroboration.official + corroboration.press + corroboration.leakSites + corroboration.other;

  const parts = SEGMENTS.filter((s) => s.key !== "other" || corroboration.other > 0).map(
    (s) => `${corroboration[s.key]} ${s.label}`,
  );
  const sentence = parts.join(" + ");
  const isUnverified = tier === "UNVERIFIED_CLAIM";

  return (
    <ModuleFrame title="Verification confidence" eyebrow="Source corroboration" testId="verification_meter" aside={<TierBadge tier={tier} />}>
      <div className="flex min-w-0 flex-col gap-3">
        <p data-testid="incident-title" className="min-w-0 break-words text-[15px] font-semibold text-ink">
          {title}
        </p>

        {disclaimer !== null ? (
          <div
            data-testid="unverified-banner"
            role="note"
            className={`min-w-0 break-words rounded-md border px-3 py-2 text-[13px] text-ink ${
              isUnverified ? "border-dashed border-claim/70 bg-claim/10" : "border-credible/40 bg-credible/10"
            }`}
          >
            <span className={`mr-1 font-semibold ${isUnverified ? "text-claim" : "text-credible"}`}>Notice:</span>
            {disclaimer}
          </div>
        ) : null}

        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-ink-3">Corroboration</p>
          <p data-testid="corroboration-summary" className="mt-1 break-words font-mono text-[13px] tabular-nums text-ink-2">
            {sentence}
          </p>
          <div
            role="img"
            aria-label={`Corroboration across ${total} source${total === 1 ? "" : "s"}: ${sentence}`}
            data-testid="corroboration-bar"
            className="mt-2 flex h-2 w-full gap-0.5 overflow-hidden rounded-sm bg-surface-2"
          >
            {total > 0
              ? SEGMENTS.map((s) =>
                  corroboration[s.key] > 0 ? (
                    <span
                      key={s.key}
                      className={`h-full ${s.bar}`}
                      style={{ width: `${(corroboration[s.key] / total) * 100}%` }}
                    />
                  ) : null,
                )
              : null}
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-2" aria-hidden="true">
            {SEGMENTS.map((s) => (
              <li key={s.key} className="inline-flex items-center gap-1.5">
                <span className={`inline-block h-2 w-2 rounded-sm ${s.bar}`} />
                <span className="capitalize">{s.label}</span>
                <span className="font-mono tabular-nums text-ink">{corroboration[s.key]}</span>
              </li>
            ))}
          </ul>
        </div>

        {contradictions.length > 0 ? (
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-3">Contradictions</p>
            <ul className="mt-1 flex flex-col gap-2" data-testid="contradictions">
              {contradictions.map((c, i) => (
                <li
                  key={`${i}-${c}`}
                  className="min-w-0 break-words rounded-md border border-line border-l-2 border-l-danger bg-surface-2 px-3 py-2 text-[13px] text-ink"
                >
                  {c}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </ModuleFrame>
  );
}
