# QEngine Game Development Orchestration — Architecture and Delivery Roadmap

## 1. Product goal

Turn QEngine Prompt Studio into a **Godot Game Development Architect and Orchestrator**. It should translate a game idea into an evidence-based plan, create or update a Godot project through an authorized execution agent, build and test it, export an Android artifact, and guide release readiness.

The deliverable is not merely a long prompt. It is a traceable project workflow with structured requirements, engine capability mapping, implementation tasks, quality gates, artifacts, and durable handoff.

## 2. Architecture: separate control plane from execution plane

The current `apps/qengine-prompt-studio/` is a static, local-first PWA. It cannot safely compile native code, run Godot, access private repositories, invoke arbitrary shell commands, or hold signing secrets. Preserve it as the **control plane**.

The future execution plane must be supplied by an explicitly connected environment:

- **Local QEngine Agent (preferred first integration):** a developer-controlled CLI/desktop agent with access to the repository, Godot binary, SDKs, filesystem and test devices.
- **Self-hosted CI runner (repeatable automation):** a pinned Linux runner/container for engine builds, project validation, exports and artifact packaging.
- **Remote job service (later):** authenticated API and isolated ephemeral workers for queued jobs, logs, cancellation and artifact retrieval.

Do not pretend the PWA itself is the runner. A static web app may prepare structured job manifests and prompts, but actual execution requires an authorized agent/runner. Never execute untrusted generated scripts in the browser or on a shared privileged runner.

### Logical components

| Component | Responsibility |
|---|---|
| Prompt Studio UI | Project brief, wizard, architecture review, plan, run history, logs/artifacts |
| Game Project Spec | Versioned, validated, engine-neutral requirements and constraints |
| Godot Capability Registry | Evidence-backed inventory of engine source, modules, platforms, templates, toolchains and supported workflows |
| Project Architect | Converts brief into game design, mechanics, scenes, resources, UI, data model and milestones |
| Task Planner | Produces dependency-aware, small, reversible implementation tasks |
| Prompt/Agent Adapter | Generates context-specific instructions for connected coding agents; no vendor lock-in |
| Execution Adapter | Invokes a local agent or CI runner using a documented contract |
| Godot Toolchain Manager | Detects/pins editor, headless runtime, export templates, SCons and Android dependencies |
| Verification Pipeline | Import, static checks, headless run, unit/integration tests, export and device smoke tests |
| Artifact & Evidence Store | Build outputs, logs, hashes, test reports, manifests and provenance |
| Handoff Journal | Durable project decisions, progress, blockers and next actions |

## 3. Required data contracts

Implement versioned JSON schemas before wiring a runner. Suggested initial contracts:

- `GameProjectSpec`: project identity, genre, audience, core loop, platform, orientation, input, visual/audio direction, accessibility, monetization/privacy constraints, performance budget, localization, scope and acceptance criteria.
- `EngineProfile`: Godot version/commit, source state, build targets, renderer, modules, platform support, toolchain constraints, export-template identity, license/notice state.
- `CapabilityRecord`: stable ID, capability, source evidence paths, state, dependencies, activation command/config, permissions, verification procedure, known limitations.
- `TaskPlan`: task ID, goal, dependencies, files/scenes expected, acceptance criteria, risk, rollback and required tests.
- `BuildJob`: project ref, engine profile, target, build type, ABI, reproducible toolchain image, resource limits, timeout and artifact policy.
- `VerificationReport`: command, environment, start/end, exit code, result, log reference, artifact hashes and known gaps.
- `ArtifactManifest`: APK/AAB, package ID, version, ABI, signing state (never secret), engine commit, template hash, source commit and test evidence.

Every contract must have a schema version and migration policy. Keep user intent separate from inferred defaults; label each value as user-provided, repository-derived, or proposed assumption.

## 4. End-to-end workflow (required state machine)

