# QEngine Web Development Log

This file is the persistent handoff record for future QEngine work. Update it after every meaningful repository change, test, deployment attempt, or decision. Read this file before starting a new development session to avoid repeating completed work.

## Project focus and working rules

- Active scope (2026-12-13): QEngine Prompt Studio web/PWA only.
- Defer Godot native, Android, desktop, and engine compilation work unless the owner changes scope.
- Primary repository: https://github.com/bowoheru37-crypto/QEngine
- Active application: root Vite/React application (`src/`) with Express API (`server.ts`).
- Legacy fallback only: `apps/qengine-prompt-studio/`; retain until migration and release gates are complete.
- Default branch: `main`
- Prefer the GitHub connector for repository inspection and changes; use the connected browser for real UI verification when available.
- Never report tests, browser checks, Pages publication, or deployment as successful unless the corresponding run or live site has been verified.
- After each work session, append date, scope, files/commits changed, exact checks and results, blockers, and next actions here.

## Product summary

QEngine is a browser-first game creation studio built as a root Vite/React PWA with an Express API, Gemini generation/refinement, Firebase-backed optional saves, Arcade, Prompt Studio, and an optional Godot Web project/export path. The static app under `apps/qengine-prompt-studio/` remains a legacy fallback until feature parity and production migration gates pass. Native Android/desktop engine builds remain deferred.

## Repository history and verified milestones

### Earlier repository work (from the project handoff)

- PR #1, titled "File terapan ke repository main", was squash-merged into `main`; merge commit: `bd1a4af7ddb43d11b7d4b520534a7ee14c008531`.
- Godot source extraction workflow was added; recorded successful Actions run: `48999766735`. This is historical only; Godot is out of current scope.
- Web/source validation workflow was added; recorded successful run: `48999912483`, with both Prompt Studio static checks and Godot source Python syntax job passing at that time. Godot job is not a current web acceptance criterion.
- Later web hardening and Pages deployment workflow changes were recorded at commit `78dae95a47affbbc01c021e71e1df1fd92f94f05` (see current audit below).

## Research baseline

Use official primary references as the default implementation standard; re-check them when beginning related work.

- MDN PWA best practices: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Best_practices
- MDN PWA caching: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Caching
- web.dev PWA getting started: https://web.dev/learn/pwa/getting-started
- web.dev caching: https://web.dev/learn/pwa/caching
- W3C WCAG 2.2: https://www.w3.org/TR/WCAG22/
- W3C WCAG 2.2 quick reference: https://www.w3.org/WAI/WCAG22/quickref/
- web.dev Core Web Vitals thresholds: https://web.dev/articles/defining-core-web-vitals-thresholds

## Session entry template

```md
### YYYY-MM-DD — short task title

- Scope:
- Files changed:
- Commit / PR:
- Tests run and exact result:
- Browser/device verification:
- Deployment status / URL:
- Blockers:
- Next action:
```

### 2026-12-13 — MungilEngine headless integration boundary

- Scope: establish the requested UI-preservation rule and safe integration boundary; web/PWA only.
- User requirement: retain QEngine's existing visual presentation. Do not add Mungil tabs, navigation, panels, dashboards, toolbars, inspectors, settings or other permanent UI. Surface contextual UI only when a task cannot proceed safely without it.
- Repositories inspected: `bowoheru37-crypto/QEngine` and `bowoheru37-crypto/MungilEngine`.
- Findings: QEngine is the React/TypeScript/Vite + Express application with existing prompt, progress, preview/workspace, refinement and export flows. MungilEngine is a separate multi-platform project with its own React/TypeScript/Vite Studio, Android/Kotlin host, portable C99 and WebAssembly boundaries. It has overlapping prompt/planning/runtime/asset domain owners; wholesale merging would risk duplicate owners and duplicate UI.
- MungilEngine's `docs/ROADMAP_AND_STATUS.md` reports release disposition HOLD and incomplete production acceptance. Its repository did not expose `LICENSE`, `LICENSE.md` or `COPYING` at the inspected main branch. No source/assets/binaries have been copied or vendored.
- Added `docs/MUNGIL_ENGINE_INTEGRATION.md`: headless-only integration contract, canonical-owner mapping requirements, server-side adapter boundary, web-only scope, fallback, validation/security gates and explicit acceptance criteria.
- Branch: `feat/mungil-engine-headless-integration`.
- Commits: integration contract `d58c383e053baa42fe6651ca068e34ec0381e0cc`; development-log update follows this commit.
- Tests: documentation-only change; no application tests run yet.
- UI/source changes: none. No Mungil runtime integration, remote service connection, deployment or UI modification is claimed.
- Blockers: confirm source-use rights/license; perform a focused source/test comparison for one Mungil capability against QEngine's current canonical owner; define a versioned adapter contract before runtime wiring.
- Next: select the smallest web capability that improves the existing QEngine prompt-to-playable-game flow, then implement it behind the existing UI and verify exact-head build/lint/E2E plus visual regression.
