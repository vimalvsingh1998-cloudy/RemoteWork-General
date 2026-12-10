# Deep `/planning` Implementation Plan: Antigravity Cockpit + Hermes 1.0 + Claude Code + Gemini App

**Date:** December 10, 2026  
**Companion To:** [`docs/hermes-antigravity-claude-gemini-architecture-analysis.md`](./hermes-antigravity-claude-gemini-architecture-analysis.md)  
**Target OS / Shell:** Windows (`PowerShell 5.1`, Developer Mode OFF — NTFS Directory Junctions only, `;` instead of `&&`, `npx.cmd`)  
**Recommended Default Layout:** **Antigravity Desktop Cockpit** (Gemini App for Planning → Antigravity IDE as Single-Window Cockpit → Hermes CLI in Integrated Terminal → Claude Code CLI for Scoped Builds)

---

## 1. Locked Architecture: The Antigravity Cockpit

```text
┌──────────────────────────────────────────────────────────────────────┐
│  1. GEMINI APP (Flat Plan — 1M Context, $0 Marginal API Burn)        │
│     egm-brainstorm → egm-draft → egm-review → docs/specs/<slug>.md   │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ Git commit / local spec file
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│  2. ANTIGRAVITY DESKTOP IDE (Single-Window Cockpit per Repo)         │
│                                                                      │
│  ┌──────────────────────────────┬──────────────────────────────────┐ │
│  │ Visual Editor + Git Diffs    │ Antigravity Interactive Panel    │ │
│  │ (Live view of all edits)     │ (Gemini 4 Neon / Hydrogen)       │ │
│  │                              │ • Second-opinion code reviews    │ │
│  │                              │ • Browser/UI visual verification │ │
│  ├──────────────────────────────┴──────────────────────────────────┤ │
│  │ Integrated PowerShell 5.1 Terminal (cwd = current repo root)    │ │
│  │ > hermes   (Cheap/fast API router; auto-reads repo AGENTS.md)   │ │
│  │   └── delegates scoped builds via bundled `claude-code` skill   │ │
│  │       └── > claude (Sonnet 5.5 default; Opus 5.5 only if stuck) │ │
│  └─────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────┘
```

