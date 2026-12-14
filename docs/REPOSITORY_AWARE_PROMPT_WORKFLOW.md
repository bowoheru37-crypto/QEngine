# QEngine Repository-Aware Prompt Workflow

## Product surfaces and source of truth

- The maintained application is the root React/Vite interface in `src/`, served with the existing Express API in `server.ts`.
- The primary Prompt Studio is `src/components/PromptStudioView.tsx`. It compiles a browser-first engineering brief, includes a selectable capability registry, and can hand the resulting prompt to the existing game-generation flow.
- `apps/qengine-prompt-studio/` is a separate legacy static PWA. Keep it intact until parity, path references, service-worker scope, and release gates are reviewed. Do not treat its static prompt builder as the active React Prompt Studio.
- Native Android/desktop and Godot native builds are outside the current scope. Godot Web remains an optional existing web capability only when explicitly justified.
- Hosting, deployment migration, and production server/provider configuration are owner-managed separately; this workflow does not provision or change hosting.

## What the Prompt Studio does — and does not do

The React Prompt Studio deterministically compiles the form state and selected repository capability modules into a text engineering brief. The "Generate Playable Game" action passes that brief to the existing `/api/games/generate-stream` flow. It does not itself inspect arbitrary GitHub URLs, execute shell commands, run builds, or deploy code.

A repository URL is contextual metadata, not proof of repository access. Actual repository inspection requires an authorized coding agent or developer with access to the target repository and its current branch/commit. Never claim that the browser scanned a repository when it did not.

The generated prompt and any pasted repository context are sent with the generation request to the configured QEngine server/provider. Do not paste credentials, access tokens, private keys, signing material, or other secrets into either field. Provider credentials must remain server-side.

## Repository capability registry

The Prompt Studio uses `src/data/promptCapabilities.ts` as a source-grounded catalogue of existing QEngine capabilities. Each entry has:
- A stable capability ID and human-readable name.
- A status: `implemented`, `conditional`, `opt-in`, or `optional`.
- Repository evidence paths that must be rechecked against the target branch/commit.
- A concise description and activation/boundary notes.
- A deterministic default-selection value.

Current modules include:
- Browser game generation and refinement through `/api/games/generate-stream` and `/api/games/refine`.
- HTML5 artifact static preflight through `server/gameArtifact.ts`.
- Gemini/OpenAI provider routing through `server/aiProvider.ts` and `server/geminiClient.ts`.
- Browser-local generated game drafts.
- Root React PWA install/offline shell.
- Optional Firebase cloud game library.
- Mungil concept planning adapter, disabled by default and limited to eligible explicit browser 2D prompts when `QENGINE_MUNGIL_PLANNING_ENABLED=true`.
- Optional Godot Web source exploration/project packaging; no native target activation.

Selection means "include this existing capability in the requested workflow/brief", not "turn on a disabled server feature". Conditional and opt-in capabilities must still satisfy their configuration, permission, and eligibility requirements. The UI must never expose provider secrets or imply that credentials, deployment, or remote services are available merely because source code exists.

When the repository changes, update the registry only after verifying the implementation, entry point, activation conditions, tests, and compatibility. Keep the registry modular; do not duplicate server behavior in the browser.

## Required execution algorithm for an authorized repository agent

1. **Orient** — inspect repository root, active branch, working-tree status, contribution instructions, `AGENTS.md`, README, and recent relevant changes. Preserve uncommitted user work.
2. **Discover** — locate application entry points, source modules, manifests and lockfiles, runtime/toolchain versions, build configuration, CI, environment configuration, tests, and documentation.
3. **Inventory capabilities** — record each relevant feature, module, API, UI component, integration, command, and workflow with source path, evidence, status (`active`, `partial`, `disabled`, `deprecated`, `unknown`), dependencies, activation requirements, and verification method.
4. **Understand architecture** — trace data/control flow, module boundaries, interfaces/contracts, state and persistence, events, dependency graph, error handling, security boundaries, extension points, and conventions.
5. **Assess compatibility** — create a support matrix for target browsers, devices, OS/runtime versions, framework APIs, dependencies, build tools, permissions, and runtime environments. Prefer feature detection and graceful fallbacks.
6. **Map requirements** — map each request to existing capabilities. Prefer reuse, configuration, and composition before adding new code. Clearly label facts, assumptions, gaps, and risks.
7. **Plan and implement** — define measurable acceptance criteria and a small reversible plan. Minimize changed files, preserve public contracts and existing behavior, avoid unnecessary dependencies, and explain any breaking change.
8. **Verify** — run repository-provided lint, formatting, type checks, unit/integration/E2E tests, builds, accessibility, security, and performance checks that apply. Record exact commands, environment, and real results. Never invent a passing result.
9. **Review** — inspect the final diff for regressions, secret exposure, dependency/license issues, accessibility, responsive behavior, failure/offline states, data migration, and compatibility.
10. **Handoff** — record work performed, decisions, files, commits/PRs, test evidence, blockers, and next steps in `docs/DEVELOPMENT_LOG.md`.

## Capability activation and compatibility contract

- Use a capability only after confirming it exists and identifying its supported entry point (API, CLI, command, configuration, workflow, or UI).
- Distinguish source code present from a feature that is configured, enabled, permissioned, deployed, and verified. These are separate states.
- For disabled capabilities, list prerequisites, required permissions, activation steps, risks, rollback, and verification.
- Do not reimplement an existing feature in parallel unless the current implementation is unsuitable and the trade-off is documented.
- If repository access or evidence is missing, report the limitation and request the minimum required artifact. Never infer implementation details from a filename alone.
- Preserve supported runtime and dependency constraints; use lockfiles and reproducible install commands.
- Define browser/device support explicitly and test representative minimum and current versions.
- Use progressive enhancement, semantic HTML, keyboard support, visible focus, sufficient contrast, reduced-motion preferences, responsive reflow, and accessible status/error messages.
- Handle unavailable storage, permissions, network, APIs, and hardware with useful fallbacks.
- Treat security, privacy, license compliance, data migration, and backwards compatibility as first-class acceptance criteria.
- Measure performance and accessibility rather than claiming quality from source inspection alone.

## Definition of done

A repository task is complete only when the requested behavior is implemented, relevant tests/builds have actually run, results and limitations are reported, no known critical regression remains, documentation and the development log are updated, and the change is integrated through the repository's normal review workflow.


## Prompt brief completeness controls

The React Prompt Studio exposes all material product-brief fields that its deterministic compiler consumes. In addition to project name, goal, stack, features, devices, visual direction and quality/capability selections, users can edit product type, target audience, minimum OS/browser, device/resource tier, constraints/priorities and deliverable depth. A root-app Playwright regression must verify these values appear in the actual request payload handed to `/api/games/generate-stream`.

This is brief compilation and request handoff, not repository scanning or an independent code execution agent. Repository inspection, implementation, testing and deployment still require an authorized agent/CI environment.
