# QEngine Integration Governance

**Purpose:** Define repository-wide ownership, integration, promotion and change-control rules. This document is policy, not a live status report.

**Authority map**
- [Documentation index](INDEX.md) — canonical document ownership and navigation.
- [Web Execution Ledger](WEB_EXECUTION_LEDGER.md) — the only live register for current branches, PRs, issues, exact-head checks, blockers and next actions.
- [Repository Audit](REPOSITORY_AUDIT_2026-12-15.md) — dated, immutable inventory and findings for its stated snapshot.
- [Development Log](DEVELOPMENT_LOG.md) — chronological record of implementation, validation, deployment and decisions.
- [Web Consolidation Roadmap](QENGINE_WEB_CONSOLIDATION_ROADMAP.md) — scope, sequencing and release gates.
- [Web Completion Checklist](QENGINE_WEB_COMPLETION_CHECKLIST.md) — testable acceptance criteria, not a second status register.
- [Ecosystem Architecture](QENGINE_ECOSYSTEM_ARCHITECTURE.md) — component ownership, boundaries and dependency direction.

Do not copy live branch/PR/status tables into this policy, roadmap, checklist, audit or development log. Update the ledger and link to it. Dated records remain historical evidence and must never override current GitHub state.

## 1. Branch and pull-request ownership

1. QEngine Web implementation, tests, security work, performance work and related documentation use the long-lived `integration/asset-workspace-mainline` branch.
2. Keep one active Web promotion PR to `main` at a time. Batch related, independently reviewable changes into a coherent acceptance unit; do not create parallel PRs for minor fixes or documentation-only slices.
3. Do not write directly to `main`. Promote through the governed PR after the exact final head has passed all required scoped checks and review.
4. Stacked PRs are allowed only when a real dependency requires them. State the dependency and merge order explicitly; never promote a stacked change independently of its base.
5. Mungil, engine and other separately governed workstreams remain separate unless a documented dependency and explicit scope review authorize integration. Do not fold unrelated work into the Web promotion PR.
6. Do not delete or rewrite historical branches, commits, PRs or issue records merely to reduce visible repository clutter. Retire a ref only after auditing PR, issue, workflow, release and external automation references.

## 2. Work clearance and promotion

For every bounded change:

1. Read the live execution ledger, relevant issue acceptance criteria, canonical domain documents and current PR diff.
2. Verify the current `main` and integration-branch SHAs; inspect ancestry and existing implementations before adding files, constructors, variables, schemas, constants or workflows.
3. Select one unmet acceptance criterion. Define observable behavior, compatibility constraints, security/resource limits, failure modes and executable tests.
4. Reuse the canonical contract and implementation. Prefer a thin compatibility alias/adapter over a second implementation.
5. Implement the smallest complete unit on the governed integration branch. Avoid unrelated changes and unnecessary dependencies.
6. Run focused tests, then every required workflow relevant to the change. Fix defects at source; never weaken assertions, coverage or thresholds to obtain a green run.
7. Record changed paths, exact commit SHA, commands, workflow/run IDs, outcomes, failures and remaining gaps in the ledger. Update the development log for meaningful milestones.
8. A new commit invalidates earlier exact-head evidence. Merge decisions must use checks attached to the exact final PR head.
9. Mark only the scope whose criteria and evidence are complete as accepted. A parent issue or broader milestone may remain in progress.
10. Merge one accepted unit at a time. After merge, synchronize the same integration branch to the new `main` baseline before beginning the next promotion unit.
11. Do not declare production readiness or close an umbrella issue until the full product Definition of Done and owner release gates are satisfied.

## 3. Canonical implementation and duplicate control

- Each domain contract, schema, validator, serializer, factory, registry, shared constant set and state owner has one canonical implementation.
- Consumers import or adapt the canonical owner; they must not maintain parallel copies of equivalent logic or data.
- Similar names or matching bytes do not prove equivalent responsibility. Preserve distinct lifecycle, trust boundary, compatibility, storage, media semantics, resource budgets and upstream ownership.
- Before consolidating a candidate, inspect all imports, exports, tests, workflows, runtime consumers, generated outputs and historical compatibility paths.
- Migrate consumers first, add regression coverage for the canonical path and compatibility behavior, then remove only proven-unreachable duplicates.
- Keep compatibility names as type aliases or thin adapters where needed. They must not create a second validator, serializer, factory, registry, constant table or state owner.
- Before retiring documentation, merge all unique decisions, constraints, commands, evidence and references into its canonical owner; update inbound links; search the repository for stale paths; verify the replacement before deletion.
- Identical vendored/upstream files, generated fixtures, platform resources and app-specific assets are not cleanup targets solely because their hashes match.

## 4. Architecture boundaries to preserve

- Preserve the QDAS-001 decision in [ADR-0001](adr/0001-preserve-directory-layout.md): retain the established physical directory layout. Consolidate within existing ownership boundaries; topology changes require a new ADR and impact/rollback review.
- Keep generator attachments and Asset Studio distinct from the general project asset library where their quotas, lifecycle or contracts differ. Do not merge their storage models by superficial similarity.
- Use `src/lib/worldDocuments.ts` as the canonical browser-side Scene/Map/Level schema validator. Structural validation does not imply a visual editor, renderer, physics simulation or runtime binding.
- Preserve vendored Godot source provenance, source archives, upstream licenses/notices and platform-specific resources.
- Keep MGB1 compatibility and separately version any successor bytecode or runtime contract. Do not imply that experimental language paths or design documents are production runtime capabilities.

## 5. Scope and release discipline

The active Web scope and its release gates are defined in the [Web Consolidation Roadmap](QENGINE_WEB_CONSOLIDATION_ROADMAP.md) and [Completion Checklist](QENGINE_WEB_COMPLETION_CHECKLIST.md). Until their production Definition of Done is met, defer unrelated native Godot/Android/iOS/desktop, ARM64/native assembly and broader compiler/bytecode/WASM expansion. Reuse mature Web APIs, authentication, schemas, asset contracts, design system, security controls and test fixtures when later milestones are authorized.

A passing unit test or CI workflow proves only the behavior and commit it actually exercised. Mock-provider tests do not prove live credentials, quotas, billing or model quality. Browser automation does not replace physical low-resource-device acceptance. Documentation or a roadmap does not prove implementation, deployment or production availability.

## 6. Historical record

Older branch and promotion procedures in prior commits and dated records are retained for auditability, but are superseded by the policy in this document. Consult the live ledger for the current workflow; do not revive historical branch names, status snapshots or merge sequences without a new explicit decision.