1. **Intake:** gather game idea, target Android device range, 2D/3D, portrait/landscape, genre, audience, controls, offline/network, multiplayer, monetization and content boundaries. Ask only blocking questions.
2. **Repository orientation:** inspect active branch/worktree, project instructions, existing game projects, templates, dependencies, licenses and current changes. Preserve user work.
3. **Engine readiness audit:** inspect `engine/godot/version.py`, source commit, SCons configuration, Android platform files, Gradle wrapper/config, export templates and toolchain. Emit READY / PARTIAL / BLOCKED with evidence.
4. **Capability discovery:** inventory relevant Godot classes, modules, rendering backends, input, audio, physics, navigation, UI, animation, localization, networking, platform/export and editor automation. Link every selected capability to source/docs/API evidence and a test.
5. **Game architecture:** define core gameplay loop, scenes/nodes, autoloads, resources, scripts, signals, state transitions, save format, asset pipeline, input abstraction, UI flow and performance budgets. Prefer built-in engine facilities before custom frameworks.
6. **Scope and milestone planning:** split into vertical slices: boot/menu, playable core loop, content, persistence, UX/accessibility, optimization, Android export and release. Every slice must produce a runnable project state.
7. **Project scaffold:** create a dedicated project directory (recommended `projects/games/<slug>/`) with `project.godot`, scenes, scripts, assets, resources, tests, export presets template, README and license/asset manifest. Never place game-specific code inside the upstream engine source tree.
8. **Incremental implementation:** execute one dependency-ready task at a time; use typed GDScript or C# only after confirming the project/runtime profile; keep scenes/resources serialized consistently; avoid speculative APIs. Review each diff.
9. **Editor/import validation:** run the matching Godot editor in headless mode to import resources and surface parse/import errors. Ensure the project opens in the pinned editor version.
10. **Automated verification:** run GDScript/static checks where available, unit tests (e.g. GUT only if intentionally added/licensed), headless gameplay smoke tests, scene/resource validation and regression tests. Record command and exit status.
11. **Desktop development smoke test:** run a playable debug build on a supported desktop/CI display setup to catch startup, input and rendering issues before mobile export.
12. **Android export readiness:** verify SDK/NDK/JDK/build-tools, Android export template matching the exact engine build, package identifier, version, orientation, permissions, min SDK, ABI, renderer, icons/splash, network policy, app lifecycle and export preset.
13. **Debug APK:** export, install with `adb` on emulator/device, launch, inspect logcat, test touch, pause/resume, rotation policy, audio focus, back navigation, network loss and low-memory recovery.
14. **Performance/device matrix:** profile representative low/mid/high Android devices. Measure frame pacing, memory, startup, loading, battery/thermal behavior and package size. Define acceptance budgets before optimizing.
15. **Release candidate:** build signed release AAB/APK using external secret manager or developer-owned local signing. Signing passwords/keystores never enter prompt text, logs, browser storage, Git or artifacts.
16. **Final QA and handoff:** verify gameplay acceptance criteria, licenses/asset provenance, privacy/permissions, crash-free smoke test, versioning, reproducible build metadata, known limitations, install instructions and source handoff.
17. **Release:** publish artifacts only after explicit release approval; upload to the intended distribution channel via a separate authorized workflow.
18. **Maintain:** preserve test suite, engine pin, dependency inventory, changelog, crash/feedback loop and upgrade policy.

## 5. Godot engine and Android toolchain plan

### 5.1 Source versus ready-to-run binaries

The repository contains a Godot source snapshot, not a verified editor binary or Android export templates. QEngine must support two routes:

- **Fast-start route:** use an official, checksum-verified Godot editor binary and matching export templates for the approved version. This minimizes setup time for game creation.
- **Source-build route:** build the pinned repository source with SCons when a custom engine build or reproducible source-derived binary is required. Produce and test editor/runtime and Android templates from the same source commit.

The embedded QEngine source identifies itself as Godot 4.8.0-rc, but upstream Godot 4.8 stable was released on 2026-12-10. The official `4.8-stable` tag resolves to `6b1d9928daae3867beddb1110a99468b4b09cf34`; its `version.py` reports `status = stable`. The official `godot-4.8-stable.tar.xz` source asset publishes SHA-256 `c2686fa37cee39830d25424722d9d17a2c942e062efab5792cc0faeae43303d4`. Therefore, synchronize the embedded RC snapshot to this pinned stable source on a dedicated reviewed branch before production engine builds. Verify the checksum, source provenance, third-party files, licenses and local patch diff. Then build editor and Android templates from the same stable commit. Never mix editor and template versions.

### 5.2 Host build profiles

Create versioned profiles, initially:
- `godot-editor-linux`: editor build for CI/local Linux development.
- `godot-headless-linux`: headless import/test execution (may use editor binary with `--headless`).
- `godot-android-arm64-debug`: Android debug template/library and APK path.
- `godot-android-arm64-release`: release template and AAB/APK path.
- Additional ABIs only when device/support policy requires them.

Use the SCons options exposed by this exact source revision. Validate the source's help output and platform detector before hardcoding flags. The Android detector currently declares NDK `29.0.14206865`, minimum API 24, supports arm32/arm64/x86_32/x86_64, and defaults to arm64/debug template. Treat those as snapshot facts; confirm Gradle and official Android requirements before locking the profile.

