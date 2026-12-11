import { AlertTriangle } from "lucide-react";
import type { ModuleProps } from "@/lib/schemas/genui";
import { ModuleFrame } from "@/components/genui/ModuleFrame";

type Stage = ModuleProps<"signal_velocity_timeline">["events"][number]["stage"];

const STAGE_META: Record<Stage, { label: string; marker: string; text: string }> = {
  claim: { label: "Leak-site claim", marker: "border-2 border-dashed border-claim bg-canvas", text: "text-claim" },
  press: { label: "Press / OSINT", marker: "border-2 border-credible bg-credible/30", text: "text-credible" },
  vendor: { label: "Vendor statement", marker: "border-2 border-accent bg-accent/30", text: "text-accent" },
  official: { label: "CERT / regulator", marker: "border-2 border-confirmed bg-confirmed", text: "text-confirmed" },
};

/** Deterministic UTC formatting so server and client render the same string. */
function formatUtc(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

function formatHours(h: number): string {
  return Number.isInteger(h) ? String(h) : h.toFixed(1);
}

export function SignalVelocityTimeline(props: ModuleProps<"signal_velocity_timeline">) {
  const { timeToConfirmationHours, deltas } = props;
  const events = props.events
    .map((e, i) => ({ ...e, i, t: Date.parse(e.at) }))
    .sort((a, b) => (a.t - b.t) || (a.i - b.i));

  return (
    <ModuleFrame testId="signal_velocity_timeline" title="Signal velocity" eyebrow="Claim to confirmation">
      <div className="min-w-0 space-y-4">
        <div className="rounded-md border border-line bg-surface-2 px-3 py-2">
          {timeToConfirmationHours === null ? (
            <p data-testid="time-to-confirmation" className="text-[15px] font-semibold text-ink-2">
              Not yet confirmed
            </p>
          ) : (
            <p data-testid="time-to-confirmation" className="text-[15px] font-semibold text-ink">
              <span className="text-[13px] font-normal text-ink-2">Time to confirmation: </span>
              <span className="font-mono tabular-nums">{formatHours(timeToConfirmationHours)} h</span>
            </p>
          )}
        </div>

        <ol aria-label="Signal timeline" className="relative min-w-0 space-y-4 border-l border-line pl-5">
          {events.map((event) => {
            const meta = STAGE_META[event.stage];
            return (
              <li key={`${event.i}-${event.at}`} data-stage={event.stage} className="relative min-w-0">
                <span
                  aria-hidden="true"
                  className={`absolute -left-[27px] top-1 block h-3 w-3 rounded-full ${meta.marker}`}
                />
                <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className={`text-[11px] font-semibold uppercase tracking-wider ${meta.text}`}>{meta.label}</span>
                  <time dateTime={event.at} className="font-mono text-[12px] tabular-nums text-ink-3">
                    {formatUtc(event.at)}
                  </time>
                </div>
                <p className="mt-0.5 break-words text-[13px] text-ink">{event.label}</p>
                <p className="break-words text-[12px] text-ink-2">{event.sourceLabel}</p>
              </li>
            );
          })}
        </ol>

        {deltas.length > 0 ? (
          <div className="min-w-0">
            <h4 className="text-[11px] font-medium uppercase tracking-wider text-ink-3">Claim versus reality</h4>
            <ul className="mt-2 space-y-2">
              {deltas.map((delta, i) => (
                <li
                  key={`${i}-${delta}`}
                  data-testid="velocity-delta"
                  className="flex min-w-0 gap-2 rounded-md border border-credible/40 bg-credible/10 px-3 py-2 text-[13px] text-ink"
                >
                  <AlertTriangle aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-credible" />
                  <span className="min-w-0 break-words">{delta}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </ModuleFrame>
  );
}
