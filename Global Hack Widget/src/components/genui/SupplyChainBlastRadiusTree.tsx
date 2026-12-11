"use client";

import { useMemo, useState, type KeyboardEvent } from "react";
import type { ModuleProps } from "@/lib/schemas/genui";
import { ModuleFrame } from "@/components/genui/ModuleFrame";

type Props = ModuleProps<"blast_radius_tree">;
type BlastNode = Props["nodes"][number];

const NODE_W = 172;
const NODE_H = 40;
const COL_GAP = 48;
const ROW_PITCH = 52;
const PAD = 8;
const MAX_LABEL = 22;

const KIND_LABEL: Record<BlastNode["kind"], string> = {
  vendor: "Vendor",
  cve: "CVE",
  product: "Product",
  sector: "Sector",
  action: "Action",
};

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

interface LaidOutNode {
  node: BlastNode;
  depth: number;
  row: number;
  x: number;
  y: number;
}

/** Deterministic layout: columns by depth, one row per node in depth-first pre-order of the input. */
function layout(nodes: BlastNode[]) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const children = new Map<string, BlastNode[]>();
  const roots: BlastNode[] = [];
  for (const n of nodes) {
    if (n.parentId !== null && byId.has(n.parentId) && n.parentId !== n.id) {
      const list = children.get(n.parentId) ?? [];
      list.push(n);
      children.set(n.parentId, list);
    } else {
      roots.push(n);
    }
  }

  const placed = new Map<string, LaidOutNode>();
  let row = 0;
  const visit = (n: BlastNode, depth: number) => {
    if (placed.has(n.id)) return;
    placed.set(n.id, {
      node: n,
      depth,
      row,
      x: PAD + depth * (NODE_W + COL_GAP),
      y: PAD + row * ROW_PITCH,
    });
    row += 1;
    for (const c of children.get(n.id) ?? []) visit(c, depth + 1);
  };
  for (const r of roots) visit(r, 0);
  // Nodes caught in a parent cycle never reach a root; place them as roots so nothing is lost.
  for (const n of nodes) if (!placed.has(n.id)) visit(n, 0);

  const items = Array.from(placed.values());
  const maxDepth = items.reduce((m, i) => Math.max(m, i.depth), 0);
  const width = PAD * 2 + (maxDepth + 1) * NODE_W + maxDepth * COL_GAP;
  const height = PAD * 2 + Math.max(row - 1, 0) * ROW_PITCH + NODE_H;

  return { items, placed, children, width, height };
}

