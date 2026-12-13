# MungilEngine Integration Contract

**Status:** architecture decision and safe integration boundary; runtime integration is not yet enabled.
**Target:** QEngine root React/Express web application.
**Upstream:** https://github.com/bowoheru37-crypto/MungilEngine (main).
**Scope:** browser/web only. Native Android, desktop, APK/AAB and native engine builds remain out of scope.

## Non-negotiable product constraint: preserve QEngine UI

QEngine remains the only product surface. Its current visual design, navigation, component hierarchy, spacing, colors, responsive behavior and existing workflows are the baseline and must remain visually unchanged by this integration.

The MungilEngine Studio UI, navigation, tabs, panels, inspectors, dashboards, toolbars, settings pages and other authoring surfaces must not be copied into QEngine. Do not add a Mungil tab, engine selector, new sidebar, dashboard, status panel or permanent workflow step.

Integration is headless and capability-driven:
- Invoke an engine capability only from an existing QEngine workflow when that capability is needed for the user's requested output.
- Keep engine selection, adapter negotiation, validation, resource budgeting and fallback decisions in the server/orchestration layer.
- Reuse existing QEngine prompt input, progress/loading, preview/workspace, refinement and export surfaces.
- Reuse the existing progress lifecycle; do not add new progress UI solely to expose internal engine stages.
- Show a new user-visible control or diagnostic only when a task cannot be completed safely or meaningfully without it. Prefer contextual, temporary feedback over persistent UI.
- If Mungil is unavailable or a capability is unsupported, preserve the current QEngine path and report a truthful, actionable failure through the existing feedback surface.

## Repository findings

QEngine is a React/TypeScript/Vite PWA with an Express API. Its existing user flow already has prompt submission, streamed progress, playable HTML preview, refinement, local drafts, Arcade and optional Godot Web export.

MungilEngine is a separate React/TypeScript/Vite web studio and runtime, with Android/Kotlin, portable C99 and WebAssembly boundaries. Its repository describes canonical owners for project contracts, scene graph, deterministic simulation, assets, rendering, audio, input, AI permissions and import/export. It also contains a game-production compiler, adaptive planning, provider-neutral generation contracts and a playable runtime.

These overlapping product surfaces and domain owners make wholesale repository merging unsafe. Mungil's UI is explicitly excluded; only individually verified, non-duplicative engine capabilities may be adopted behind QEngine's existing workflows.

## Integration strategy

1. **Keep QEngine as shell and workflow owner.** Do not replace `src/App.tsx`, `PromptStudioView`, current navigation, theme, CSS or existing preview/workspace flow merely to integrate Mungil.
2. **Use a narrow server-side adapter boundary.** A future adapter must expose only versioned, validated capabilities needed by QEngine. It must not expose Mungil UI routes or create a second browser application shell.
3. **Map before porting.** Compare each candidate Mungil subsystem against QEngine's existing generation, runtime, validation, storage and export owners. Reuse one canonical owner per domain; do not create parallel prompt compilers, schedulers, scene graphs, asset registries or simulation loops.
4. **Adopt only web-compatible capabilities.** First candidates for evaluation are deterministic game-spec/planning, bounded gameplay/runtime capabilities, and asset validation that directly improve QEngine's existing browser-game workflow. Android/Kotlin, portable-core and WASM adoption is deferred until a concrete web requirement and compatibility evidence exist.
5. **Preserve explicit constraints.** User prompt, target platform, device budget, exclusions and accepted output format remain authoritative. Capability routing must not silently change the requested target or add unnecessary generation tasks.
6. **Keep fallback deterministic.** Existing QEngine generation remains available if the Mungil adapter is disabled, unavailable, incompatible or rejects a request.
7. **Validate artifacts, not declarations.** Check actual returned bytes, signatures, sizes, schema, provenance, safe paths and browser-playability before accepting generated output. Never treat a provider status or artifact URL as proof of a valid playable result.

## Adoption and release gates

- **Rights gate:** no Mungil source, assets, binaries or bundled files may be copied, vendored, redistributed or published until the upstream license/permission is confirmed. The inspected repository did not expose a LICENSE, LICENSE.md or COPYING file. Obtain explicit rights/permission or a suitable license before source adoption.
- **Maturity gate:** Mungil's live status document labels release disposition HOLD and records material incomplete capabilities and production/security gaps. Do not treat its deployment, UI, roadmap or declared features as production certification.
- **Canonical-owner gate:** inspect source and tests on both current main branches before choosing a subsystem. Prefer a small, isolated adapter over a bulk merge or wholesale branch merge.
- **Contract gate:** define versioned request/response schemas, limits, cancellation, timeout, error normalization, resource budgets and compatibility behavior before connecting runtime calls.
- **Security gate:** validate all untrusted input and output server-side; preserve QEngine's existing auth, rate limits, origin controls, provider-secret boundaries and safe HTML/iframe handling. No client-side secrets or arbitrary native/script execution.
- **Quality gate:** add focused unit, integration and regression tests; run QEngine build, lint and browser E2E on the exact PR head. Verify the existing UI screenshots/flows remain unchanged at mobile and desktop viewports.
- **Release gate:** do not claim live integration or production readiness until the selected capability is actually wired, tested, deployed in an authorized environment and observed.

## Acceptance criteria

- No new permanent UI elements, navigation entries, tabs, panels or settings are introduced by the integration.
- Existing QEngine visual identity and primary user flows remain unchanged.
- Mungil capabilities are called only when required by the current task.
- One canonical owner exists for every adopted domain.
- Existing QEngine behavior remains functional when Mungil integration is disabled.
- Unsupported or failed engine operations do not corrupt the current project or discard valid partial results.
- Tests prove request bounds, validation, fallback, cancellation/error handling and playable output acceptance.
- Documentation distinguishes implemented, tested, deployed and production-verified behavior.

## Current disposition

This change records the UI-preservation rule and integration contract only. It does not yet vendor Mungil code, connect to the Mungil deployment, alter QEngine UI, or claim runtime integration. Source adoption is blocked pending rights confirmation and a focused subsystem comparison against current QEngine main.
