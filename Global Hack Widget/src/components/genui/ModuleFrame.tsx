import type { ReactNode } from "react";

/** Shared card chrome for every Generative UI module: one surface, one 1px border, one heading. */
export function ModuleFrame({
  title,
  eyebrow,
  children,
  testId,
  aside,
}: {
  title: string;
  eyebrow?: string;
  children: ReactNode;
  testId: string;
  aside?: ReactNode;
}) {
  return (
    <section data-testid={testId} aria-label={title} className="min-w-0 rounded-lg border border-line bg-surface p-4 sm:p-5">
      <header className="mb-3 flex min-w-0 flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          {eyebrow ? <p className="text-[11px] font-medium uppercase tracking-wider text-ink-3">{eyebrow}</p> : null}
          <h3 className="text-sm font-semibold text-ink">{title}</h3>
        </div>
        {aside}
      </header>
      {children}
    </section>
  );
}
