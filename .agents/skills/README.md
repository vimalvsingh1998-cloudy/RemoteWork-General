# Agent Skills (`.agents/skills/`)

This directory holds the curated `agentskills.io`-standard skills for `RemoteWork-General`, organized for **Google Antigravity**, **Claude Code** (via local `.gitignore`d NTFS junction `.claude/skills` -> `.agents/skills`), and **Hermes Agent 1.0** (`skills.external_dirs`).

## Included Baseline Coding Skills
- **`caveman`** — Terse, fluff-free output compression (upstream: `JuliusBrussee/caveman`)
- **`investigate-first`** — Evidence-ranked root-cause diagnosis before editing code (upstream: `JuliusBrussee/caveman`)
- **`context7-cli`** — Live library documentation lookup via `ctx7` CLI (upstream: `upstash/context7`)
- **`find-skills`** — On-demand `skills.sh` discovery and verification workflow (upstream: `firstsun-dev/skills` / `skills.sh`)
- **`using-superpowers`** — Disciplined skill invocation & process-first rule (upstream: `obra/superpowers`)
- **`verification-before-completion`** — Mandatory fresh command evidence before claiming completion (upstream: `obra/superpowers`)

## Included Project-Workflow Skills
- **`repo-scaffold-guard`** — Locks a project's root folder, enforces the planned file tree and milestone-by-milestone build order, and audits for stray files during multi-project scaffolding (written for the Global Hack Widget build; repo-local, no upstream)

## Included UI/UX Design Skills
- **`ui-ux-pro-max`** — Searchable UI/UX design guidance (styles, palettes, font pairings, UX and accessibility rules, per-stack advice) with local Python search scripts, standard library only (upstream: `nextlevelbuilder/ui-ux-pro-max-skill`, pinned commit `95b29e8302d486bb41278b3e0d3602637d7e059a`; main skill only, `scripts/tests/` and the sibling `design`, `brand`, `banner-design`, `design-system`, `slides`, `ui-styling` skills deliberately left out)

## Included Website-Template Skills (from `mailes/free-ai-website-skills`)
- **`alder-dental`** — Static service website template
- **`apogee`** — Aerospace / industrial hardware landing page with mission configurator
- **`blomma`** — Fragrance / small-batch goods landing page with mood filters & demo cart
- **`canto`** — Light-mode online learning / cohort academy landing page
- **`offcut`** — Dark-mode agency/freelance live scope estimator landing page
- **`rhea-vale`** — 3D creator / motion studio portfolio with stacked cards & case overlays

*(Note: The `SKILL.md` playbooks for the 6 website templates are committed here; if you need their bundled binary media/font assets (`assets/`, `index.html`, `REUSE-*.html`), clone `https://github.com/mailes/free-ai-website-skills.git` locally.)*
