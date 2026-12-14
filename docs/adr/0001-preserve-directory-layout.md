# ADR-0001: Preserve the Existing QEngine Directory Layout

- **Status:** Accepted
- **Date:** 2026-12-14
- **Decision owner:** Repository owner
- **Decision ID:** QDAS-001
- **Related document:** [QEngine Ecosystem Architecture](../QENGINE_ECOSYSTEM_ARCHITECTURE.md)

## Context

The ecosystem design refers to three logical areas: `src` (main source), `app` (application/page surface) and `Engine` (supporting engine). The inspected repository uses the physical paths `src/`, `apps/` and `engine/`; it also contains `server/`, `services/`, `public/`, `tests/` and other root-level build/deployment assets.

Renaming or moving directories would affect imports, scripts, Docker build contexts, GitHub Actions, GitHub Pages, deployment configuration, documentation links and potentially case-sensitive Linux builds. No demonstrated benefit justifies that migration now.

## Decision

**PRESERVE** the current physical directory layout.

- Keep `src/` as the primary root web application's source.
- Keep `apps/qengine-prompt-studio/` as the separately scoped static/legacy fallback surface.
- Keep `engine/godot/` as the supporting engine source/reference tree.
- Treat “app” and “Engine” as logical architecture labels only; do not create duplicate root directories solely to match capitalization or singular naming.
- Keep backend/API ownership in `server.ts` and `server/`; integration services remain under `services/`.
- Introduce new directories only for a concrete, separately owned responsibility and after import/build/deployment impact review.

## Consequences

### Positive

- Avoids unnecessary path churn and deployment regressions.
- Preserves established root Vite/React, Express API, static Prompt Studio and engine-source boundaries.
- Allows architecture improvement through contracts/adapters rather than mass file movement.
- Keeps historical references and existing workflows stable.

### Trade-offs

- Logical “app” terminology does not exactly match physical `apps/`.
- The repository has both a source engine reference tree and a TypeScript engine architecture model; documentation must distinguish them.
- Some modules may remain in transitional locations until a separately justified refactor is accepted.

## Constraints

- No bulk rename or move is authorized by this ADR.
- Any future proposal to change directory topology requires a new ADR, a complete import/config/workflow impact map, migration plan, rollback plan and owner approval.
- A future migration must pass case-sensitive build, tests, E2E, deployment smoke and exact-head CI before merge.
- Do not create parallel duplicate implementations to imitate the logical folder names.

## Verification

The decision is reflected in `docs/QENGINE_ECOSYSTEM_ARCHITECTURE.md`. Repository paths and deployment boundaries are verified against the current root inventory and README. This ADR records the owner's explicit choice and does not itself claim runtime code changes.
