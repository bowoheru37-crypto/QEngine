# QEngine

QEngine is a mobile-first engineering workspace evolving into a **Godot Game Development Architect & Orchestrator**. The active web client is **QEngine Prompt Studio**, a static Progressive Web App (PWA) for planning, repository-aware prompt generation, and project handoff.

## Active web application

- Source: [apps/qengine-prompt-studio](apps/qengine-prompt-studio/)
- Local preview:
  ```bash
  cd apps/qengine-prompt-studio
  python3 -m http.server 8080
  ```
  Then open http://localhost:8080.
- The current PWA is static and local-first; prompt generation does not require a QEngine server or API key.
- The PWA is the planning/control plane. Native Godot builds and Android exports require an authorized local agent or isolated build runner; they do not run inside GitHub Pages or the mobile browser.

## Product direction

- Evidence-first repository-aware engineering prompts and capability inventory.
- Conditional Godot Game Architect workflow with project architecture, scene/system planning, engine readiness, Android export and device-validation gates.
- Godot game architecture, project scaffolding, dependency-aware task planning, implementation and QA workflows.
- Android-first delivery pipeline: Godot project validation, export-template/toolchain readiness, debug APK install/smoke tests, device performance checks, and secure release packaging.
- Durable project journal, build evidence, artifact provenance and cross-session handoff.

## Architecture and development documentation

Read these documents before changing the engine or orchestration architecture:

- [Development log and session handoff](docs/DEVELOPMENT_LOG.md).
- [Repository-aware prompt workflow](docs/REPOSITORY_AWARE_PROMPT_WORKFLOW.md).
- [Godot engine capability profile and verified source facts](docs/GODOT_ENGINE_CAPABILITY_PROFILE.md).
- [Godot game development orchestration architecture and phased roadmap](docs/GODOT_GAME_DEVELOPMENT_ORCHESTRATION.md).

## Repository structure

- `apps/qengine-prompt-studio/` — active static web/PWA control plane.
- `engine/godot/` — embedded Godot Engine source snapshot and build scripts; not a prebuilt editor/runtime or ready-to-use Android export template.
- `projects/games/<slug>/` — recommended location for generated Godot game projects (create when project scaffolding is implemented).
- `docs/` — architecture, capability evidence, development history and handoff.
- `.github/workflows/` — CI validation, browser tests, source import and web deployment.

## Engine readiness note

The embedded source still identifies as Godot **4.8.0-rc**, while upstream Godot 4.8 stable was released on 2026-12-10. The recommended next action is a reviewed sync to the official `4.8-stable` source commit `6b1d9928daae3867beddb1110a99468b4b09cf34`; the official source archive checksum and procedure are recorded in `docs/GODOT_ENGINE_CAPABILITY_PROFILE.md`. The current Android profile specifies NDK `29.0.14206865`, minimum API 24, compile/target SDK 36, build-tools 36.1.0 and Java 17. No claim is made that the engine editor, export templates, Android SDK/NDK/JDK, APK export, or physical-device tests are already ready.

## Current PWA features

- Live engineering prompt generation for mobile, tablet, foldable, PWA and Godot targets.
- Optional repository URL/context and evidence-first inspection workflow.
- Editable project brief, platform and quality selections.
- Local draft persistence, copy and TXT export.
- Light/dark theme, responsive layout and offline app shell.

Form contents are handled in the browser and are not transmitted to a QEngine server by the current static PWA. Do not paste secrets, signing keys, tokens or credentials into prompt context.

## Validation

Browser E2E and static validation workflows run through GitHub Actions. The workflow also runs Lighthouse and uploads its report. Read the development log and current PR checks for exact, revision-specific results. A successful web test does not imply Godot engine or Android export readiness.

## Licensing and provenance

See [LICENSE](LICENSE), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [SOURCE_ARCHIVES.md](SOURCE_ARCHIVES.md). Do not redistribute imported plugins/assets whose license or provenance is unconfirmed. Preserve Godot MIT and applicable third-party notices when distributing engine binaries.
