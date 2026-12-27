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

- Local diffusion: one local stable-diffusion.cpp-compatible adapter; local/private endpoint only; 512×512 WebP, 350 KB cap; role conditioning for scene, character, prop, HUD, parallax, texture, sprite, spritesheet, tile, atlas and VFX. Character conditioning includes Vilppu/Loomis/Bridgman/Reilly/Asaro/Hampton anatomy construction and positive-only photoreal material/lighting guidance.
- Refinement: native base sampling plus optional capability-gated hires second pass when the loaded model advertises `features_by_mode.img_gen.hires` and the `Latent` upscaler. This is same-size refinement, not super-resolution.
- Procedural variation: prompt fingerprint + explicit seed affect offline scene data; identical prompt+seed replays; changed prompts/seeds are covered by focused tests. Automatic seeds are fresh; explicit seeds are reproducible.
- Character construction: the canonical prompt plan emits head units, jaw-wedge ratio, ribcage/pelvis counter-tilt, Notan light ratio, Golden-Ratio focal anchors and a recommended Loomis/Bridgman/Reilly/Asaro/Vilppu/Hogarth construction mode. These are art-direction constraints, not a geometry solver or a guarantee of photorealistic fidelity.
- Offline audio: the canonical game generator already creates seeded 16 kHz mono WAV loops with genre/archetype scales, bass/percussion layers and bounded audio refinement; no separate audio engine or provider is required.
- Video: the offline video animator and local asynchronous `vid_gen` adapter are present with capability negotiation, polling/cancellation and WebM validation; no live local video model has been verified.
- 3D: the current offline GLB is a static low-poly proxy. The owner-provided MungilEngine 29-bone/four-influence/61-clip humanoid pipeline is the leading optional hero/cinematic-tier candidate, but it is not integrated; the mobile static fallback remains canonical.
- Automated validation: exact head `81681e42ac96ea28e5ac63513523195d42f61b7c` passed seven CI checks; the GitHub Pages deployment job was skipped by policy. Chromium desktop/mobile E2E, root React mobile/game/offline E2E, headless Godot validation and production build passed. Reported test groups: planning adapter 229/229, typed runtime 47/47, world documents 14/14, offline video 2/2, asset manifest/project identity 66/66 (358 passed, zero failed).
- Lighthouse (three runs): Performance 98/97/97, Accessibility 100/100/100, Best Practices 100/100/100, SEO 100/100/100; LCP 2196.6/2308.1/2206.2 ms, CLS 0.00773 each, TBT 0/1/2 ms.
- Remaining: live local image/video model + CORS/private-network smoke tests, visual QA across roles, reference/pose/depth-conditioned eight-view identity consistency, optional rigged 3D tier integration and GLB animation round-trip, and physical low-end Android profiling.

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
| [MungilEngine](https://github.com/bowoheru37-crypto/MungilEngine) | Kotlin `LocalAiCore`/`GamePromptAnalyzer`; TypeScript `humanoidGenerator`/`humanoidAnatomy` with 29-bone skeleton, four-influence skinning, 61 named animation clips, 8-direction camera/render helpers and GLB export | No root `LICENSE` found in the inspected tree; user-provided owner source, with selected third-party notices | Strongest candidate to replace QEngine's static humanoid proxy with an optional rigged hero/cinematic tier. It depends on Three.js, MarchingCubes, geometry utilities, GLTFExporter, animation/material modules and supporting validators. Do not bulk-vendor; evaluate lazy loading, license notices, bundle/memory budget and an explicit mobile static fallback first. |
| [Mungil-engine-prompt-](https://github.com/bowoheru37-crypto/Mungil-engine-prompt-) | TypeScript procedural pipeline, agent skills, humanoid mesh builder, media processors and tests | Repository MIT license; package includes Three.js and related build/runtime dependencies | MIT-compatible reference. Its tests verify bone-name hierarchy metadata and a static GLB round-trip, but do not verify skin-weighted GLB export or animation tracks. Runtime humanoid-group animation helpers are Three.js-bound. This is not equivalent to MungilEngine's full 29-bone rig pipeline. Do not duplicate QEngine's offline generator/asset pipeline or add Three.js without a measured need. |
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
- The MIT Mungil-engine-prompt- humanoid reference verifies bone metadata and static GLB serialization but does not test skin weights or exported animation tracks. Separately, the owner-provided MungilEngine `humanoidGenerator.ts` is a full 29-bone/four-influence rig with 61 named clips, 8-direction rendering helpers and GLB export. This is the strongest source to replace QEngine's static proxy, but it is Three.js-bound and requires a lazy-loaded optional high-quality tier, dependency/license audit, bundle/memory budget, and mobile static fallback. It is not integrated yet; QEngine's current offline GLB remains a static proxy.
- The Grok Workspace archive contains 312 entries and a nested 70-entry GenQ application archive. The app shell uses a separate TanStack/Vercel/Better Auth/Postgres/Three.js stack with many dependencies and no nested root LICENSE/NOTICE files; only the pinned Agent Sprite Forge-derived skill set carries an explicit MIT source notice. Do not copy `.vercel` output, app shell, auth, database setup, lockfiles, node_modules metadata, environment configuration or bundled nested application wholesale.
- No new source file or dependency was added during this connected-repository audit. Only the existing Local Diffusion character conditioning path was strengthened in the canonical adapter.


## ChatGPT Library archive deep review — 2026-12-26

- **Archives reviewed:** `grok-workspace.zip`, `mungil-genq-merged.zip`, nested `GenQ-main.zip`, `QEngine-Repository(1).zip`, `Compressedfile.zip`, `Compressedfile(1).zip`, and `mungil-engine.zip`. The older QEngine/Godot archives substantially repeat the current repository's vendored `engine/godot` tree; no whole-tree import, file replacement, or cleanup was justified.
- **Exact duplicate evidence:** `localAiBrain.ts`, `localAiMemory.ts`, and `localAiRuntime.ts` are byte-identical between the nested GenQ archive and the merged GenQ archive (SHA-256 checked). The similarly named `localGenerators.ts` variants differ and must not be treated as identical by filename alone.
- **Local-AI memory disposition:** the archive's memory implementation stores state under one global localStorage key, learns style weights on generation events even without positive user feedback, and has weaker scope/shape/budget controls than QEngine's existing per-scope `src/lib/aiLearningMemory.ts`. It is not safe to replace or merge wholesale. Its explicit rating-feedback concept may be reconsidered only as a user-scoped, bounded, explicit-feedback extension with migration tests; generation count alone must never be interpreted as approval. The archived `repairProjectPayload` helper repairs data payloads and is not autonomous source-code repair.
- **Constructive drawing source:** nested GenQ `loomisDrawingEngine.ts` is a large TypeScript SVG/procedural renderer with face landmarks, two-bone 2D IK, perspective-grid helpers, noise, color harmony, SDF, texture and a directional figure-sheet API. It depends on GenQ-specific types and deterministic-stream helpers. Its source describes its output as photorealistic, but the mannequin-based SVG figure and approximate shading are not equivalent to photoreal diffusion, measured anatomy, rigged geometry or a full PBR renderer. Its row-major neighbor-filtered WFC helper is not a complete entropy/backtracking WFC solver. Keep it as an algorithm reference; do not import an unverified 1,800-line engine with a second set of scene/types merely to gain function names.
- **Grok workspace disposition:** the pinned Agent Sprite Forge-derived helper skills are MIT-attributed and provide useful asset acceptance rules (identity anchors, scale/pivot/alpha, frame naming, layer order and object QA). The sprite/video generation skills call Grok's remote Imagine tools; only their deterministic post-processing scripts are local, so the full workflows do not meet the no-paid-provider inference requirement. The layered-map workflow is useful as a prompt/QC contract, but a separate Python/Pillow runtime would add dependencies and another asset pipeline; reuse its rules in the canonical QEngine flow instead.
- **Existing QEngine capability cross-check:** `src/lib/offlineGameGenerator.ts` already emits seeded procedural 8-yaw vector character sheets, a separate camera-study atlas and static low-poly GLB proxies; `AssetStudioView.tsx` already runs the sequential local-diffusion eight-view turnaround with progress/cancellation and best-effort first-view reference conditioning. Neither path proves photoreal output, a consistent rigged character, animation tracks or a single composite diffusion atlas. Live model output and visual review remain required.
- **Code change from the same review:** `server/creativeVariation.ts` now recognizes English `avoid` and Indonesian `hindari` as negative-prefix clauses; the existing test file covers avoided isometric camera intent, avoided photoreal style, and a negated character request that should remain a prop. This prevents excluded concepts from contaminating art direction/role inference.
- **Hygiene:** no new file, package, provider, model weight, or copied archive module; no file was deleted, renamed, or moved. Only the existing canonical prompt planner and its existing test were edited. Mainline and upstream source histories remain preserved.


## External mature OSS candidate set — license and architecture screen (2026-12-26)

This is a compatibility shortlist, not a ranking by stars and not an instruction to import every project. The QEngine integration decision is based on capability gap, license, runtime footprint, mobile suitability and duplication against existing canonical modules.

| Project | Verified license | Best-fit capability | QEngine decision |
|---|---|---|---|
| [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp) | MIT | C/C++ local image and video diffusion inference across several model families | Already the basis of QEngine's local diffusion adapter. Keep one adapter; do not vendor a second copy or infer output quality from API availability. |
| [Hugging Face Diffusers](https://github.com/huggingface/diffusers) | Apache-2.0 | Modular image/audio/video diffusion pipelines and schedulers | Strong optional worker/backend reference. Python/PyTorch and model dependencies make it unsuitable for the browser bundle or low-memory Android main thread. |
| [ComfyUI](https://github.com/Comfy-Org/ComfyUI) | GPL-3.0 | Node-graph local inference orchestration and reusable model workflows | Do not copy source into the existing QEngine codebase without an explicit GPL compatibility decision. An independently installed external local runtime may be evaluated as an opt-in adapter; it must not be represented as bundled or free of hardware/model costs. |
| [three.js](https://github.com/mrdoob/three.js) | MIT | Browser 3D scene graph, geometry, materials, rigging and animation | Strong candidate for the optional high-quality humanoid/3D tier. Use lazy loading and bounded asset/animation budgets; do not introduce a second default renderer until the static GLB limitation is addressed by a measurable need. |
| [PixiJS](https://github.com/pixijs/pixijs) | MIT | GPU-accelerated 2D/WebGL/WebGPU rendering and asset display | Alternative renderer for an evaluated 2D runtime path. It overlaps QEngine's current canvas/HTML5 presentation path, so no parallel rendering engine was added. |
| [Phaser](https://github.com/phaserjs/phaser) | MIT | Full HTML5 game framework for browser/mobile games | Mature alternative target/export runtime, but it duplicates the current playable Canvas/HTML5 game path. Keep optional rather than increasing the base bundle. |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) | MIT | Mesh simplification, indexing, cache/fetch optimization and compression | Suitable candidate for future GLB/mesh optimization benchmarks and WASM packaging; not yet wired because current GLB proxy is small and the performance benefit is unmeasured. |
| [FastNoiseLite](https://github.com/Auburn/FastNoiseLite) | MIT | Portable, seeded procedural noise across multiple languages/shading environments | Algorithm reference for terrain/material noise. QEngine already has deterministic procedural noise and field generation; replace only after output/performance benchmarks demonstrate superiority. |
| [miniaudio](https://github.com/mackron/miniaudio) | Public Domain or MIT No Attribution (user may choose) | Single-file native C audio playback/capture with Android and Emscripten support | Candidate for a future native/offline audio runtime. The browser app already has Web Audio and seeded WAV generation; do not add a second browser audio engine. |
| [FFmpeg](https://github.com/FFmpeg/FFmpeg) | LGPL-2.1-or-later by default; optional GPL components change the build obligations | Broad video/audio codec, filter and container pipeline | Use only through a deliberately configured external/native/WASM media toolchain with an audited build configuration. Do not bundle arbitrary GPL-enabled binaries into the web app. |

Godot itself is also MIT licensed and is already present in QEngine's vendored `engine/godot` tree; its code is intentionally not copied a second time. Preserve its third-party copyright and license notices when distributing the engine. See [the official Godot license guide](https://godotengine.org/license/).

### Adoption rule

- The current QEngine canonical owners remain the prompt planner, concept parser, scoped learning memory, local diffusion adapter, procedural generator/refinement contract, asset parser/manifest and HTML5 runtime. A second library must solve a demonstrated gap rather than create a second authority for the same responsibility.
- A permissive code license does not grant rights to model weights, training datasets, generated asset packs, fonts, sounds or other separately licensed content. Each model and asset still needs its own license/provenance check.
- “Local” removes the paid provider API request only when the entire inference runs on a user-controlled device/host. It does not remove model-download, storage, GPU/CPU, memory, bandwidth or electricity requirements.
- No dependency, runtime, binary, model weight or source file from this shortlist was added in this audit. Any future adoption must include license notices, reproducible tests, bundle-size analysis and the low-entry Android fallback.

### Additional user-owned source audit — Mungil Engine V7 humanoid geometry

| Source | License / provenance | Relevant capability | QEngine disposition |
|---|---|---|---|
| [bowoheru37-crypto/Mungil-engine-prompt-](https://github.com/bowoheru37-crypto/Mungil-engine-prompt-) — `src/engine/humanoid3d.ts` | MIT; copyright notice identifies 2026 Mungil Engine V7 Contributors (Bowo: Guardian of Light) | Pure 7.5-head anatomical low-poly mesh construction, lofted torso/limb/head geometry, profile-dependent accessories; the same file also contains a separate Three.js live rig implementation | Adapted the pure geometry approach into the existing `src/lib/offlineGameGenerator.ts`; no Three.js runtime or new module/dependency was copied. Full MIT notice is retained in root `THIRD_PARTY_NOTICES.md`. |
| [bowoheru37-crypto/MungilEngine](https://github.com/bowoheru37-crypto/MungilEngine) — `src/engine/humanCharacterSystem.ts`, `multiViewConsistency.ts` | No repository LICENSE file was found in the audited `main` tree; user ownership is not a substitute for a public redistribution license if third-party code is present | Facade over Loomis/anatomy/rig owners and a separate RGBA multi-view consistency verifier | Audited as a design/reference source only in this slice; no source copied. Verify ownership and all third-party dependency notices before a later code adaptation. |

The anatomical adaptation replaces the prior box-only static proxy and the hand-drawn 2D figure approximations with one shared mesh used by the 8-yaw SVG atlas, the separate seven-view camera matrix and the static GLB. Camera rotation, elevation and perspective are computed from the same 3D vertices. The SVG renderer retains the complete bounded mesh face set using compact per-face paths, and the GLB includes POSITION, flat NORMAL and COLOR_0 attributes.

This remains a static, unskinned low-poly model, not a photorealistic diffusion render or an animated skeletal rig. The existing offline generator remains the canonical owner; no new source file or npm dependency was added.

### Superseding update — MungilEngine rig and animation adaptation (2026-12-26)

The earlier audit entries above recorded the MungilEngine 29-bone/four-influence/animation source as a candidate only. That status is now superseded for the offline humanoid GLB path:

- QEngine has reimplemented the 29-bone hierarchy, nearest-bone-segment four-influence weighting, normalized JOINTS_0/WEIGHTS_0, inverse bind matrices and 19 named baseline animation clips in the existing `src/lib/offlineGameGenerator.ts`.
- The adaptation uses the same-owner `bowoheru37-crypto/MungilEngine/src/engine/humanoidGenerator.ts` as a design/source reference under the user's explicit reuse instruction. No root LICENSE was found, so it is not represented as a third-party open-source library. No Three.js runtime, GLTFExporter, MarchingCubes or third-party implementation code was copied.
- The 19 QEngine clips are Start, Idle, Walk, Run, StrafeLeft, StrafeRight, Jump, Fall, Land, Attack, AttackCombo, HitReact, Dodge, Block, Interact, EmoteWave, Turn, Stop and Death.
- The GLB is now skinned and animated, not static/unskinned. It remains a stylized low-poly procedural baseline; the motion clips are not motion-captured, and Godot visual round-trip, deformation review, retargeting and physical mobile profiling remain open.


### ChatGPT Library archive reconciliation — 2026-12-26

The user's Library archives were inspected before any copy/import. Archive content was compared by file path and SHA-256; names alone were not treated as proof of uniqueness.

| Library archive | Audit result | Integration decision |
|---|---|---|
| `QEngine-Repository.zip` and `QEngine-Repository(1).zip` | Byte-identical archives (SHA-256 `92ad7456766a629d71d1df06a8e9eb1cb74b9ad2c13dd96ca1c33cc7b4df36b9`); both contain the same 7,073-entry QEngine snapshot. | Exact duplicate pair. Do not import either archive over the live repository or create another copy. |
| `Compressedfile(1).zip` | Its 7,036 files match all 7,036 files under `QEngine/engine/godot/` in the QEngine snapshot byte-for-byte. | The complete Godot source tree is already present. No re-copy, new submodule or duplicate engine folder. |
| `Compressedfile.zip` | 1,868 entries; 472 paths overlap the full Godot snapshot with identical bytes, while 1,396 paths do not match that snapshot's path set. | Treat as a different/partial source snapshot. Do not merge files into the canonical Godot tree without version/provenance comparison and an explicit engine upgrade plan. |
| `QEngine-Prompt-Studio.zip` | Six-file static HTML/CSS/JS PWA prototype. | The current React Prompt Studio is the canonical app. Keep this archive as historical reference; do not add a second prompt app or service worker. |
| `grok-workspace.zip` | Contains reusable skill/reference material and a nested `GenQ-main.zip`; the sprite/map/video helper skills carry MIT notices, while their remote generation routes depend on external tools. | Retain only compatible model-neutral prompt, animation-sheet and QA rules in QEngine's existing contracts. No second app shell, Python toolchain or provider router. |
| `mungil-genq-merged.zip` | 357-entry TypeScript/React source archive with a dependency manifest but no root LICENSE file. It includes Three.js-bound humanoid, media, provider, memory, procedural, audio and video subsystems. | User-authorized same-owner source may be adapted selectively, but the archive is not treated as an externally licensed library. Do not bulk-vendor its duplicate prompt directors, memory, asset manager, provider registry, renderer or inference stack. Existing QEngine canonical owners remain authoritative. |
| `mungil-engine.zip` | 41-entry plugin/skill instruction bundle, with no root LICENSE and no standalone generator implementation. | Reuse its verification, security, performance and release-governance guidance as process reference only; do not add a duplicate engine/runtime. |

The nested `GenQ-main.zip` inside `grok-workspace.zip` is a separate 70-entry archive without a root LICENSE; it is not assumed to be byte-identical to `mungil-genq-merged.zip`. Its overlapping `App.tsx`, `main.tsx` and stylesheet files differ, so no whole-app replacement is justified.

**Outcome:** no library archive was copied wholesale, no new QEngine file or package dependency was introduced by this audit, and no existing source history was rewritten. Existing selective adaptations remain in the canonical QEngine files documented above. Any later port must identify exact source files, license/provenance, runtime dependencies, mobile memory budget, overlap with canonical owners and focused acceptance tests before implementation.

### Connected owner-repository cross-check — 2026-12-26

The connected owner repositories were rechecked for code that could materially strengthen QEngine's prompt, generator or local-AI path. Repository availability alone is not a reason to vendor another app or runtime.

| Repository | License/provenance and relevant capability | QEngine decision |
|---|---|---|
| `asset-craft-studio` | No root LICENSE found. React/TanStack asset editor with image transforms, flood-fill background removal, sprite/tileset/tilemap UI and AI endpoints using a Lovable API key; its AI endpoints explicitly return credit/quota errors. | Useful workflow reference only. The hosted image and tilemap routes violate the zero-provider-fee baseline; its app shell, Supabase store and UI duplicate QEngine Asset Studio/asset persistence. No code or dependency copied. |
| `graphics-design-editor` | No root LICENSE found. Native Android/Java and web graphics editor with layers, touch gestures, bitmap caching and undo/redo. | Useful future native image-editor reference, but not a prompt/generator engine and would introduce a second editor architecture. No code copied in this slice. |
| `T3d-Engine` | No root LICENSE found in the inspected root. Android/Gradle project and Sketchware project structure. | Native 3D application reference only. No compatible, isolated generator algorithm was established for this web-first QEngine change; no source or build system imported. |
| `DevMber` | Apache-2.0. Android/Kotlin Studio AI and Bytebeat DSP/audio synthesis. | Its Bytebeat and low-memory design are useful references, but QEngine already has seeded offline music/SFX WAV synthesis. Do not add a second audio engine or Android runtime. Preserve Apache notice if a future isolated native port is justified. |
| `LiteMber` | No root LICENSE found. TypeScript sprite catalog, image/animation and audio modules. | Overlaps QEngine's canonical asset parser, spritesheet/atlas and offline audio responsibilities. No code or bundled asset copied. |
| `Gengine` | GPL-2.0; inspected repository root contains only a short README and LICENSE, with no engine implementation files. | No source contribution to port. Do not introduce GPL-2.0 obligations into the MIT QEngine codebase without an explicit compatibility decision. |
| `mungil-web` | Same-owner mobile-first Canvas/PWA prototype; no root LICENSE found in the inspected tree. | Architecture and low-entry performance reference. Its generator shell overlaps QEngine's active web project; no second app shell or service worker imported. |
| `SectIdle` | MIT. A game-specific idle cultivation RPG and simulation. | Game content/simulation reference, not a reusable prompt or generator subsystem. No source copied. |
| `pocket-app-studio` | Same-owner app-builder prototype. | Not a game-asset generator. Its dynamic action execution approach is not imported into QEngine's sandbox or prompt pipeline. |
| `mobiDev` | README-only repository at the inspected main root. | No source subsystem to integrate. |

Private or unrelated owner repositories were not copied into QEngine. No credentials, `.env` values or unrelated user data were inspected or imported.

**Decision:** QEngine retains one Prompt Studio, one creative-variation planner, one scoped learning-memory store, one local diffusion adapter, one offline game generator, one canonical asset parser/manifest and one runtime. Reuse is selective and gap-driven; hosted AI routes that consume credits, duplicate app shells, unlicensed source and incompatible copyleft code are excluded from the zero-fee baseline.
## Follow-up comparative scan — 2026-12-27

A focused follow-up search rechecked procedural tile generation, deterministic audio, mesh processing and character motion. These are additional candidate references, not a mandate to add new engines.

| Repository | Verified technical/license signal | QEngine decision |
|---|---|---|
| [BorisTheBrave/DeBroglie](https://github.com/BorisTheBrave/DeBroglie) | MIT C# Wave Function Collapse library; supports 2D, hex and 3D voxel grids, non-local constraints and backtracking. | Strong algorithm reference for connected tile/map constraints. Do not add a C# runtime to the TypeScript web client; port a small core only if a measured QEngine map gap and acceptance test justify it. |
| [jamesfebin/bevy_procedural_tilemaps](https://github.com/jamesfebin/bevy_procedural_tilemaps) | MIT/Apache-2.0 Rust/Bevy tilemap generator based on WFC/model synthesis; currently targets Bevy 0.20. | Useful reference for layered tile adjacency rules. No Bevy/Rust dependency or second map owner in the browser app. |
| [marmikshah/tono](https://github.com/marmikshah/tono) | MIT deterministic Rust audio engine using JSON sound recipes, with WAV rendering and optional WASM support. | Useful model for reproducible sound recipes and testable audio parameters. QEngine keeps src/lib/offlineMusicSynth.ts as the canonical Web Audio/WAV owner; do not add a Rust audio runtime without a demonstrated quality gap and mobile/WASM budget. |
| [tesselode/kira](https://github.com/tesselode/kira) | Dual MIT/Apache-2.0 Rust game-audio playback library with mixing, tweens, clocks and spatial audio. | Primarily a playback/mixing engine, not a procedural content generator. Keep as a future native/runtime reference; no duplicate audio playback stack. |
| [zeux/meshoptimizer](https://github.com/zeux/meshoptimizer) | MIT C/C++ mesh optimization library with simplification, vertex/index processing and glTF tooling. | High-quality export optimization reference. Current offline character mesh is deliberately capped at 800 triangles; defer WASM/FFI or new dependency until real scene profiles show a need. |
| [Ajian-Motion/ajian-motion](https://github.com/Ajian-Motion/ajian-motion) | MIT procedural human animation project with editable gestures, pose reconstruction and an offline viewer. | Relevant motion-quality reference. Compare only gesture/IK algorithms against the existing 29-bone/19-clip GLB owner; no second rig or animation subsystem. |
| [asu37/Rigger](https://github.com/asu37/Rigger) | GPL-3.0-or-later Blender auto-rigging add-on. | Do not copy into the MIT QEngine runtime absent an explicit copyleft distribution decision. A separate Blender export workflow would need its own isolation and license review. |
| [jhodges0845/Asset-Assistant](https://github.com/jhodges0845/Asset-Assistant) | GPL-3.0 Blender add-on, described upstream as pre-alpha with model/motion/playback review still open. | Exclude from the QEngine source tree: GPL boundary, pre-alpha status and overlap with canonical humanoid/asset owners. |

The existing ten-reference baseline above remains the main compatibility matrix. The new candidates do not justify adding packages or copying full projects. Current source/model licenses are separate: a repository's MIT/Apache/GPL code license does not grant rights to its model weights, datasets, generated media or third-party assets.


## 2026-12-27 — Connected-repository follow-up and multi-view QA assimilation

### Connected owner repositories inspected

- `MungilEngine` is a large public repository (main README identifies its Web/Android/C99/WASM architecture). Its root `LICENSE` was not found. The inspected `src/engine/multiViewConsistency.ts` (blob `80f0caa25837356c8aa6d0d6ddd462e3634cc783`) implements RGBA turnaround checks for palette, vertical centroid/top alignment, opposing silhouette pairs, height variation, luminance/Notan and humanoid rig symmetry. Because the repository has no root license and the source may include third-party contributions, no code was copied.
- `graphics-design-editor` README describes a native Android Canvas editor, gesture handling, bitmap LRU, undo/redo, and memory/performance instrumentation. It states "Copyright © 2024 CanvasStyle. All rights reserved."; no root permissive license was found. No source copied.
- `asset-craft-studio` README describes sprite, spritesheet, tileset, tilemap, atlas and background-removal workflows; no root LICENSE was found. No source copied.
- `T3d-Engine` README and root LICENSE paths were not available in the inspected default-branch tree. No source copied.
- The existing source review of `Mungil-engine-prompt-` remains pinned to the MIT generator/character files recorded above. Its large coupled generator suite overlaps QEngine owners; no wholesale port.

### Selective gap adaptation in the existing canonical QEngine owner

QEngine already had `measureTurnaroundFrameRgba` and `validateLocalDiffusionTurnaround` in `src/lib/localDiffusionTurnaround.ts`, including byte budgets, unique frame payloads, dimensions, coverage, scale, baseline, horizontal centering and palette drift. This made a new `multiViewConsistency.ts` file unnecessary.

A measured gap was that the canonical report did not expose vertical centroid/top alignment, opposing-view width/height mismatch, silhouette-height coefficient of variation, mean luminance or Notan light-ratio spread. These metrics were implemented directly in the existing canonical file, with regression tests in its existing test file. This is an original QEngine implementation informed by the gap analysis; no source code was copied from the unlicensed MungilEngine repository.

The checks remain objective pixel statistics, not proof of identity, anatomy correctness, photorealism or artistic quality. Human visual review and real rendered frame inputs are still required. No dependency, new source file, model weight, remote service or second verifier was added.


## 2026-12-27 — User-owned repository authorization and new assimilation result

The user confirmed that all GitHub repositories connected to their account are their own projects and authorized selective copy/adaptation into QEngine. Accordingly, missing root LICENSE files in those connected user-owned repositories are not, by themselves, a reason to reject reuse. This authorization does not establish ownership of third-party code, assets, datasets or model weights embedded in those repositories; those still need provenance review.

- MungilEngine/src/engine/multiViewConsistency.ts and src/engine/humanoidGenerator.ts were re-examined. The unique bilateral rig-rest-pose checks were adapted into the existing QEngine offline humanoid generator and test file.
- The owned Mungil RGBA art-style filter and seeded scene renderer were inspected. Their current output is a bounded raster RGBA buffer and depends on Mungil art-style specifications and image encoding helpers. QEngine's current canonical scene pipeline is SVG-based. No direct renderer transplant was made in this increment because an adapter, output contract, memory budget and visual regression corpus must first be designed against QEngine's existing asset schema.
- This is a selective adaptation, not a wholesale merge of MungilEngine. No new QEngine source file or dependency was introduced.

## 2026-12-27 — Mature local game-asset pipeline comparison

Inspected MIT-licensed `Noamcelermajer/comfyui-text-to-sprite-mcp` (Sprite Forge), `sprited-ai/sprute`, `JaySpiffy/GameAssetStudio` and `felixturner/hex-map-wfc` README/source/license signals.

- Sprite Forge demonstrates a useful desktop-local 2D post-processing pipeline: alpha cleanup/defringe, real pixel-grid recovery, OKLab palette matching, transparent sprites, sprite atlases, normal maps, multiple candidate ranking and reference-likeness checks. Its source repo is MIT, but models, datasets and bundled assets have separate licenses; its ComfyUI/NVIDIA model workflow is desktop/GPU-oriented and is not a mobile/browser dependency.
- Sprute demonstrates an 8-direction character + idle/walk/run generation workflow, but its documented Python/ComfyUI/model setup and NVIDIA GPU requirements are far beyond the target low-entry Android browser budget.
- Spiffy Asset Studio demonstrates a local desktop sprite/world and animation authoring workflow; it is not a lightweight on-device inference runtime.
- Hex Map WFC demonstrates deterministic constraint-based map generation, but its WebGPU/Three.js renderer would overlap QEngine's scene/runtime ownership and increase GPU dependency surface.

Decision: no repository, application, ComfyUI stack, Python service, package, model weight or duplicate generator was bulk-copied. QEngine already has canonical RGBA tile refinement, asset roles, scene generation, camera/turnaround QA, sprite/atlas schema and local diffusion adapter. Potential future gap work is limited to separately tested pixel-grid, alpha-edge, OKLab palette and normal-map post-processing inside existing canonical asset/refinement owners, with mobile byte/CPU budgets and actual sample assets. No such post-processing is claimed implemented by this comparison.

## 2026-12-27 — RGBA sprite fringe cleanup added to the canonical asset path

A measured QEngine gap was limited RGB de-fringing for images that already contain alpha transparency. This was implemented as an additional domain-native operation in the existing procedural refinement module rather than importing Sprite Forge's ComfyUI/Python pipeline or creating a parallel post-processor.

- Only pixels within the bounded radius of nearly-opaque source pixels receive propagated RGB; alpha remains unchanged.
- The Asset Studio applies it only to asset roles likely to use transparent cutouts; existing tile/texture seam matching remains a separate option in the same decode/encode pass.
- A no-op or unavailable browser decoder/encoder preserves the original WebP bytes; this avoids unnecessary lossy re-encoding and keeps the legacy asset summary stable.
- Exact code head `2bc5ea758fc4383bf138fde70907a32bae679dc0` passed all six workflows. No third-party source code or model weights were copied for this refinement.

## 2026-12-27 — Connected user-repository inventory and selective reuse

The linked GitHub account exposed 17 repositories under `bowoheru37-crypto` during this audit. This is an inventory of accessible repositories, not a claim that every file or contributor dependency has been license-audited. Selection remains based on QEngine's canonical ownership map and the current local-AI/generator scope.

| Repository | Observed source/license status | QEngine disposition |
|---|---|---|
| `QEngine` | Active target; PR #116, branch `feat/art-style-intelligence-foundation` | Canonical implementation; preserve `main` and PR history. |
| `Mungil-engine-prompt-` | MIT; TypeScript engine with generators, art styles, image-to-asset, media processors and procedural systems | Existing shared humanoid geometry and Bytebeat concepts are already represented in QEngine. Art-style, device-profiler, audio and media responsibilities overlap existing QEngine owners; no bulk copy. Raster quantization/background-keying is a possible future gap, subject to pixel-output tests. |
| `MungilEngine` | Android/Kotlin repository; root LICENSE was not found in this inspection. Draft PR #765 head `f7c8a52d8da620ec46f2e0326608314c1cfd06a3` passed Android JVM/unit, debug/release APK, GLES3 instrumentation API 36, API 21 compatibility, web build/test/security and CodeQL checks; Cloud Run deploy skipped. Physical itel A70 and real GGUF inference remain unverified. | Ten concise skill records selectively adapted into existing QEngine local knowledge retrieval. Android `StorageRepository`, `LocalAiCore`, ViewModel and second index were not copied into the web app. |
| `Mungil-Engine-v` | React/TypeScript mobile game engine; root LICENSE not found | Audited generator, world variation, device profiler and runtime capabilities. These overlap QEngine prompt/generator/device policy owners; no duplicate module imported. |
| `DevMber` | Apache-2.0 Android project; includes Bytebeat DSP audio and 2D physics | Bytebeat is already covered by QEngine `src/lib/offlineMusicSynth.ts`; do not add a second synthesizer. Android AudioTrack playback is platform-specific and not copied into the browser path. |
| `Gengine` | GPL-2.0 | No GPL implementation copied into QEngine. Any future derivative integration requires an explicit copyleft/distribution decision. |
| `graphics-design-editor` | README states All Rights Reserved; no root LICENSE file found | Android canvas/bitmap editor overlaps asset authoring; no direct code import in this web-focused slice. Review contributor and third-party provenance before reuse. |
| `asset-craft-studio` | No root LICENSE found; React asset editor | Its sprite/tile/atlas UI overlaps QEngine Asset Studio. No parallel editor or provider path added. |
| `T3d-Engine` | Android/Gradle and Sketchware project tree; root README/LICENSE not found | No direct code imported; inspect individual module provenance and build evidence before selecting a subsystem. |
| `SectIdle` | MIT | Game-specific idle/RPG systems; not a missing local-AI/generator dependency for this slice. |
| `LiteMber` | Root README/LICENSE not found at inspected paths | No direct code imported; repository content and provenance need a separate targeted audit. |
| `mungil-web` | Lightweight JavaScript/PWA game generator; root LICENSE not found | Existing app-shell, offline and prompt responsibilities overlap QEngine. No second web shell copied. |
| `mobiDev` | README contains only the project title; no root LICENSE found | No relevant implementation established; no code imported. |
| `pijatrefleksiza` | Service/business application; no root LICENSE found | Outside QEngine's generator scope; no code imported. |
| `pocket-app-studio` | Python app-builder source; no root LICENSE found | Different product/runtime; no code imported into QEngine. |
| `idleSect-Web` | AI Studio/Gemini web shell; no root LICENSE found | No code imported; do not add a Gemini/hosted-provider dependency to the zero-fee local path. |
| `Saung-sholawat-Abah-Dahlan-` | Root README/LICENSE not found at inspected paths | No relevant implementation established; no code imported. |

The repository list above includes `DevMber` once; the linked account inventory contains 17 distinct repositories. Where root licenses are absent, the user's stated ownership authorizes review of their own source, but it does not replace third-party dependency, contributor, model-weight, dataset, font, texture or media provenance checks. No source repository was bulk-copied. The ten permissive/reference projects in Section 9 remain separate from this user-owned repository inventory.

## 2026-12-27 — ChatGPT Library archive audit and selective assimilation

The ChatGPT Library was enumerated and the following project archives were inspected locally. This corrects the limitation of semantic Library search, which did not return these archives for broad source-code queries.

| Library archive | Relevant contents and provenance | QEngine disposition |
|---|---|---|
| `mungil-genq-merged.zip` | GenQ TypeScript references including `src/engine/creativeVariation.ts`, its test file, `generatorQa.ts`, `promptDirector.ts`, and local AI memory/runtime modules. The creative variation plan defines deterministic camera/palette/line/surface/composition/art-director/light/silhouette/detail axes. | Selectively adapted four missing axes (line language, art director, silhouette strategy, detail density) into QEngine's existing `src/lib/localDiffusion.ts`. The existing QEngine variation planner, role registry, seed handling, prompt constraints and turnaround owner remain canonical. No GenQ service, prompt director, memory or package was bulk-copied. |
| `grok-workspace.zip` | 312-entry skill workspace. `generate2dsprite`, `generate2dmap` and `video2dsprite` source notes identify MIT `0x0funky/agent-sprite-forge` at revision `53dce6055984c610d833e77887939cbd0fb1c92b`. Scripts require Python/Pillow/NumPy/FFmpeg and Grok-specific image/video tool contracts. | Retain the previously adopted model-neutral production rules (identity master, per-action sheets, stable pivot/registration, QA gates, separate game geometry/object layers). Do not copy the Grok tool wrappers, Python processing stack or any paid/subscription inference route into the browser baseline. |
| `Wan2.2-main.zip` | Wan2.2 upstream Python source with Apache-2.0 `LICENSE.txt`; PyTorch (>=2.4), distributed/FSDP utilities and task-specific checkpoints/components. The inspected archive contains no model weight files. | No Python/Torch/FlashAttention/distributed runtime or weights copied. Current upstream stable-diffusion.cpp documentation supports Wan2.1/Wan2.2 variants through its local video `vid_gen` path. QEngine's existing `localVideoDiffusion.ts` is the single adapter. Added a separate, opt-in `neural-video-generation` capability mapped to this adapter; built-in `video` remains procedural/offline. Weights and per-checkpoint component/model licenses remain separately reviewed. |
| `QEngine-Repository(1).zip` | 7,073-entry repository snapshot, including a full vendor/engine tree. | Audit snapshot only. Do not merge over current GitHub branch; current repository and PR are authoritative. |
| `Compressedfile.zip` / `Compressedfile(1).zip` | Godot source snapshots (the larger archive contains thousands of engine files). | QEngine already vendors `engine/godot`. Treat these as overlapping engine copies; do not add a second Godot tree or rewrite Git history. |
| `mungil-engine.zip` | Claude Code plugin-style skill/command set for performance, assets, security hardening, verification and release operations; no standalone game runtime. | Use its measured-performance, bounded-import, atomic-validation and honest-verification workflow principles; do not import its Claude plugin/MCP configuration or credentials into QEngine. |

### Current QEngine refinements resulting from this archive review

- `src/lib/localDiffusion.ts` now uses seven deterministic art-direction axes: composition, lighting, surface, line language, art director, silhouette strategy and detail density. Explicit positive prompt instructions lock each relevant axis via the canonical `hasPositivePromptMatch`; negative instructions do not masquerade as positive locks.
- `src/lib/localDiffusionTurnaround.ts` continues to supply a shared set-level variation key and seed to all eight yaw views. Camera prompts and per-view inference seeds remain view-specific. This avoids per-view style drift while keeping genuine camera differences.
- `src/lib/localAiCapabilities.ts` now separates procedural `video` from opt-in local `neural-video-generation`. The latter maps to the existing local `vid_gen` adapter and is unavailable until explicitly permitted. There is no public/paid provider fallback.
- Tests are in existing files `src/lib/localDiffusion.test.ts` and `src/lib/localAiCapabilities.test.ts`; no extra engine, package or asset store was created.

**Verification boundary:** the latest code head at this audit stage is `e41af79b9563af63e7af9f14fb83963b904028d9`. Exact-head CI is running. The passing local adapter tests verify prompt determinism, explicit constraint locking and routing policy; they do not prove a Wan checkpoint is loaded, that generated video is visually high quality, or that diffusion inference is practical on an itel A70. QEngine continues to require private/loopback local runtime URLs and externally stored, license-reviewed model weights.




## 2026-12-27 — llama.cpp local GGUF reference and integration disposition

**Reference:** [ggml-org/llama.cpp](https://github.com/ggml-org/llama.cpp), MIT-licensed C/C++ inference/server source. The upstream server documentation describes the default loopback bind `127.0.0.1:9931`, `GET /health` readiness (503 while loading, 200 with `status: ok` when ready), and the OpenAI-compatible `POST /v1/chat/completions` API. It also documents the configurable CORS origin list and notes that deployments should scope browser origins rather than assume the default policy is safe. See [server API/CORS/quick start](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md).

**Disposition:** selectively integrated the HTTP contract, not the entire inference runtime:
- `src/lib/localLlmCompanion.ts` is QEngine's single typed adapter; the GGUF, tokenizer and llama-server binary remain user-installed, outside QEngine and separately license-reviewed.
- The existing local capability registry advertises the model as opt-in only. Existing Local AI settings store the endpoint; Prompt Studio exposes an explicit health check and reviewable brief refinement; accepted results can be sent only to the existing offline procedural game-generation route.
- The adapter rejects public and LAN endpoints, attaches no auth headers, bounds requests/responses and timeouts, and has no remote fallback. It does not expose tools/MCP or server administration.
- No llama.cpp source tree, compiled binary, model weights, new npm dependency or duplicate runtime was added. Two new files are justified by distinct ownership: the adapter and its protocol regression tests.
- Browser integration E2E uses a mocked loopback response. This is evidence of QEngine routing and UI behavior, not a live model run.

**Open gates:** launch a user-owned compatible GGUF/runtime; validate the exact HTTPS QEngine origin's CORS and browser private-network behavior; measure model RAM/latency/thermal load; evaluate preservation of hard prompt constraints; inspect actual asset outputs and test a physical low-entry Android device. The server's source license does not grant rights to any particular GGUF weights/tokenizer.


## Browser-local connection security note — 2026-12-27

- Current Chrome Local Network Access restricts a public HTTPS origin from contacting loopback addresses until the user grants `loopback-network`. Prompt Studio now pre-queries permission status, asks for the first connection only after explicit user gesture, exposes denied-state remediation and never probes on page load.
- Keep llama-server CORS scoped to the exact QEngine page origin. Do not rely on deprecated PNA preflight headers; ordinary CORS plus the browser permission is the current path.
- Sources: [Chrome Local Network Access implementation guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access), [LNA rollout and permission behavior](https://developer.chrome.com/blog/local-network-access).
- Browser CI test runs from loopback-to-loopback and cannot prove the public GitHub Pages → local model permission flow; test on the deployed HTTPS origin and the target Android browser.


## 2026-12-27 — Exact-head acceptance evidence

- QEngine integration of llama.cpp remains HTTP-adapter-only; source reference is MIT, while model/tokenizer licenses remain separate.
- New browser LNA handling is permission-state-aware and user-gesture gated. The E2E test proves no automatic localhost calls and the mocked request sequence only; it does not emulate Chrome's actual prompt on public HTTPS origin.
- Exact head `6d5c00b8bd3dcd6bdea436f9f94a33c30c93b45e`: six workflow families passed, including 25-step Chromium desktop/mobile E2E. Lighthouse median Performance 98, Accessibility/Best Practices/SEO 100; median LCP 1,976.24ms, CLS/TBT 0; unused JS reduced 64.88%.
- Live inference, target-browser permission, model weight licensing, generated visual assets and physical mobile profiling remain to verify.

## 2026-12-27 — Additional mature repository candidate review

The following repositories were rechecked as possible prompt/generator inputs. They are reference candidates, not dependencies already integrated into QEngine:

| Repository | Verified scope / license signal | Decision for QEngine |
|---|---|---|
| [huggingface/diffusers.js](https://github.com/huggingface/diffusers.js) | Apache-2.0 JavaScript diffusion implementation targeting browser WebGPU; upstream describes image, video and music generation. First use can download several gigabytes of model weights, requires HTTPS/localhost and WebGPU, and every checkpoint/adapter has a separate license. | Strong future neural-image/video/music research candidate, but it conflicts with the present CPU-first/no-heavy-GPU/low-entry Android baseline and introduces model/weight/bundle/storage costs. Do not add as a default dependency. Re-evaluate only behind an explicit optional model-capability gate with exact model license, weight size, browser/thermal benchmark and a user-owned model cache. |
| [mxgmn/WaveFunctionCollapse](https://github.com/mxgmn/WaveFunctionCollapse) | MIT source; classic example-driven bitmap/tilemap generation using pattern observation/propagation. The repository explicitly notes that sample images/tilesets are not included under the code license. | Useful algorithm reference for tile/scene adjacency constraints. Do not add a C# project/runtime to the TypeScript browser path; adapt a small algorithm only if existing map generation demonstrates a measurable gap and fixture-based tests justify it. |
| [BorisTheBrave/DeBroglie](https://github.com/BorisTheBrave/DeBroglie) | MIT C# Wave Function Collapse library with backtracking, non-local constraints, 2D/hex/3D voxel support. | Strong constraint-solving reference, but a C# runtime is not compatible with the current no-extra-runtime browser target. Keep as reference or port a minimal, independently tested core only if the current tile/map owner cannot meet a defined acceptance case. |
| [remarkablegames/game-sounds](https://github.com/remarkablegames/game-sounds) | MIT Python-standard-library procedural game SFX generator; seeded reproducible WAV output, 4 styles and artifact checks; Python 3.10+ required. | Useful recipe taxonomy and WAV QA model. QEngine already synthesizes WAV in its existing TypeScript audio owner, so do not bundle Python or a duplicate sound engine. |
| [bhubbard/sfxr-rs](https://github.com/bhubbard/sfxr-rs) | MIT Rust procedural 8/16-bit SFX synthesizer and WAV serializer, with interactive browser WebAudio demo. | Useful DSP/parameterization reference for a future optional WASM path. Do not add Rust/WASM, a second synthesizer or package until quality/latency comparisons show the current offlineMusicSynth.ts needs a distinct capability. |

Sources inspected: project READMEs and license information for Diffusers.js, WaveFunctionCollapse, DeBroglie, game-sounds, and sfxr-rs. Repository code licenses do not license model weights, adapters, sample images, tilesets or other media by default. No code, package, model weight or asset from these candidates was copied in this pass.

## User Library archive follow-up — camera-coverage algorithm adaptation (2026-12-27)

The user-provided `mungil-genq-merged.zip` archive was re-opened and its `src/engine/humanoidGenerator.ts` camera coverage API reviewed. The reference describes an eight-direction subject set crossed with elevation, perspective/orthographic projection and fixed/per-direction camera-orbit modes. The current QEngine gap was not another renderer; it was a bounded, lightweight way to represent this coverage matrix without importing GenQ's Three.js-bound humanoid renderer, GLTFExporter, animation stack or duplicate asset subsystem.

The compatible camera-planning concept is now represented by `buildCameraCoverageDescriptors()` in the existing `src/lib/cameraDirections.ts` owner. It emits a maximum of 96 plain TypeScript descriptors (8 directions × 3 elevations × 2 projections × 2 orbit modes), calculates perspective FOV/framing and orthographic extents, and validates all budgets. It does not render frames or import Three.js. The existing `constructiveDrawing.test.ts` contains the coverage tests and was added to the existing `test:planning-adapter` command.

The user-provided archive has no root LICENSE file in the inspected contents. This is a selective algorithmic adaptation under the user's instruction, not a claim that the archive is an externally licensed library or a grant to redistribute its full implementation. The 29-bone rig, skin weights, animation clips, GLB exporter and Three.js dependencies remain separate, explicit future work; the current lightweight procedural generator must not be described as a rigged cinematic character generator.



## 2026-12-27 — User Library archive review and selective adaptation

| User Library source | Source/license evidence inspected | Integration decision |
|---|---|---|
| `grok-workspace.zip` → `.grok/skills/generate2dsprite` | `SOURCE.md` identifies [0x0funky/agent-sprite-forge](https://github.com/0x0funky/agent-sprite-forge) at commit `53dce6055984c610d833e77887939cbd0fb1c92b`; included `LICENSE` is MIT (copyright 2026 0x0funky). | Adapted high-level engine-ready QA into existing built-in image/character skill notes. No script or generator code copied. Preserve MIT attribution if substantial source text/code is copied in future. |
| `grok-workspace.zip` → character consistency, animation, tileset and asset-core notes | User workspace instruction files; the selected sprite skill has a traceable MIT source, while these separate notes do not each include a standalone license file in the archive. | Used concise QA concepts: viewer-relative asymmetry, stable hand/grip, pivot/feet anchors, cell safe area, loop continuity and 2×2 tile-seam tests. No tool-specific Imagine/Grok command, prompt body or script imported. |
| `mungil-genq-merged.zip` | Approximately 350 entries; no root LICENSE/README provenance file found in inspected archive. Its dependency manifest includes a separate Three.js humanoid generator, React/provider/server packages, and its own memory, routing, QA and asset-pipeline modules. | No bulk import. It would duplicate existing QEngine owners and add heavyweight dependencies/runtime coupling; provenance and redistribution terms need clarification before copying substantial code. Concepts were compared against current source only. |
| `QEngine-Repository.zip` (older snapshot) | Contains an older Prompt Studio/PWA snapshot, Godot source distribution, and a Mungil plugin archive. Its third-party notices identify the Mungil archive as lacking a license. | Not merged: current branch has newer owners and tests. Preserve notice; do not redistribute the unlicensed plugin archive without permission. |
| `Wan2.2-main.zip` | Upstream source includes Apache-2.0 `LICENSE.txt`; README specifies PyTorch ≥2.4, describes TI2V-5B at 720p/24fps and an RTX 4090 example, and says the A14B single-GPU path needs at least 80GB VRAM. Checkpoint/model-card terms remain separate. | Keep as an optional user-run video companion, not a mobile/browser dependency. It requires Python/PyTorch, external checkpoints and substantial GPU resources; no weights or Python runtime were copied into QEngine. |

The QEngine baseline remains browser-local procedural generation with explicit offline behavior. User-owned local companions may be connected manually; there is no bundled server, paid provider fallback, automatic model download or new package from this archive review.

## Curated top-10 mature open-source repository fit review — 2026-12-27

This is a shortlist by maturity, relevance and integration fit for QEngine's existing browser-first architecture, not a popularity or star-count ranking. License labels apply to repository source code only unless explicitly stated; model weights, datasets, media, and plugins can have separate terms.

| Candidate | Source/license signal | Capability worth learning from | QEngine decision |
|---|---|---|---|
| [Phaser](https://github.com/phaserjs/phaser) | MIT | Mature HTML5 2D game framework, scene lifecycle, input, cameras, animation and asset handling. | Do not add a second game runtime. Adapt test cases or algorithm patterns only where a measurable gap exists in the current scene/game layer. |
| [PixiJS](https://github.com/pixijs/pixijs) | MIT | High-performance 2D rendering, textures, sprites, filters, masks and text. | Do not bundle beside the current renderer; it adds another rendering owner and relies on accelerated graphics paths that are not the default low-memory baseline. Revisit only for a measured renderer replacement, not an additive dependency. |
| [Babylon.js](https://github.com/BabylonJS/Babylon.js) | Apache-2.0 | Full 3D scene graph, cameras, materials, animation, physics integration and WebGL/WebGPU rendering. | Keep as a reference for 3D scene contracts. No parallel full 3D engine in the current browser baseline; would add substantial code/GPU/memory cost. |
| [Tone.js](https://github.com/Tonejs/Tone.js) | MIT | Web Audio graph, synthesis, scheduling, effects and musical timing. | QEngine already has its own offline TypeScript WAV synthesis. Do not add a duplicate audio engine; compare specific DSP techniques against current output before porting small algorithms. |
| [Hugging Face Diffusers.js](https://github.com/huggingface/diffusers.js) | Apache-2.0 source; checkpoint/adapter licenses are separate | Browser-side model execution for neural image/video/audio workflows with WebGPU. | Keep as an optional user-owned local-model route for capable hardware only. Do not make it the default or claim it works on low-entry Android: model weights can be multi-GB and WebGPU/runtime support is required. |
| [WaveFunctionCollapse](https://github.com/mxgmn/WaveFunctionCollapse) | MIT source; sample content needs separate checks | Constraint-propagation approach for tilemaps, room layouts and local adjacency rules. | Algorithm reference for tile/scene constraints. Adapt a minimal tested implementation only if existing procedural scene tests reveal a concrete connectivity/seam defect. Do not assume example tilesets share the code license. |
| [DeBroglie](https://github.com/BorisTheBrave/DeBroglie) | MIT | Mature WFC solver with backtracking, non-local constraints and 2D/hex/3D support. | Strong algorithm reference, but the C# library is not a direct dependency for the current TypeScript/browser runtime. A small port would need a justified fixture and deterministic tests. |
| [glTF-Transform](https://github.com/donmccurdy/glTF-Transform) | MIT | TypeScript glTF/GLB inspection and processing, transforms, texture handling and mesh compression workflows. | Candidate for an opt-in development/export optimization tool if actual GLB artifacts and profiling justify it. Not added as a runtime dependency. |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) | MIT | Geometry, vertex/index/cache and overdraw optimization; C++ core and language bindings. | Candidate for optional build-time optimization after measuring GLB vertex/index bandwidth and WASM/bundle cost. No second mesh runtime added. |
| [glTF Validator](https://github.com/KhronosGroup/glTF-Validator) | Apache-2.0 | Standards-oriented glTF/GLB validation of JSON, accessors, buffers, references and data URIs. | Candidate for a dev/CI validation step when QEngine's emitted GLB contract needs broader conformance coverage. Not currently installed; do not add a package without an actual failing artifact or acceptance requirement. |

### Integration decision

The top candidates are not automatically dependencies. QEngine already owns prompt semantics, constructive drawing, offline game generation, procedural audio, camera descriptors, local memory, asset contracts, and validation workflows. Adding Phaser/Pixi/Babylon/Tone in parallel would multiply runtime owners; adding model weights or Diffusers.js to the baseline would contradict the CPU-first, no-auto-download mobile path. The best immediate reuse is therefore selective algorithm/QA adaptation, with glTF-Transform, meshoptimizer and glTF Validator reserved as measured build/CI candidates.

No source code, model weights, third-party media, or npm packages from this shortlist were copied or installed in this review. The repositories' upstream licenses and exact revisions must be checked again before any future code import; model cards, checkpoints, plugins, datasets and sample assets require their own review.


## Connected owner-repository capability sweep — 2026-12-27

Connected-repository discovery returned 17 repositories. This is a capability-focused search, not a claim that every file in every repository has completed a full provenance review.

| Repository | Relevant evidence / license status | QEngine disposition |
|---|---|---|
| `bowoheru37-crypto/QEngine` | Target repository; canonical prompt, local AI, PBR, audio, 3D, asset and runtime owners | Continue here; do not create parallel owners. |
| `bowoheru37-crypto/MungilEngine` | LocalAiCore includes BM25; procedural PBR, surface materials, image forge, illustration, QA and multi-view modules; no root LICENSE found | Ported BM25 into `aiLearningMemory`; other systems overlap existing QEngine owners and remain reference-only. |
| `bowoheru37-crypto/Mungil-engine-prompt-` | Prior humanoid/prompt source and license review in earlier integration checkpoint | Reuse only existing canonical adaptations; no duplicate prompt/rig owner. |
| `bowoheru37-crypto/SectIdle` | Root MIT license; Android Java Canvas procedural textures, voxel meshes, sprite sheets and atlas tools | Reference only in this increment; platform-specific code overlaps CPU PBR/asset owners. |
| `bowoheru37-crypto/LiteMber` | AutoTileEngine, ProceduralLevelEngine, image sprite and audio engines; no root LICENSE found | No code copied pending provenance review and comparison with QEngine map/audio owners. |
| `bowoheru37-crypto/DevMber` | Apache-2.0; Android/Bytebeat audio references | Reference only; QEngine already has offline procedural audio. |
| `bowoheru37-crypto/graphics-design-editor` | All Rights Reserved | Excluded from source copying. |
| `bowoheru37-crypto/asset-craft-studio` | No root LICENSE found in inspected archive/repository paths | No source copied pending provenance review; asset pipeline responsibilities overlap QEngine. |
| `bowoheru37-crypto/T3d-Engine` | No root README/LICENSE found in inspected paths | No source copied; requires separate source/provenance audit. |
| `bowoheru37-crypto/Gengine` | No unique compatible generator identified in capability search | No source copied. |
| `bowoheru37-crypto/Mungil-Engine-v` | Legacy engine overlap | No parallel runtime or generator copied. |
| `bowoheru37-crypto/idleSect-Web` | README identifies an AI Studio scaffold; no relevant generator package or root license found in inspected paths | No source copied. |
| `bowoheru37-crypto/mobiDev`, `mungil-web`, `pocket-app-studio`, `Saung-sholawat-Abah-Dahlan-`, `pijatrefleksiza` | No generator-specific candidate surfaced in the capability search used for this checkpoint | Not imported; deeper file-by-file review remains out of scope until a relevant capability is identified. |

Additional source comparison: MungilEngine's `multiViewConsistency.ts` overlaps QEngine's `localDiffusionTurnaround.ts` and its existing eight-view/camera coverage; the Three.js procedural PBR and illustration modules overlap QEngine's CPU texture baker and offline scene generator. The current QEngine baker still needs periodic/tileable relief and edge-continuity QA; this is a next-stage improvement rather than a reason to import a second texture engine.

Only BM25 retrieval was newly assimilated from a connected owner repository in this increment. No new package, model weight, second memory store, second generator, or new UI panel was introduced.

## ChatGPT Library source search — 2026-12-27

- Searched the user's ChatGPT Library for QEngine source code, local AI/generator modules, procedural assets, Loomis/eight-direction/camera code and offline image/audio/video/3D generators.
- The relevant Library search surfaced the Visual Lexicon JSON and the two Visual Lexicon Markdown copies; it did not surface additional source-code archives in the searched results. The two Markdown files are byte-identical and treated as one canonical source. Current source archives used for this increment were the six files attached to this conversation and the connected GitHub repositories.
- Do not claim that all historical Library source code has been exhaustively inventoried; this was a targeted semantic search. If additional named Library files are supplied or found, compare them against the canonical QEngine owners before importing.