"use client";

import { useEffect, useState } from "react";
import type { ModuleProps, RegulatoryTimer } from "@/lib/schemas/genui";
import { ModuleFrame } from "@/components/genui/ModuleFrame";

function formatDeadline(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.toLocaleString("en-AU", {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })} UTC`;
}

function pad(n: number): string {
  return n.toString().padStart(2, "0");
}

function formatRemaining(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
}

function TimerRow({ timer, now }: { timer: RegulatoryTimer; now: number | null }) {
  const start = new Date(timer.startsAt).getTime();
  const deadline = new Date(timer.deadlineAt).getTime();
  const span = Math.max(deadline - start, 1);

  const mounted = now !== null;
  const remaining = mounted ? deadline - now : null;
  const elapsed = remaining !== null && remaining <= 0;
  const fraction = mounted ? Math.min(Math.max((now - start) / span, 0), 1) : 0;
  const percent = Math.round(fraction * 100);
  const deadlineText = formatDeadline(timer.deadlineAt);

  let valueText: string;
  if (!mounted) valueText = timer.elapsedNote;
  else if (elapsed) valueText = "Window elapsed";
  else valueText = formatRemaining(remaining ?? 0);

  return (
    <li
      data-testid="countdown-timer"
      data-regime={timer.regime}
      className={`min-w-0 rounded-md border bg-surface-2 p-3 ${elapsed ? "border-danger/40" : "border-line"}`}
    >
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-ink-3">{timer.authority}</p>
          <p className="break-words text-[13px] font-semibold text-ink">{timer.label}</p>
        </div>
        <p
          data-testid="countdown-value"
          aria-live="off"
          className={`font-mono text-[15px] font-semibold tabular-nums ${elapsed ? "text-danger" : "text-ink"}`}
        >
          {valueText}
        </p>
      </div>

      <p className="mt-1 text-[11px] text-ink-2">
        <span className="sr-only">{`${timer.label}: deadline `}</span>
        <span aria-hidden="true">Deadline </span>
        <time dateTime={timer.deadlineAt} className="font-mono tabular-nums text-ink-2">
          {deadlineText}
        </time>
        <span className="font-mono tabular-nums text-ink-3">{` · ${timer.windowHours}h window`}</span>
      </p>

      <div
        role="progressbar"
        aria-label={`Elapsed share of the ${timer.windowHours} hour window`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="mt-2 h-1.5 w-full overflow-hidden rounded-sm bg-canvas"
      >
        <div
          className={`h-full ${elapsed ? "bg-danger" : fraction >= 0.75 ? "bg-credible" : "bg-accent"}`}
          style={{ width: `${percent}%` }}
        />
      </div>

      <p className="mt-2 break-words text-[11px] text-ink-2">{timer.basis}</p>
    </li>
  );
}

export function RegulatoryCountdownStrip(props: ModuleProps<"regulatory_countdown">) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, []);

  return (
    <ModuleFrame title="Regulatory windows" eyebrow="Notification timers" testId="regulatory_countdown">
      <ul className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {props.timers.map((t) => (
          <TimerRow key={`${t.regime}-${t.startsAt}`} timer={t} now={now} />
        ))}
      </ul>
      <p data-testid="legal-disclaimer" className="mt-3 border-t border-line pt-3 text-[11px] text-ink-2">
        {props.disclaimer}
      </p>
    </ModuleFrame>
  );
}
