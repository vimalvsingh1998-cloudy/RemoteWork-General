---
name: repo-scaffold-guard
description: Enforce project directory boundaries, exact file-tree compliance, and phased build order during multi-file scaffolding or monorepo builds. Use whenever starting a new app or feature inside a multi-project repository, following an implementation plan with milestones, or verifying that files are created in the right folder and sequence without polluting sibling projects.
---
# Repo Scaffold Guard

Enforce strict directory boundaries, exact file-tree structure, and milestone-by-milestone build order so coding agents never scatter files into the wrong folder or skip foundational layers.

## When to Use

- Starting a new project or module inside a multi-project monorepo where sibling directories must remain untouched.
- Executing a phased implementation plan (for example, Phase 0 setup, Milestone 1 backend/schema, Milestone 2 UI, Milestone 3 integration and QA).
- Auditing an in-progress build to confirm every required file exists at its exact target path and passes its gate checks before advancing.

## Steps

1. **Lock the Target Root Boundary**
   Identify the exact project root directory from the user prompt or implementation plan before creating any file. Treat all paths outside that root as read-only unless the user explicitly authorizes cross-project edits.

2. **Extract the Canonical File Tree and Milestone Order**
   Read the implementation plan or architecture spec first and map every planned file to its milestone:

   - **Layer 0 (Config and Contracts):** `package.json`, TypeScript/linter config, environment template, and shared data/API schemas.
   - **Layer 1 (Storage and Core Logic):** Database schema, migrations, seed data, and core domain modules with unit tests.
   - **Layer 2 (API and Transport):** Route handlers, validation middleware, and health/status endpoints.
   - **Layer 3 (UI and Presentation):** Layout shell, typed components, and interactive views wired to verified APIs.
   - **Layer 4 (End-to-End Verification):** Integration tests, responsive browser checks, and production build.

3. **Run a Pre-Flight Check Before Each Milestone**
   Before writing code for Milestone N, verify that Milestone N-1 is complete:

   - Confirm every expected file for the previous milestone exists at the exact planned path.
   - Run the previous milestone's type-check, lint, or unit test command and verify exit code 0.
   - Check `git status` to confirm zero untracked or modified files leaked outside the target project root.

4. **Enforce Strict Path Discipline While Creating Files**
   Always create files using explicit paths relative to the locked project root. If a planned file name or directory needs to change due to a framework constraint, document the reason briefly and update the plan rather than silently drifting.

5. **Run the Final Scaffold Audit**
   Before reporting completion, run a tree and status check against the target root:

   - Verify no stray files were created in the repository root or sibling project directories.
   - Verify no placeholder, duplicate, or unused scaffold files remain.
   - Report the exact verification command results (type-check, tests, build) alongside a concise list of created paths.

## Gotchas

- **Silent root pollution:** Package managers and CLI scaffolders (such as `create-next-app` or `pnpm init`) often write lockfiles or configs into the current working directory. Always `cd` into the locked project subdirectory before running any scaffolding command.
- **UI-before-schema drift:** Building UI components before locking shared schemas causes type mismatches and rework. Always finish Layer 0 schemas before Layer 2 APIs or Layer 3 UI.
- **Unverified completion claims:** Never mark a milestone done based on memory. Always run `git status` and the milestone's verification command to confirm.