### Non-Negotiable Cockpit Rules
1. **One Writer at a Time (Traffic-Light Rule):** Never run Claude Code (via Hermes) and Antigravity's built-in agent editing the same repo simultaneously. Sequence: *Claude Code edits + passes tests → stops → Antigravity reviews diff / tests UI*.
2. **Optional 24/7 Background Gateway:** If you want scheduled jobs or mobile/chat capture when Antigravity Desktop is closed, run Hermes's background gateway service separately; your Antigravity terminal session simply connects to the same local agent/memory.
3. **Zero Parent-Folder Config Bleed:** `C:\Users\vimal\Claude\Hub\` MUST contain zero `AGENTS.md`, `CLAUDE.md`, `.agents\`, or `.claude\` folders.

---

## 2. Curated `/find-skills` Loadout (Two-Zone Hub)

To keep startup token overhead tiny (~3k tokens Level-0 metadata) while giving every agent sharp capabilities, split skills into **Zone 1 (Baseline: Always-On, max 4–5 skills)** and **Zone 2 (Parked: On-Demand / Native Plugins)**.

### Zone 1 — Baseline Skills (`C:\Users\vimal\.agent-hub\skills\baseline\`)
Wired to Antigravity (`~/.gemini/config/skills/`), Claude Code (`~/.claude/skills/`), and Hermes (`skills.external_dirs`).

| Skill / Package | Reputation (Verified Nov–Dec 2026) | Why It Earns a Baseline Slot | Windows PowerShell 5.1 Install Command |
| :--- | :--- | :--- | :--- |
| **`obra/superpowers`** | 317,129 GitHub stars ([AGNT](https://agnt.gg/articles/agents/100-best-claude-code-skills)) | Spec-first dev lifecycle, TDD, debugging, and `subagent-driven-development`. Works across Claude Code, Antigravity, and Hermes. | `npx.cmd skills add obra/superpowers` (or `agy plugin install https://github.com/obra/superpowers.git`) |
| **`JuliusBrussee/caveman`** | 121,700 GitHub stars; #5 on `r/hermesagent` ([Reddit](https://www.reddit.com/r/hermesagent/comments/1y1z0zb/top_10_hermes_skill_repos_november_2026_stars/)) | Cuts verbose output tokens (5x input price) + includes `investigate-first` (evidence-ranked root-cause diagnosis before editing — [GitHub](https://github.com/JuliusBrussee/caveman/blob/main/skills/investigate-first/SKILL.md)). | `npx.cmd skills add JuliusBrussee/caveman` |
| **`upstash/context7`** (`context7-cli`) | Official Upstash repo ([GitHub](https://github.com/upstash/context7/blob/master/skills/context7-cli/SKILL.md)) | Fetches live docs for TypeScript, React, Firebase, Supabase, and Vercel so agents don't hallucinate stale APIs. | `npm install -g ctx7@latest; npx.cmd skills add upstash/context7` |
| **`find-skills`** | Open `skills.sh` CLI pattern ([GitHub](https://github.com/firstsun-dev/skills/blob/main/external/basic/find-skills/SKILL.md)) | Lets any agent search `skills.sh` on demand (`npx.cmd skills find <query>`) instead of bloating your baseline. | `npx.cmd skills find find-skills` |

### Zone 2 — Parked & Specialist Skills (`C:\Users\vimal\.agent-hub\skills\parked\` or Native Antigravity Plugins)
Load only when working in that specific domain so they add **0 tokens** to routine sessions.

| Skill / Bundle | Reputation | When to Load | Install / Access |
| :--- | :--- | :--- | :--- |
| **`vercel-labs/agent-skills`** | 34,003 stars; 185K+ installs on `react-best-practices` | React, Next.js, TypeScript UI, and Vercel deploys. | `npx.cmd skills add vercel-labs/agent-skills@react-best-practices` |
| **`anthropics/skills`** (`frontend-design`) | 194,032 stars; 277K+ installs | Dedicated UI/UX sprints to avoid generic AI layouts. | `npx.cmd skills add anthropics/skills@frontend-design` |
| **`addyosmani/agent-skills`** | 117,051 stars ([Firecrawl](https://www.firecrawl.dev/blog/antigravity-skills)) | 24 modular engineering skills + 8 Antigravity commands (uses `/planning` to avoid colliding with built-in `/plan`). | `agy plugin install https://github.com/addyosmani/agent-skills.git` |
| **Build with Google Bundles** | First-party Google ([Composio, Dec 8, 2026](https://composio.dev/content/best-antigravity-plugins-connectors)) | `Chrome DevTools` (UI audits), `Firebase`, and `Modern Web Guidance` inside Antigravity. | `agy plugin install firebase` (or Settings → Customizations → Build with Google Plugins) |
| **`trailofbits/skills`** | 8,170 stars ([AGNT](https://agnt.gg/articles/agents/100-best-claude-code-skills)) | Pre-release security audits, static analysis, and dependency checks. | `/plugin marketplace add trailofbits/skills` |

> **Skill Security Gate (Always Check):** Skills execute with your agent's permissions. Prefer official owners or repos with >1,000 installs/stars, and skim `SKILL.md` for hidden shell commands before copying into `baseline\`.

---

## 3. Phased Implementation Plan (5 Phases with Binary Exit Gates)

### Phase 0: Pre-Flight Audit & Non-Destructive Backup
**Goal:** Verify CLI versions and snapshot existing configs before changing a single path.

1. Run version checks in PowerShell 5.1:
   ```powershell
   claude --version; agy --version; hermes --version
   ```
   - **Required minimums:** `claude >= 2.1.277` (native `AGENTS.md` support; `>= 2.1.284` for Sonnet 5.5 / `>= 2.1.280` for Opus 5.5 — run `claude update` if older), `hermes == 1.0.0`.
2. Create a timestamped backup of all existing agent folders:
   ```powershell
   $Stamp = Get-Date -Format "yyyyMMdd-HHmm"
   $Backup = "C:\Users\vimal\.agent-hub\_backups\$Stamp"
   New-Item -ItemType Directory -Path $Backup -Force | Out-Null
   foreach ($Dir in @("C:\Users\vimal\.claude", "C:\Users\vimal\.gemini", "C:\Users\vimal\.hermes")) {
       if (Test-Path $Dir) { Copy-Item $Dir (Join-Path $Backup (Split-Path $Dir -Leaf)) -Recurse -Force }
   }
   ```
- **Binary Exit Gate:** All three CLI versions confirmed AND `_backups\<timestamp>\` contains intact copies of existing configs.

---

### Phase 1: Stand Up the Two-Zone Hub (`C:\Users\vimal\.agent-hub\`)
**Goal:** Create the single, Git-tracked source of truth for global instructions and skills.

1. Initialize directory structure:
   ```powershell
   $Dirs = @(
       "C:\Users\vimal\.agent-hub\global",
       "C:\Users\vimal\.agent-hub\skills\baseline",
       "C:\Users\vimal\.agent-hub\skills\parked",
       "C:\Users\vimal\.agent-hub\scripts"
   )
   foreach ($d in $Dirs) { New-Item -ItemType Directory -Path $d -Force | Out-Null }
   ```
2. Create **`C:\Users\vimal\.agent-hub\global\AGENTS.md`** (strictly <80 lines):
   - Windows PowerShell 5.1 rules (`;` not `&&`, `npx.cmd`, NTFS Junctions only, never Unix symlinks).
   - Output style: concise `caveman` mode (diffs, test outputs, blockers; no essays).
   - Hard stops: ask before deleting files, adding dependencies, altering DB schemas, or force-pushing.
   - Traffic-light rule: never edit concurrently with another active coding agent.
3. Create **`C:\Users\vimal\.agent-hub\global\SOUL.md`** for Hermes:
   - Role: Outer orchestrator & procedural memory keeper.
   - Delegation policy: delegate in-repo code edits to `claude-code` CLI; never enter >2-attempt blind retry loops; never invoke headless `agy -p` in multi-turn loops.
4. Populate `skills\baseline\` with Zone 1 skills (`superpowers`, `caveman`, `context7-cli`, `find-skills`) and initialize Git inside `.agent-hub\` (private repo recommended; add `_backups/` to `.gitignore`).
- **Binary Exit Gate:** `global\AGENTS.md` is <80 lines, `skills\baseline\` has <=5 skills, and `git status` in `.agent-hub\` is clean.

---

### Phase 2: Wire Global Paths & Scrub Parent Workspace Bleed
**Goal:** Point Antigravity, Claude Code, and Hermes to `.agent-hub\` uniformly and remove inherited parent-folder configs.

1. Save and run **`C:\Users\vimal\.agent-hub\scripts\sync-global.ps1`**:
   ```powershell
   # PowerShell 5.1 safe - idempotent global config sync
   $ErrorActionPreference = "Stop"
   $HubRoot = "C:\Users\vimal\.agent-hub"
   $BaselineSkills = Join-Path $HubRoot "skills\baseline"

   function Set-Junction {
       param([string]$LinkPath, [string]$TargetPath)
       $Parent = Split-Path $LinkPath -Parent
       if (-not (Test-Path $Parent)) { New-Item -ItemType Directory -Path $Parent -Force | Out-Null }
       if (Test-Path $LinkPath) {
           $Item = Get-Item $LinkPath -Force
           if ($Item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
               cmd /c rmdir "$LinkPath" | Out-Null
           } else {
               Remove-Item $LinkPath -Recurse -Force
           }
       }
       New-Item -ItemType Junction -Path $LinkPath -Target $TargetPath | Out-Null
   }

   # 1. Antigravity unified global skills (~/.gemini/config/skills) + global AGENTS.md
   Set-Junction -LinkPath "C:\Users\vimal\.gemini\config\skills" -TargetPath $BaselineSkills
   Copy-Item (Join-Path $HubRoot "global\AGENTS.md") "C:\Users\vimal\.gemini\AGENTS.md" -Force

   # 2. Claude Code global skills (~/.claude/skills) + global CLAUDE.md
   Set-Junction -LinkPath "C:\Users\vimal\.claude\skills" -TargetPath $BaselineSkills
   Copy-Item (Join-Path $HubRoot "global\AGENTS.md") "C:\Users\vimal\.claude\CLAUDE.md" -Force

   # 3. Hermes Agent global identity (~/.hermes/SOUL.md)
   if (-not (Test-Path "C:\Users\vimal\.hermes")) { New-Item -ItemType Directory -Path "C:\Users\vimal\.hermes" -Force | Out-Null }
   Copy-Item (Join-Path $HubRoot "global\SOUL.md") "C:\Users\vimal\.hermes\SOUL.md" -Force

   # 4. Generate lean routing-index.md for parked skills
   $ParkedDir = Join-Path $HubRoot "skills\parked"
   $IndexPath = Join-Path $HubRoot "routing-index.md"
   $Lines = @("# Parked Skills Index (Load On-Demand Only)", "")
   Get-ChildItem $ParkedDir -Directory -ErrorAction SilentlyContinue | ForEach-Object {
       $Lines += "- ``$($_.Name)`` -> ``$($_.FullName)\SKILL.md``"
   }
   $Lines | Set-Content -Path $IndexPath -Encoding UTF8
   Write-Host "Global sync complete."
   ```
2. Configure **`C:\Users\vimal\.hermes\config.yaml`**:
   ```yaml
   model:
     provider: "anthropic"        # or "openrouter" / "nous" — use API key, NOT Claude Pro OAuth
     default: "claude-haiku-5-5"  # cheap/fast orchestrator; verify exact slug via `hermes model`
   terminal:
     cwd: C:\Users\vimal\Claude\Hub
   skills:
     external_dirs:
       - C:\Users\vimal\.agent-hub\skills\baseline
   ```
   *(Store API keys exclusively in `C:\Users\vimal\.hermes\.env`, never in `config.yaml`.)*
3. **Scrub Parent Bleed:** Inspect `C:\Users\vimal\Claude\Hub\` and move/remove any `.agents\`, `.claude\`, `AGENTS.md`, or `CLAUDE.md` sitting at the parent `Hub\` level (only after backing them up in Phase 0). Also check for legacy `C:\Users\vimal\.gemini\antigravity\skills\` and consolidate into `.agent-hub\skills\`.
- **Binary Exit Gate:** Both `~/.gemini/config/skills` and `~/.claude/skills` resolve as NTFS Junctions to `.agent-hub\skills\baseline\`; `C:\Users\vimal\Claude\Hub\` has zero agent config files; `hermes skills list` shows baseline skills.

---

### Phase 3: Non-Destructive Repo Bootstrapper (`init-repo.ps1`)
**Goal:** Guarantee every repo has the exact same clean layout with zero Git-committed symlinks.

1. Save **`C:\Users\vimal\.agent-hub\scripts\init-repo.ps1`**:
   ```powershell
   param(
       [Parameter(Mandatory=$true)]
       [string]$RepoPath
   )
   $ErrorActionPreference = "Stop"
   if (-not (Test-Path $RepoPath)) { throw "Repo path not found: $RepoPath" }

   # 1. Create canonical repo folders
   $AgentSkills = Join-Path $RepoPath ".agents\skills"
   $SpecsDir = Join-Path $RepoPath "docs\specs"
   New-Item -ItemType Directory -Path $AgentSkills -Force | Out-Null
   New-Item -ItemType Directory -Path $SpecsDir -Force | Out-Null

   # 2. Wire local .claude\skills -> .agents\skills via NTFS Junction
   $ClaudeDir = Join-Path $RepoPath ".claude"
   $ClaudeSkills = Join-Path $ClaudeDir "skills"
   New-Item -ItemType Directory -Path $ClaudeDir -Force | Out-Null
   if (Test-Path $ClaudeSkills) {
       $Item = Get-Item $ClaudeSkills -Force
       if ($Item.Attributes -band [IO.FileAttributes]::ReparsePoint) { cmd /c rmdir "$ClaudeSkills" | Out-Null }
       else { Write-Warning "Existing real folder at $ClaudeSkills - skipping junction to avoid data loss." }
   }
   if (-not (Test-Path $ClaudeSkills)) {
       New-Item -ItemType Junction -Path $ClaudeSkills -Target $AgentSkills | Out-Null
   }

   # 3. Create lean AGENTS.md stub if missing (never overwrite existing)
   $AgentsMd = Join-Path $RepoPath "AGENTS.md"
   if (-not (Test-Path $AgentsMd)) {
       @"
   # Repo Rules (Keep under 120 lines)
   ## Stack & Commands (Windows PowerShell 5.1)
   - Build: ``npm run build``
   - Test: ``npm test``
   ## Directory Map
   - ``docs/specs/`` — Approved specs from Gemini App
   ## Hard Constraints
   - Do not modify files outside the active spec's File Scope.
   "@ | Set-Content -Path $AgentsMd -Encoding UTF8
   }

   # 4. Ensure local junctions & overrides are gitignored
   $GitIgnore = Join-Path $RepoPath ".gitignore"
   $IgnoreEntries = @(".claude/skills", "CLAUDE.local.md", ".hermes.md")
   if (-not (Test-Path $GitIgnore)) { "" | Set-Content $GitIgnore -Encoding UTF8 }
   $CurrentIgnore = Get-Content $GitIgnore -Raw
   foreach ($Entry in $IgnoreEntries) {
       if ($CurrentIgnore -notmatch [regex]::Escape($Entry)) {
           Add-Content -Path $GitIgnore -Value $Entry
       }
   }

   # 5. Warn if a stray CLAUDE.md exists without @AGENTS.md
   $ClaudeMd = Join-Path $RepoPath "CLAUDE.md"
   if (Test-Path $ClaudeMd) {
       $Content = Get-Content $ClaudeMd -Raw
       if ($Content -notmatch "@AGENTS\.md") {
           Write-Warning "CLAUDE.md exists without @AGENTS.md — Claude Code will ignore AGENTS.md until you delete CLAUDE.md or add @AGENTS.md on line 1!"
       }
   }
   Write-Host "Initialized repo cleanly: $RepoPath"
   ```
2. Run `init-repo.ps1` on **one pilot repo first** (e.g., `RemoteWork-General` or `VimLab`).
- **Binary Exit Gate:** `git status` in the pilot repo shows no broken symlinks, `.claude/skills` is ignored by Git, and no unlinked `CLAUDE.md` warning appears.

---

### Phase 4: Antigravity Cockpit Smoke Test
**Goal:** Confirm all 4 layers work end-to-end on a tiny, safe test task before migrating active projects.

1. Open the pilot repo in **Antigravity Desktop** (Full Interface Layout; leave **Turbo OFF** and **AI Credit Overages OFF**).
2. Open Antigravity's integrated PowerShell terminal and start `hermes`.
3. Run 3 quick checks:
   - **Check A (Context Discovery):** Ask Hermes *"What repo rules and baseline skills do you see?"* → Confirm it cites the pilot repo's `AGENTS.md` and Zone 1 skills.
   - **Check B (Delegation without OAuth friction):** Give Hermes a trivial 1-file spec (e.g., add a test or doc line) and instruct it to delegate to `claude-code` → Confirm `claude` executes cleanly under your Claude subscription and edits appear live in Antigravity's diff view.
   - **Check C (Interactive Second Opinion):** Once Claude finishes, ask Antigravity's native chat panel to review the git diff → Confirm zero file-write collision and zero headless `agy -p` quota burn.
- **Binary Exit Gate:** All 3 checks pass cleanly with zero auth errors or config warnings.

---

### Phase 5: Rollout & Ongoing Hygiene
- Run `init-repo.ps1` across active repos (`SagaScribe`, `TodoistDashboard-V2`, etc.), deleting legacy duplicate `CLAUDE.md` files once their rules are merged into `<repo>/AGENTS.md`.
- **Weekly/Monthly Hygiene (5 mins):**
  - Check `git diff` inside `.agent-hub\` to ensure Hermes's skill curator hasn't silently modified any baseline skill.
  - Keep `AGENTS.md` under 120 lines per repo; move growing workflows into `.agents/skills/<name>/SKILL.md`.
  - Keep sessions short: one spec = one session = one model; run `/clear` or `/compact` between tasks.

---

## 4. Production-Ready `@prompt-master` Prompts

### Prompt A — Execute Phases 0–3 Locally (Antigravity / Claude Code Bootstrap)

```xml
<context>
  <os>Windows with PowerShell 5.1 (Developer Mode OFF: MUST use `;` instead of `&&`, `npx.cmd`, and `New-Item -ItemType Junction` — NEVER Unix symlinks)</os>
  <hub_root>C:\Users\vimal\.agent-hub</hub_root>
  <workspace_parent>C:\Users\vimal\Claude\Hub</workspace_parent>
  <plan_file>docs/antigravity-cockpit-implementation-plan.md</plan_file>
</context>

<task>
  Execute Phases 0, 1, 2, and 3 of `<plan_file>` sequentially to set up the Two-Zone Agent Hub and wire Antigravity, Claude Code, and Hermes Agent 1.0 cleanly.
</task>

<constraints>
  - MUST complete Phase 0 backups (`_backups\<timestamp>\`) and verify all CLI versions BEFORE modifying or deleting any existing file or folder.
  - MUST keep `global\AGENTS.md` under 80 lines and `skills\baseline\` to at most 4 skills (`superpowers`, `caveman`, `context7-cli`, `find-skills`).
  - STOP AND ASK before: deleting any folder inside `C:\Users\vimal\Claude\Hub\`, overwriting an existing `AGENTS.md` or `config.yaml`, or running `init-repo.ps1` on any repo other than the pilot repo I approve.
  - NEVER embed API keys or secrets into `config.yaml`, `AGENTS.md`, or any Git-tracked file.
  - Deliver ONLY what is in Phases 0–3; do not add unrequested scripts or refactor unrelated repos.
</constraints>

<verification>
  After each phase, report:
  1. Exact PowerShell commands run and exit status
  2. Binary Exit Gate result (PASS/FAIL)
  3. Any warnings (such as stray `CLAUDE.md` files or legacy `~/.gemini/antigravity/skills/` folders found)
</verification>
```

🎯 Target: Claude Code CLI / Antigravity IDE, 💡 Front-loads Windows PowerShell 5.1 junction rules, mandatory pre-flight backup gates, and hard stop-and-ask triggers so the agent can wire your machine safely without breaking existing configs.

> **Agentic Output Warning:** This prompt is for an agentic tool with real system access. Review the scope locks, forbidden actions, and stop conditions before pasting. Confirm file paths, directories, and permissions match the actual project.

---

### Prompt B — Antigravity Cockpit Daily Dispatch (Hermes Terminal → Claude Code → Antigravity Review)

```xml
<context>
  <cockpit_mode>Hermes CLI running inside Antigravity Desktop integrated terminal (cwd = active repo root)</cockpit_mode>
  <spec_file>docs/specs/[FEATURE_SLUG].md</spec_file>
  <shell>Windows PowerShell 5.1 (`;` not `&&`, `npx.cmd`)</shell>
</context>

<task>
  1. Read root `AGENTS.md` and `<spec_file>`.
  2. Delegate implementation strictly to the local `claude-code` CLI worker (Sonnet 5.5 default; do not switch models mid-session).
  3. Once `claude-code` finishes and verification commands pass, stop editing and output a 5-line handoff summary for me to paste into Antigravity's interactive panel for UI/diff review.
</task>

<constraints>
  - MUST restrict edits strictly to the "Modify" and "Create" paths in `<spec_file>`.
  - NEVER invoke headless `agy -p` in a loop; leave Antigravity review to the interactive desktop panel.
  - NEVER edit files while Antigravity's built-in agent is running.
  - STOP immediately if the same test fails twice in a row and report the exact error output.
  - Output in concise `caveman` style: changed files, test results, blockers only.
</constraints>
```

🎯 Target: Hermes Agent 1.0 CLI (inside Antigravity Desktop terminal), 💡 Enforces the single-writer traffic-light rule, prevents headless `agy -p` quota burn, locks single-model caching, and caps retry loops at 2 attempts.

> **Agentic Output Warning:** This prompt is for an agentic tool with real system access. Review the scope locks, forbidden actions, and stop conditions before pasting. Confirm file paths, directories, and permissions match the actual project.
