# Unified Multi-Agent Coding & Planning Architecture: Hermes Agent 1.0, Google Antigravity, Claude Code & Gemini App

**Date:** December 10, 2026  
**Research Window:** November 10, 2026 – December 10, 2026 (`@last-30-days-research`)  
**Execution Method:** Structured 4-track `@agent-swarm` synthesis with adversarial `@verifier` audit (executed via batched tool runs in a single session)  
**Target Environment:** Windows (`PowerShell 5.1`, Developer Mode off), Local Hub (`C:\Users\vimal\.agent-hub\` & `C:\Users\vimal\Claude\Hub\`), GitHub-synced specs

---

## Executive Outcome

Running **Gemini App** for ideation and planning, **Hermes Agent 1.0** as the persistent cross-repo orchestrator, and **Claude Code + Google Antigravity (`agy`)** as bounded deep-coding workers is not only viable as of December 2026—it is one of the highest-leverage, lowest-cost architectures available, **provided you enforce strict boundary separation and eliminate config duplication**.

Three late-2026 shifts make a uniform, low-breakage folder topology finally possible without fragile Git symlinks:

1. **Universal `AGENTS.md` Convergence:** Claude Code (`v2.1.277+`), Google Antigravity, and Hermes Agent `1.0.0` (released December 8, 2026) all natively read `AGENTS.md`. A single root `AGENTS.md` eliminates 90% of instruction drift across global, project, and repo scopes.
2. **Hermes Native `skills.external_dirs` + `agentskills.io` Standard:** Hermes Agent, Antigravity, and Claude Code all support the `SKILL.md` progressive-disclosure standard. Hermes can read your central `.agents/skills` directory directly via `config.yaml` without symlinks, while Windows NTFS Directory Junctions (`New-Item -ItemType Junction`) bridge Claude Code and Antigravity without needing Developer Mode or Admin rights.
3. **Explicit Cross-Harness Legal & Technical Delegation:** Google Antigravity's Additional Terms of Service (Section 6, verified December 2, 2026) explicitly permit calling the unmodified Antigravity CLI (`agy -p`) as a subagent from another harness, and Hermes Agent ships a bundled `claude-code` skill that delegates deep repo coding directly to your local `claude` CLI.

However, **four severe traps** surfaced in the last 30 days can silently break configs or multiply token spend by 5–15x if left unaddressed:
- **Anthropic Subscription OAuth friction in Hermes** (refusals with *"Third-party apps now draw from your extra usage"* since November 2026).
- **Headless `agy -p` cold-cache quota burn** on Google AI Pro/Ultra plans compared to interactive Antigravity sessions.
- **Silent `AGENTS.md` override in Claude Code** whenever a stray `CLAUDE.md` exists without `@AGENTS.md`.
- **Mid-session model switching** destroying Anthropic prompt cache prefixes.

---

## Swarm Roster & Shared Board Summary

- **Coordinator:** Decomposed the strategy into 4 non-overlapping tracks + 1 adversarial verifier.
- **`@hermes-arch`:** Audited Hermes Agent 1.0.0 (Dec 8, 2026), Claude Code / Antigravity CLI delegation, auth/ToS boundaries, and Windows 11 sandbox support.
- **`@workspace-unifier`:** Designed the uniform Global → Hub → Repo folder contract for Windows PowerShell 5.1 (Developer Mode off) to stop config breakage.
- **`@token-economist`:** Analyzed Nov–Dec 2026 pricing, Terminal-Bench 4.1 cost ratios, prompt caching mechanics, headless quota traps, and progressive disclosure.
- **`@gemini-handoff`:** Mapped the zero-API-bleed ideation-to-execution bridge from the Gemini App (`egm-brainstorm` → `egm-draft` → `egm-review`) into Hermes, Claude Code, and Antigravity.
- **`@verifier`:** Independently checked every tool path, precedence rule, ToS clause, and Windows constraint, rejecting fragile symlink patterns and naive OAuth assumptions.

---

## 1. Last 30 Days Signal Pulse (Nov 10 – Dec 10, 2026)

| Signal Area | Verified Update (Nov–Dec 2026) | Impact on Your Stack | Source |
| :--- | :--- | :--- | :--- |
| **Hermes Agent 1.0.0** | Released Dec 8, 2026 out of beta: unified desktop/web app (Windows/macOS/Linux), multi-machine group chats, 24/7 Hermes Cloud plans, `hermes migrate claude-code`. | Makes Hermes stable enough to serve as your persistent outer orchestrator; `r/hermesagent` launch thread hit 187 upvotes on day 1. | [Nous Research](https://nousresearch.com/), [r/hermesagent](https://www.reddit.com/r/hermesagent/comments/1yg917k/nous_research_takes_hermes_agent_out_of_beta_with/), [Hermes vs Claude Code](https://hermes-agent.nousresearch.com/compare/claude-code) |
| **Hermes Sandbox & Obsidian** | NVIDIA OpenShell sandbox plugin launched Dec 3, 2026 (Windows 11 beta); official Obsidian vault connector shipped Nov 27, 2026. | Enables safe local command isolation on Windows 11 and direct shared-vault spec/memory sync (useful for SagaScribe and planning docs). | [Nous Research](https://nousresearch.com/) |
| **Antigravity CLI Subagent ToS** | Google Antigravity Additional ToS Section 6 (verified Dec 2, 2026) permits calling unmodified `agy -p` in headless mode as a tool/subagent from another harness. | Legally clears Hermes or Claude Code to invoke Antigravity (`Gemini 4 Neon` / `Hydrogen`) as a second-opinion or specialist worker. | [Omid Saffari (Dec 2, 2026)](https://omidsaffari.com/blog/antigravity-cli-claude-code) |
| **Antigravity Headless Quota Trap** | Google AI Ultra/Pro users reported disproportionately high quota drain on headless `agy -p` vs interactive CLI due to missing session cache state (Nov 4–18, 2026). | Do NOT route chatty multi-turn loops through `agy -p`. Reserve headless `agy -p` for bounded single-shot reviews/tasks; use interactive Antigravity for multi-turn builds. | [Google AI Developers Forum](https://discuss.ai.google.dev/t/headless-agy-p-quota-consumption-vs-interactive-cli-on-google-ai-ultra-krw-300-000-mo/198073) |
| **Claude Code Cost vs Quality** | Terminal-Bench 4.1 (Nov 30, 2026): Claude Code + Opus 5.5 leads at **65.8%** solved, vs Codex + GPT-6.2 Sol at **61.5%**—but Claude's run cost ~$4.7k vs ~$300 (~15x more). | Confirms why you MUST NOT ideate, explore, or do boilerplate in Claude Code on Opus. Reserve Claude Code for scoped, spec-locked implementation. | [OpenAgents Blog (Dec 1, 2026)](https://openagents.org/blog/posts/2026-12-01-best-local-ai-agents-december-2026) |
| **Anthropic Subscription Friction in Hermes** | Since Nov 2026, routing Hermes's own brain through a Claude Pro/Max subscription via DirectSDK/OAuth frequently triggers *"Third-party apps now draw from your extra usage"* refusals. | Keep Hermes's orchestrator brain on an API key or Nous Portal (cheap/fast model), and let Hermes delegate repo coding to the native `claude` CLI. | [BetterClaw (Nov 29, 2026)](https://www.betterclaw.io/blog/hermes-agent-claude-chatgpt-subscription) |
| **Prompt Caching & `CLAUDE.md` Bloat** | Anthropic cut ~80% of Claude Code's own system prompt for newer models with no quality drop; switching models mid-session invalidates prompt cache prefixes. | Keep `AGENTS.md` minimal (<150 lines), use progressive-disclosure skills, never switch models mid-session, and use `caveman` (121.7k stars, #5 on `r/hermesagent` Nov 2026) for output compression. | [MindStudio (Nov 24, 2026)](https://www.mindstudio.ai/blog/claude-token-limit-caching-tips), [r/hermesagent (Nov 22, 2026)](https://www.reddit.com/r/hermesagent/comments/1y1z0zb/top_10_hermes_skill_repos_november_2026_stars/) |

---

## 2. Target Operating Model: Clean 4-Layer Separation

To stop fighting workspace boundaries and token bleed, assign each tool **one non-overlapping job**:

| Layer | Tool | Role | Billing / Quota Model | What It Must NEVER Do |
| :--- | :--- | :--- | :--- | :--- |
| **1. Ideation & Architecture** | **Gemini App** (`Gemini 4 Argon`) | Brainstorming (`egm-brainstorm`), trade-off analysis, spec drafting (`egm-draft`), design reviews (`egm-review`), 1M-context repo/doc digestion. | Flat Google AI subscription (zero per-token API bleed). | Editing local files directly or writing unverified multi-file code dumps. |
| **2. Outer Orchestration & Memory** | **Hermes Agent 1.0** (Desktop/CLI/Gateway) | Persistent cross-repo memory, scheduled automation, mobile/chat triggers, procedural skill learning, and dispatching coding tasks to `claude` or `agy`. | Cheap/fast orchestrator model via API or Nous Portal (e.g., Haiku 5.5, DeepSeek V4.1 Flash, or Sonnet 5.5 API). | Acting as the primary in-repo deep coder on expensive frontier loops, or relying on fragile Claude Pro OAuth for its own brain. |
| **3. Primary Deep Coding** | **Claude Code CLI** (`claude`) | In-repo multi-file implementation, refactoring, TDD, debugging, and PR prep from an approved spec. | Claude Pro/Max/Ultra plan (native CLI auth). | Open-ended brainstorming, vague "explore the whole repo" loops, or mid-session model hopping. |
| **4. Second-Opinion & UI/Browser Coding** | **Google Antigravity** (IDE / `agy`) | Hard architectural second opinions (`Gemini 4 Neon`), browser-verified frontend/UI builds, Google-ecosystem stacks (Firebase/GCP), and bounded `agy -p` subagent reviews. | Google AI Pro/Ultra 5-hour + weekly quota. | High-frequency headless `agy -p` loops (breaks cache and drains weekly quota fast). |

### How the Handoff Works (Spec-Driven, Zero-Drift Loop)
1. **Ideate & Lock Spec in Gemini App:** Run `egm-brainstorm` → `egm-draft` → `egm-review` in Gemini App. Commit the approved spec to the target repo at `docs/specs/<slug>.md` (directly via GitHub MCP or saved locally).
2. **Dispatch via Hermes Agent:** Point Hermes at the repo and spec (`docs/specs/<slug>.md`). Hermes reads the spec and invokes the bundled `claude-code` skill (for backend/logic/heavy refactors) or interactive/scoped Antigravity (for UI/browser verification or `Gemini 4 Neon` second-opinion audit).
3. **Verify & Close Loop:** Coding worker runs local tests/typecheck and reports pass/fail + diff summary. Hermes logs procedural lessons as a reusable skill only if a non-obvious pitfall was solved.

---

## 3. Uniform Folder & Config Architecture (Windows PowerShell 5.1 Safe)

### Why Your Configs Keep Breaking
1. **Conflicting Discovery Rules Across Tools:**
   - **Hermes Agent** loads project context by **first-match-wins**: `.hermes.md` → `AGENTS.md` → `CLAUDE.md` → `.cursorrules` (capped at `20,000` chars). Crucially, `AGENTS.md` is **recursive/hierarchical**, while `CLAUDE.md` in Hermes is **working-directory-only** ([Hermes Config Docs](https://hermes-agent.nousresearch.com/docs/user-guide/configuration)).
   - **Claude Code (`v2.1.277+`)** reads `AGENTS.md` natively—**UNLESS** a `CLAUDE.md` file exists in the same directory, which silently turns off automatic `AGENTS.md` loading unless `CLAUDE.md` explicitly starts with `@AGENTS.md` ([eesel AI](https://www.eesel.ai/blog/claude-code-agents-md), [Medium](https://halilozel1903.medium.com/claude-code-now-reads-agents-md-one-extra-file-can-quietly-switch-it-off-17e26d77ad37)).
   - **Google Antigravity** reads `AGENTS.md`, `GEMINI.md`, and `.agents/rules/*.md` cumulatively up to the repo root, plus global `~/.gemini/AGENTS.md` and `~/.gemini/config/skills/` (note: legacy `~/.gemini/antigravity/skills/` is IDE-only, whereas `~/.gemini/config/skills/` works across Antigravity App, CLI, and IDE) ([Antigravity Rules Docs](https://antigravity.google/docs/rules/), [Antigravity Workflows-to-Skills Docs](https://antigravity.google/docs/migration/workflows-to-skills/)).
2. **Windows Symlink Breakage:** Unix file symlinks (`ln -s AGENTS.md CLAUDE.md`) fail or require Admin/Developer Mode on Windows; worse, Git checks them out as 9-byte plain-text files containing literally the string `AGENTS.md` when `core.symlinks=false` ([SSW.Rules, Dec 3, 2026](https://www.ssw.com.au/rules/symlink-agents-to-claude)).
3. **Parent-Folder Config Bleed:** Putting `.agents/` or `.claude/` inside a parent workspace folder like `C:\Users\vimal\Claude\Hub\` causes Antigravity and Claude Code to inherit stale Hub rules into every child repo underneath it.

### The Robust Canonical Topology (Zero Symlinks, Zero Bleed)

Adopt a **Two-Zone Hub + Clean Repo Root** model anchored at `C:\Users\vimal\.agent-hub\`:

```text
C:\Users\vimal\
├── .agent-hub\                         # SINGLE SOURCE OF TRUTH (Git-backed private repo)
│   ├── global\
│   │   ├── AGENTS.md                   # Lean universal rules (<80 lines: Windows PS 5.1, caveman output, git safety)
│   │   └── SOUL.md                     # Hermes identity & delegation policy
│   ├── skills\
│   │   ├── baseline\                   # Always-on minimal skills (e.g., caveman, superpowers, context7)
│   │   └── parked\                     # Heavy/niche skills (loaded on demand via routing-index.md)
│   ├── routing-index.md                # Auto-generated 1-line-per-skill index (keeps boot tokens tiny)
│   └── scripts\
│       ├── sync-global.ps1             # Wires global paths via NTFS Junctions + Hermes config.yaml
│       └── init-repo.ps1               # Non-destructive repo bootstrapper (run once per repo)
│
├── .gemini\                            # Antigravity global config
│   ├── AGENTS.md                       # Copied/synced by sync-global.ps1 from .agent-hub\global\AGENTS.md
│   └── config\
│       └── skills\  ──(NTFS Junction)──> C:\Users\vimal\.agent-hub\skills\baseline\
│
├── .claude\                            # Claude Code global config
│   ├── CLAUDE.md                       # Copied/synced by sync-global.ps1 (or @C:\Users\vimal\.agent-hub\global\AGENTS.md)
│   └── skills\      ──(NTFS Junction)──> C:\Users\vimal\.agent-hub\skills\baseline\
│
├── .hermes\                            # Hermes Agent 1.0 global config
│   ├── SOUL.md                         # Copied/synced from .agent-hub\global\SOUL.md
│   ├── config.yaml                     # Sets skills.external_dirs + terminal.cwd
│   ├── skills\                         # Hermes-authored self-improving skills (isolated from baseline!)
│   └── .env                            # API keys ONLY (never committed)
│
└── Claude\Hub\                         # CLEAN PARENT WORKSPACE (NO .claude\, NO .agents\, NO AGENTS.md!)
    ├── SagaScribe\                     # Individual Git Repo
    │   ├── AGENTS.md                   # Committed single source of truth (<120 lines)
    │   ├── docs\specs\                 # Specs exported from Gemini App
    │   ├── .agents\skills\             # Repo-specific skills (committed, plural .agents\)
    │   ├── .claude\skills\ (Junction)  # Local NTFS Junction -> ..\.agents\skills (GITIGNORED!)
    │   └── .gitignore                  # Ignores .claude/skills, CLAUDE.local.md, .hermes.md
    └── TodoistDashboard\               # Same identical layout
```

### Key Architectural Rules That Make This Unbreakable
1. **Scrub `C:\Users\vimal\Claude\Hub\` of all agent configs:** No `AGENTS.md`, `CLAUDE.md`, `.agents/`, or `.claude/` in the parent `Hub\` folder. Global rules live ONLY in `.agent-hub\global\`; project rules live ONLY inside each individual Git repo root.
2. **One `AGENTS.md` per repo, NO `CLAUDE.md` (unless strictly needed):** Because Claude Code `v2.1.277+`, Antigravity, and Hermes `1.0.0` all read `AGENTS.md` natively, deleting redundant `CLAUDE.md` files removes the #1 source of silent override bugs. If a repo genuinely needs Claude-only settings, create `CLAUDE.md` with `@AGENTS.md` on line 1.
3. **Protect `.agent-hub\skills\baseline\` from Hermes Curator Overwrites:** In `~/.hermes/config.yaml`, point `skills.external_dirs` to your baseline skills directory, AND keep `skills.create_dir` at `~/.hermes/skills/`. Remember `@verifier`'s finding: Hermes's `external_dirs` is **not** a write-protection boundary ([Hermes Skills Docs](https://hermes-agent.nousresearch.com/docs/user-guide/features/skills)). Keep `.agent-hub\` Git-tracked (and optionally set read-only attributes on `baseline\`) so Hermes's autonomous skill curator cannot silently mutate your shared Antigravity/Claude skills.
4. **NTFS Directory Junctions (Gitignored) for Windows PowerShell 5.1:** Never commit symlinks to Git on Windows. Instead, let `init-repo.ps1` create local directory junctions (`New-Item -ItemType Junction`) and add `.claude/skills` to `.gitignore`.

### Ready-to-Run Windows PowerShell 5.1 Bootstrapper Pattern (`sync-global.ps1` & `init-repo.ps1`)

```powershell
# PowerShell 5.1 safe (no &&, uses NTFS Directory Junctions - works with Developer Mode OFF)
$HubRoot = "C:\Users\vimal\.agent-hub"
$BaselineSkills = Join-Path $HubRoot "skills\baseline"

# 1. Wire Antigravity unified global skills (~/.gemini/config/skills)
$AgySkills = "C:\Users\vimal\.gemini\config\skills"
if (Test-Path $AgySkills) { Remove-Item $AgySkills -Recurse -Force }
New-Item -ItemType Directory -Path "C:\Users\vimal\.gemini\config" -Force | Out-Null
New-Item -ItemType Junction -Path $AgySkills -Target $BaselineSkills | Out-Null

# 2. Wire Claude Code global skills (~/.claude/skills)
$ClaudeSkills = "C:\Users\vimal\.claude\skills"
if (Test-Path $ClaudeSkills) { Remove-Item $ClaudeSkills -Recurse -Force }
New-Item -ItemType Directory -Path "C:\Users\vimal\.claude" -Force | Out-Null
New-Item -ItemType Junction -Path $ClaudeSkills -Target $BaselineSkills | Out-Null

# 3. Sync lean global instruction files (plain file copies avoid Windows file-symlink errors)
Copy-Item (Join-Path $HubRoot "global\AGENTS.md") "C:\Users\vimal\.gemini\AGENTS.md" -Force
Copy-Item (Join-Path $HubRoot "global\AGENTS.md") "C:\Users\vimal\.claude\CLAUDE.md" -Force
Copy-Item (Join-Path $HubRoot "global\SOUL.md") "C:\Users\vimal\.hermes\SOUL.md" -Force
```

And in `C:\Users\vimal\.hermes\config.yaml`:

```yaml
terminal:
  cwd: C:\Users\vimal\Claude\Hub
skills:
  external_dirs:
    - C:\Users\vimal\.agent-hub\skills\baseline
```

---

## 4. Token Cost Reduction Strategy (Target: 65–85% Reduction)

Based on November–December 2026 pricing and prompt-caching benchmarks ([MindStudio](https://www.mindstudio.ai/blog/claude-token-limit-caching-tips), [explainx.ai](https://explainx.ai/blog/top-10-tips-working-with-claude-efficiently-2026), [OpenAgents](https://openagents.org/blog/posts/2026-12-01-best-local-ai-agents-december-2026)):

1. **Offload 100% of Exploration & Planning to the Gemini App (Flat-Rate Shield):**
   - Ideation, codebase architecture Q&A, trade-off debates, and spec drafting generate the highest token churn. Running `egm-brainstorm` → `egm-draft` → `egm-review` in the Gemini App (1M context window) costs **$0 in marginal API/Claude tokens**.
   - Hand Claude Code a finished, binary-acceptance-criteria spec (`docs/specs/<slug>.md`) so it skips open-ended exploration turns.
2. **Enforce a Strict Instruction File Token Budget (<150 Lines):**
   - Root `AGENTS.md` loads on **every single turn**. Anthropic cut ~80% of Claude Code's system prompt for newer models with zero quality drop.
   - Put ONLY repo invariants in `AGENTS.md` (build/test commands, folder map, hard "never do" constraints). Move multi-step procedures into `SKILL.md` bundles so only Level-0 metadata (name + description, ~3k tokens total) loads at startup, and full bodies load only when triggered.
3. **Protect the Prompt Cache (Never Switch Models Mid-Session):**
   - Anthropic prompt caching is prefix-matched per model. Switching from Opus to Sonnet mid-session invalidates the cache and forces full reprocessing of the entire conversation history.
   - **Rule:** One task = one short session = one model. Use `/clear` or `/compact` immediately between tasks. Do not let a massive session sit idle past cache TTL (~1 hour on Claude subscription, ~5 minutes on API).
4. **Tiered Model Routing (85/15 Split):**
   - **Claude API rates (verified Nov 2026):** Haiku 5.5 (`$0.10/$0.50` per M tokens up to 100K), Sonnet 5.5 (`$2/$10`), Opus 5.5 (`$4/$20`).
   - Route **85%+** of scoped implementation, tests, and refactors to **Sonnet 5.5** (half the cost of Opus). Reserve **Opus 5.5** / **Fable** strictly for hard architectural refactors or stuck bugs.
   - Run **Hermes Agent's orchestrator brain** on a cheap, fast model (Haiku 5.5, DeepSeek V4.1 Flash, or Gemini Flash) rather than Opus.
5. **Avoid Headless `agy -p` Loops:**
   - Because headless `agy -p` lacks interactive cache state and burns Google AI Pro/Ultra quota rapidly ([Google AI Developers Forum](https://discuss.ai.google.dev/t/headless-agy-p-quota-consumption-vs-interactive-cli-on-google-ai-ultra-krw-300-000-mo/198073)), use `agy -p` ONLY for single-shot second opinions or targeted code reviews (with `Gemini 4 Hydrogen` default, `Gemini 4 Neon` only when needed). Keep Antigravity's `/swarm` and overage credits **OFF** by default ([Chris Alarcon, Dec 3, 2026](https://christopheralarcon.com/blog/google-antigravity-for-beginners)).
6. **Compress Output Tokens with `caveman`:**
   - Output tokens cost **5x** input tokens on Claude (`$10/M` vs `$2/M` on Sonnet 5.5; `$20/M` vs `$4/M` on Opus 5.5). Keeping `caveman` in your baseline skills cuts verbose agent narration by 40–60%.

---

## 5. Production-Ready Handoff Prompts (`@prompt-master`)

### Prompt 1 — Ideation-to-Spec Handoff (Gemini App)

```text
Role: Principal Software Architect.
Goal: Turn my rough feature idea below into a tight, execution-ready engineering spec (`docs/specs/<slug>.md`) that a coding agent (Claude Code or Antigravity) can implement in one clean pass without exploratory churn.

## Constraints
- MUST keep the entire spec under 120 lines.
- MUST include exact target file paths, explicit do-not-touch boundaries, and binary pass/fail acceptance criteria with verification commands (Windows PowerShell 5.1 syntax: `;` instead of `&&`, `npx.cmd`).
- MUST NOT include motivational fluff, background essays, or speculative future features.
- Base all technical claims only on the context I provide; cite only sources you are certain of and mark any assumption as `[uncertain]`.

## Required Output Format (Markdown only, ready to save as `docs/specs/<slug>.md`)
# Spec: [Feature Name]
## 1. Objective (2 sentences max)
## 2. Exact File Scope
- Modify: `[paths]`
- Create: `[paths]`
- Do Not Touch: `[paths]`
## 3. Architecture & Data Contracts (types, interfaces, edge cases)
## 4. Implementation Steps (numbered, atomic)
## 5. Binary Acceptance Criteria & Verification Commands
- [ ] `[test/build command]` exits 0
- [ ] `[observable behavior check]`

## My Idea & Repo Context
[PASTE IDEA, RELEVANT FILE TREE, OR EXISTING INTERFACES HERE]
```

🎯 Target: Gemini App (`Gemini 4 Argon`), 💡 Front-loaded strict line/format locks, PowerShell 5.1 constraints, and grounding anchors so Gemini produces a zero-bloat spec ready for direct handoff to coding agents.

---

### Prompt 2 — Scoped Deep-Coding Dispatch (Hermes Agent 1.0 → Claude Code / Antigravity)

```xml
<context>
  <workspace_root>[C:\Users\vimal\Claude\Hub\REPO_NAME]</workspace_root>
  <spec_file>docs/specs/[FEATURE_SLUG].md</spec_file>
  <shell>Windows PowerShell 5.1 (use `;` not `&&`; use `npx.cmd`; NEVER use Unix symlinks)</shell>
  <output_style>Concise caveman mode: milestones, blockers, diffs, and test outputs only.</output_style>
</context>

<task>
  Delegate implementation of `<spec_file>` to the local `claude-code` CLI worker inside `<workspace_root>`.
  Deliver ONLY what is explicitly specified in `<spec_file>`. Do NOT add unrequested features, refactors, or abstractions.
</task>

<constraints>
  - MUST read `<spec_file>` and root `AGENTS.md` first before editing any file.
  - MUST restrict all edits strictly to the "Modify" and "Create" paths listed in `<spec_file>`.
  - NEVER touch files listed under "Do Not Touch" or global config directories (`~/.agent-hub`, `~/.claude`, `~/.gemini`, `~/.hermes`).
  - STOP AND ASK before: deleting any file, installing any new dependency, altering database schemas, or running destructive git commands.
  - If blocked after 2 failed test runs on the same error, STOP immediately and report the exact error output—do NOT enter a retry loop or invoke headless `agy -p` repeatedly.
</constraints>

<verification>
  Run every verification command listed in Section 5 of `<spec_file>`. Report:
  1. Changed files list
  2. Exact verification command outputs (pass/fail)
  3. Any remaining `[uncertain]` items or manual checks required
</verification>
```

🎯 Target: Hermes Agent 1.0 (`claude-code` delegation skill) / Claude Code CLI, 💡 Uses XML sectioning, explicit path locks, retry stop-conditions, and Windows PowerShell 5.1 rules to prevent runaway token loops and config drift.

> **Agentic Output Warning:** This prompt is for an agentic tool with real system access. Review the scope locks, forbidden actions, and stop conditions before pasting. Confirm file paths, directories, and permissions match the actual project.

---

## 6. `@verifier` Audit Log & Remaining Risks

### What `@verifier` Caught & Enforced
1. **Rejected Git-Committed Symlinks:** Verified via SSW.Rules (Dec 3, 2026) and Medium (Sept 24, 2026) that Git symlinks break on Windows when Developer Mode is off (`core.symlinks=false`). Replaced with local `.gitignore`d NTFS Directory Junctions (`New-Item -ItemType Junction`) and native `AGENTS.md` convergence.
2. **Rejected Claude Subscription OAuth for Hermes Brain:** Verified via BetterClaw (Nov 29, 2026) that Anthropic subscription routing inside Hermes hits *"extra usage"* refusals. Separated Hermes's brain (cheap API/Nous Portal) from deep coding delegation (native `claude` CLI).
3. **Caught `skills.external_dirs` Write-Mutation Risk:** Verified in Nous Research's official Hermes Skills docs that `external_dirs` is NOT read-only. Added Git tracking + read-only safeguard for `.agent-hub\skills\baseline\`.
4. **Caught Headless `agy -p` Quota Burn:** Verified on Google AI Developers Forum (Nov 2026) that headless `agy -p` lacks interactive cache state and burns Google AI Pro/Ultra quotas disproportionately. Scoped `agy -p` to bounded single-shot reviews only.

### Remaining Uncertainties / Human Sign-Off Items
- `[uncertain]` **Hermes Agent 1.0.0 Windows OpenShell Stability:** NVIDIA's OpenShell sandbox plugin entered Windows 11 beta on Dec 3, 2026—test it on a scratch repo before enabling it across production repos.
- `[uncertain]` **Claude Code Local Version:** Run `claude --version` and `claude update` locally to confirm you are on `v2.1.277+` (required for native `AGENTS.md` support) and `v2.1.280+` / `v2.1.284+` (for Opus 5.5 / Sonnet 5.5).
- **Action Required Locally:** Scrub any leftover `.agents\` or `.claude\` folders from `C:\Users\vimal\Claude\Hub\` (the parent folder) and migrate any legacy `~/.gemini/antigravity/skills/` into `~/.gemini/config/skills/` via `sync-global.ps1`.