export function SupplyChainBlastRadiusTree(props: Props) {
  const { nodes, actions } = props;
  const { items, placed, children, width, height } = useMemo(() => layout(nodes), [nodes]);
  const [selected, setSelected] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const related = useMemo(() => {
    if (selected === null) return null;
    const set = new Set<string>([selected]);
    // Ancestors.
    let cur = placed.get(selected)?.node.parentId ?? null;
    while (cur !== null && !set.has(cur) && placed.has(cur)) {
      set.add(cur);
      cur = placed.get(cur)?.node.parentId ?? null;
    }
    // Descendants.
    const stack = [...(children.get(selected) ?? [])];
    while (stack.length > 0) {
      const n = stack.pop();
      if (!n || set.has(n.id)) continue;
      set.add(n.id);
      stack.push(...(children.get(n.id) ?? []));
    }
    return set;
  }, [selected, placed, children]);

  const visibleActions = related === null ? actions : actions.filter((a) => a.appliesTo.some((id) => related.has(id)));
  const selectedNode = selected !== null ? placed.get(selected)?.node : undefined;
  const doneCount = visibleActions.filter((a) => checked[a.id]).length;

  const toggle = (id: string) => setSelected((prev) => (prev === id ? null : id));
  const onKey = (e: KeyboardEvent<SVGGElement>, id: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle(id);
    }
  };

  return (
    <ModuleFrame title="Supply-chain blast radius" eyebrow="Dependency tree" testId="blast_radius_tree">
      <div className="grid min-w-0 gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
        <div className="min-w-0">
          <p className="mb-2 text-[11px] text-ink-2">Select a node to filter the actions to its branch.</p>
          <div data-testid="blast-tree-scroll" className="max-h-[32rem] min-w-0 overflow-auto rounded-md border border-line bg-canvas">
            <svg
              data-testid="blast-tree-svg"
              width={width}
              height={height}
              viewBox={`0 0 ${width} ${height}`}
              role="group"
              aria-label="Supply-chain dependency tree"
              className="block"
            >
              <g aria-hidden="true">
                {items.map((item) => {
                  const parentId = item.node.parentId;
                  const parent = parentId !== null ? placed.get(parentId) : undefined;
                  if (!parent || parent.depth >= item.depth) return null;
                  const x1 = parent.x + NODE_W;
                  const y1 = parent.y + NODE_H / 2;
                  const x2 = item.x;
                  const y2 = item.y + NODE_H / 2;
                  const mid = x1 + COL_GAP / 2;
                  return (
                    <path
                      key={`edge-${item.node.id}`}
                      d={`M ${x1} ${y1} H ${mid} V ${y2} H ${x2}`}
                      fill="none"
                      stroke="#7D879A"
                      strokeWidth={1}
                    />
                  );
                })}
              </g>
              {items.map((item) => {
                const { node } = item;
                const isSelected = selected === node.id;
                const isRelated = related === null || related.has(node.id);
                return (
                  <g
                    key={node.id}
                    data-testid="blast-node"
                    data-node-id={node.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${KIND_LABEL[node.kind]}: ${node.label}`}
                    aria-pressed={isSelected}
                    transform={`translate(${item.x} ${item.y})`}
                    onClick={() => toggle(node.id)}
                    onKeyDown={(e) => onKey(e, node.id)}
                    onFocus={() => setFocused(node.id)}
                    onBlur={() => setFocused((f) => (f === node.id ? null : f))}
                    className="cursor-pointer outline-none"
                    opacity={isRelated ? 1 : 0.55}
                  >
                    <title>{`${KIND_LABEL[node.kind]}: ${node.label}`}</title>
                    {focused === node.id ? (
                      <rect x={-3} y={-3} width={NODE_W + 6} height={NODE_H + 6} rx={6} fill="none" stroke="#60A5FA" strokeWidth={2} />
                    ) : null}
                    <rect
                      width={NODE_W}
                      height={NODE_H}
                      rx={4}
                      fill={isSelected ? "#161B26" : "#11151E"}
                      stroke={isSelected ? "#60A5FA" : "#1E2533"}
                      strokeWidth={isSelected ? 1.5 : 1}
                    />
                    <text x={10} y={15} fontSize={11} fill="#A3ADBF" style={{ textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      {KIND_LABEL[node.kind]}
                    </text>
                    <text
                      x={10}
                      y={31}
                      fontSize={12}
                      fill="#E6EAF2"
                      fontFamily={node.kind === "cve" ? "var(--font-mono, ui-monospace, monospace)" : undefined}
                    >
                      {truncate(node.label, MAX_LABEL)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        <div className="min-w-0" data-testid="blast-actions">
          <div className="mb-2 flex min-w-0 flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-3">
              Actions{" "}
              <span className="font-mono tabular-nums text-ink-2">
                {doneCount}/{visibleActions.length}
              </span>
            </p>
            {selectedNode ? (
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded border border-line px-2 py-0.5 text-[11px] text-ink-2 hover:bg-surface-2 hover:text-ink"
              >
                Show all actions
              </button>
            ) : null}
          </div>
          {selectedNode ? (
            <p data-testid="blast-filter-note" className="mb-2 break-words text-[11px] text-ink-2">
              Filtered to the branch of <span className="text-ink">{selectedNode.label}</span>
            </p>
          ) : null}
          {visibleActions.length === 0 ? (
            <p className="rounded-md border border-line bg-surface-2 px-3 py-2 text-[13px] text-ink-2">
              {actions.length === 0 ? "No actions listed for this tree." : "No actions apply to this branch. Select another node or show all actions."}
            </p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {visibleActions.map((a) => {
                const inputId = `blast-action-${a.id}`;
                return (
                  <li key={a.id} data-testid="blast-action" data-action-id={a.id} className="min-w-0">
                    <label
                      htmlFor={inputId}
                      className="flex min-w-0 cursor-pointer items-start gap-2 rounded-md border border-line bg-surface-2 px-3 py-2 text-[13px] text-ink"
                    >
                      <input
                        id={inputId}
                        type="checkbox"
                        checked={checked[a.id] ?? false}
                        onChange={(e) => setChecked((prev) => ({ ...prev, [a.id]: e.target.checked }))}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[#60A5FA]"
                      />
                      <span className={`min-w-0 break-words ${checked[a.id] ? "text-ink-2 line-through" : ""}`}>{a.text}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </ModuleFrame>
  );
}
