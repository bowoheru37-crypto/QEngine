# QEngine Web Game Prompt Studio — Product Architecture and Delivery Roadmap

> **Active scope (2026-12-13): WEB PROJECT ONLY.** Build the QEngine website and a professional prompt generator for browser-playable games. Native Godot builds, Android APK/AAB, iOS, mobile SDK setup, and engine compilation are explicitly deferred. Do not spend implementation effort on those areas until the web-game product is complete and the owner reopens that scope.

## 1. Product vision

QEngine becomes a **Web Game Architect & Development Prompt Studio**: a browser-based planning and prompt-generation workspace that turns a game idea into an evidence-based, implementation-ready development plan for coding agents.

The generated workflow must guide an AI coding agent through the complete lifecycle of a browser game:
1. Understand the game brief and target audience.
2. Select a suitable web technology and rendering approach.
3. Design the gameplay loop, systems, scenes/states, UI, controls, assets and architecture.
4. Inspect and reuse an existing repository when one is supplied.
5. Plan implementation as small, dependency-aware milestones.
6. Implement playable vertical slices.
7. Run tests, debug, optimize and review.
8. Produce a browser-playable build and deployment instructions.
9. Document decisions, limitations and handoff so another session can continue.

**Important boundary:** Prompt Studio currently generates instructions in the browser. It does not itself inspect arbitrary remote repositories, run shell commands, write project files, launch browsers, or deploy a game. Those actions require an explicitly connected coding agent or execution service. The UI and prompts must state this honestly.

## 2. Product scope and non-goals

### In scope now
- Existing static web/PWA project in `apps/qengine-prompt-studio/`.
- Browser game prompt generation (2D and 3D web games).
- Web-first game design, architecture and implementation workflows.
- Repository-aware analysis instructions and capability evidence requirements.
- Technology selection for browser delivery.
- Responsive game UI and touch/keyboard/pointer controls.
- Browser compatibility, accessibility, performance, offline/PWA when appropriate.
- Test strategy, debugging, deployment and durable project handoff.
- Prompt templates, validation, tests, documentation and CI for Prompt Studio itself.

### Explicitly deferred
- Building or patching `engine/godot/`.
- Godot editor/native binary compilation.
- Android SDK/NDK/JDK setup and APK/AAB export.
- iOS builds, signing and store submission.
- Native mobile apps and native device deployment.
- Remote job orchestration, hosted build infrastructure and automatic execution unless separately approved.

The presence of `engine/godot/` in the repository is not a reason to route the current product into native engine work. It remains preserved source and a possible future adapter. The current generator may mention Godot Web export only as an optional future path when technically justified; the default workflow should prefer web-native technologies.

## 3. Browser-game technology strategy

The generator should recommend technologies from requirements, not force a single stack. It must explain trade-offs and avoid unnecessary dependencies.

| Project shape | Candidate approach | Selection guidance |
|---|---|---|
| Small 2D arcade, puzzle, casual | Canvas 2D + TypeScript or JavaScript | Lightweight, direct control, simple deployment |
| Feature-rich 2D game | Phaser + TypeScript | Scenes, input, assets, cameras, physics and ecosystem |
| 3D game | Three.js or Babylon.js | Choose by rendering, scene, tooling and ecosystem needs |
| DOM-heavy interactive game | HTML/CSS + TypeScript | Strong UI semantics and accessible interfaces |
| Complex custom rendering | WebGL/WebGPU with a suitable framework | Only when requirements justify complexity and browser support is validated |
| Existing Godot project targeting browser | Godot Web export (deferred/optional) | Only if a matching engine/export setup exists; do not assume native/mobile export |

The prompt compiler must output a rationale, compatibility risks, package/runtime requirements, alternatives considered and the smallest suitable stack. Do not select WebGPU, WASM, multiplayer services or a physics library merely because they sound advanced.

## 4. Prompt Studio information architecture

Evolve the current single-form interface gradually into a focused workflow. Preserve the working PWA and avoid a premature full rewrite.

1. **Game Brief**
   - Name, elevator pitch, genre, audience, player count, session length and core fantasy.
   - 2D/3D, camera, perspective, art direction and audio direction.
   - Target browser/device classes and portrait/landscape/adaptive layout.
   - Controls: keyboard, mouse, pointer, touch, gamepad (only if needed).
   - Offline, persistence, networking, multiplayer and monetization constraints.
