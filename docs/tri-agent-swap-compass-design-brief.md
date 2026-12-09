# Design Brief: The Tri-Agent Coding Suite & Persistent Swap Compass

**Author:** Prepared for Vimal (`vimalvsingh1998-cloudy`)  
**Date:** December 10, 2026  
**Version:** v2.0 (Post-EGM Goldfish Critic Audit — All 8 Blockers, 14 Majors & 5 Nits Resolved)  
**Target Downstream Consumers:** Antigravity Desktop App (`@generative-ui` skill) & Gemini Desktop App (`@tri-agent-compass` Skill + Canvas)  
**Canonical Repository:** `https://github.com/vimalvsingh1998-cloudy/RemoteWork-General` (`docs/tri-agent-swap-compass-design-brief.md`)  
**Scope Lock:** Design Brief, Real-Life Use-Case Architecture, UX/State Contracts & Handoff Prompt ONLY — strictly **no implementation plan or application code**.

---

## 0. Glossary & Stack Primer (For Zero-Context Downstream Agents)

To ensure Antigravity (`@generative-ui`) and Gemini Canvas render accurate copy with zero guesswork, all workspace-specific terms are defined here:

- **AGY / Antigravity:** Google's agent-first desktop IDE featuring `@generative-ui`, artifact-first workflows, built-in browser automation/inspection, and live dev-doc skills (`Tavily`, `Google Developer Knowledge`).
- **Claude Code:** Anthropic's terminal-native agentic coding tool running in Windows PowerShell 5.1, equipped with `claude-mem` (persistent cross-session memory), `superpowers` (structured engineering workflows), and `context7` (up-to-date library docs).
- **Gemini Desktop App:** Google's desktop AI hub with native access to Google Workspace (Gmail, Calendar, Drive), GitHub MCP, Todoist, Linear context, 1M-token synthesis, EGM planning skills, and interactive Canvas artifacts.
- **Two-Zone Hub (`C:\Users\vimal\.agent-hub\`):** Vimal's centralized Windows configuration hub that parks shared agent skills/rules and links them into local repositories under `C:\Users\vimal\Claude\Hub\` via **NTFS Directory Junctions** (`New-Item -ItemType Junction`, used instead of symlinks because Windows Developer Mode is off).
- **EGM (Elephant-Goldfish Model):** Vimal's gated pre-code planning workflow: `egm-brainstorm` (concepts brief) → `egm-draft` (section-gated design spec) → `egm-review` (zero-context 5-stage Goldfish critic audit) before writing code.
- **Caveman Style:** Ultra-concise, stripped-down, high-signal agentic output with zero fluff or filler prose.

---

## 1. Problem Statement & North Star Vision

You have already done the hard foundational work to make **Antigravity (`agy`)** and **Claude Code** open in the exact same local Windows workspaces (`C:\Users\vimal\Claude\Hub\`) so either tool can pick up where the other left off.

The remaining friction is **cognitive routing, tool-boundary drift, and under-utilization of Gemini**:
1. **Under-leveraging Gemini Desktop App:** Gemini is your only agent with native reach across Google Workspace, GitHub MCP, Todoist, Linear context, 1M-token synthesis, and EGM planning—yet it is easy to jump straight into Antigravity or Claude Code without first ideating, writing a rigorous brief, or scaffolding clean GitHub file paths.
2. **In-the-moment swap blindness & over-swapping:** Mid-session inside a repo (such as `SagaScribe` or `TodoistDashboard-V2`), it is hard to tell when you have genuinely crossed a tool boundary versus when you should stay put to avoid context-switch tax.
3. **Stale upward context & cross-project drift:** Switching between projects resets your mental model of which tool holds the baton, and shipping 15 commits in AGY/Claude Code without syncing back to Gemini leaves your architect operating on outdated assumptions.

**North Star ("Combined, Aligned, Heavenly & Sublime"):**  
A unified **Tri-Agent Operating Model** paired with a **persistent, project-to-project Sidebar Artifact ("Tri-Agent Swap Compass")** built via Antigravity's `@generative-ui` skill—and mirrored as a portable companion inside Gemini Canvas—that acts as your **active tool baton, friction-gated swap beacon, and 5-second handoff payload generator** across **Gemini Desktop App**, **Antigravity Desktop App**, and **Claude Code**.

---

## 2. Non-Goals, Hard Constraints & v1 vs. v2 Scope Lock

### Explicitly Out of Scope (Non-Goals)
- **No implementation plan or code:** This brief defines the operating model, use-case taxonomy, state machine, JSON contracts, copy templates, and `@generative-ui` handoff prompt—not step-by-step build instructions.
- **No OS-level keylogging, screen scraping, or background daemon in v1:** Zero Windows tray services, zero filesystem watchers, zero clipboard snooping.
- **No custom wrapper IDE:** All three apps remain native; alignment happens through the Single-Writer Baton Rule, Git hygiene, and the portable Swap Compass artifact.
- **No automatic cross-app prompt injection:** The compass nudges, lights up, and generates a one-click copyable handoff payload; you stay in control of every swap.

### v1-Locked Decisions (Committed for Immediate Build)
1. **Honest v1 Posture (Zero-Daemon Interactive Cockpit):** Because sandboxed WebViews and Gemini Canvas cannot silently poll arbitrary Windows NTFS paths without a daemon, **v1 is a 100% self-contained, offline-capable interactive artifact** with the canonical routing rulebook (`swap-rules.json` v1.0) embedded directly inside it.
2. **Combating Swap Blindness Without a Daemon:** v1 uses two lightweight, zero-daemon ambient cues:
   - An optional **Session Check-In Pulse** (25-minute gentle visual nudge on the collapsed 48px beacon strip asking *"Still in the right tool?"*).
   - A 1-tap **Loop Counter (`Loop +1`)** that automatically lights up Coral (`#EF4444`) at `3` consecutive failed turns to force a rescue swap.
3. **Dual-Home Portability (Honest Platform Mapping):**
   - **Antigravity Desktop App:** Built via `@generative-ui`, stored canonically in `C:\Users\vimal\.agent-hub\compass\` (synced from `RemoteWork-General`), and pinned in Antigravity's sidebar across projects (`280px–360px` wide, collapsible to `48px`).
   - **Gemini Desktop App:** Gemini Canvas renders per-conversation artifacts rather than a global OS-level sidebar. Therefore, the **exact same single-file HTML/React artifact** is installed in Gemini via a reusable **Gemini Skill (`@tri-agent-compass`)** that launches the Compass in **Gemini Canvas** (`720px+` / `1280px` workbench mode) on demand at session start (ideation/scaffolding) and session end (upward sync-back).
4. **No 14-Day Swap Ledger in v1 Core:** Deferred to v2 (with JSON export/import) to avoid `localStorage` data-loss fragility and keep the 280px sidebar clean and fast.

### v2-Deferred Explorations (Explicitly NOT Built in v1)
- Automated local signal writers (e.g., PowerShell/git hooks writing `.agent/swap-state.json` or `C:\Users\vimal\.agent-hub\swap-state.json`) pending verification of Antigravity's native local-file bridge.
- Optional JSON-exportable 14-day Swap Ledger analytics for empirical routing audits.

### Hard Environment Constraints
- **Windows PowerShell 5.1:** All workspace paths use Windows conventions (`C:\Users\vimal\Claude\Hub\`, `C:\Users\vimal\.agent-hub\`), PowerShell 5.1 syntax (`;` instead of `&&`, `npx.cmd`), and NTFS Directory Junctions.
- **Single-Writer Concurrency ("The Baton Rule"):** Enforced explicitly in Section 5 so Antigravity and Claude Code never collide on the same working tree.

---

## 3. Role Architecture: The Tri-Agent Division of Labor

| Dimension | **Gemini Desktop App** (Architect, Strategist & Hub) | **Antigravity Desktop App (`agy`)** (Visual Builder, UI/Browser Studio & Explorer) | **Claude Code** (Surgical Systems Engineer & Terminal Executor) |
| :--- | :--- | :--- | :--- |
| **Core Superpower** | Cross-world context (Gmail, Calendar, Drive, Todoist, Linear, GitHub MCP), 1M-token synthesis, EGM ideation/specs/reviews, GitHub repo/path scaffolding, cross-tool prompt engineering | Visual/frontend craftsmanship, `@generative-ui` artifacts, built-in browser automation & responsive QA (`375px` / `1440px`), live DOM/CSS forensics, web-grounded dev docs (`Tavily`, Google Dev Knowledge) | Deep multi-file terminal refactors, deterministic test/typecheck/build loops, CLI/backend/monorepo logic, SQLite/Firebase/Supabase schemas, PowerShell 5.1 & Git surgery (`claude-mem`, `superpowers`, `context7`) |
| **Primary Inputs** | Rough voice/text ideas, Todoist/Linear backlogs, Gmail/Docs context, GitHub repos, 30-day community signals, PR summaries for sync-back | Approved design briefs (`concepts_brief.md` / `design_draft.md`), UI/UX goals, live localhost/Vercel URLs, visual bugs | Scoped file paths, exact acceptance criteria, failing Vitest/TypeScript errors, schema/CLI specs, CI failure logs |
| **Primary Outputs** | `concepts_brief.md`, `design_draft.md`, EGM Goldfish review reports, GitHub repo skeletons & folder paths, prioritized session briefs, `prompt-master` handoffs | Interactive UI components, Generative UI artifacts, browser-verified responsive layouts, visual walkthrough artifacts, CSS/DOM fixes | Clean atomic commits, passing test suites, refactored TypeScript/SQLite/Firebase/PowerShell code, migrations, CLI JSON contracts |
| **Anti-Pattern (Do NOT use here)** | Iterative 20-file local TypeScript refactors requiring rapid local `pnpm test` / `tsc` loops | Headless backend/CLI plumbing, bulk regex/AST refactors, lockfile debugging, or long PowerShell automation scripts | Cross-app Workspace synthesis (Gmail/Calendar/Drive), broad 30-day market research, or pixel-level visual layout guessing |

### Deterministic Tie-Breaker Hierarchy (When a Task Straddles Two Domains)
When a real-life task touches two tools at once, route strictly in this precedence order:
1. **Friction Threshold Gate (`< 5-Minute` Rule):** If the change is trivial (`< 5 minutes`, `1–2 files`, no visual/architectural uncertainty), **STAY** in whichever IDE is already open. Never pay context-switch tax for a 3-line fix.
2. **Ambiguity / Cross-App Gate:** If requirements are unclear, scope is creeping, or you need Gmail/Drive/Linear/Todoist/GitHub-wide context → **Gemini Desktop App** wins.
3. **Visual / Browser-Verification Gate:** If success requires seeing rendered pixels, inspecting live DOM/CSS, clicking through a browser flow, or generating a `@generative-ui` artifact → **Antigravity Desktop App** wins.
4. **Deterministic Code / Terminal Gate:** If success is proven by `tsc`, `pnpm test`, `vitest`, CLI stdout, SQLite/Firestore rules, PowerShell dry-runs, or Git history → **Claude Code** wins.
5. **Dual-Domain Split Rule (UI Bug Caused by Type/State Logic):** Inspect live DOM/console in **Antigravity** first (2 min) to capture the exact stack trace/state bug → hand off to **Claude Code** for the multi-file TypeScript/state fix → verify visually back in **Antigravity**.

---

## 4. Meticulous Real-Life Use-Case Catalog

### Part 1: Atomic Use Cases (24 Concrete Scenarios)

#### Phase A: Ideation, Planning & GitHub Architecture (**Gemini Desktop App**)
1. **Greenfield / Major Feature Ideation (`egm-brainstorm`):** Scoping Phase 2 of `SagaScribe` (Review tab: Appearance Heatmap, Characters per Scene, Word Statistics) or a new module in `TodoistDashboard-V2` without premature coding. *Swap → Stay for `egm-draft` or hand to AGY (UI-first) / Claude Code (core-first).*
2. **GitHub-First Repo Scaffolding & File-Path Setup:** Using Gemini's GitHub MCP on repos like `RemoteWork-General` or a new project to create the canonical directory tree, `README.md` contracts, `docs/concepts_brief.md`, and `docs/design_draft.md` *before* cloning locally. *Swap → `git clone` into `C:\Users\vimal\Claude\Hub\` + `init-repo.ps1` → AGY or Claude Code.*
3. **Rigorous Section-Gated Spec Writing (`egm-draft`) & Zero-Context Goldfish Audit (`egm-review`):** Drafting the data model and UI contract for `SagaScribe` Codex Progressions (`aliases: []`, Mention Timeline) and spawning an independent critic subagent to catch Blocker/Major risks before touching `.ts` files. *Swap → Verdict `Ready` → Claude Code or AGY.*
4. **Cross-System Session Briefing (Workspace + Linear + Todoist + GitHub):** Synthesizing Linear `Vimal Build Log` items, Todoist `AI, Coding & Learning` tasks, recent GitHub PRs, and `Daily Summary Log` notes into a single ranked build brief. *Swap → Pick #1 task → paste brief into Claude Code or AGY.*
5. **Pre-Architecture Tech Radar (`last-30-days-research`):** Auditing fresh 30-day developer sentiment on a React graph library for `RelationsGraph.tsx`, Firebase vs. Supabase auth quirks, or new agent skills before adding a dependency. *Swap → Decision locked → Claude Code (install/wire) or AGY (UI spike).*
6. **Cross-Tool Prompt Engineering (`prompt-master`):** Converting a rough idea into a scope-locked Claude Code prompt (with stop conditions and forbidden actions) or an artifact-first Antigravity `@generative-ui` prompt. *Swap → Copy prompt → paste into target IDE.*
7. **Long-Context Multi-Repo & Post-Mortem Audits:** Feeding an entire design spec, 10 PR diffs, and Drive docs into Gemini's 1M-token window to detect architectural drift across `SagaScribe` or `.agent-hub`. *Swap → Export discrete fix tickets → Claude Code.*

#### Phase B: Visual Engineering, Generative UI & Browser QA (**Antigravity Desktop App**)
8. **Generative UI & Persistent Workspace Artifacts (`@generative-ui`):** Building this **Tri-Agent Swap Compass** sidebar, bespoke planning boards, or interactive visualizers for `SagaScribe` (`PlanView.tsx` Grid/Matrix/Outline views). *Swap → Once visual UX is locked, hand deep persistence/tests to Claude Code.*
9. **Visual-First Frontend Prototyping & Layout Polish:** Iterating on `RelationsGraph.tsx` hover/click highlight aesthetics, `PlanView.tsx` drag-and-drop feel, or Tailwind layout polish in `TodoistDashboard-V2`. *Swap → UI sharp → Claude Code for strict TypeScript/ESLint/Vitest hardening.*
10. **Automated Browser Verification & Responsive QA (`375px` / `1440px`):** Launching Antigravity's built-in browser agent after Claude Code ships a new route (`?tab=review`) to click through interactive flows, assert zero console errors, and inspect mobile/desktop breakpoints. *Swap → Console/state bug found → send exact trace to Claude Code.*
11. **Live Web-Grounded Frontend/SDK Spikes (`Tavily` + `Google Developer Knowledge`):** Prototyping a brand-new Google AI SDK or Firebase web UI feature using live official docs directly inside the IDE. *Swap → Spike proven → Claude Code to harden types, error handling, and monorepo tests.*
12. **Visual Bug Triage & CSS/DOM Forensics:** Diagnosing why `App.tsx`'s sidebar tag filter overlaps the graph canvas on ultrawide monitors using live computed styles and rendered screenshots. *Swap → 1–3 CSS classes: finish in AGY; shared primitive refactor across 10+ files: Claude Code.*
13. **Frontend Render & Frame-Rate Profiling:** Inspecting sluggish React re-renders, canvas jank, or layout thrashing in `RelationsGraph.tsx` directly in the live browser inspector. *Swap → If bottleneck is upstream SQLite/data shaping → Claude Code.*
14. **Interactive Feature Demos & Visual Walkthrough Artifacts:** Generating an Antigravity Artifact (annotated walkthrough or UI state gallery) to review a multi-view UX overhaul before merging. *Swap → Approved → finish UI in AGY or backend in Claude Code.*

#### Phase C: Surgical Execution, Testing, Backend & Terminal Ops (**Claude Code**)
15. **Multi-File Monorepo & TypeScript Refactors:** Wiring `aliases: []` and Mention Timeline indexing across `@sagascribe/core`, `@sagascribe/cli`, and UI packages in one deterministic pass with continuous `pnpm typecheck` and `pnpm test`. *Swap → Tests green → AGY for visual QA.*
16. **Deterministic TDD & Failing Test Loops:** Isolating an FTS5 query edge case in `.codex/index.db` or fixing flaky Vitest suites in `TodoistDashboard-V2` in a tight PowerShell edit-run-verify loop. *Swap → 3+ failed attempts revealing a flawed spec → escalate to Gemini.*
17. **Database Schemas, Migrations & Backend Logic (SQLite/FTS5, Firebase, Supabase):** Writing Firestore security rules, Todoist API sync caching (`!chronolock`, `* ` pseudo-headers), or SQLite FTS5 schema updates. *Swap → API/data contract stable → AGY to bind UI.*
18. **Windows PowerShell 5.1 Tooling & `.agent-hub` Automation:** Maintaining `rebuild-index.ps1`, `init-repo.ps1`, NTFS Directory Junction scripts, and `todoist-watchdog` automation. *Swap → Dry-run verified → commit & update high-level docs in Gemini if hub architecture changed.*
19. **CLI Design & `--json` Contract Engineering:** Adding deterministic subcommands to `SagaScribe`'s `codex` CLI and testing against all 288 real Markdown files from the repo root. *Swap → CLI locked → AGY if surfacing in React UI.*
20. **CI/CD, GitHub Actions, `pnpm` Lockfile & Build-Pipeline Debugging:** Resolving broken GitHub Actions workflows, Vercel build failures, or `pnpm` monorepo dependency/lockfile conflicts. *Swap → Vercel preview live → AGY browser agent for live smoke QA.*
21. **Secrets, Auth & `.env` / Security-Rule Forensics:** Debugging Firebase Auth tokens, OAuth callbacks, or `.env` loading issues under strict no-secret-leak guardrails and explicit approval gates. *Swap → Auth flow fixed → AGY to verify login UI end-to-end.*
22. **Backend/CLI Performance & Memory Profiling:** Profiling Node.js 22 memory usage, SQLite FTS5 query plans (`EXPLAIN QUERY PLAN`), or CLI cold-start latency. *Swap → Optimized → log benchmark results in Gemini docs.*
23. **Git Surgery, Rebasing & Pre-Merge Hygiene:** Splitting dirty working trees into clean atomic commits, resolving merge conflicts, running full lint/typecheck/build gates before pushing. *Swap → PR merged → Gemini for Upward Sync-Back.*

#### Phase D: Upward Sync-Back & Friction Gate (**Closing the Loop**)
24. **Upward Sync-Back on PR Merge / Milestone Completion (IDE → Gemini):** After shipping a feature in AGY/Claude Code, pasting the concise commit/PR summary back into **Gemini Desktop App** so your design briefs, Linear `Vimal Build Log`, Todoist tasks, and memory stay 100% synchronized before the next planning cycle. *(Plus the **Trivial `< 5-Min` Hotfix Gate**: stay in your active IDE and do NOT swap!)*

---

### Part 2: Multi-Agent Relay Workflows (How the 3 Tools Chain Together)

- **Relay 1 — The Golden Feature Relay (`Gemini → Claude Code → Antigravity → Gemini`):**
  1. **Gemini:** `egm-brainstorm` + `egm-draft` + `egm-review` → commits `docs/design_draft.md` & scaffolds GitHub paths.
  2. **Claude Code:** Pulls repo, builds core/data/CLI/types/tests until `pnpm test` is 100% green; leaves a clean git commit.
  3. **Antigravity:** Picks up the exact same clean workspace, builds/polishes UI (`@generative-ui` / React), runs browser verification at `375px` & `1440px`.
  4. **Gemini:** Upward Sync-Back — updates Linear/Todoist, archives decisions, and preps the next phase.
- **Relay 2 — The Hot-Swap Rescue Loop (Breaking Context Thrashing):**
  - `3+ failed turns` in **Antigravity** on TypeScript/Vitest/Firestore logic → clean/WIP commit → **Swap to Claude Code**.
  - `3+ failed turns` in **Claude Code** guessing CSS/Tailwind layout or React visuals → clean/WIP commit → **Swap to Antigravity**.
  - Either IDE starts rewriting architecture or drifting from scope → **Swap to Gemini** to re-anchor against the brief.

---

## 5. Single-Writer Concurrency Protocol ("The Baton Rule")

Because Antigravity and Claude Code open the **exact same local Windows folder**, preventing silent file overwrites and merge chaos is mandatory:

1. **Single Active Writer:** Only ONE IDE agent (`AGY` or `Claude Code`) holds the write baton in a repository at any moment. The Sidebar Compass's Active Tool selector is your visual baton.
2. **Dirty-Tree Hard Gate:** Before swapping `AGY ↔ Claude Code`, check `git status`:
   - **Clean Tree (Default):** Swap immediately.
   - **Dirty Tree:** The Sidebar enters `HYGIENE_BLOCK` (Coral `#EF4444` + `■ Hygiene Gate` icon) and requires one of two explicit actions before unlocking:
     - *(Recommended)* Create a local checkpoint commit (`git commit -am "wip: handoff <from>-to-<to>"`) or `git stash push -m "handoff"`.
     - *(Explicit Override)* Check *"Intentional Dirty Handoff"* — permitted **only** when handing a broken WIP diff from AGY → Claude Code for immediate rescue.
3. **Collision Recovery Rule:** If both tools accidentally touch the same file, **STOP both agents immediately**, inspect `git diff` in Claude Code, preserve the intended change via commit/stash, and never allow simultaneous auto-saves.
4. **Atomic State Writes (v2 Contract):** Any future v2 hook writing `swap-state.json` must write to `swap-state.tmp` and atomically rename, keyed by canonical `repoPath`.

---

## 6. Design Brief for Antigravity (`@generative-ui`): The "Tri-Agent Swap Compass"

### 6.1 Visual Theme, Dual-Encoded Accessibility & Responsive Breakpoints

- **Aesthetic Direction:** Calm, tactile dark-mode cockpit (*"Mission Control, not a noisy dashboard"*). Matte quiet surfaces when aligned; luminous accent rings **only** when a swap trigger, check-in, or hygiene gate fires.
- **Surface & Typography Tokens (WCAG AA ≥ 4.5:1 Contrast Floor):**
  - Canvas background: `#0B0F17` | Elevated Card: `#131A26` | Hairline Border: `#1F2937` | Primary Text: `#F3F4F6` | Muted Text: `#9CA3AF`
  - Typography: Clean geometric sans-serif UI (`Inter` / system-ui) + monospace (`JetBrains Mono` / Consolas) for paths, branches, and copied prompts.
- **Mandatory Dual-Encoding (Color + Icon + Text Label — never color-only):**
  - **Gemini Desktop App:** Electric Sapphire `#4F8CFF` + `✦` Spark/Compass icon + `"Gemini"`
  - **Antigravity Desktop App:** Luminous Teal `#10B981` + `◈` Viewport/Prism icon + `"Antigravity"`
  - **Claude Code:** Warm Amber `#F59E0B` + `⌘` Terminal icon + `"Claude Code"`
  - **Conflict / Rescue / Hygiene Gate:** Soft Coral `#EF4444` + `▲` Alert / `■` Gate icon

- **Exact Responsive Breakpoints:**
  | Width Range | Mode | Layout Behavior |
  | :--- | :--- | :--- |
  | `48px` (Collapsed) | **Beacon Strip** | Vertical icon-only rail: (1) Active Tool emblem + status shape/color dot, (2) 1-tap `Loop +1` mini-counter (`0–3`), (3) `Expand` chevron (`Alt+Shift+S` or click). Hover tooltip displays full status & active project. |
  | `280px–360px` | **Antigravity Sidebar (Primary)** | Compact single-column stack with **progressive disclosure** — only 3 compact blocks visible above the fold (Project/Baton Pill, Swap Beacon Card, and Top 6 Quick-Intent Chips). Search/All-24-Intents, Handoff Payload Drawer, and Quick Reference expand cleanly as accordions/drawers so there is zero crowding or horizontal overflow. |
  | `361px–719px` | **Intermediate Panel** | Fluid single column with 2-column intent chip grid and expanded beacon copy. |
  | `720px+` / `1280px` | **Gemini Canvas / Expanded Workbench** | Clean 2-column cockpit — Left column: Baton + Swap Beacon + Intent Router; Right column: Live Handoff Payload Builder + 4-Step Ritual + Quick Reference. |

### 6.2 Swap Beacon State Machine & Transition Rules

| State | Visual Indicator | Trigger Condition | Available User Actions & Exit Transitions |
| :--- | :--- | :--- | :--- |
| **`ALIGNED`** *(Initial Default)* | Calm subtle border in Active Tool's color + `● Aligned` badge | Active Tool matches selected intent OR task is `< 5 min` (Friction Threshold Gate: stay put). | Tap any Intent Chip → stays `ALIGNED` or moves to `SWAP_RECOMMENDED`; tap `Loop +1` (1–2 stays `ALIGNED` with badge count, `3` → `LOOP_RESCUE`). |
| **`CHECK_IN_PULSE`** | Soft breathing amber/blue ring + `◐ Check-In` badge | Optional 25-minute Session Rhythm Timer fires (or user clicks `Check In`). | `Stay (Reset Timer)` → `ALIGNED`; `Snooze 15m` → `ALIGNED`; tap Intent Chip → `SWAP_RECOMMENDED`. |
| **`SWAP_RECOMMENDED`** | Luminous glow in **Destination Tool's** color + `➔ Swap to [Tool]` badge + directional arrow | User selects an Intent Chip whose target tool ≠ Active Tool, OR taps `Milestone Done (Sync Back → Gemini)`. | If `AGY ↔ Claude Code` AND `gitDirty === true` → immediately transitions to `HYGIENE_BLOCK`. Otherwise shows 4-Step Swap Ritual + Handoff Payload Drawer; clicking `Confirm Swap & Pass Baton` updates Active Tool, resets `loopCount = 0`, and returns to `ALIGNED`. `Dismiss / Stay` → `ALIGNED`. |
| **`LOOP_RESCUE`** | Coral `#EF4444` pulse + `▲ Loop Rescue` badge | User taps `Loop +1` reaching `loopCount >= 3`, OR taps `Stuck / 3+ Loops` rescue chip. | Recommends exact rescue target (`AGY ↔ Claude Code` for code/UI loops; `→ Gemini` for scope/architecture loops). If `gitDirty === true` on IDE↔IDE swap → shows `HYGIENE_BLOCK` warning inline. `Confirm Rescue Swap` or `Reset Counter` → `ALIGNED`. |
| **`HYGIENE_BLOCK`** | Solid Coral `#EF4444` border + `■ Hygiene Gate` badge | `SWAP_RECOMMENDED` or `LOOP_RESCUE` targets `AGY ↔ Claude Code` while Workspace Hygiene toggle is `Dirty Tree`. | Blocks `Confirm Swap` button until user either: (1) checks `Committed / Stashed WIP` (sets `Clean Tree` → unlocks swap), OR (2) checks `Intentional Dirty Handoff (Rescue Only)`. |

- **Stale-Signal Auto-Expiry (v2 Signal Mode):** If an imported/read `swap-state.json` has `now - updatedAt > ttlSeconds` (default `1800s` / 30 min) or `repoPath` does not match the selected project, the Beacon automatically ignores the stale alert, shows a muted `"Signal expired — Manual Mode"` pill, and resets to `ALIGNED`.

### 6.3 Core Sidebar Modules (Strict 280px Ergonomics)
1. **Top Bar — Project & Baton Pill:** Dropdown for active project (`SagaScribe`, `TodoistDashboard-V2`, `.agent-hub`, `RemoteWork-General`, plus `+ Custom Project`), segmented Active Tool Baton (`Gemini` | `AGY` | `Claude`), and 1-tap Hygiene toggle (`Clean Tree` / `Dirty Tree`) + Collapse-to-48px button.
2. **Hero Card — The Swap Beacon:** Renders the active state from the 5-state machine above, 1-line rationale (*"Why this tool?"*), compact `Loop +1` counter (`0/3`), optional 25m timer toggle, and (when lit) the **4-Step Zero-Drift Swap Ritual**:
   - `[ ]` 1. Verify Git state (`Clean Tree` or `wip: handoff` commit)
   - `[ ]` 2. Fill 1-line Delta / Blocker below
   - `[ ]` 3. Copy Scoped Destination Payload
   - `[ ]` 4. Switch window & click **Pass Baton**
3. **Intent Router — "What Are You Doing Now?":** Shows the **6 highest-frequency chips** above the fold (`Ideate / EGM Brief`, `Scaffold GitHub Paths`, `Visual UI / Gen-UI`, `Browser QA`, `Refactor / Tests / CLI`, `Sync Back → Gemini`), plus a compact `All 24 Rules / Search` expandable drawer and a `Stuck / 3+ Loops` button. Clicking a chip applies the Tie-Breaker Hierarchy and updates the Beacon immediately.
4. **Live Handoff Payload Drawer (Collapsible, Auto-Opens on Swap):** Includes 3 lightweight optional 1-line inputs (`Current Delta / Goal`, `Target File(s) or Branch`, `Blocker / Error`) that dynamically populate one of the **6 Directional Copy-Payload Templates** (Section 6.5) with a 1-click **Copy Payload** button.
5. **Quick Reference & Config Drawer (Collapsed by Default):** Houses the 3-Tool Anti-Patterns table, Tie-Breaker Hierarchy, and an `Import / Export Rules JSON` utility.

### 6.4 Canonical JSON Contracts (`schemaVersion: "1.0"`)

#### A. `swap-rules.json` (Embedded in v1 Artifact; Canonical Copy in `RemoteWork-General`)
```json
{
  "schemaVersion": "1.0",
  "frictionThresholdMinutes": 5,
  "loopRescueThreshold": 3,
  "checkInIntervalMinutes": 25,
  "tools": {
    "gemini": { "label": "Gemini Desktop", "accentHex": "#4F8CFF", "icon": "✦" },
    "agy": { "label": "Antigravity", "accentHex": "#10B981", "icon": "◈" },
    "claude": { "label": "Claude Code", "accentHex": "#F59E0B", "icon": "⌘" }
  },
  "rules": [
    {
      "id": "ideate-egm",
      "label": "Ideate / EGM Brief",
      "phase": "A",
      "pinned": true,
      "targetTool": "gemini",
      "rationale": "Frame trade-offs and run EGM brainstorm/review before touching code.",
      "antiPatternNote": "Avoid jumping into IDE code before constraints are locked."
    },
    {
      "id": "browser-qa",
      "label": "Browser QA (375/1440px)",
      "phase": "B",
      "pinned": true,
      "targetTool": "agy",
      "rationale": "Use Antigravity's built-in browser agent for live DOM & responsive checks.",
      "antiPatternNote": "Claude Code cannot visually inspect rendered layout."
    },
    {
      "id": "refactor-tests",
      "label": "Refactor / Tests / CLI",
      "phase": "C",
      "pinned": true,
      "targetTool": "claude",
      "rationale": "Run tight TypeScript/Vitest/PowerShell loops with deterministic verification.",
      "antiPatternNote": "Avoid doing multi-file backend/CLI refactors visually."
    }
  ]
}
```

#### B. `swap-state.json` (Optional v2 Read-Only Signal Contract; Ignored Gracefully When Absent)
```json
{
  "schemaVersion": "1.0",
  "repoPath": "C:\\Users\\vimal\\Claude\\Hub\\SagaScribe",
  "projectName": "SagaScribe",
  "activeTool": "claude",
  "gitDirty": false,
  "activeBranch": "feat/review-tab",
  "loopCount": 0,
  "suggestedSwap": null,
  "updatedAt": "2026-12-10T00:30:00+10:00",
  "ttlSeconds": 1800
}
```
*Precedence (v2):* Repo-local `.agent/swap-state.json` > Hub-global `C:\Users\vimal\.agent-hub\swap-state.json` > Manual Interactive Mode (v1 default).

### 6.5 The 6 Directional Copy-Payload Templates
When the user clicks **Copy Payload**, the drawer interpolates `{project}`, `{branch}`, `{files}`, `{delta}`, and `{blocker}` (omitting blank optional lines cleanly):

1. **`Gemini → Claude Code` (Spec to Surgical Execution):**
   `[HANDOFF: Gemini -> Claude Code | Project: {project} | Branch: {branch}] Scope: {delta}. Target paths: {files}. Constraints: Windows PowerShell 5.1 (; not &&), only modify scoped files, run typecheck + tests until green, stop before deleting files or changing DB schema. Report changed files and verification output.`
2. **`Gemini → Antigravity` (Brief to Visual / `@generative-ui`):**
   `[HANDOFF: Gemini -> Antigravity | Project: {project} | Branch: {branch}] Outcome: {delta}. Target files/views: {files}. Produce an Artifact-first layout/state preview for approval, then build and verify visually in the browser agent at mobile (375px) and desktop (1440px).`
3. **`Claude Code → Antigravity` (Green Core to UI / Browser QA):**
   `[HANDOFF: Claude Code -> Antigravity | Project: {project} | Branch: {branch}] Core/tests are green and git tree is clean. Delta shipped: {delta}. Visual/QA target: {files}. Please polish UI and run browser verification (375px & 1440px, zero console errors).`
4. **`Antigravity → Claude Code` (UI/DOM Finding to Surgical Code Fix):**
   `[HANDOFF: Antigravity -> Claude Code | Project: {project} | Branch: {branch}] Visual/browser pass complete. Issue/Goal: {delta}. Blocker/Trace: {blocker}. Target files: {files}. Fix cleanly, add/run regression tests in PowerShell 5.1, and leave a clean git commit.`
5. **`Claude Code → Gemini` (Upward Sync-Back or Architectural Escalation):**
   `[SYNC-BACK: Claude Code -> Gemini | Project: {project} | Branch: {branch}] Completed/Stuck on: {delta}. Blocker/Decision needed: {blocker}. Changed paths: {files}. Update our design brief / Linear & Todoist context, or run an EGM check on the architecture before I continue.`
6. **`Antigravity → Gemini` (Visual Milestone Sync-Back or Scope Re-Anchor):**
   `[SYNC-BACK: Antigravity -> Gemini | Project: {project} | Branch: {branch}] Visual/UX milestone: {delta}. Open design/scope question: {blocker}. Affected views: {files}. Sync this back into our brief and plan the next phase.`

### 6.6 Fallback & Degraded-Mode Behavior
- **Missing/Invalid `swap-state.json`:** Silent fallback to Manual Interactive Mode with zero error banners.
- **Offline / Blocked GitHub Fetch:** Uses the embedded `swap-rules.json` v1.0 seamlessly; zero network dependency required to run.
- **Blocked Clipboard API (Sandboxed WebView / Iframe):** Automatically reveals a pre-selected `<textarea>` containing the generated payload with a `"Press Ctrl+C to copy"` hint.
- **No Project Selected:** Defaults cleanly to `General Workspace` with inline custom project entry.

---

## 7. Five Fresh Angles (`@generate-fresh-ideas` Remix)

## Remix: Tri-Agent Coding Suite & Persistent Swap Compass

🔥 **CONTRARIAN:** Adding a third AI tool usually *slows* developers down — the real bottleneck is **context-switch tax**, and a Swap Compass should say "STAY" 80% of the time.
   → Most multi-agent workflows collapse because developers bounce at the first sign of friction, paying a repeated context-reload penalty. Embedding the **Friction Threshold Gate** (`< 5-min` rule + `3-loop` threshold) directly into the Swap Beacon turns the sidebar from a noisy switcher into a discipline shield that keeps you locked in flow until a genuine tool boundary is crossed.

📖 **PERSONAL STORY:** The moment you realize you spent 45 minutes making a terminal agent guess Tailwind pixel margins while a browser-native IDE was open in the exact same folder.
   → Frame this operating model as a real before-and-after build story from `SagaScribe` (`PlanView.tsx`) or `TodoistDashboard-V2`. Start with the chaos of three overlapping AI tabs fighting over one repo, introduce the Baton Rule + Swap Compass ritual, and finish with the calm flow state of each agent doing only what it is world-class at.

📊 **DATA ANGLE:** In v2, add an optional JSON-exportable 14-day "Swap Ledger" (timestamp, From → To, trigger tag) to turn routing intuition into empirical evidence.
   → Rather than guessing whether Gemini planning or Antigravity browser QA actually cuts rework, log swaps for two weeks across `SagaScribe` and `TodoistDashboard-V2` using simple tags (`Planned`, `Rescue`, `QA`, `Sync-Back`). Exporting that JSON gives you hard numbers on which handoffs save the most tokens and which triggers are false alarms.

✅ **PLAYBOOK:** The 60-Second "Zero-Drift Swap Ritual" embedded right inside the Swap Beacon's lit state.
   → Every swap follows four mechanical steps: (1) Verify Git hygiene (`Clean Tree` or `wip: handoff` commit), (2) Type a 1-line Delta/Blocker, (3) Click Copy Destination Payload, and (4) Switch windows & click **Pass Baton**. Zero re-explaining, zero file collisions, under 60 seconds.

🎯 **WHAT THEY MISSED:** The hidden fourth failure mode isn't picking the wrong tool — it's **stale upward memory** when IDE agents mutate a repo without syncing back to the architect (Gemini).
   → Almost every multi-agent guide only maps *downward* handoffs (Planner → Coder). Making **Upward Sync-Back (`IDE → Gemini`)** a first-class Phase D trigger and dedicated payload template closes the circle so your next Gemini planning session always starts from reality.

---

## 8. Ready-to-Paste Handoff Prompt for Antigravity (`@generative-ui`)

```text
@generative-ui

Build a self-contained, persistent sidebar artifact called "Tri-Agent Swap Compass" strictly from the attached Design Brief (v2.0).

## Context (carry forward)
- Tri-Agent Stack: Gemini Desktop App (Architect/EGM Planning/Workspace/GitHub MCP), Antigravity Desktop App (Visual UI/@generative-ui/Browser QA), and Claude Code (Surgical Multi-File Refactors/Tests/CLI/PowerShell 5.1).
- Environment: Windows PowerShell 5.1, shared local workspaces under C:\Users\vimal\Claude\Hub\, Two-Zone Hub at C:\Users\vimal\.agent-hub\.
- v1 Architecture: 100% self-contained, zero-daemon, offline-capable single-file interactive UI with the canonical `swap-rules.json` (v1.0) embedded directly inside the artifact so it runs identically in Antigravity's sidebar and in Gemini Canvas.

## Deliverable & Artifact-First Gate
1. FIRST, produce a concise UI Wireframe & State-Machine Artifact confirming the 5 Beacon states (`ALIGNED`, `CHECK_IN_PULSE`, `SWAP_RECOMMENDED`, `LOOP_RESCUE`, `HYGIENE_BLOCK`), the 4 responsive breakpoints, and the embedded rulebook structure — and PAUSE for my approval before writing final UI code.
2. After approval, build the single-file interactive artifact implementing:
   - **Theme & Dual-Encoded Accessibility:** Calm dark-mode cockpit (`#0B0F17` canvas, `#131A26` card, `#1F2937` border, `#F3F4F6` text, WCAG AA >= 4.5:1). Never use color alone; pair every tool/state with its icon and text label (Gemini `#4F8CFF` `✦`, Antigravity `#10B981` `◈`, Claude Code `#F59E0B` `⌘`, Alert/Hygiene `#EF4444` `▲`/`■`).
   - **Responsive Breakpoints:**
     - `48px` collapsed Beacon Strip (Active Tool emblem + status dot/shape, `Loop +1` mini-pill, `Expand` button + tooltip, `Alt+Shift+S` toggle).
     - `280px–360px` primary Antigravity Sidebar (progressive disclosure: only Project/Baton Pill, Swap Beacon Card, and Top 6 Quick-Intent Chips visible above the fold; zero horizontal overflow).
     - `361px–719px` intermediate panel (2-column chip grid).
     - `720px+` / `1280px` Gemini Canvas workbench (2-column layout: Left = Baton + Beacon + Router; Right = Live Handoff Payload Builder + Quick Reference).
   - **Core Modules:**
     1. Project & Baton Pill (`SagaScribe`, `TodoistDashboard-V2`, `.agent-hub`, `RemoteWork-General`, `+ Custom`), Active Tool selector (`Gemini` | `AGY` | `Claude`), and `Clean Tree` / `Dirty Tree` toggle.
     2. Swap Beacon Hero Card implementing all 5 states, the Friction Threshold Gate (`< 5-min` stay nudge), `Loop +1` counter (auto-triggers `LOOP_RESCUE` at `3`), optional 25-min Check-In Pulse timer (with `Stay` / `Snooze 15m`), `HYGIENE_BLOCK` gate when swapping `AGY <-> Claude` with `Dirty Tree` (requiring WIP-commit check or intentional dirty-rescue override), and the 4-Step Zero-Drift Swap Ritual checklist.
     3. Intent Router with 6 pinned chips (`Ideate / EGM Brief`, `Scaffold GitHub Paths`, `Visual UI / Gen-UI`, `Browser QA`, `Refactor / Tests / CLI`, `Sync Back -> Gemini`), `Stuck / 3+ Loops` rescue chip, and an expandable `All 24 Rules / Search` drawer.
     4. Live Handoff Payload Drawer with 3 optional 1-line inputs (`Delta / Goal`, `Target File(s) or Branch`, `Blocker / Error`) populating all 6 directional handoff templates from Section 6.5, a 1-click Copy button, and an automatic selectable `<textarea>` fallback if Clipboard API is blocked.
     5. Collapsible Quick Reference & `Import / Export Rules JSON` drawer.

## Constraints & Boundaries
- Scope to this single self-contained artifact only; do NOT scaffold a backend server, database, Swap Ledger, or OS background daemon.
- Ask before running any destructive terminal commands or touching files outside the artifact output path.
- Keep all sidebar microcopy ultra-concise and scannable; no walls of text.

## Verification (Pass/Fail Assertions via Browser Agent)
After building, verify using the built-in browser agent at `48px`, `320px`, and `1280px` widths and report pass/fail for each:
1. Zero horizontal overflow and zero console errors at all three widths.
2. Collapsed `48px` strip expands/collapses cleanly and displays active tool + loop badge.
3. Selecting an intent for a different tool lights up `SWAP_RECOMMENDED` in the destination tool's color + icon + label.
4. Setting `Dirty Tree` + triggering `AGY <-> Claude` swap enforces `HYGIENE_BLOCK` until resolved or overridden.
5. Incrementing `Loop +1` to `3` triggers `LOOP_RESCUE`.
6. Filling the 1-line Delta input dynamically updates the Handoff Payload and Copy button confirms copy (or reveals fallback textarea).
```

🎯 Target: Antigravity (`@generative-ui`), 💡 Outcome-driven, Artifact-first prompt with locked v1 zero-daemon scope, exact 5-state machine, dual-encoded accessibility, clipboard fallback, and binary browser-agent verification assertions.

*This prompt is for an agentic tool with real system access. Review the scope locks, forbidden actions, and stop conditions before pasting. Confirm file paths, directories, and permissions match the actual project.*

---

## 9. Critic Review & Revisions Folded In (EGM Goldfish Audit Log)

An independent zero-context critic subagent audited Draft v1 across all 5 EGM stages and returned **Verdict: Blocked (8 Blockers, 14 Majors, 5 Nits)**. Every single finding was resolved in v2.0:

- **Host-Capability & Daemon Contradictions Closed (B1, B2, B4, M1, N5):** Replaced hand-wavy v1 auto-polling with an honest, zero-daemon v1 architecture (embedded `swap-rules.json` v1.0 + Session Check-In Pulse + 1-tap Loop Counter), clearly separated v1-locked decisions from v2-deferred local hooks, and defined Gemini's realistic dual-home model (`@tri-agent-compass` skill launching the exact same artifact in Gemini Canvas).
- **Concurrency & Ownership Hardened (B3, B5):** Added the **Single-Writer Baton Rule**, `HYGIENE_BLOCK` dirty-tree gate, collision recovery rule, and canonical file ownership (`RemoteWork-General` → `.agent-hub\compass\`).
- **Complete Contracts Added (B6, B7, B8, M6, M8, M13, M14):** Added versioned JSON schemas (`swap-rules.json` & v2 `swap-state.json` with `ttlSeconds` stale-alert expiry), the 5-state Beacon machine with Snooze/Dismiss/Reset, all 6 directional Copy-Payload Templates with live 1-line inline inputs, clipboard/offline fallbacks, dark-mode WCAG AA palette + dual-encoded icons, and pass/fail browser QA assertions.
- **UX, Scope & Catalog Tightened (M2–M5, M7, M9–M12, N1–N4):** Cut the fragile v1 Swap Ledger (deferred to v2), added a Glossary for zero-context agents, unified the 4-Step Swap Ritual and Upward Sync-Back across every section, enforced progressive disclosure for `280px` ergonomics + explicit `48px` beacon specs, added 5 missing real-life scenarios (CI/CD, `pnpm` lockfiles, profiling, secrets/auth, `<5-min` hotfix gate) + a deterministic Tie-Breaker Hierarchy, and embedded the complete pasteable `@generative-ui` handoff prompt.
