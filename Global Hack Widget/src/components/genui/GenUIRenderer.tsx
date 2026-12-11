"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";
import { GenerativeUIPayloadSchema, type GenerativeUIPayload, type GenUIModule, type ModuleType } from "@/lib/schemas/genui";
import { moduleLabel, parseModule, renderModule } from "./registry";

/** Modules that read best across the full canvas width on wide screens. */
const FULL_WIDTH: ReadonlySet<ModuleType> = new Set<ModuleType>([
  "verification_meter",
  "regulatory_countdown",
  "executive_brief_composer",
]);

type BoundaryProps = { label: string; children: ReactNode; resetKey: string };
type BoundaryState = { failed: boolean; resetKey: string };

/** Isolates one module: if it throws, only that module is replaced by a short note. */
class ModuleErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError(): Partial<BoundaryState> {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: BoundaryProps, state: BoundaryState): Partial<BoundaryState> | null {
    // A new payload gives a failed module a fresh chance to render.
    if (props.resetKey !== state.resetKey) return { failed: false, resetKey: props.resetKey };
    return null;
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (process.env.NODE_ENV !== "production") {
      console.error(`GenUI module "${this.props.label}" failed to render`, error, info.componentStack);
    }
  }

  render() {
    if (this.state.failed) {
      return (
        <div
          role="note"
          data-testid="module-error"
          className="min-w-0 rounded-md border border-line bg-surface px-4 py-3 text-[13px] text-ink-2"
        >
          <span className="font-semibold text-ink">{this.props.label}.</span> This module could not be displayed.
        </div>
      );
    }
    return this.props.children;
  }
}

function Skeleton() {
  return (
    <div data-testid="genui-loading" aria-busy="true" aria-label="Loading intelligence view" className="grid min-w-0 gap-4">
      <div className="h-6 w-2/3 max-w-md rounded bg-surface-2" />
      <div className="h-28 rounded-md border border-line bg-surface" />
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="h-40 rounded-md border border-line bg-surface" />
        <div className="h-40 rounded-md border border-line bg-surface" />
      </div>
      <div className="h-24 rounded-md border border-line bg-surface" />
    </div>
  );
}

export function GenUIRenderer({
  payload,
  loading = false,
  error = null,
}: {
  payload: GenerativeUIPayload | null;
  loading?: boolean;
  error?: string | null;
}) {
  if (loading) {
    return (
      <div data-testid="genui-canvas" className="min-w-0">
        <Skeleton />
      </div>
    );
  }

  if (error) {
    return (
      <div data-testid="genui-canvas" className="min-w-0">
        <div role="alert" data-testid="detail-error" className="rounded-md border border-line bg-surface p-4 text-[13px] text-ink-2">
          {error}
        </div>
      </div>
    );
  }

  if (!payload) {
    return (
      <div data-testid="genui-canvas" className="min-w-0">
        <p data-testid="detail-empty" className="rounded-md border border-line bg-surface p-6 text-[13px] text-ink-2">
          Select an incident to see its intelligence view.
        </p>
      </div>
    );
  }

  const parsed = GenerativeUIPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    return (
      <div data-testid="genui-canvas" className="min-w-0">
        <div role="alert" data-testid="detail-error" className="rounded-md border border-line bg-surface p-4 text-[13px] text-ink-2">
          This intelligence view could not be displayed.
        </div>
      </div>
    );
  }

  const view = parsed.data;
  const modules: GenUIModule[] = view.modules
    .map((m) => parseModule(m))
    .filter((m): m is GenUIModule => m !== null)
    .sort((a, b) => a.priority - b.priority);
  const resetKey = `${view.incidentId ?? "query"}:${view.lens}:${view.generatedAt}`;

  return (
    <div data-testid="genui-canvas" className="min-w-0">
      <header className="mb-4 min-w-0">
        <h2 className="break-words text-xl font-semibold text-ink">{view.title}</h2>
        {view.notice ? (
          <p data-testid="genui-notice" className="mt-2 break-words rounded-md border border-line bg-surface px-3 py-2 text-[13px] text-ink-2">
            {view.notice}
          </p>
        ) : null}
      </header>
      {modules.length === 0 ? (
        <p className="rounded-md border border-line bg-surface p-4 text-[13px] text-ink-2">No modules are available for this view.</p>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2">
          {modules.map((m, i) => (
            <div key={`${m.type}-${i}`} data-module-type={m.type} className={FULL_WIDTH.has(m.type) ? "min-w-0 xl:col-span-2" : "min-w-0"}>
              <ModuleErrorBoundary label={moduleLabel(m.type)} resetKey={resetKey}>
                {renderModule(m)}
              </ModuleErrorBoundary>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
