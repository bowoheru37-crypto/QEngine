# QEngine Local AI and Generation Contract

This document defines the ownership boundaries and measurable quality gates for Prompt Studio, local knowledge memory, creative variation, online providers, offline generation, and generated assets. It supplements the ecosystem architecture and provider contract; it does not create a second runtime or asset pipeline.

## 1. Canonical responsibility map

| Layer | Canonical owner | Responsibility | Must not do |
|---|---|---|---|
| User brief | `src/components/PromptStudioView.tsx` | Collect subject, gameplay, art direction, asset role, constraints, references and explicitly taught local knowledge. | Pretend it has scanned repository files when the user has not supplied repository context. |
| Creative direction | `server/creativeVariation.ts` | Interpret the brief into a reproducible variation plan, preserving hard constraints while varying composition, palette, lighting, surface, silhouette and camera. | Render images or claim to be an image model. |
| Local memory | `src/lib/aiLearningMemory.ts` | Store bounded, user-taught preferences, workflows and art techniques in user-scoped browser storage; retrieve relevant notes as advisory context. | Store credentials/raw generated source, infer preference from mere exposure, or silently train model weights. |
| Online model routing | `server/aiProvider.ts`, `server/geminiClient.ts`, `server.ts` | Select only configured and permitted providers, validate model output against canonical schemas, apply quotas/timeouts and report provider failures. | Require a paid provider for baseline offline use or expose API credentials to the browser. |
| Offline game generation | `src/lib/offlineGameGenerator.ts` | Produce bounded, provider-free playable prototypes and procedural SVG/WAV/atlas/GLB-proxy assets from prompt features and a seed. | Claim frontier-model reasoning, diffusion photorealism, or production-rigged 3D output. |
| Asset contract and import | Existing `BundledGameAsset` and asset pipeline modules | Validate format, role, dimensions, byte limits, metadata, references and safe previews. | Introduce a parallel asset manifest or bypass sanitization. |

## 2. Seed and variation semantics

- A supplied seed plus normalized prompt and the same generator version must reproduce the same output.
- An omitted seed must create a fresh per-generation seed. Web Crypto is preferred when available; fallback entropy is for creative variation only and is never security material.
- A different meaningful prompt feature or seed must affect at least one relevant output dimension. Prompt fingerprints are identity metadata, not proof that rendered pixels differ.
- Explicit subject, named entities, required colors, requested camera, exclusions, gameplay rules and user constraints are hard constraints. Variation must not randomize them.
- A variation index is an explicit way to explore alternatives while preserving the same prompt identity.
- Tests must compare actual output bytes/serialized assets where applicable, not only IDs or fingerprints.

## 3. Prompt and generator task boundaries

1. Prompt Studio owns structured collection and validation of the user's intent.
2. Creative variation owns art-direction exploration and prompt augmentation.
3. Online providers own language/model inference when an eligible provider is configured.
4. Offline generation owns deterministic procedural fallback and must work without network credentials.
5. Local memory contributes only relevant user-taught advisory notes; direct prompt constraints always win.
6. Asset validation, sanitization, import, persistence and export remain in their existing canonical modules.

The generator must infer asset role before choosing a representation: scene/background, character, prop, HUD/UI, tile/map, parallax layer, sprite/spritesheet, audio/music/SFX, video/animation, 3D model, or source-code artifact. Each role needs a format-specific validator and an explicit unsupported-capability result rather than a misleading success.

## 4. Character, camera and art-construction contract

- Canonical turnaround order: front 0°, front-right 45°, right 90°, rear-right 135°, back 180°, rear-left 225°, left 270°, front-left 315°.
- The eight yaw views share an orthographic camera, elevation, scale, lighting, pivot and baseline. Camera elevation changes belong in separate studies.
- Separate camera studies include orthographic front/side/rear, perspective eye-level/high-angle/low-angle, and orthographic isometric projection.
- Construction guidance can reference gesture/line-of-action, Loomis head construction, Reilly rhythms, Bridgman masses, Asaro planes, Hampton anatomy, Bargue comparative drawing, Notan/value grouping, silhouette and negative-space checks.
- A named drawing method is a constraint/checklist, not a substitute for visual reference, correct anatomy, geometry, lighting or a capable renderer.
- Sprite atlases require consistent identity, proportions, pivots, baselines, equal cell sizes, no clipping/overlap and direction/frame metadata.
- Animated 3D acceptance requires verified skeleton, skin weights and animation tracks. A static GLB proxy must report zero animation tracks.

## 5. Realism and capability honesty

Procedural SVG/Canvas generation can provide deterministic, lightweight, art-directed assets. It cannot by itself match a high-end diffusion model or a photorealistic artist. Premium realism requires a compatible image/video model, suitable model weights, an inference runtime, reference/control conditioning, and enough compute/memory. Model code, model weights and runtime licenses must be reviewed separately.

Local model adapters should remain optional and lazy-loaded. Do not bundle large weights into the web application, block the initial mobile bundle, or assume a low-end Android device can run large diffusion/LLM models. The baseline local path must remain small, bounded and usable offline.

## 6. Self-learning and self-repair safety

- Learning is explicit and inspectable: users teach notes or provide deliberate quality feedback.
- Negative feedback may be stored as a user-approved preference; generation count or successful rendering alone is not positive feedback.
- No autonomous source-code mutation, package installation, secret changes, repository writes or production deployment.
- A repair proposal must be a bounded patch with tests, security checks and human review before merge.
- Memory must be user-scoped, size-bounded, removable by the user, corruption-tolerant and free of credentials.

## 7. Required acceptance gates

- Same prompt + same seed + same generator version: deterministic replay.
- Same prompt + different seed: meaningful, measurable variation in applicable assets.
- Different meaningful prompts: different semantic plans and relevant asset output, not merely different IDs.
- Hard constraints and negative clauses remain preserved.
- SVG is sanitized; WAV headers/duration/size are valid; GLB container/accessors are valid; sprite metadata matches actual atlas dimensions.
- Online model output passes canonical schema validation; provider absence, timeout, quota and malformed responses fall back or fail explicitly.
- Offline generation does not make network requests and does not require provider secrets.
- Resource limits are tested on mobile-sized viewports and bounded CPU/memory/output sizes.
- Exact final PR head must pass typecheck, lint, focused unit tests, full validation, security scanning, build, MCP/Agent API and desktop/mobile E2E before promotion.

## 8. Known current gaps to close

- Expand semantic prompt parsing and role-specific procedural art beyond the current limited archetypes/themes.
- Improve character anatomy and camera geometry beyond the current stylized vector proxy.
- Add genuine animation-ready 3D rig/skin/animation only when validated end-to-end.
- Add image/video local inference adapters only after runtime, model-weight license, device budget and graceful fallback are proven.
- Improve explicit feedback capture and safe knowledge retrieval without automatic preference inference.
- Run physical low-end Android acceptance; CI viewport emulation is not a substitute.