### 5.3 Android export prerequisites

The runner readiness check must verify:
- Android SDK command-line tools and platform-tools.
- SDK platform and build-tools versions compatible with the embedded Gradle configuration.
- Exact NDK revision required by the source.
- JDK version compatible with Gradle wrapper and Android Gradle Plugin.
- Matching Godot Android export templates for the exact engine build.
- ADB/emulator availability for automated install/launch tests.
- Disk/RAM/CPU capacity and job timeout.
- Export preset configuration and all requested permissions.
- Release signing material sourced at runtime from a secure secret store.

Do not commit `export_presets.cfg` if it contains secrets. Keep a safe template with placeholders and generate private signing configuration at job runtime.

## 6. Mobile-first game quality profile

Every project must define its own target matrix. Baseline recommendations (not universal promises):

- Rendering: select Mobile renderer for broad mobile compatibility unless project features require Compatibility or Forward+; validate actual device GPU support.
- 2D projects: favor 2D pipeline, atlases, texture compression, sensible canvas scaling and touch-first UI.
- 3D projects: define polygon, material, shadow, light, draw-call and texture budgets; use LOD/culling and baked lighting where appropriate.
- Input: use Godot input actions; support touch controls, multi-touch, safe areas, pointer/keyboard for development, and remappable controls where relevant.
- Layout: anchors/containers, aspect-ratio handling, notches/cutouts, multiple densities and portrait/landscape rules.
- Lifecycle: pause/resume, focus loss, audio focus, suspend/resume, process death and save recovery.
- Performance: target frame rate and memory/package budgets by minimum device tier; profile on hardware.
- Offline: define which features work without network and robust retry/queue behavior.
- Accessibility: scalable text, contrast, color-independent cues, captions/subtitles and control alternatives where applicable.
- Privacy/security: minimum Android permissions, transparent data collection, secure network transport and no embedded secrets.
- Assets: record source, license, author, modification and redistribution permission for every third-party asset.

## 7. Security and isolation

Generated code and game assets are untrusted inputs. Execution runner requirements:

- Ephemeral isolated job per project/task; non-root user, no privileged Docker socket, restricted filesystem and process capabilities.
- No network by default during build/test; allowlist package/dependency mirrors only when needed.
- Resource limits for CPU, RAM, disk, process count and wall-clock time.
- Explicit workspace mounts; never mount home directories or host credentials.
- Secrets injected only into the final signing step, masked, short-lived and never echoed.
- Artifact scanning, checksum, provenance and retention policy.
- Approval before destructive Git operations, publishing, purchases or production deployment.
- Audit logs redact tokens, signing data, personal data and private repository contents.

## 8. Prompt Studio experience to build

The UI should evolve from a single generic form into a guided workspace with these areas:

1. **New Game Brief:** concept, genre, audience, 2D/3D, target devices and core loop.
2. **Engine Readiness:** engine version, source/binary status, Android toolchain status, templates and blockers.
3. **Architecture Blueprint:** scene graph, gameplay systems, input, UI, data/save, assets and performance budgets.
4. **Capability Map:** recommended engine features with source evidence, dependencies and verification.
5. **Milestones & Tasks:** dependency-aware task board and acceptance criteria.
6. **Agent Instructions:** staged prompts for architect, implementer, debugger, optimizer and QA; include repository evidence.
7. **Run Console:** execution state, logs, cancellation and structured errors (requires runner integration).
8. **Builds & Devices:** APK/AAB metadata, install steps, device test matrix and reports.
9. **Project Journal:** decisions, diffs, commits, test evidence, artifacts and next actions.

Retain the existing static PWA as a usable offline planning client. Introduce backend/runner integration behind adapters, not by coupling the UI directly to a specific provider.

## 9. Implementation phases and exit gates