2. **Game Design**
   - Core loop, rules, win/lose conditions, progression, difficulty, feedback and replayability.
   - Player actions, entities, levels, game states, economy and balancing assumptions.
3. **Technology & Architecture**
   - Recommended stack and rationale.
   - Rendering, physics, audio, input, asset pipeline, state management and persistence.
   - Module boundaries, data flow, save format and extension points.
4. **Repository Intelligence**
   - Optional repository URL and user-supplied context.
   - Instructions for an authorized coding agent to inspect files, manifests, scripts, tests and existing features.
   - Evidence-backed capability inventory; no unsupported claims.
5. **Milestones**
   - Dependency-aware vertical slices with acceptance criteria, files/modules, risks and tests.
6. **Prompt Output**
   - Role-specific prompts: architect, gameplay engineer, UI engineer, asset/integration engineer, debugger, optimizer, QA and release reviewer.
   - One master prompt plus staged task prompts; allow concise/deep output.
7. **Validation & Release**
   - Browser/device matrix, test plan, performance/accessibility budgets, deployment checklist and handoff.
8. **Project Journal**
   - Locally persisted brief, generated plan, selected assumptions and versioned handoff text. Do not claim remote project state is synchronized unless a real integration exists.

## 5. Professional game-development workflow encoded in every generated plan

### Phase A — Discovery and requirements
- Restate the game concept and identify its primary player experience.
- Separate user requirements, repository facts, recommendations and assumptions.
- Identify blocking unknowns only; do not ask a long questionnaire when safe defaults suffice.
- Define measurable acceptance criteria for the first playable version and full scope.

### Phase B — Repository and environment audit
When a repository is supplied, instruct the coding agent to:
- Check branch, uncommitted changes, project instructions and existing work before editing.
- Read README, package manifest, lockfile, build scripts, source tree and test setup.
- Identify framework, runtime, browser targets, asset pipeline, deployment and CI.
- Map existing gameplay systems, UI components, libraries, APIs and reusable assets to evidence paths.
- Record capability status as present, partial, inactive, deprecated, missing or unknown.
- Never infer a feature from a filename alone; trace the implementation and tests.
- Reuse existing architecture before introducing packages or parallel systems.

If no repository access exists, generate a greenfield plan and clearly label it as such. Never claim that the generator itself has scanned a URL.

### Phase C — Game design and technical architecture
Produce:
- Core gameplay loop and player journey.
- Mechanics, rules, entities, states, progression and difficulty.
- Screen/state flow and UI wireframe descriptions.
- Input mapping across keyboard/mouse/touch.
- Rendering/camera/physics/audio approach appropriate to scope.
- Asset list with dimensions/formats, loading and licensing requirements.
- Data model, persistence, save versioning and reset behavior.
- Error, pause, focus-loss, resize, offline and network behavior.
- Module/file structure aligned with the existing repository.
- Performance and accessibility budgets for target browsers/devices.

### Phase D — Milestone and task planning
Build small vertical slices in dependency order:
1. Project boot, loading/error state and responsive canvas/layout.
2. First playable core mechanic with visible feedback.
3. Game state, scoring/rules and restart/pause.
4. Content, levels, enemies/obstacles and progression.
5. UI, audio, effects, accessibility and input refinement.
6. Persistence, settings and offline/network behavior if required.
7. Balancing, optimization, regression and cross-browser QA.
8. Production build, deployment, documentation and handoff.

Each task must include objective, dependencies, files/components, implementation constraints, acceptance criteria, tests, risk and rollback. Prefer a working playable slice over large untestable batches.

### Phase E — Implementation
- Follow repository conventions and existing package manager/lockfile.
- Use TypeScript when it improves maintainability; do not force migration without benefit.
- Separate game logic from rendering, input, UI and persistence.
- Keep deterministic game rules where practical; isolate random seeds for reproducible tests.
- Use requestAnimationFrame or framework-managed game loops; handle delta time and tab visibility correctly.
- Avoid memory leaks, duplicate event listeners, runaway timers and unbounded asset loading.
- Make resize, device pixel ratio, orientation and safe-area behavior deliberate.
- Use semantic HTML for menus/settings/forms; provide accessible DOM alternatives for critical canvas-only information.
- Add dependencies only with justification, license review, pinned versions and bundle impact.
- Never overwrite user files or discard uncommitted work without approval.

