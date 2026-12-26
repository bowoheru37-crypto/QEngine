# QEngine local AI and procedural-generation reference audit

Audit date: 2026-12-26  
Scope: local image diffusion, controllable art generation, procedural noise/worlds, tiles/atlases, audio synthesis and offline inference.  
Decision rule: fit to the existing QEngine web/mobile architecture, source/model/asset license clarity, maintenance evidence, and incremental reuse. Star counts are only a signal; they are not a quality or production-readiness guarantee.

## Ten reference repositories

| # | Repository | Observed project signal | License | QEngine disposition |
|---:|---|---|---|---|
| 1 | [leejet/stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp) | ~8.5k stars; >1.3k commits; C/C++ local inference, API, image/video and Android backends | MIT source; model weights remain separately licensed | **Existing runtime contract.** Keep one adapter. Use documented capabilities, sample steps, hires second pass and optional future img2img/control/reference features. Never bundle model weights by default. |
| 2 | [lllyasviel/ControlNet](https://github.com/lllyasviel/ControlNet) | ~34k stars; pose/depth/edge/scribble-conditioned diffusion | Apache-2.0 source; checkpoints have separate terms | **Architecture reference.** Prefer the ControlNet capability already exposed by stable-diffusion.cpp instead of adding a parallel inference stack. Future QEngine work: pose/depth/edge conditioning with a compatible licensed model. |
| 3 | [Auburn/FastNoiseLite](https://github.com/Auburn/FastNoiseLite) | ~3.7k stars; 300+ commits; portable noise implementations across JS, C/C++, Rust and shader languages | MIT | **High-fit algorithm reference.** Audit existing noise implementations first; adopt only missing noise families (cellular/fractal/simplex) behind the canonical seeded procedural API. |
| 4 | [Henauxg/ghx_proc_gen](https://github.com/Henauxg/ghx_proc_gen) | ~186 stars; 590+ commits; Wave Function Collapse and model synthesis for 2D/3D | Dual MIT / Apache-2.0 | **High-fit algorithm reference.** Candidate for constrained tile/map composition, adjacency rules and backtracking. Port only a small tested core if QEngine's current map generator lacks it; do not add a duplicate world/scene owner. |
| 5 | [IceCreamYou/THREE.Terrain](https://github.com/IceCreamYou/THREE.Terrain) | ~940 stars; ~198 commits; web Three.js procedural heightmaps/terrain | MIT | **High-fit reference.** Compare heightmap/noise/material algorithms with the existing 3D asset path; reuse only where it does not create a second Three.js scene lifecycle. |
| 6 | [Jaysmito101/TerraForge3D](https://github.com/Jaysmito101/TerraForge3D) | ~1.3k stars; >1.2k commits; C++/OpenGL node-based terrain and texturing | MIT source; bundled third-party components have their own notices | **Research reference only.** Extract graph/biome/erosion ideas; its desktop C++/OpenGL application is not a drop-in web/mobile dependency. |
| 7 | [KilledByAPixel/ZzFX](https://github.com/KilledByAPixel/ZzFX) | ~860 stars; ~490 commits; tiny JavaScript procedural sound effects | MIT | **High-fit audio reference.** Compare DSP envelope/noise/sweep presets with the current Web Audio synthesizer; consolidate into one audio owner instead of shipping two overlapping SFX engines. |
| 8 | [keithclark/ZzFXM](https://github.com/keithclark/ZzFXM) | ~470 stars; ~169 commits; compact JavaScript procedural music | MIT | **Optional audio reference.** Audit music sequencing, deterministic seed behavior and output size against the current MIDI/Web Audio path before any selective port. |
| 9 | [0x0funky/agent-sprite-forge](https://github.com/0x0funky/agent-sprite-forge) | ~7.3k stars; 304 commits; v1.0.1 released 2026-12-25; action-sheet, map, frame-processing and asset-QA workflows | MIT (repository code/docs; generated media follows each model/provider's terms) | **High-fit workflow reference.** Adapt only model-neutral production rules: one approved master per character, separate per-action sheets, stable body scale/feet anchor, body-only attack frames, FX separation, frame registration/loop timing and deterministic QC/export. Do not import its provider router, app shell or Python toolchain; its inference routes may use paid APIs or subscription CLIs and therefore do not satisfy QEngine's zero-provider-fee baseline. |
| 10 | [axodox/axodox-machinelearning](https://github.com/axodox/axodox-machinelearning) | ~630 stars; ~98 commits; C++ ONNX Stable Diffusion, ControlNet, MiDaS, HED and OpenPose | MIT source; model weights have separate licenses; current package targets x64 Windows/DirectML | **Platform research only.** Useful for pose/depth/edge pre-processing concepts, but not a direct QEngine browser or low-end Android dependency. |

## Sprite production reference and source disposition

The user's `grok-workspace.zip` includes `.grok/skills/generate2dsprite/` and `.grok/skills/video2dsprite/`, with `SOURCE.md` identifying the MIT-licensed upstream `0x0funky/agent-sprite-forge` revision `53dce6055984c610d833e77887939cbd0fb1c92b`. The included skill LICENSE carries the MIT copyright and notice. The inspected upstream repository has since advanced to v1.0.1 (released 2026-12-25), with about 7.3k stars and 304 commits; those are repository activity signals, not a guarantee of visual output quality.

Selective QEngine disposition:
- Retain QEngine's own Prompt Studio, local diffusion adapter, asset parser, asset manifest and offline generator as the canonical owners.
- Reuse the production contract: one approved identity reference, separate action sheets, body-only attack/shoot/cast frames, detached FX/projectiles/impacts as separate assets, consistent body scale, stable feet/bottom anchor, per-frame bounds/registration, loop timing, and QA before final atlas assembly.
- Treat animation direction, action, frame count and atlas layout as separate axes. Do not mix several unrelated actions into a single raw sheet to fill an arbitrary grid.
- Do not import the newer upstream image/video provider router or require its Codex/Grok CLI routes. The upstream workflow can use paid API providers or subscription-backed local CLIs; neither is a zero-fee inference guarantee. QEngine's baseline remains local procedural generation and a user-owned local inference runtime.
- Do not add Python, Pillow, NumPy, image-generation subscriptions, model weights, or npm dependencies to the QEngine browser bundle for this adaptation. The archive's Python processor is a reference; any adopted processing algorithm must be ported/tested against existing TypeScript asset contracts first.
- Upstream-generated images/videos are not covered by the repository's MIT source license; their usage follows the selected model/provider's terms.

The specialized `Hexeption/FastPack` MaxRects/padding/trim/extrusion approach remains a supplementary algorithm reference (MIT), but its Rust/Tauri desktop application is not a QEngine runtime dependency. Prefer one tested QEngine-side atlas implementation rather than installing another atlas engine.

## Assimilation decisions

1. Do not copy entire repositories, their build systems, UI shells, asset stores or provider registries into QEngine.
2. Preserve the current single local diffusion adapter and the canonical asset parser/import path. The adapter remains responsible for local endpoint validation, capability negotiation, prompt role conditioning, base sampling, optional native second-pass refinement, output validation and seed metadata.
3. Keep procedural scene/map, 2D sprite/atlas, 3D mesh, shader/VFX, and audio generation as distinct task contracts that reuse the same seed/variation metadata and quality gate. A raster diffusion image is not a native mesh, shader program, rigged model or audio asset.
4. Before copying any source, record the exact upstream commit, license text, third-party notices, model/weight license, copied file list, modifications and QEngine tests. Source-code MIT/Apache terms do not automatically grant rights to model weights, datasets, generated assets or third-party binaries.
5. Reuse algorithms only after comparing existing QEngine implementations and proving the target capability is absent. No duplicate noise engine, atlas packer, audio synthesizer, terrain generator, model runtime or asset store.
6. For web/mobile runtime, prefer TypeScript/JavaScript/WASM-compatible kernels and lazy-loaded optional features. Keep desktop C++/Rust/Tauri applications as development references unless an explicit platform adapter is justified.
7. Require deterministic replay for identical prompt + seed + version + settings, and perceptible controlled diversity for changed prompt or variation seed. Never randomize explicit subject constraints.
8. Photorealistic output, 8-view identity consistency, exact spritesheet cell geometry, seamless texture edges and production mesh quality require visual/structural validators and human review; prompt text alone is not proof.

## Current QEngine state and remaining gates

- Local diffusion: one local stable-diffusion.cpp-compatible adapter; local/private endpoint only; 512×512 WebP, 350 KB cap; role conditioning for scene, character, prop, HUD, parallax, texture, sprite, spritesheet, tile, atlas and VFX.
- Refinement: native base sampling plus optional capability-gated hires second pass when the loaded model advertises `features_by_mode.img_gen.hires` and the `Latent` upscaler. This is same-size refinement, not super-resolution.
- Procedural variation: prompt fingerprint + explicit seed affect offline scene data; identical prompt+seed replays; changed prompts/seeds are covered by focused tests.
- Character construction: prompts include Loomis, Vilppu, Reilly, Bridgman, Asaro, Hampton, Bargue, Notan, silhouette, anatomy and material checks; these are art-direction constraints, not a guarantee of photorealistic fidelity.
- Remaining: exact-head CI, live local model and CORS smoke test, visual QA for every role, reference/pose/depth-conditioned multi-view identity consistency, deterministic asset manifests, audio/video/3D quality gates, and physical low-end Android profiling.

## Upstream evidence

Repository pages were inspected on 2026-12-26. Key technical evidence:
- stable-diffusion.cpp documents local CPU/GPU/Android inference, OpenAI-compatible APIs, image edits, video, model capability metadata, hires refinement and optional conditioning features: https://github.com/leejet/stable-diffusion.cpp and https://github.com/leejet/stable-diffusion.cpp/blob/master/examples/server/api.md
- ControlNet documents conditioning with pose/depth/edge/scribble inputs: https://github.com/lllyasviel/ControlNet
- FastNoiseLite provides portable multi-language noise algorithms: https://github.com/Auburn/FastNoiseLite
- ghx_proc_gen provides WFC/model synthesis under MIT/Apache-2.0: https://github.com/Henauxg/ghx_proc_gen
- THREE.Terrain provides a Three.js procedural terrain generator: https://github.com/IceCreamYou/THREE.Terrain
- TerraForge3D provides C++/OpenGL procedural terrain and texturing: https://github.com/Jaysmito101/TerraForge3D
- ZzFX/ZzFXM provide compact procedural browser audio references: https://github.com/KilledByAPixel/ZzFX and https://github.com/keithclark/ZzFXM
- Agent Sprite Forge documents a master-reference → per-action animation → frame registration/loop/QC/export workflow; its repository code is MIT, but its inference routes and generated media have separate provider/model terms: https://github.com/0x0funky/agent-sprite-forge
- FastPack provides MaxRects atlas packing, trim, pivots, extrusion and multipack as a supplementary MIT algorithm reference: https://github.com/Hexeption/FastPack
- axodox-machinelearning provides C++ ONNX inference and control models: https://github.com/axodox/axodox-machinelearning

## Connected owner repositories — prompt/generator/local-AI reuse audit (2026-12-26)

These repositories were inspected because they contain potentially relevant prompt, drawing, asset, procedural, audio/video or 3D generation code. This is a capability and overlap audit, not a blanket copy authorization.

| Repository | Relevant source examined | License/provenance signal | QEngine disposition |
|---|---|---|---|
| [MungilEngine](https://github.com/bowoheru37-crypto/MungilEngine) | Kotlin `LocalAiCore`, `GamePromptAnalyzer`, `Generators`, `AgentSkills`, offline-first and constructive-drawing references; TypeScript `humanoidGenerator`/`humanoidAnatomy` | No root `LICENSE` found in the inspected tree; bundled notices exist for selected third-party components only | Reuse architectural ideas selectively. Kotlin runtime is not a direct web import. The large Three.js humanoid pipeline has a different runtime and would add a substantial 3D dependency; do not bulk-vendor it. QEngine keeps its TypeScript concept parser, user-taught memory, provider router and canonical generators. |
| [Mungil-engine-prompt-](https://github.com/bowoheru37-crypto/Mungil-engine-prompt-) | TypeScript procedural pipeline, agent skills, humanoid mesh builder, media processors and tests | Repository MIT license; package includes Three.js and related build/runtime dependencies | MIT-compatible reference. Reviewed the low-poly humanoid path: its tests verify a bone-name hierarchy and a static GLB, and explicitly expect zero animation tracks; this is not proof of skin-weighted, animation-ready output. Do not duplicate QEngine's offline generator/asset pipeline or add Three.js without a measured need. |
| [T3d-Engine](https://github.com/bowoheru37-crypto/T3d-Engine) | Kotlin terrain noise, FBM, biome palettes and hydraulic erosion | No root `LICENSE` found in the inspected tree | Useful algorithm reference, but platform-specific and overlapping with QEngine's procedural scene/mesh contracts. No copy or second terrain engine. |
| [graphics-design-editor](https://github.com/bowoheru37-crypto/graphics-design-editor) | Android Canvas drawing algorithms, Bezier/Catmull-Rom and fill operations | No root `LICENSE` found in the inspected tree | Android-specific drawing code is not a browser module; recursive flood-fill also needs stack/resource hardening before any reuse. No copy. |
| [asset-craft-studio](https://github.com/bowoheru37-crypto/asset-craft-studio) | Asset database migration and studio persistence | No root `LICENSE` found in the inspected tree | Persistence concern only; QEngine already has canonical asset manifest/store/import/export owners. No parallel asset database. |
| [Gengine](https://github.com/bowoheru37-crypto/Gengine) | Repository tree contains only two entries and no relevant generator source | No relevant source/license evidence | No reusable generator capability found. |
| [Mungil-Engine-v](https://github.com/bowoheru37-crypto/Mungil-Engine-v) | TypeScript `generators.ts`, `proceduralWorld.ts`, `meshAndBlueprintGenerators.ts`, `agentSkills.ts`, `aiMcpAgent.ts`, `assetVault.ts`; local-AI knowledge governance | No root `LICENSE` found in the inspected tree | Closely related web-engine architecture and useful governance/prompt patterns, but it duplicates QEngine's existing planner, world generator, asset store and local-memory responsibilities. README describes a rules-based offline Forge, not an autonomous LLM. No wholesale copy; retain as a reference. |
| [DevMber](https://github.com/bowoheru37-crypto/DevMber) | Kotlin `StudioAiDirector`, `BytebeatDspSynthesizer`, sprite atlas and multimedia compression | Apache-2.0 | Native Android `AudioTrack`/Compose runtime; Bytebeat DSP is a possible algorithm reference, but QEngine already creates seeded WAV audio offline. Do not add a second audio engine or Android runtime. Preserve Apache notice if a future isolated algorithm port is justified. |
| [SectIdle](https://github.com/bowoheru37-crypto/SectIdle) | Java/Kotlin procedural 3D voxel projection, character design, procedural texture, spritesheet and tile tools | MIT | Android Bitmap/Canvas implementation and game-specific data model. Useful reference for voxel/isometric techniques, but not a browser TypeScript module and overlaps QEngine asset contracts. No copy. |
| [LiteMber](https://github.com/bowoheru37-crypto/LiteMber) | TypeScript image-sprite catalog, algorithm, animation, audio and engine modules | No root `LICENSE` found in the inspected tree | Contains pre-generated raster catalog assets and a separate playback/audio engine; QEngine already owns offline WAV generation and canonical asset import. No code or bundled image asset imported. |

### Findings and integration boundary

- QEngine already has one canonical `server/creativeVariation.ts`, `server/conceptIntelligence.ts`, `src/lib/aiLearningMemory.ts`, `src/lib/offlineGameGenerator.ts`, `src/lib/proceduralRefinement.ts`, and one local stable-diffusion.cpp adapter. Do not add parallel prompt directors, memories, procedural pipelines, asset managers or provider registries.
- MungilEngine's local TF-IDF knowledge index is a useful reference, but QEngine's memory is intentionally user-taught and user-scoped. Curated concept signals remain in the canonical concept parser; do not silently mix system knowledge with user memory or treat generation count as positive feedback.
- The MIT TypeScript humanoid reference can inform future geometry work, but its lightweight mesh/GLB path is not a rigged animation export. The larger MungilEngine humanoid generator uses Three.js and is not a zero-dependency drop-in. QEngine's current offline GLB remains a static proxy until real skin weights, skeleton export, animation tracks and importer round-trip are implemented and tested.
- The Grok Workspace archive contains 312 entries and a nested 70-entry GenQ application archive. The app shell uses a separate TanStack/Vercel/Better Auth/Postgres/Three.js stack with many dependencies and no nested root LICENSE/NOTICE files; only the pinned Agent Sprite Forge-derived skill set carries an explicit MIT source notice. Do not copy `.vercel` output, app shell, auth, database setup, lockfiles, node_modules metadata, environment configuration or bundled nested application wholesale.
- No new source file or dependency was added during this connected-repository audit. Only the existing Local Diffusion character conditioning path was strengthened in the canonical adapter.