| Phase | Deliverable | Exit gate |
|---|---|---|
| 0. Audit & baseline | Engine profile, legal/provenance review, source pin, current PR/CI status | Facts and unknowns recorded; no unsupported readiness claims |
| 1. Contracts & registry | JSON schemas, capability registry, engine readiness report | Schema tests pass; evidence required for each capability |
| 2. Game architect | Brief wizard, game spec, scene/system blueprint, task DAG | Same input yields deterministic structured plan |
| 3. Prompt compiler | Role/task prompts, context packing, repository constraints | Prompts reference real capability records and acceptance tests |
| 4. Project templates | Minimal 2D and 3D Godot starter projects | Each opens/imports with pinned engine and has smoke scene |
| 5. Local agent adapter | Documented CLI protocol, workspace selection, dry-run and logs | Can safely create/update a project in a user-approved workspace |
| 6. Toolchain manager | Environment doctor, pinned editor/headless binary, export templates | Reproducible readiness report; exact versions/hashes |
| 7. CI build runner | Isolated engine/project validation and artifact workflow | Build/test artifacts and logs are reproducible |
| 8. Android pipeline | Debug APK export/install/test; release export later | Physical Android device smoke suite passes |
| 9. Optimization & QA | Profiling budgets, regression, accessibility and security checks | Defined target device matrix passes |
| 10. Release workflow | Signed release package, provenance and release checklist | Explicit approval and no secret leakage |
| 11. Operations | History, engine upgrades, templates, telemetry/privacy controls | Handoff survives sessions; rollback and recovery documented |

Do not skip gates to make the interface appear complete. Mark unavailable runner-dependent UI as planned/disabled until the integration is real.

## 10. Deterministic orchestration rules

- Convert natural language into validated structured requirements before generating implementation prompts.
- Use explicit schema and prompt versions.
- Stable task IDs derive from project ID + milestone + normalized task key; do not use timestamps as identity.
- Keep capability selection deterministic from the same engine profile and requirement set.
- Each task includes input evidence, expected output paths, acceptance criteria, tests, rollback and dependency IDs.
- Use idempotent operations where possible; detect existing files and user modifications before overwriting.
- Separate planning, code execution, build, export and release permissions.
- Stop and report blockers when toolchain, license, API or platform capability is unknown.
- Never mark a task done based solely on generated text; require test/build/device evidence.
- Save compact project state and append-only work journal after each milestone.
- Support resume from last verified checkpoint without replaying completed work.

## 11. Testing strategy and definition of done

### Prompt Studio
- Unit tests for schema validation, capability selection, task DAG, prompt compilation and migrations.
- Playwright desktop/mobile E2E for wizard, save/resume, plan editing, copy/export and failure states.
- Accessibility and responsive checks; offline behavior remains available for planning.
- Security tests for untrusted context, URL handling, prompt injection boundaries and secret redaction.

### Godot projects and engine
- Engine build smoke test for pinned toolchain.
- Project import/open in exact editor version.
- Headless scene launch and deterministic smoke test.
- GDScript parse/static checks and project-specific tests.
- Android export with matching templates.
- APK install/launch, touch input, pause/resume, audio, network and crash checks on emulator and at least one physical device from the minimum target tier.
- Performance/memory/startup/package-size reports against agreed budgets.

### Game release definition of done
A game is only called ready-to-play when:
- All agreed core-loop acceptance criteria pass.
- Project opens in the pinned Godot editor without import/parse errors.
- Debug/release export matches the intended engine/template version.
- APK installs and launches on the declared Android device matrix.
- Touch, lifecycle, save/load and offline/network behaviors are tested as applicable.
- Performance and memory budgets pass on minimum supported hardware.
- Assets, plugins and engine notices have clear redistribution rights.
- Release signing is performed securely and artifact hashes/provenance are recorded.
- Known limitations, installation steps, source, test reports and recovery instructions are handed off.

## 12. Immediate next actions

1. Merge the already-validated repository-aware Prompt Studio foundation (PR #2) and start this work on a clean feature branch.
2. Keep PR #2 CI results as evidence; separately run Godot source/toolchain checks before claiming engine readiness.
3. Inspect the embedded Android Gradle configuration, build scripts, source provenance and license notices in detail.
4. Decide whether Godot 4.8.0-rc is only an experiment baseline or should be replaced with a pinned stable version.
5. Add schema + engine profile + capability registry data files and tests.
6. Build the first minimal 2D mobile sample project using a verified matching editor/template.
7. Add a local execution adapter contract before any remote runner or automatic code execution.
8. Build the Android debug pipeline and prove install/launch on a real device.
9. Only then implement release signing and release automation.

## 13. Non-goals and guardrails

- Do not compile Godot inside the user's mobile browser.
- Do not embed Godot source compilation in GitHub Pages deployment.
- Do not treat the website's prompt output as actual code execution.
- Do not modify upstream engine source for ordinary game features.
- Do not add an unverified game framework or unlicensed asset/plugin pack.
- Do not promise iOS, Play Store publication, multiplayer backend, cloud saves or physical-device testing until the corresponding integrations exist and pass.
