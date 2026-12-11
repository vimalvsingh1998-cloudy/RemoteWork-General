---
name: dark-intel-ui
description: Dark-mode intelligence UI rules for Global Hack Widget. Use when building or reviewing any component, page, chart or SVG in this project, including the 7 Generative UI modules, AppShell, SignalStream and CommandBar.
---
# Dark Intel UI

## Tokens (defined once in `src/app/globals.css` and `tailwind.config.ts`)
| Token | Value | Use |
| --- | --- | --- |
| `canvas` | `#090B10` | Page background |
| `surface` | `#11151E` | Cards, rails, modals |
| `surface-2` | `#161B26` | Hover, selected rows, inset panels |
| `line` | `#1E2533` | Every border, 1px only |
| `ink` | `#E6EAF2` | Primary text (15.6:1 on canvas) |
| `ink-2` | `#A3ADBF` | Secondary text (8.2:1) |
| `ink-3` | `#7D879A` | Muted labels (5.0:1, smallest allowed) |
| `confirmed` | `#34D399` | CONFIRMED_OFFICIAL |
| `credible` | `#FBBF24` | CREDIBLE_INTEL |
| `claim` | `#94A3B8` | UNVERIFIED_CLAIM (dashed border) |
| `danger` | `#F87171` | Elapsed windows, critical severity |
| `accent` | `#60A5FA` | Focus rings, links, selected state |

## Type
- Inter for UI. JetBrains Mono for timestamps, CVE IDs, domains, record counts and every countdown.
- Countdowns and changing numbers always use `font-variant-numeric: tabular-nums` (`tabular-nums` class) so digits do not jump.
- Scale: 11px uppercase tracked labels, 13px body, 15px card titles, 20px page title. Two weights only: 400 and 600.

## Layout
- 4px spacing grid. Cards: `rounded-md border border-line bg-surface p-4`.
- Desktop: fixed-width SignalStream rail on the left, GenUIRenderer canvas on the right. Below 1024px: tabs for Signals and Detail.
- No horizontal page overflow at 375px or 1440px. Wide content (the blast-radius SVG, matrices) scrolls inside its own container with `overflow-x-auto`.
- Long strings (domains, titles) use `break-words` or `truncate` with a `title` attribute.

## SVG (SupplyChainBlastRadiusTree)
- Nodes are `rect` with 1px `line` stroke and `surface` fill; selected node uses the `accent` stroke. Edges are 1px `ink-3` paths.
- Every node is a focusable button (`role="button"`, `tabIndex=0`, Enter/Space activate) with an `aria-label`.

## Do not
- Gradients, glassmorphism, drop shadows heavier than `0 1px 0`, emoji, rainbow badges, cartoon empty states.
- Text smaller than 11px, or `ink-3` on `surface-2` for body copy.
- Colour as the only signal: every tier badge also carries its text label.

## Checklist before handing back
1. Contrast of every text colour pair is at least 4.5:1.
2. Focus ring visible on every interactive element.
3. Playwright at 375px and 1440px shows `scrollWidth <= clientWidth` on `document.documentElement`.
