# QEngine Repository-Aware Prompt Workflow

## Purpose

QEngine Prompt Studio generates an evidence-driven engineering brief for work on an existing codebase. It is a prompt/workflow orchestrator, not a repository scanner or code execution environment. The static browser application cannot inspect a private repository, invoke GitHub APIs, run builds, or activate remote features by itself. Those actions require an AI coding agent or developer with authorized repository/tool access.

## Inputs

- Project requirements, target platforms, technology preference, quality priorities, and delivery depth.
- Optional repository URL.
- Optional repository context pasted by the user: tree, README, package manifests, architecture notes, feature inventory, workflow descriptions, and known constraints.

Never paste credentials, access tokens, private keys, signing material, or other secrets into the context field.

## Required execution algorithm

1. **Orient** — inspect repository root, active branch, working-tree status, contribution instructions, \`AGENTS.md\`, README, and recent relevant changes. Preserve uncommitted user work.
2. **Discover** — locate application entry points, source modules, manifests and lockfiles, runtime/toolchain versions, build configuration, CI/CD, deployment, environment configuration, tests, and documentation.
3. **Inventory capabilities** — record each relevant feature, module, API, UI component, integration, command, and workflow with source path, evidence, status (\`active\`, \`partial\`, \`disabled\`, \`deprecated\`, \`unknown\`), dependencies, activation requirements, and verification method.
4. **Understand architecture** — trace data/control flow, module boundaries, interfaces/contracts, state and persistence, events, dependency graph, error handling, security boundaries, extension points, and conventions.
5. **Assess compatibility** — create a support matrix for target platforms, browsers, OS/runtime versions, framework APIs, dependencies, build tools, permissions, and deployment environments. Prefer feature detection and graceful fallbacks.
6. **Map requirements** — map each user request to existing capabilities. Prefer reuse, configuration, and composition before adding new code. Clearly label facts, assumptions, gaps, and risks.
7. **Plan and implement** — define acceptance criteria and a small reversible plan. Minimize changed files, preserve public contracts and existing behavior, avoid unnecessary dependencies, and explain any breaking change.
8. **Verify** — run repository-provided lint, formatting, type checks, unit/integration/E2E tests, builds, accessibility, security, and performance checks that apply. Record exact commands, environment, and real results. Never invent a passing result.
9. **Review** — inspect the final diff for regressions, secret exposure, dependency/license issues, accessibility, responsive behavior, failure/offline states, observability, documentation, and deployment impact.
10. **Handoff** — append work performed, decisions, files, commits/PRs, test evidence, blockers, and next steps to \`docs/DEVELOPMENT_LOG.md\`.

## Capability activation contract

- Use a capability only after confirming it exists and identifying its supported entry point (API, CLI, command, configuration, workflow, or UI).
- Distinguish code that exists from a feature that is configured, enabled, permissioned, deployed, and verified. These are different states.
- For disabled capabilities, list prerequisites, required permissions, activation steps, risks, rollback, and verification.
- Do not reimplement an existing feature in parallel unless the current implementation is unsuitable and the trade-off is documented.
- If repository access or evidence is missing, report the limitation and request the minimum required artifact. Never infer implementation details from a filename alone.

## Compatibility and quality gates

- Preserve the repository's supported runtime and dependency constraints; use lockfiles and reproducible install commands where available.
- Define browser/device/OS support explicitly and test representative minimum and current versions.
- Use progressive enhancement, semantic HTML, keyboard support, visible focus, sufficient contrast, reduced-motion preferences, responsive reflow, and accessible status/error messages.
- Handle unavailable storage, permissions, network, APIs, and hardware with useful fallbacks.
- Treat security, privacy, license compliance, data migration, and backwards compatibility as first-class acceptance criteria.
- Measure performance and accessibility rather than claiming quality from source inspection alone.

## Prompt Studio implementation notes

- Repository URL and context are optional inputs persisted with the local draft in browser storage.
- Generated prompts include the repository evidence, discovery, capability inventory, architecture, compatibility, implementation, verification, review, and handoff protocol.
- When no repository context is supplied, the generated prompt explicitly requires direct inspection and forbids pretending that the codebase was inspected.
- The application remains a static, local-first PWA. It does not transmit project context to a QEngine server.

## Definition of done

A repository task is complete only when the requested behavior is implemented, relevant tests/builds have actually run, results and limitations are reported, no known critical regression remains, documentation and the development log are updated, and the change is integrated through the repository's normal review workflow.
