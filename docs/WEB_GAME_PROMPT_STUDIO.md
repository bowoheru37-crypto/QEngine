# QEngine Web Game Architect — Product and Engineering Roadmap

## Product definition

QEngine is a local-first web/PWA control plane that turns a game idea or existing repository into an actionable browser-game engineering plan. It generates structured prompts; it does not itself inspect arbitrary Git repositories, run a shell, compile engines, or deploy builds. Those actions require an authorized coding agent or CI runner.

## Active scope

- Browser-playable 2D, 2.5D and 3D games.
- Desktop and mobile browser input, responsive canvas/UI, accessibility and performance.
- Prompt architecture, engine selection, repository evidence, milestone/task planning, QA, release and handoff.
- Godot HTML5/Web export when its editor workflow, GDScript, scene system or project reuse justify the engine.
- Phaser, Three.js, Babylon.js, Canvas and DOM-based game architecture as alternatives.
- QEngine web/PWA, offline shell, local draft persistence and browser E2E.

Deferred: APK/AAB, iOS/native delivery, Godot Android export pipeline, editor/engine native builds, and remote build infrastructure.

## Technology decision policy

| Game profile | Default candidates | Choose when |
|---|---|---|
| Small 2D arcade/puzzle | Canvas 2D + TypeScript | Few scenes/systems, low bundle budget, custom rendering |
| Feature-rich 2D | Phaser + TypeScript | Scenes, arcade physics, animation, camera, asset loading, input and browser-native workflow |
| 3D scene/game | Three.js or Babylon.js | Three.js for flexible rendering ecosystem; Babylon.js for integrated engine/tooling and scene features |
| UI-heavy / educational | DOM + CSS + TypeScript | Semantic interface, forms, text, menus and accessibility dominate |
| Reuse existing Godot project / editor-first workflow | Godot 4 Web export + GDScript | Scene/node/resource workflow and existing project assets justify engine download/runtime cost |

No stack is selected by popularity alone. Evaluate mechanics, target device, download size, startup time, rendering needs, physics, asset pipeline, editor/tooling, team familiarity, browser compatibility, licensing, accessibility and maintenance.

## Godot Web export contract

The embedded `engine/godot/` tree is source code, not a ready-made editor binary or export template. The agent must inspect its exact commit, version, build flags, licenses, editor binary and matching Web export templates before use.

- Godot 4 Web export targets WebAssembly and WebGL 2.0. The repository's Web build configuration is under \`engine/godot/platform/web/\` and is driven by SCons/Emscripten; the presence of this source is not evidence that the matching editor or export templates have been built.
- Godot 4 C# projects are currently not exportable to Web; use GDScript for this target.
- Godot 4.3+ supports single-thread Web export, the preferred default for simpler hosting compatibility.
- Threaded export needs cross-origin isolation and appropriate COOP/COEP headers; this can conflict with third-party integrations and ad-supported portals.
- Godot export emits an HTML shell plus JS, WASM and PCK assets. Preserve export filenames and configure correct MIME types; serve WASM as `application/wasm`.
- Use HTTPS. Compress large PCK/WASM assets and define caching that respects versioned releases.
- PWA/offline behavior must be tested, including initial online load, repeat offline launch, cache eviction/update and fallback. Do not assume export implies robust offline.
- Verify WebGL2, memory/startup budget, touch input, resize/orientation, audio gesture policy, tab suspension, browser context loss and Safari/iOS behavior on real devices.
- Keep game projects separate from upstream engine source, e.g. `projects/games/<slug>/`.
- Do not sync/upgrade the embedded engine automatically during a game task. If the source is a release candidate, evaluate a separate stable-source sync with checksum verification, source diff review and matching templates.

## Generated prompt contract

Every prompt should include:
1. Game brief and assumptions.
2. Repository evidence/capability inventory, explicitly separating fact, assumption and unknown.
3. Technology recommendation and trade-offs.
4. Game design document, core loop, mechanics, state transitions and content scope.
5. Scene/system architecture, data contracts, save model and folder layout.
6. Input, responsive UX, accessibility and browser lifecycle.
7. Performance budgets, asset strategy, compatibility and security.
8. Dependency-aware milestones and issue-sized tasks.
9. Unit/integration/E2E, visual, accessibility and device test plan.
10. Build/hosting/release, artifact provenance, rollback and handoff.
11. Role-specific prompts for game design, technical direction, gameplay, graphics, QA and release.
12. Honest evidence rules: never claim implemented, playable, tested or deployed without proof.

## Validation plan

- Unit tests for deterministic recommendation rules and prompt composition where feasible.
- Playwright desktop Chromium and mobile emulation for form, recommendation, Godot pathway, local persistence, reset, export, PWA, offline, 320px reflow and accessibility.
- Add Firefox/WebKit where CI cost and support allow.
- Manual browser/device checks remain required for real touch, GPU, audio, memory and iOS behavior.
- Lighthouse is a lab audit, not real-user field data; record environment and avoid extrapolating to physical devices.

## Current implementation checkpoint

The web app now contains a browser-game brief, deterministic engine advisor, game architect prompt compiler, role prompts, milestones, QA/release gates, and a conditional Godot Web workflow. Automated tests are updated; CI results must be read for the exact branch head before calling this release validated.