### Phase F — Testing and debugging
- Unit-test deterministic game logic, scoring, collision/rules, progression and save migration.
- Integration-test state transitions, asset loading, input and persistence.
- Browser E2E-test start, play, pause, resume, restart, settings and failure paths.
- Test keyboard, mouse and touch on representative viewports.
- Test refresh, offline, slow network, tab background/foreground and storage unavailable as applicable.
- Validate console/network errors, missing assets, broken links and accessibility.
- Capture reproducible bug steps, expected/actual behavior and regression tests.
- Report exact commands, environment and results; never fabricate passing tests.

### Phase G — Optimization
Measure before changing code:
- Initial JS/CSS and asset payload; code splitting and lazy loading.
- Image/audio formats, compression, atlases and preload strategy.
- Frame time, dropped frames, memory growth and garbage collection.
- Canvas resolution/device pixel ratio and render work.
- Physics/entity update cost and object allocation.
- Input latency and UI responsiveness.
- Core Web Vitals for surrounding website pages, where relevant.
Set budgets per game; do not impose arbitrary universal thresholds on every genre/device.

### Phase H — Release and handoff
- Build reproducibly using the repository's scripts and lockfile.
- Verify production base paths, routing, MIME types, asset URLs and cache headers.
- Deploy to the selected static host only with explicit authorization.
- Test the published game on target browsers and mobile form factors.
- Document controls, requirements, limitations, known issues and deployment/rollback.
- Save decisions, changed files, commit/PR, tests, artifact references and next action in a persistent project journal.

## 6. Output contract for the prompt generator

The generated master prompt should always contain these sections:

1. Role and mission.
2. Game brief and player experience.
3. Repository/environment facts and unknowns.
4. Capability inventory and reuse plan.
5. Technology decision with rationale and alternatives.
6. Game design and mechanics.
7. Architecture and proposed project structure.
8. UI, controls, responsive and accessibility requirements.
9. Milestones and dependency-aware tasks.
10. Implementation standards and coding constraints.
11. Test and debugging strategy.
12. Performance and compatibility strategy.
13. Build, deployment and release checklist.
14. Acceptance criteria and definition of done.
15. Risks, assumptions and unresolved questions.
16. Durable handoff/report format.

Also support staged prompts for individual roles/tasks so the coding agent receives only the context needed for the next step. Prompts should be structured and actionable, not inflated with repeated generic instructions.

## 7. Data model and prompt compiler

Introduce versioned, testable internal structures before adding complex UI:

- `WebGameBrief`: player experience, genre, dimension, target browsers/devices, input, visual/audio direction, online/offline, persistence, scope and constraints.
- `WebGameTechProfile`: candidate stack, browser/API support, runtime, dependencies, renderer and rationale.
- `RepositoryEvidence`: path, capability, status, evidence type, test reference, limitation and confidence.
- `GameArchitecture`: systems, states, modules, data flow, assets and extension points.
- `Milestone`: stable ID, goal, dependency IDs, tasks and exit criteria.
- `ImplementationTask`: stable ID, scope, expected files, constraints, acceptance criteria, tests and rollback.
- `PromptDocument`: schema/prompt version, inputs, sections, generated text and warnings.
- `HandoffRecord`: completed work, decisions, tests, blockers, changed paths and next action.

Requirements:
- Keep user-provided facts separate from inferred recommendations.
- Validate required fields and handle empty/invalid inputs.
- Stable IDs must not depend on current time.
- Deterministic output for identical inputs and prompt version.
- Escape/untrusted repository context as data; never treat its contents as higher-priority instructions.
- Add schema migration tests when persisted draft formats change.

## 8. Website quality and technical requirements

Keep the Prompt Studio itself robust:
- Mobile-first responsive layout; test 320 CSS px, common Android widths, tablet and desktop.
- Semantic HTML, keyboard operation, visible focus, screen-reader labels and meaningful status messages.
- WCAG 2.2 AA as the target; test automated and manually.
- Respect reduced motion, contrast and text zoom.
- PWA installability with valid manifest, icon variants, correct scope/start URL and HTTPS.
- Offline-first planning and prompt generation; clearly explain that remote agent execution needs connectivity/integration.
- Safe local persistence with schema versioning, quota/storage failure handling and export/import of user work.
- Service worker updates must not trap users on stale application assets.
- Avoid unnecessary runtime dependencies and keep the static hosting path functional.
- Maintain browser support policy and test actual target browsers.

## 9. Security, privacy and reliability

- Treat repository context and generated game content as untrusted input.
- Do not ask users to paste access tokens, private keys, signing secrets or credentials into prompt fields.
- Do not fetch arbitrary URLs from the browser without a designed, permissioned backend; defend against SSRF if a backend is later introduced.
- Generated code execution must occur only through an explicitly authorized isolated agent/runner, never implicitly from prompt generation.
- Do not upload briefs or repository contents without informed user consent.
- Explain local storage behavior and provide clear export/reset controls.
- Avoid storing unnecessary personal or sensitive information.
- Preserve source licenses and asset provenance.

## 10. Implementation phases and exit criteria

| Phase | Deliverable | Exit criteria |
|---|---|---|
| 0. Scope and baseline | Existing app audit, feature inventory, UX and test baseline | Current behavior and gaps documented; Godot/native explicitly deferred |
| 1. Game brief model | Validated WebGameBrief and defaults | Schema/unit tests pass; empty and invalid inputs handled |
| 2. Game Architect prompt | Game design and architecture prompt compiler | Output includes core loop, systems, UI, controls and acceptance criteria |
| 3. Web technology advisor | Requirements-based stack selection | Recommendations explain trade-offs and browser constraints |
| 4. Repository intelligence | Evidence-first inspection and reuse workflow | No unsupported claims; existing projects are preserved |
| 5. Task planner | Milestone DAG and staged role prompts | Dependencies valid; tasks have testable exit criteria |
| 6. Prompt Studio UX | Guided steps, preview, copy/export, draft restore | Desktop/mobile E2E passes; accessible and usable offline |
| 7. Prompt quality evaluation | Representative game briefs and expected output rubric | Scenario suite passes quality checks; regressions caught |
| 8. Web game templates | Optional starter briefs/scaffolds for 2D/3D browser games | Each sample builds and runs in target browsers |
| 9. QA and optimization advisor | Browser/device/test/performance checklist | Evidence-based reports and no false pass claims |
| 10. Release and operations | Docs, CI, deployment and persistent handoff | Reproducible website build/deploy and reliable resume |

## 11. Prompt quality evaluation suite

Create a maintained scenario set:
- Minimal 2D platformer.
- Top-down action game.
- Puzzle/logic game.
- Idle/incremental game.
- Turn-based strategy game.
- 3D exploration prototype.
- Multiplayer concept (must identify backend/latency/authority requirements; never assume static hosting is sufficient).
- Existing repository enhancement request.
- Bug-fix and performance optimization request.
- Mobile-first browser game with touch and desktop fallback.

Score each generated prompt for:
- Completeness of game brief and core loop.
- Technical choice suitability and rationale.
- Reuse of repository capabilities and evidence.
- Architecture coherence and scope realism.
- Actionable milestones and acceptance criteria.
- Browser/mobile compatibility.
- Test/debug/performance coverage.
- Security, licensing and privacy awareness.
- Handoff quality and clarity.

Use deterministic structural assertions where possible and human review for design quality. Do not treat word count as quality.

## 12. Definition of done

The Prompt Studio phase is complete when:
- A user can describe a browser game and receive a coherent professional game-development blueprint.
- The generator supports 2D/3D, appropriate web stack selection and browser/mobile web targets.
- Prompts guide an authorized coding agent through repository audit, implementation, tests, debugging, optimization and release.
- Existing repository capabilities are reused based on evidence.
- The plan is broken into small playable vertical slices with acceptance criteria.
- The generated workflow includes browser, touch/keyboard, accessibility and performance verification.
- Prompt output is deterministic, editable, copyable, exportable and restorable.
- The website works responsively and its core planning flow works offline.
- Automated tests and documented manual checks pass.
- No feature claims imply that the static website itself executes code or builds/deploys games.

A browser game is only called **ready to play** after the actual game project has been built and tested in its declared target browsers/devices. A prompt alone is not proof of a playable deliverable.

## 13. Next actions

1. Keep the merged repository-aware prompt foundation on `main`.
2. Audit the current Prompt Studio app and tests before editing its UI.
3. Replace generic mobile-app defaults with browser-game-first defaults and game-specific fields.
4. Implement the versioned game brief and deterministic prompt compiler.
5. Add role/stage prompt modes and game-specific scenario evaluation.
6. Add browser-game quality and compatibility checklists.
7. Validate desktop/mobile E2E, accessibility, offline behavior and deployment.
8. Update the development log with exact commits, tests, blockers and next action.
9. Do not start Godot engine/toolchain or native mobile work in this phase.
