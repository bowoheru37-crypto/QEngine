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

### Local memory retrieval policy

- Explicitly taught `preference` notes may be supplied as global advisory defaults because the user chose them to guide future work.
- `workflow` and `art-technique` notes are injected only when their tags or content overlap the active prompt; unrelated recent notes are not silently appended.
- Direct prompt constraints always override memory. Memory retrieval is bounded, user-scoped and explainable; no generation outcome is treated as training feedback, and no model weights are modified.
- Retrieval normalizes a small, explicit Indonesian-to-English production vocabulary (for example `delapan arah` → `eight direction`, `kamera` → `camera`, `siluet` → `silhouette`, and `tekstur` → `texture`) before lexical ranking. This improves bilingual recall without introducing a second embedding/index service; unmatched terms remain unchanged.
- Alias normalization is retrieval-only: it does not rewrite the user's prompt, alter hard constraints, or infer a new asset requirement.

The generator must infer asset role before choosing a representation: scene/background, character, prop, HUD/UI, tile/map, parallax layer, sprite/spritesheet, audio/music/SFX, video/animation, 3D model, or source-code artifact. Each role needs a format-specific validator and an explicit unsupported-capability result rather than a misleading success. Subject classification uses the earliest positive subject span and shared negation parsing, so a later generic “character” token cannot override an earlier dragon, animal, building or prop. The current lightweight 29-bone GLB and 8-direction humanoid atlas are emitted only for positively identified humanoid subjects; non-humanoid creature/animal mesh generation is not represented as completed by the humanoid fallback.

## 4. Character, camera and art-construction contract

- Canonical turnaround order: front 0°, front-right 45°, right 90°, rear-right 135°, back 180°, rear-left 225°, left 270°, front-left 315°.
- The eight yaw views share an orthographic camera, elevation, scale, lighting, pivot and baseline. Camera elevation changes belong in separate studies.
- Separate camera studies include orthographic front/side/rear, perspective eye-level/high-angle/low-angle, and orthographic isometric projection.
- Construction guidance can reference gesture/line-of-action, Loomis head construction, Reilly rhythms, Bridgman masses, Asaro planes, Hampton anatomy, Bargue comparative drawing, Notan/value grouping, silhouette and negative-space checks.
- A named drawing method is a constraint/checklist, not a substitute for visual reference, correct anatomy, geometry, lighting or a capable renderer.
- Sprite atlases require consistent identity, proportions, pivots, baselines, equal cell sizes, no clipping/overlap and direction/frame metadata.
- Keep turnaround direction and animation action/frame as separate axes. The canonical 8-view turnaround is a shared-elevation orthographic yaw set; do not silently mix it with perspective camera studies or multiple unrelated actions.
- For animated bodies, plan one action sheet at a time and assemble a mixed engine atlas only after each action passes QA. Practical starting grids: 4 frames → 2×2, 6 → 2×3, 8 → 2×4, 9 → 3×3, 12 → 3×4, 16 → 4×4. These are layout defaults, not a guarantee that a diffusion model obeys the grid.
- Keep body-only attack/shoot/cast sheets separate from wide slash arcs, muzzle flashes, projectiles, impacts, detached dust and trails unless the target runtime explicitly supports wider cells and per-action origins. Use separate FX/projectile/impact assets and layer them in the scene.
- Grounded character frames use a stable feet/bottom anchor and consistent body scale; floating effects/projectiles use a center anchor. Keep the subject inside a central safe area, avoid cell-edge crossings, and reject atlas frames that drift in size or pivot.
- Do not force pixel art or a generic character template onto props, icons, creatures, HUD, tiles or non-character sprites. Resolve subject role before applying humanoid Loomis/anatomy guidance.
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



## 9. Open-source reference shortlist (adoption is selective, not wholesale)

The following mature projects are reference implementations to learn from. They are not a mandate to install every engine or create parallel subsystems. Before copying code, pin a commit, inspect the exact license and notices, map the code to a canonical QEngine owner, measure bundle/runtime cost, and add regression tests.

| Repository | Relevant capability | License noted in source | QEngine disposition |
|---|---|---|---|
| [Auburn/FastNoiseLite](https://github.com/Auburn/FastNoiseLite) | Portable 2D/3D noise, terrain, procedural texture fields | MIT | Adapt algorithm concepts into existing procedural world/texture paths only when needed; avoid a second noise API. |
| [mxgmn/WaveFunctionCollapse](https://github.com/mxgmn/WaveFunctionCollapse) | Constraint-based tile/map synthesis from examples | MIT | Candidate for a bounded offline map/room generator behind existing world-document contracts. |
| [mrdoob/three.js](https://github.com/mrdoob/three.js) | WebGL/WebGPU 3D scene, camera, materials and geometry | MIT | Reference/optional renderer; do not add beside an existing renderer without measured feature gap and bundle review. |
| [phaserjs/phaser](https://github.com/phaserjs/phaser) | Mature 2D HTML5 game framework, Canvas/WebGL, desktop/mobile | MIT | Alternative runtime, not an automatic dependency; QEngine's current playable HTML contract remains canonical. |
| [pixijs/pixijs](https://github.com/pixijs/pixijs) | High-performance 2D rendering, asset loading, text, filters; optional 3D extension | MIT | Candidate renderer for a separately justified 2D rendering gap; lazy-load and benchmark before adoption. |
| [godotengine/godot](https://github.com/godotengine/godot) | Full 2D/3D engine and cross-platform export | MIT | Preserve existing optional Godot integration; do not copy its whole runtime into the web bundle. |
| [Comfy-Org/ComfyUI](https://github.com/Comfy-Org/ComfyUI) | Node-based local image/video/3D/audio model workflows | GPL-3.0 | Keep as an optional external/local inference service or workflow adapter; do not embed GPL code into QEngine without a deliberate license decision. |
| [leejet/stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp) | C/C++ local diffusion image and video inference; CPU/GPU backends | MIT | Strong candidate for an optional native/remote-local inference adapter; model weights remain separately licensed and compute-heavy. |
| [ggml-org/llama.cpp](https://github.com/ggml-org/llama.cpp) | Quantized local LLM inference across diverse hardware | MIT | Candidate for optional local planning/assistant runtime; not suitable to bundle into the low-entry mobile web app as a mandatory dependency. |
| [mackron/miniaudio](https://github.com/mackron/miniaudio) | Compact C audio playback/capture and platform backends | Public Domain or MIT-0 | Reference for future native/WASM audio runtime; current browser audio path should stay Web Audio based unless a proven gap exists. |

Additional focused references: [Tone.js](https://github.com/Tonejs/Tone.js) (MIT, browser synthesis/scheduling) and [FluidSynth](https://github.com/FluidSynth/fluidsynth) (LGPL, SoundFont/MIDI synthesis). Their license and packaging constraints must be reviewed before adoption.

### Research conclusions

- For actual high-fidelity image/video generation, prioritize an optional diffusion inference adapter and compatible model weights; prompt templates and procedural SVG cannot substitute for inference.
- For local text planning, a small quantized LLM via llama.cpp is an optional device/runtime capability, not a promise of performance on every Android device.
- For browser audio, Tone.js is a reference for synthesis/scheduling; the current dependency-free seeded WAV path remains the baseline until a justified need warrants another package.
- FastNoiseLite and Wave Function Collapse provide reusable algorithm patterns for terrain, texture and map variation without replacing the existing QEngine schemas.
- Phaser, PixiJS, three.js and Godot are overlapping runtime/rendering choices. Do not stack them by default; choose one canonical owner per responsibility.
- Repository code license does not grant rights to model weights, datasets, sample packs, fonts, textures or generated training assets. Review each separately.


## 10. Zero-provider-cost local diffusion deployment and runtime contract

### Runtime choice

QEngine's canonical optional diffusion runtime is [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp), an MIT-licensed C/C++ implementation with a local OpenAI-compatible image-generation endpoint and a mode-aware capabilities endpoint. It runs on user-controlled hardware; QEngine must not route image requests to a hosted inference API.

- Runtime repository and build instructions: https://github.com/leejet/stable-diffusion.cpp
- Current server API contract: https://github.com/leejet/stable-diffusion.cpp/blob/master/examples/server/api.md
- Runtime license: MIT (verify the exact pinned revision and included third-party notices before packaging).

### Recommended model policy

- Primary quality/efficiency candidate: [Tongyi-MAI/Z-Image-Turbo](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo), a 6B model whose model card declares Apache-2.0 and eight NFEs. Upstream describes strong photorealistic generation and consumer-GPU operation; treat those as upstream claims, not a guarantee on every device.
- Compatible quantized weights: [leejet/Z-Image-Turbo-GGUF](https://huggingface.co/leejet/Z-Image-Turbo-GGUF), whose repository states that the quantized weights follow the original Apache-2.0 license and are converted for stable-diffusion.cpp. The Z-Image pipeline also needs its matching VAE and Qwen text-encoder/LLM component; the diffusion GGUF size alone is not total memory usage.
- Secondary quality candidate: [FLUX.1-schnell](https://huggingface.co/black-forest-labs/FLUX.1-schnell), whose model card declares Apache-2.0 and 12B parameters. Its model repository is access-gated and requires the user to accept its terms; it is not a paid inference service. Quantized GGUF diffusion weights remain multi-gigabyte before text encoders, VAE and working buffers.
- Keep a smaller compatible model as an optional device profile for machines that cannot load these models. Model choice must be explicit and license-checked; never silently switch to a remote provider or claim that a smaller model has the same quality.
- Do not download, commit, mirror or bundle multi-gigabyte weights into the QEngine Git repository or browser bundle. User-selected model files stay in the local runtime's model directory.

### Zero-cost service guarantees

1. No API key, hosted provider account, subscription, credits, request billing or external inference endpoint is required.
2. Prompts, negative prompts, seeds and generated pixels stay on the user's configured local runtime.
3. Runtime and model downloads may require ordinary network bandwidth once; after download, inference is offline-capable.
4. The user still supplies compute hardware, storage, electricity and any local network equipment. "No provider fee" is not the same as "no compute cost".
5. The app must show a clear offline/procedural fallback when no compatible local runtime/model is available. It must never fall back to paid or hosted inference.

### Browser and network security

- The browser adapter accepts loopback and private-LAN addresses only, rejects public hosts, and sends no credentials.
- Prefer same-device loopback first. A secure-hosted QEngine page can be prevented by browser mixed-content/private-network rules from calling an HTTP service on another LAN device. For LAN access, require a trusted HTTPS local endpoint and explicit browser permission; do not disable browser security or expose the diffusion server to the public internet.
- Configure runtime CORS to the exact QEngine origin, not wildcard origins with credentials. Bind the runtime to loopback by default. If LAN access is explicitly enabled, firewall it to the trusted local subnet and never port-forward it.
- A successful HTTP response alone does not mean the runtime is ready. The QEngine handshake requires a non-empty loaded model name, `img_gen` support, and WebP output support.

### Sampling and asset quality

- Do not hard-code a universal step count. If the user does not override sampling, allow the selected model/runtime defaults to apply. FLUX.1-schnell and SD 1.x/SDXL-family models have different sampling behavior.
- Always generate with an explicit seed and record it with the asset metadata. Same prompt + same seed + same model/runtime configuration should be replayable; a fresh seed should be used for a new variation.
- A single generated view does not prove an eight-direction character set. A complete turnaround requires eight separately conditioned yaw views (0°, 45°, 90°, 135°, 180°, 225°, 270°, 315°), consistent reference identity, camera elevation, focal/projection, scale, lighting and pivot. Without image-reference conditioning supported by the chosen model/runtime, label the output as a draft and require visual review.
- For photorealistic output, use reference images, depth/pose/edge control or equivalent conditioning when supported by the chosen model. Loomis/Reilly/Bridgman/Asaro/Hampton/Bargue/Vilppu are construction and critique methods; text prompts alone do not guarantee correct anatomy or realism.
- Keep the lightweight procedural generator as the guaranteed offline path for low-memory devices. Diffusion is an optional local capability selected according to measured RAM/VRAM and backend support.

### Current adapter contract

The existing `src/lib/localDiffusion.ts` is the only browser-side adapter. It calls the local runtime's capabilities endpoint and image-generation endpoint, validates the loaded model and required output format, constrains output dimensions/bytes, uses the runtime's model-specific sampling defaults unless explicitly overridden, and returns the existing QEngine asset shape. Tests cover blocked public endpoints, malformed/incompatible capabilities, deterministic seed handling, output parsing and bounded image payloads.


### Adapter quality note

Asset Studio now injects the selected asset role and camera view into the actual diffusion prompt. Available camera instructions include all eight yaw directions and five additional perspective/orthographic studies. Each selection currently produces one image per request; this is not an automatic eight-image batch and does not guarantee identity consistency between separately generated character views. A model/runtime with reference-image or pose/depth conditioning plus visual acceptance is required before labeling a turnaround as production-ready.


### Zero-fee setup path (same-device first)

1. Download a prebuilt `sd-server` release or build [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp) locally. No hosted inference account or paid API is needed.
2. Download the [Z-Image-Turbo GGUF weights](https://huggingface.co/leejet/Z-Image-Turbo-GGUF), the matching VAE and the compatible Qwen text-encoder/LLM weights into the local model directory. Check the license of every component and quantization repository; keep all model files outside QEngine.
3. Start the local server with the QEngine Pages origin explicitly allowed:
   ```sh
   ./sd-server --model-dir models --cors-origins https://bowoheru37-crypto.github.io
   ```
   The default local server UI is available at `http://127.0.0.1:8368/`. In the runtime UI, choose the Z-Image-Turbo recipe, assign its diffusion model, Qwen LLM/text encoder and VAE components, then load the model. The API must report a loaded model before QEngine marks the connection ready.
4. Open QEngine Asset Studio, set the runtime address to `http://127.0.0.1:8368`, connect, choose the asset role and camera view, enter a prompt, and generate. The output is imported through the existing asset parser.
5. Do not configure an API key on this local server for the current QEngine adapter: the adapter intentionally sends no credential. Restrict CORS to the exact QEngine origin and keep the server on loopback for same-device use.

For a separate PC/GPU host on the LAN, exposing `--listen-ip 0.0.0.0` is an explicit network-security decision: firewall the port to the trusted subnet, never port-forward it, and use a trusted HTTPS local reverse proxy when the browser blocks HTTP mixed content/private-network requests. CORS is not authentication and does not prevent arbitrary requests from reaching the server. The adapter has no credential support by design; do not place an unauthenticated server on an untrusted network.

The QEngine GitHub Pages origin is HTTPS. Same-device loopback is the preferred first setup. A remote HTTP LAN endpoint may be blocked by browser mixed-content/private-network protections even when CORS is configured. Do not disable browser security to make it work.


## 11. Multi-step local denoising refinement and texture role — 2026-12-26

Asset Studio exposes explicit 4/8/12/20 sampling-step profiles and forwards the selected value to the stable-diffusion.cpp `sample_params.sample_steps` control. This delegates the actual denoising schedule to the selected model/runtime; QEngine does not pretend to implement a second diffusion sampler in JavaScript. The 8-step default is a practical starting profile for the Z-Image-Turbo candidate, not a universal optimum. Model defaults and quality/performance must be checked for each loaded model.

The canonical local diffusion role registry now includes `texture`, with tileable/PBR-oriented prompt constraints for material generation. The existing output contract remains one validated WebP image, 512×512 by default, at most 350 KB, imported through the canonical game-asset parser. Texture seamlessness and actual material channel correctness require visual/in-engine validation; prompt text alone is not proof. The adapter still performs one model inference request per generated asset; its multi-step denoising occurs inside the local native runtime, not as repeated HTTP image-to-image passes.


### Prompt-conditioned procedural scene variation — 2026-12-26

The offline scene star/ambient field is now derived from both the normalized prompt fingerprint and the explicit variation seed. This closes a specific collision path where two different briefs with the same seed and same inferred environment could reuse the exact same background field. Same normalized prompt + same seed remains byte-reproducible; changing the prompt changes the generated scene field. This is deterministic procedural conditioning, not learned semantic image understanding or a replacement for diffusion.


## 12. Expanded local diffusion image roles — 2026-12-26

The existing local diffusion adapter now distinguishes these image-producing asset roles: scene, character, prop, HUD, parallax, seamless texture/material, single 2D sprite, animation spritesheet, seamless tile, texture/sprite atlas, and VFX spritesheet. Each role injects different composition, grid, edge-repeat, pivot, frame-progression or readability instructions into the actual inference prompt. The role remains metadata and prompt conditioning on the existing one-image WebP path; it does not add separate renderers or asset stores.

The following outputs remain outside this image-only adapter and must be routed to their existing canonical generation/asset contracts: executable shader source, vertex/mesh geometry, rigged/skinned 3D models, audio/music, and video timelines. A diffusion image depicting a mesh, shader or VFX is not equivalent to a native mesh/shader/VFX implementation. Spritesheet/atlas grid alignment, per-frame identity, tile edge equality and VFX frame progression are prompt objectives only until a dedicated image-layout validator and visual regression prove them. Do not label such output production-ready based on prompt text alone.


## 13. Capability-gated two-pass denoising — 2026-12-26

The local diffusion adapter now distinguishes base sampling steps from a native second-pass refinement stage. When the loaded model's `features_by_mode.img_gen.hires` capability is true and the runtime advertises the built-in `Latent` upscaler, QEngine can submit the native `hires` block through `sd_cpp_extra_args`: enabled, target dimensions held at the requested asset size, a bounded second-pass step count, and a bounded denoising strength. The native runtime executes the second pass; QEngine does not simulate denoising in browser JavaScript.

The UI exposes Off, Balanced (6 second-pass steps) and Detail (8 second-pass steps). The adapter rejects invalid step/strength values, and the UI refuses to request refinement when the capability handshake does not advertise it. Base-only generation remains available for compatible image models without the hires feature. This is model-dependent; no universal quality gain or runtime support is assumed. Keep the 512×512 WebP and 350 KB mobile asset ceiling. The current second pass holds the requested dimensions constant; it is refinement, not a claim of super-resolution. Model output and CORS still require a live runtime test.


## 14. Open-source reference audit

The ten-repository fit, source/model license boundaries, maturity signals, selective-adoption decisions and current QEngine validation gates are maintained in [`LOCAL_AI_OPEN_SOURCE_REFERENCE_AUDIT.md`](./LOCAL_AI_OPEN_SOURCE_REFERENCE_AUDIT.md). Do not bulk-copy repositories or introduce parallel engines; follow its file-level provenance and canonical-owner rules.

## 15. Sequential eight-direction local diffusion turnaround

The Asset Studio now exposes a character-only eight-view turnaround action backed by `src/lib/localDiffusionTurnaround.ts`. It issues one local image-generation request at a time for the canonical yaw sequence (0°, 45°, 90°, 135°, 180°, 225°, 270°, 315°), derives a distinct deterministic per-view seed from one set seed, reports progress, supports cancellation between views, and imports the completed frames through the existing bundled-asset parser. The action requires eight free asset slots and does not evict user attachments.

This is a text-conditioned turnaround study, not a reference-locked character identity guarantee. A runtime with image-reference/IP-adapter/ControlNet-style conditioning would be required to enforce the same face, costume and proportions across all views. The user must visually review the set before production use. Requests run sequentially to bound peak memory; eight images are not generated concurrently. Same set seed and generator version reproduce the per-view seed schedule; pixel-level replay still depends on the loaded model/runtime and deterministic backend settings.

The eight orthographic yaw views are distinct from perspective camera studies. Use the existing separate eye-level, high-angle, low-angle, top-down and isometric camera options for camera studies; do not mix camera elevation or projection changes into the orthographic turnaround.


## 16. Shared multi-pass procedural refinement — 2026-12-26

`src/lib/proceduralRefinement.ts` defines the single bounded refinement schedule used by offline generator domains (image, scene, sprite, tile, spritesheet, atlas, mesh, vertex, shader, VFX, parallax, texture, audio, video, source-code and game). It provides fast/balanced/detail schedules, a deterministic generic pass runner, abort support, a five-stage maximum, and a lightweight edge-aware numeric-signal refinement function.

The offline procedural audio generator now runs its synthesized sample buffer through the shared balanced multi-pass refinement before normalization and WAV serialization. This reduces procedural roughness while retaining transients and the original sample count. The change adds no runtime package and remains bounded to the existing two-second, 16 kHz audio asset.

Important boundary: a shared schedule is not proof that every modality has a complete renderer or native denoiser. The audio path is wired to numeric signal refinement; the local image diffusion path uses the actual model/runtime denoising and capability-gated hires pass. Mesh, vertex, shader, video, sprite layout and other domain-specific generators still require their own invariant-preserving refinement adapters and validators before claiming full multi-pass integration. Do not apply image denoising to source code, geometry or structured asset metadata.

Tests cover all declared domains, schedule bounds, deterministic signal refinement, dimension preservation, invalid strength/stage limits and cancellation. Exact-head CI and runtime/visual QA remain mandatory.


## 17. Domain-native multi-pass refinement implementation checkpoint

The shared schedule is now connected to real offline output adapters instead of being only a domain registry:

- **Scene SVG:** bounded multi-pass normalization, root/viewBox structural checks, rejection of script/foreignObject/event-handler/external HTTP content, non-finite token checks and a refinement marker. The original seeded composition and prompt constraints remain unchanged.
- **Character/spritesheet SVG:** the same SVG-specific refinement/validation is applied before data-URL serialization; the existing cell/frame manifest remains canonical.
- **Static GLB mesh:** bounded indexed-triangle refinement validates finite coordinates and index ranges, welds duplicate vertices, removes degenerate faces and preserves authored silhouette geometry rather than applying indiscriminate Laplacian smoothing.
- **Offline audio:** the existing edge-aware signal refinement remains connected before WAV encoding.
- **Local diffusion image:** image denoising remains owned by stable-diffusion.cpp sampling and its capability-gated native second pass. The generic numeric signal filter is never applied to raster images.

This does **not** yet mean native refinement adapters exist for every listed domain. Shader compilation/reflection, vertex/mesh editing beyond the static proxy, VFX graph/particle simulation, parallax layer decomposition, exact tile-edge matching, PBR texture channels, video frame interpolation and source-code AST refactoring still require their own typed generators and validators. Those capabilities must fail explicitly or route to a compatible model/runtime rather than reporting a procedural-refinement success.

Acceptance remains: deterministic replay for equal prompt/seed/version; meaningful variation for changed seed/brief; semantic constraint preservation; valid SVG/WAV/GLB; exact local inference smoke test; visual review; and physical low-end Android profiling.


## 18. Bounded frontier-model critic and repair pass

The online game pipeline now supports an optional one-pass model critique/refinement after the first structured generation and before final domain checks. Enable it with `QENGINE_AI_REFINE_PASSES=1`; the default is `0`. Values other than `0` or `1` are rejected. The same existing provider policy, response schema, abort signal and retry lifecycle are reused; this does not add a second provider router.

The review prompt preserves the user's brief, explicit exclusions, creative-variation plan, dimension and quality target. It asks the model to repair concrete gameplay, state, control, mobile, accessibility, performance and structural defects without introducing external dependencies, network references, secrets or unsupported engine APIs. The candidate must pass the canonical game payload validator and HTML preflight before replacing the first valid result. On provider failure, timeout, oversized candidate or malformed output, the first valid candidate is retained. This pass increases provider quota use and latency; keep it off for quota-sensitive defaults and enable deliberately for high-quality requests.

The model review is not execution or visual proof. Godot compiler/headless tests, browser E2E, live model inference, visual review and physical Android checks remain separate gates.

## 19. Expanded native refinement coverage

- **Shader:** bounded Godot shader-source preflight checks supported `shader_type`, expected 2D/3D type, duplicate declarations, finite values, balanced delimiters, strings and comments. The authoritative compiler remains Godot.
- **Parallax:** bounded layer metadata validates unique IDs, depth/transform/opacity ranges and deterministic back-to-front ordering. Offline scene SVG now contains four explicit groups: sky, backdrop, playfield and foreground, with seeded bounded offsets.
- **Scene/spritesheet SVG, static GLB mesh and audio signal:** use their previously documented native adapters.
- **Diffusion image:** model-native sampling and capability-gated second-pass refinement remain in the local stable-diffusion.cpp adapter.

Still not complete: video frame diffusion/interpolation, shader compilation/reflection on a real Godot toolchain for all target renderers, source-code AST repair, true PBR texture channel synthesis, exact seamless raster-tile edge blending, a fully rigged/animated GLB pipeline and identity-locked reference-conditioned 8-view diffusion.

## 20. Local async video diffusion and mobile asset acceptance

QEngine now has one optional local video inference path in `src/lib/localVideoDiffusion.ts`, reusing the same local/private-host URL policy as image diffusion. It negotiates `vid_gen` mode and WebM availability through the model capability response, submits the native async video job, polls the server-owned job ID, requests cancellation on abort/timeout, validates the completed WebM video track and actual frame/FPS metadata, then imports through the existing `parseBundledGameAssetBytes` path in Asset Studio.

The initial browser profile is intentionally bounded: 256×256, 9 requested frames, 8 FPS input hint, selected sampling steps, one job at a time and the existing 350 KB asset limit. The video model may align frame counts or override FPS according to its model family; QEngine records the actual completed metadata. An output that exceeds the asset budget, is not valid WebM, lacks a video track, or has invalid timing is rejected. No remote inference fallback, model weights, or new runtime package is introduced.

The native endpoint is optional and model/runtime-specific. A loaded image model does not imply video capability; the runtime must explicitly advertise `vid_gen` and `webm`. The user-owned host still needs adequate CPU/GPU memory and the correct video model components. This feature is not tested on a physical host or device until a real model/CORS smoke test is performed.

Official API reference used for the adapter contract: https://github.com/leejet/stable-diffusion.cpp/blob/master/examples/server/api.md

The video adapter also supports an explicitly requested native high-noise stage when `features_by_mode.vid_gen.high_noise` is advertised. Asset Studio requests this optional stage; unsupported models omit its parameters and continue using their own recipe defaults. The completed result metadata reports whether QEngine applied the additional high-noise stage. This is model-native multi-stage denoising, not a second JavaScript diffusion implementation.

## 21. Reference-conditioned eight-direction character turnaround

The local image adapter accepts a validated WebP reference image through the native `ref_images` request field only when the loaded model advertises `features_by_mode.img_gen.ref_images`. The eight-view turnaround queries capabilities once, generates the first orthographic view, then reuses that output as the reference anchor for the remaining seven yaw views. Requests remain sequential and use derived per-view seeds, fixed camera yaw, the same pose/palette/costume brief, and the existing cancellation and output-byte limits. If reference-image conditioning is not advertised, the adapter falls back to separate text-conditioned views and reports that state in asset summaries and the UI notification.

Reference conditioning can improve character-identity continuity but does not guarantee identical anatomy, facial geometry, costume details, lighting or true 3D camera consistency. The generated outputs still require contact-sheet review and acceptance in the target 2D/3D renderer. A raster image turnaround is not a rigged 3D model or an animation-ready skeleton.

The tests cover capability detection, transmission of the WebP reference, reuse for views 2–8, deterministic view seeds, the text-only fallback path and cancellation. Live inference with a compatible model and visual QA remain required.


## 12. Source archive assimilation and P0 acceptance — 2026-12-26

### Archive disposition

The supplied `mungil-genq-merged.zip` and `grok-workspace.zip` were re-opened and reviewed for the requested memory, semantic retrieval, creative variation, drawing construction, generator QA and local image generation work. The existing QEngine owners remain canonical:

- `src/lib/aiLearningMemory.ts` owns bounded, user-scoped taught knowledge. GenQ's `semanticSearch.ts` weighted token/bigram/prefix cosine approach is adapted inside this owner; no second memory store or standalone semantic-search module is added.
- `server/creativeVariation.ts` owns prompt-to-art-direction planning. It now includes gameplay genre and target asset role in the variation identity and role-specific instructions; existing callers remain source-compatible because these fields are optional and inferable from prompt text.
- `src/lib/localDiffusion.ts` and `src/lib/localDiffusionTurnaround.ts` remain the sole local stable-diffusion.cpp image and eight-view adapter owners.
- Existing QEngine constructive drawing, humanoid anatomy, asset parsing, procedural refinement, validation and export modules remain authoritative. Archive modules are not copied where they would create a second owner or duplicate responsibility.

### Memory retrieval contract

- Explicitly taught preferences are global advisory defaults, capped at two retrieved notes.
- Workflow and art-technique notes are selected by weighted lexical cosine similarity using tokens, adjacent bigrams and short prefixes, capped at three matched notes.
- Unrelated workflows and drawing techniques are not injected as a recency fallback.
- The retrieval is deterministic, bounded and local; it is not an embedding model, online RAG service or model-weight training.
- Note tags remain capped; stored note count, content size, storage scope and context size remain bounded.

### Creative variation contract

- Prompt fingerprint identifies the normalized prompt; variation identity also includes genre, asset role, seed and variation index.
- Fixed prompt + fixed genre/role + fixed seed + fixed variation index must replay the same plan.
- A changed genre or asset role must change variation identity and apply its corresponding design constraints.
- Explicit camera, palette, subject, colors, framing and exclusions remain hard constraints; only unconstrained art-direction dimensions may vary.
- Genre/role inference is a bounded lexical heuristic. It is not a trained classifier and should be overridden by explicit metadata when the caller has it.

### Local diffusion live acceptance

Automated adapter tests validate endpoint allow-listing, capability negotiation, request payload construction, output signature/size checks, reference-image feature gating, deterministic view seeds, sequential execution and cancellation. These tests use controlled fixtures; they do not prove that a real model is loaded or that a physical device can complete inference.

Live acceptance requires a user-owned stable-diffusion.cpp-compatible host with a loaded image model and the matching encoder/VAE assets, reachable from the browser over a permitted private/loopback endpoint. Record:
- runtime version, model identifier, weight/encoder/VAE provenance and license;
- endpoint capability response and successful real inference;
- output dimensions, format, file size, latency, peak RAM/VRAM and any fallback;
- human visual review of prompt adherence, anatomy, text artifacts, materials, camera angle and cross-view identity;
- eight-view reference conditioning result, plus explicit disclosure if only text conditioning is supported.

No hosted inference endpoint, API key or paid provider is part of this baseline. Local compute, storage, electricity and model download bandwidth are still required. The browser-connected local runtime is not available to this repository integration session, so live inference and visual acceptance remain OPEN until the user-owned host can be reached.

### Exact-head verification checkpoint

The six CI workflows must pass on the final integration head after all edits. Do not mark P0 complete from an earlier head, fixture-only tests, or successful static build alone. Do not merge or promote to `main` while CI, live inference, visual review or physical low-memory Android acceptance remains open.


## 7. Canonical consolidation and deduplication policy

- Similar filenames, matching names, or superficial code similarity are not sufficient grounds to delete a file.
- When two or more files implement the same responsibility and their behavior can be reconciled safely, merge the behavior, tests, types, documentation and call sites into one canonical owner file/module. Prefer extending the existing owner over creating another parallel implementation.
- Before consolidation, compare exported APIs, side effects, persistence formats, security boundaries, runtime environments, error semantics, import graphs, tests and external consumers. Preserve distinct behavior behind explicit strategies or adapters when it is genuinely different.
- Move or combine tests with the canonical implementation; retain regression coverage for every behavior being absorbed. Update all imports, package scripts, documentation indexes, workflows and provenance records in the same integration unit.
- Only remove a redundant file after proving that its behavior has been absorbed, no live references or external contracts depend on it, tests cover the replacement, and its source/history remains recoverable in Git. Do not rewrite or delete historical commits or source branches as part of cleanup.
- Keep one canonical implementation for each concern (prompt interpretation, creative variation, local memory, provider routing, generation, asset validation/import/export). Format-specific adapters are allowed when they call the canonical contract rather than duplicating it.
- Record every consolidation as: source paths, canonical destination, behavior retained, behavior intentionally excluded, changed call sites, tests run, exact commit and CI evidence.


## 11. Assimilation audit — user Library source archives (2026-12-26)

The following Library archives were inspected before reuse. This is a selective source audit, not a bulk import.

| Source archive / path | Reusable behavior | QEngine decision |
|---|---|---|
| `mungil-genq-merged.zip` — `src/studio/engines/localAiMemory.ts` | Prompt keyword/domain/mood analysis, human hints, feedback and output-fingerprint concepts, deterministic spec repair. | Existing `src/lib/aiLearningMemory.ts` already provides user-scoped storage, bounded lexical retrieval and explicit teaching with stronger data minimization. Do not add a second memory store or migrate its legacy unscoped storage key. Semantic extraction patterns were reviewed; new bounded prompt-signal extraction was implemented in the existing `server/creativeVariation.ts`. Feedback-driven learning remains an explicit future extension requiring opt-in UI and tests. |
| `mungil-genq-merged.zip` — `src/engine/promptDirector.ts`, `generationContext.ts` | Structured prompt package, strict schema, bounded inputs and fallback planning. | Overlaps existing Prompt Studio, concept-intelligence, provider schema validation and game planning adapters. Do not add another director/schema/runtime. Reuse only requirements already represented by the canonical planner and validators. |
| `mungil-genq-merged.zip` — `src/studio/engines/loomisDrawingEngine.ts` | Loomis portrait/figure guides, facial landmarks, Asaro planes, perspective grids, IK, Notan shading, noise, WFC, procedural scatter and atlas metadata. | Reviewed as algorithm reference. Current QEngine has construction guidance and procedural SVG/atlas paths, but does not yet implement the full set of these drawing/geometry algorithms. No wholesale file copy: the source is coupled to Mungil studio types and no archive-level license/provenance file was present. Port individual pure algorithms only after API, test, and provenance review. |
| `mungil-genq-merged.zip` — `src/engine/humanoidGenerator.ts` | Three.js humanoid skeleton, skin weights, animation clips, eight-direction camera coverage, retargeting and GLB export. | Not copied: 2,900+ lines are tightly coupled to Three.js and Mungil types; current QEngine does not declare Three.js as a dependency. The existing offline GLB is a static proxy, not a rigged/animated character. Full rigged output remains an explicit gap, not an implied capability. |
| `mungil-genq-merged.zip` — `src/studio/engines/localGenerators.ts` | Role-specific web/SVG/3D/video/audio/game specs, seeded variants and project packaging. | Overlaps QEngine's canonical `offlineGameGenerator.ts`, procedural refinement, audio and asset bundle contracts. No parallel generator module or wholesale copy. Explicit color conditioning was added to the existing offline generator so positive prompt colors affect generated palette values, while negated colors do not. |
| `grok-workspace.zip` — `.grok/skills/game-asset-core`, `game-character-consistency`, `game-animation-frames`, `generate2dsprite`, `generate2dmap`, `video2dsprite` | Engine-ready sprite defaults, asymmetry/identity tracking, frame-loop checks, equal-cell sheets, map-layer contracts, deterministic frame extraction and chroma cleanup. | Adopted as QA/acceptance guidance in the existing contract and generator tests. The sprite/map/video scripts are Python + Pillow/NumPy/FFmpeg and depend on Grok image/video generation; they are not drop-in browser modules and would add runtime/toolchain cost. The supplied `SOURCE.md` pins agent-sprite-forge commit `53dce6055984c610d833e77887939cbd0fb1c92b` and states MIT; preserve notices if any script is later vendored. |
| `grok-workspace.zip` — `src/lib/genq/engine.ts`, auth, TanStack/Vercel build output | GenQ app/backend, auth and deploy implementation. | Separate application stack and service assumptions. Do not copy app shell, Vercel build artifacts, auth system or dependencies into QEngine's React/Vite/Express/Firebase architecture. |
| `QEngine-Prompt-Studio.zip` | Standalone six-file HTML/CSS/JS PWA. | Overlaps the existing React Prompt Studio and app shell. Keep as a historical/reference artifact; do not create a second Prompt Studio. |
| `QEngine-Repository.zip` | Repository snapshot including a large vendored Godot source tree and notices. | Not copied wholesale. QEngine's optional Godot integration is already distinct; importing another engine snapshot would multiply build size, licensing and maintenance without proving a web-generator gap. |

### New selective changes from this audit

- `server/creativeVariation.ts`: extracts concrete environment, atmosphere, action, material and visual-treatment cues from supported English/Indonesian prompt vocabulary and inserts them into the actual conditioning direction. Negative clauses are guarded.
- `src/lib/offlineGameGenerator.ts`: positive explicit prompt colors now override procedural accent colors in request order; negated colors are excluded. This changes actual procedural SVG scene colors, not merely metadata.
- Existing focused tests cover deterministic replay, semantic cue differences, negative clauses, and explicit offline color conditioning.
- No new source file, npm dependency, model weight, service provider or parallel generator was introduced. No file was deleted or renamed.

### Remaining limitations

Rule-based semantics remain finite and can miss nuanced or ambiguous natural language. The supplied humanoid generator is not yet integrated, and the current static GLB proxy is not a skinned, rigged, animation-ready model. Grok image/video scripts cannot generate assets by themselves without their external generation tools; their post-processing can only process source images/video already available. The Mungil merged archive did not contain a clear root license/provenance manifest, so direct code vendoring is blocked until its ownership and third-party notices are confirmed.

### Local diffusion character construction conditioning

The canonical `src/lib/localDiffusion.ts` character role now carries a construction-first prompt scaffold: Vilppu gesture, Loomis cranial sphere and jaw wedge, adjustable head-unit proportions, separate ribcage/pelvis masses, Bridgman structural blocks, Reilly rhythm, Asaro planes, Hampton landmarks, weight-bearing, silhouette and negative-space review. Explicit stylized/chibi proportions remain authoritative.

Photorealism-specific material and lighting guidance is appended only for a positively requested photorealism target; negated requests do not enable it. These instructions are model conditioning, not a quality guarantee. Eight-direction turnaround remains a separate sequential workflow with fixed orthographic yaw, stable camera scale and optional reference-image conditioning only when the loaded local model advertises that capability. Visual identity, anatomy and material consistency still require rendered-output review.

### Structured constructive-drawing metrics

The canonical `server/creativeVariation.ts` character profile now includes bounded, deterministic jaw-wedge ratio, ribcage tilt, pelvis counter-tilt, Notan light-mass target, Golden-Ratio focal anchors and a recommended construction method (Loomis, Bridgman, Reilly, Asaro, Vilppu or Hogarth). The selected values are added to the actual conditioning direction and remain derived from prompt intent and seed. Chibi, rounded and sharp/assassin-like shape languages receive different jaw scaffolds; dynamic poses receive pose-aware torso/pelvis counter-tilt.

These values are art-direction and construction constraints, not solved 3D geometry or a proof of anatomical accuracy. The rendering/model path must still be checked for landmarks, topology, joint deformation, silhouette and visual fidelity.


## 12. Offline semantic scene conditioning

The canonical offline scene owner is `src/lib/offlineGameGenerator.ts`. The existing SVG scene builder now consumes a bounded semantic-feature list extracted from the normalized prompt. Supported English and Indonesian cue groups include atmosphere (moonlight, fog, rain, snow, sunrise, storm), landmarks (temple, ruins, castle, watchtower, mushroom, crystal, ship, bridge), creatures/objects (dragon, robot), and material cues (wood, metal, stone, glass).

- Positive supported cues are emitted as deterministic SVG scene overlays in the existing backdrop/parallax layer and recorded in the scene root's `data-qengine-semantic-features` attribute.
- Negative clauses such as `without fog`, `no crystal`, `avoid temple`, `tanpa kabut`, and `jangan...` suppress the corresponding feature. A negative feature is not silently reintroduced by the procedural scene planner.
- The existing explicit seed still governs deterministic replay. Meaningful prompt cues change actual SVG scene markup, not only the asset ID or fingerprint.
- The feature vocabulary is finite and transparent. Unknown or nuanced concepts may not be understood; the SVG overlays are lightweight stylized composition cues, not a scene-understanding model, photorealistic renderer, or native 3D geometry generator.
- Focused regression tests live in the existing `src/lib/offlineGameGenerator.test.ts`; no parallel generator, memory store, asset parser, source file, model weight, provider or npm runtime dependency is introduced by this slice.

## 13. Eight-view character identity and side-map conditioning

The canonical local diffusion turnaround owner remains `src/lib/localDiffusionTurnaround.ts`. It executes the eight fixed yaw views sequentially, derives a deterministic per-view seed, and uses the first generated view as the optional identity reference only when the local model advertises `ref_images`.

The turnaround prompt now also carries an explicit identity ledger on every view:
- Preserve all asymmetric anatomical identity markers; never mirror/flip an image to fake a camera turn.
- Translate anatomical left/right to viewer-relative placement for the selected yaw.
- Keep held props in the same anatomical hand and require visible hand/object grip contact.
- Repeat the user's original art-style words, rendering method, palette and material language in every view.
- Require strict side profiles at 90° and 270°, and a true rear-facing view at 180°.
- Supply a per-direction side map: front 0° (anatomical left appears viewer-right); right 90° (anatomical right faces camera); back 180° (anatomical left appears viewer-left); left 270° (anatomical left faces camera); diagonal views identify the near anatomical side.

**Source disposition:** adapted the character-consistency and animation production rules present in the user-provided `grok-workspace.zip` as prompt-contract guidance. The archive's `generate2dsprite` skill identifies the MIT `0x0funky/agent-sprite-forge` source revision `53dce6055984c610d833e77887939cbd0fb1c92b`; no upstream provider router, Python toolchain, paid inference route, app shell or duplicate asset pipeline was copied. The latest MungilEngine source audit also found `humanCharacterSystem.ts` as a facade over existing Loomis/anatomy/rig owners and `multiViewConsistency.ts` as a separate pixel-level QA reference; neither Three.js humanoid subsystem nor a second QA module is added by this prompt-conditioning slice.

**Verification boundary:** automated tests prove the generated prompt contains the identity lock, side-map, grip, style and strict-profile directives. They do not prove that a diffusion model obeys them. Visual comparison of the eight actual model outputs, asymmetric marker review, grip/contact review and physical mobile-device inference remain separate acceptance gates.

## 14. Shared anatomical 3D mesh and camera-projection contract (initial static baseline; superseded by section 15)

The canonical offline owner remains `src/lib/offlineGameGenerator.ts`. When the prompt requires a character, the generator builds one bounded anatomical mesh and reuses it for all related outputs; it does not independently redraw each direction.

- **Geometry:** prompt-derived body build, hair, headgear, cloak and weapon profile; 7.5-head proportion; lofted tapered torso, head/jaw, arms, forearms, legs and boots. Mesh topology and coordinates are validated, with a hard maximum of 800 triangles.
- **Eight directions:** the same mesh is projected at yaw 0°, 45°, 90°, 135°, 180°, 225°, 270° and 315° using orthographic projection.
- **Camera matrix:** the same mesh is separately projected for front/side/rear orthographic, eye-level perspective, high-angle perspective, low-angle perspective and isometric orthographic studies. Camera yaw and elevation alter projected 3D vertices, not only 2D width/height multipliers.
- **GLB:** the existing GLB writer emits POSITION, flat NORMAL and COLOR_0 vertex attributes with one mobile PBR material. Face count and vertex/index bounds are checked. This output is explicitly static and unskinned; it contains no skeleton skinning or animation.
- **Mobile budget:** no Three.js runtime or npm dependency is added. The SVG atlas uses compact per-face paths and retains the full mesh face set while staying within the existing 512 KiB SVG sanitizer limit. The mesh is built once and reused by both camera atlases and the GLB.
- **License:** adapted geometry portions originate from the user's MIT-licensed `Mungil-engine-prompt-` repository, `src/engine/humanoid3d.ts`. The copyright and full MIT permission notice are recorded in root `THIRD_PARTY_NOTICES.md`. The separate `MungilEngine` repository has no audited LICENSE file; its source was not copied in this slice.

**Verification boundary:** unit tests verify shared mesh identity across views, full face retention, the 800-triangle cap, GLB normals/colors and sanitized SVG output. This is a deterministic low-poly anatomical base and real camera projection—not photorealistic diffusion, a complete rigged/animated GLB, or visual proof that Loomis/Vilppu/etc. have been fully implemented as a professional anatomy solver. Those remain distinct work items.

## 15. Rigged 29-bone humanoid and procedural animation GLB

This section supersedes the interim static/unskinned GLB limitation recorded in section 14 for the canonical offline humanoid path.

- **Skeleton:** 29 ordered humanoid bones with parent-child nodes and a root skeleton. The GLB contains one skin and 29 inverse bind matrices.
- **Skinning:** each triangle vertex receives four nearest bone-segment influences. JOINTS_0 uses unsigned-short VEC4; WEIGHTS_0 uses float VEC4. Weights are checked for finite nonnegative values and a normalized sum of 1 (±0.001); all indices must resolve inside the 29-joint skin.
- **Animation:** 19 named GLB clips: Start, Idle, Walk, Run, StrafeLeft, StrafeRight, Jump, Fall, Land, Attack, AttackCombo, HitReact, Dodge, Block, Interact, EmoteWave, Turn, Stop and Death. Each clip uses five ordered key times, LINEAR samplers and normalized quaternion rotations; translation channels are used for root/hip motion where required. Loop/category metadata is carried in clip extras.
- **Runtime:** generated entirely by the existing pure TypeScript GLB writer. No Three.js runtime, GLTFExporter, new source file or npm dependency is introduced. The 8-direction atlas and seven camera studies continue to use the same rest-pose mesh.
- **Source provenance:** the 29-bone layout, nearest-segment weighting and clip vocabulary were adapted from the user's same-owner `MungilEngine/src/engine/humanoidGenerator.ts` under the explicit reuse instruction. That repository has no root LICENSE file in the audited tree; it is not claimed as an externally licensed library. No Three.js or third-party implementation source was copied. The separate MIT geometry adaptation from `Mungil-engine-prompt-` remains attributed in `THIRD_PARTY_NOTICES.md`.

**Verification boundary:** tests parse the GLB JSON and binary chunks, verify all 29 joints, inverse bind matrices, per-vertex four-weight normalization, animation names, bone targets, key-time ordering and normalized quaternions. This verifies structural glTF data and procedural baseline tracks, not final deformation quality in every engine. Godot visual round-trip, joint deformation/artifact review, motion polish, retargeting and physical low-entry Android profiling remain acceptance gates.


## 16. Prompt-conditioned construction metrics, fresh variation and zero-fee routing — 2026-12-26

The existing offline and local-diffusion paths now consume the canonical constructive-drawing planner rather than maintaining a second anatomy prompt system.

- **Prompt ownership:** `src/lib/constructiveDrawing.ts` owns bounded Loomis metrics, head-unit profiles, jaw-wedge ratio, shoulder/pelvis proportion, ribcage/pelvis counter-tilt, construction method selection and conditional photorealism review guidance.
- **Offline mesh conditioning:** `src/lib/offlineGameGenerator.ts` attaches one construction plan to character generation and uses its head/jaw/shoulder metrics in the shared humanoid mesh and bone layout. The same mesh feeds the eight orthographic yaw views, seven separate camera studies and the 29-bone/four-influence/19-clip GLB path documented in section 15.
- **Local diffusion conditioning:** `src/lib/localDiffusion.ts` uses the same planner in the role-aware image prompt. The eight-view turnaround keeps a shared construction identity seed while deriving a distinct deterministic inference seed for each view. Reference conditioning is used only when the local runtime advertises support.
- **Variation contract:** omitted seeds create a fresh per-generation seed; an explicit seed remains replayable. Tests compare actual scene asset data, not only variation IDs. Prompt features, negative constraints and style remain authoritative; the seed changes exploration, not the user's requested subject.
- **Audio type safety:** optional sample-rate and duration inputs in `src/lib/offlineMusicSynth.ts` are narrowed before numeric use, preserving safe defaults for missing/non-finite values.
- **Zero-provider-fee policy:** paid OpenAI and paid Gemini inference remain hard-disabled in `server/aiProvider.ts`. Gemini may be used only when a server key, explicit Free Tier attestation and shared-key opt-in are all present. This is an operator-controlled shared quota, not per-user BYOK. Without an allowed provider, use the offline procedural generator or a user-owned local inference runtime. A cloud Free Tier is subject to current provider eligibility and quotas; QEngine does not promise unlimited hosted inference.
- **Mobile boundary:** no new source file, package dependency, bundled model weight or Three.js runtime was added in this slice. Procedural output remains bounded and provider-free. Local diffusion is optional and requires a compatible local model/runtime and sufficient device or host memory/compute.

**Verification boundary:** explicit-seed replay, fresh default seeds, prompt-conditioned Loomis metrics, the eight-direction camera contract, offline audio generation, SVG/GLB structural checks and the existing generator suite are covered by the planning-adapter workflow. Prompt construction and procedural low-poly geometry do not prove photorealistic model fidelity. Actual local diffusion output review, model-specific reference/pose conditioning, GLB deformation/playback review and physical low-end Android inference remain separate acceptance gates.
## 19. Seed-conditioned local diffusion creative exploration — 2026-12-27

The existing local diffusion prompt adapter now uses the same generation seed for both art-direction exploration and the diffusion sampler.

- **Single generation seed:** Asset Studio chooses a fresh local seed when the seed field is empty, or uses the validated explicit seed. It passes that exact value into buildLocalDiffusionPrompt and the local image sampler; the returned seed remains attached to the imported asset name and summary.
- **Controlled exploration:** the canonical src/lib/localDiffusion.ts adapter hashes the normalized variation key, asset role, seed and variation axis to select deterministic composition, lighting and surface-detail guidance. A changed seed or prompt changes the exploration plan; the same seed, prompt and role replay the same prompt.
- **Constraint precedence:** when the prompt already specifies composition, lighting/time-of-day or material/finish, the corresponding exploration axis is locked to the brief. The variation layer never changes the selected camera preset. Role invariants preserve the character silhouette/identity, prop pivot, HUD safe areas, parallax depth order, tile seams, sprite bounds, atlas cell geometry and VFX frame boundaries.
- **Turnaround identity:** src/lib/localDiffusionTurnaround.ts passes the original brief as a shared variation key for all eight orthographic views. Thus composition/lighting/surface guidance remains constant across the set while the per-view inference seeds and camera yaw remain distinct. Reference conditioning remains capability-gated and best-effort.
- **Seamless roles:** tile and texture variants use uniform non-directional illumination and distributed micro-pattern guidance rather than directional lighting or a focal motif.
- **Validation:** focused tests prove same-seed prompt replay, changed-seed variation, preservation of explicitly stated composition/light/material constraints, common art direction across turnaround views, distinct camera prompts and rejection of invalid seeds.

This is controlled prompt variation layered on top of sampler noise, not a learned prompt encoder or a guarantee that every diffusion model will visibly obey the directives. Live model output, the eight actual view images, identity continuity and visual production quality still require runtime and human review.


## 20. Live diffusion, visual consistency and low-end Android acceptance protocol — 2026-12-27

This section defines the evidence required to move the local image pipeline from adapter/test readiness to product acceptance. Unit tests that mock `fetch` are necessary but are not live inference evidence.

### 20.1 Live local runtime gate (P0)

**Topology and privacy**
- Run `stable-diffusion.cpp` on a user-owned workstation or GPU host on a trusted private LAN. Keep model weights, VAE, text encoder and runtime outside the repository and browser bundle.
- Configure the runtime to listen only on loopback or the trusted LAN interface. The QEngine adapter rejects public hosts; do not tunnel the inference endpoint through a public relay.
- Allow only the exact QEngine origin in the runtime's CORS configuration. Do not use wildcard origins with credentials. Do not expose the inference host to the public internet.
- Record runtime build/version, model filename + SHA-256, model license/source, VAE and text-encoder versions, quantization, GPU/VRAM, system RAM, OS, API base URL (redact local IP if the report will be public), and capability response.
- Verify the loaded model reports `img_gen` and `webp`; verify reference-image conditioning separately. A successful HTTP response without a loaded model is a failed gate.

**Execution**
1. Open the deployed or local QEngine web app from the target browser origin and confirm the local host is reachable without mixed-content, CORS or private-network permission errors.
2. Generate one scene, one character, one prop and one HUD asset with distinct semantic prompts. Use an explicit seed for repeatability and then a fresh seed for variation.
3. Repeat the same prompt + same explicit seed twice. Compare output hashes and decoded pixels. Exact pixel equality is expected only when the same runtime/model/hardware/determinism conditions support it; otherwise record sampler determinism limitations and compare semantic/layout consistency.
4. Keep prompt constant and change only seed. Verify the output changes meaningfully, not only its filename/metadata.
5. Keep seed constant and change a meaningful prompt attribute (e.g. red cloak to blue armor, forest to desert). Verify the requested semantic change appears in the image.
6. Import each result through the existing Asset Studio parser, reload the project and verify the asset remains intact. Record output format, dimensions, byte size, generation latency, seed and model/runtime identity.
7. Test server unavailable, model unloaded, CORS denied, request timeout, abort, malformed response and output over the configured limit. Every failure must be visible/actionable and must never trigger a remote/paid fallback.

**Pass criteria**
- A real model is loaded and its identity is recorded; at least one image is produced by that model from QEngine, not a fixture.
- All four roles generate valid importable assets; changed prompts and changed seeds produce relevant visible differences.
- Same-seed replay behavior is documented for the exact runtime/model/hardware.
- No prompt, reference image or output is sent to a public inference host; no API key is required.
- All failure cases are handled without crashing the app or silently switching providers.

### 20.2 Eight-direction character consistency gate (P0)

Use a fixed reference brief with at least three identity anchors (e.g. facial feature, asymmetric costume marker and held prop/grip), a declared style, a declared lighting setup and an explicit master seed. Generate all eight views through the sequential turnaround path.

**Required evidence per set**
- Eight original output images in canonical yaw order: 0°, 45°, 90°, 135°, 180°, 225°, 270°, 315°.
- Master seed and eight derived inference seeds; model/runtime/version; whether `ref_images` was advertised and actually sent; image dimensions and hashes.
- A contact sheet for visual review, plus the original files (do not judge only a resized contact sheet).
- Reviewer score for each dimension: identity/face, costume and asymmetric markers, anatomy/proportions, held-item hand/grip, silhouette, camera yaw, scale/ground pivot, lighting/material/style continuity, clipping/occlusion. Score 0–4 with written defect notes.
- GLB round-trip in a real viewer/engine: skeleton hierarchy, joint deformation, inverse bind matrices, skin weights, animation track playback and foot/root stability.

**Pass criteria**
- Every requested direction is visibly distinct and correctly oriented; profile and rear views are not front-view variants or mirrored images.
- The same character, costume, asymmetry, prop and art style are retained across all eight views. No missing/duplicated limbs, swapped held-item hands, major costume drift, severe clipping or scale/pivot jumps.
- For production approval, each scored dimension must be at least 3/4 on every view; any critical identity/anatomy/grip/orientation failure rejects the set and requires regeneration/refinement.
- Reference conditioning is reported as unavailable when the model does not advertise it. Text-only fallback must not be described as identity-locked.

**Known limitation**
The current adapter reuses view 0 as the reference anchor for views 1–7 when supported, while deriving distinct view seeds and yaw prompts. This is best-effort image conditioning, not 3D pose control or a guarantee of identity. For reliable turnaround, prefer a model/runtime with supported pose/depth/edge conditioning or render views from one shared rigged 3D asset; do not fabricate a pass based on prompt text alone.

### 20.3 Low-entry Android acceptance gate (P0)

The Android device is the client/control surface, not the assumed diffusion compute host. The baseline path must remain usable when the local model host is unavailable.

**Test matrix**
- Physical device: record exact model, Android version, RAM/storage, browser version and available free storage at test start.
- Network: same trusted Wi-Fi/LAN, host unreachable, Wi-Fi interruption during generation, reconnect and retry.
- UI: open Asset Studio, configure endpoint, capability check, start/cancel generation, show progress/error, preview, import, save, reload and navigate away/back.
- Repeat at least 20 generate/import/preview cycles with the host connected; also perform a 30-minute foreground/background/navigation soak test.
- Test viewport sizes, portrait/landscape, keyboard open, browser zoom/font scaling, touch target reachability and no overlapping controls.
- Confirm model weights are never downloaded to the phone by the web app and that no large model is part of the initial bundle.

**Measurements to capture**
- Cold and warm app startup, time to interactive, UI long tasks, capability-check latency, generation wait time (reported separately from UI responsiveness), preview decode time, import/save/reload latency.
- Browser tab/app crashes, reloads, out-of-memory symptoms, failed requests, memory/CPU/battery observations where the platform exposes them, and asset storage growth.
- Compare against the same build with local diffusion disabled. Record before/after values; do not claim device acceptance without a physical-device run.

**Pass criteria**
- No crash, browser-tab eviction, stuck loading state, unresponsive controls or corrupted project after the repeat/soak run.
- UI remains navigable and cancellable while generation runs; failure/reconnect paths are understandable.
- When the host is unavailable, the offline procedural generator remains usable and the app does not attempt heavy on-device inference or remote/paid fallback.
- The initial web bundle contains no model weights; generation and asset imports obey the existing output-size limits and sequential memory-bounded turnaround behavior.

### 20.4 Evidence record (required before closing issues)

For each run attach: date/time; tested commit SHA; browser/device/OS; runtime/model/license/checksum; hardware/quantization; exact prompts and negative prompts; master and derived seeds; capability JSON with private details redacted; all eight original outputs; contact sheet; per-dimension score sheet; generation and UI metrics; import/reload result; console/network errors; CI run URLs; reviewer and final pass/fail decision.

Do not mark live diffusion, photorealism, eight-view identity, GLB animation or low-end Android as accepted based on mocked unit tests, prompt inspection, procedural SVG output, or workflow status alone.


### 20.4 Inspector persistence and image cancellation
- Local single-image generation now owns an AbortController from capability negotiation through the image request. The UI exposes an explicit cancel action and checks the signal again after optional pixel refinement and before staging the result.
- An aborted request must not append an Inspector item. Runtime failure and malformed or oversized output must likewise leave the Inspector queue and Project Asset Library unchanged.
- Generated Inspector assets remain temporary until the user chooses **Simpan … ke pustaka**. This explicit action feeds the existing byte/signature inspector, SVG sanitizer, checksum builder, storage limits and IndexedDB write transaction; the canonical asset record records `source: generated`.
- Acceptance requires exact byte and SHA recovery after a full browser reload and reopening the same local project. A successful Inspector-stage assertion alone is not durable persistence evidence.
- Browser automation may verify AbortSignal behavior, IndexedDB persistence, the 384px/4-step Low-RAM policy and Lighthouse thresholds. It does not replace a physical itel A70 RAM/thermal/long-soak run or live diffusion model inference.

### 20.5 Automated Low-RAM regression coverage
- Browser E2E simulates `navigator.deviceMemory = 2` before application initialization on a narrow mobile viewport. Acceptance checks that Asset Studio enables Low-RAM automatically, selects 4 base steps and disables second-pass refinement.
- The canonical settings sanitizer additionally enforces a 384px image cap, 4 denoising steps and refinement off when Low-RAM mode is enabled, regardless of invalid persisted settings.
- Three-run Lighthouse mobile audits and browser viewport assertions are synthetic performance evidence only. They cannot establish physical Android memory pressure, sustained thermal behavior or runtime model inference.

### 20.6 Automated acceptance evidence — 2026-12-27
- Tested PR head `c3198d8baf33d958be3937931c1b3067152b7b09` passed all five CI workflow families, including Chromium desktop/mobile E2E and three-run Lighthouse thresholds.
- The E2E path verified local generation → Inspector → explicit save to Project Asset Library → canonical `source: generated` record → exact downloaded bytes → full reload → reopen the same local project → restore preview and identical bytes.
- A mocked runtime 503 and user cancellation both left the Inspector count unchanged; image AbortSignal unit tests verified pre-aborted and in-flight cancellation. Existing malformed WebP/oversize validation and crafted HTML rejection remain enforced before persistence.
- Three Lighthouse samples scored Performance 99 each with LCP below 1.92 seconds, CLS/TBT zero, and 50,304 bytes unused JS. Device-memory simulation confirmed Low-RAM auto mode at `deviceMemory=2`, 4 base steps and refinement off; canonical budget sanitizer enforces the 384px image cap.
- These results complete the automated CI/browser acceptance for this follow-up. They do not prove live model inference or physical itel A70 memory/thermal performance; attach user-host/device evidence before declaring those gates complete.

## 9. Art-style intelligence and visual quality contracts

`server/creativeVariation.ts` is the canonical owner of deterministic art-direction profiles. It resolves a requested style into a coherent rendering contract rather than treating the style name as decorative prompt text.

Supported profile families include photorealistic, semi-realistic, anime/cel, pixel art, watercolor, hand-painted, low-poly, stylized 3D, isometric, comic ink, dark fantasy, vector-flat and clay/toon. Unknown styles remain `adaptive` and must not be silently relabeled as a known style.

Each profile supplies:
- Rendering language and surface treatment.
- Form/anatomy construction guidance appropriate to the style.
- Edge hierarchy and material response.
- Explicit visual quality checks that can be reviewed against generated artifacts.

Rules:
- Loomis, Vilppu, Bridgman, Reilly, Asaro, Hampton and related methods are construction aids, not art-style labels and not proof of image quality.
- Apply humanoid anatomy only to actual character subjects; props, coins, tiles and environment assets must not inherit a human rig.
- Explicit user style, subject, palette, camera, action and exclusions remain hard constraints.
- Variation may explore composition and secondary treatment but must not mix incompatible rendering languages or alter the requested identity.
- Profile quality checks are acceptance criteria for review, not evidence that a renderer passed them.
- Live diffusion, 2D/3D export, rigging and mobile performance require independent artifact/runtime evidence; a generated prompt plan alone cannot satisfy those gates.


## 10. Zero-service-cost local AI capability policy

`src/lib/localAiCapabilities.ts` is the capability inventory and routing policy for the serverless, local-first baseline. It distinguishes:
- **Built-in in-process:** user-scoped lexical memory, client-side constructive drawing, procedural game assets, offline audio synthesis and procedural video animation. Deterministic prompt analysis is in the QEngine app process, not guaranteed to be client-only.
- **Optional local companion:** image inference through the existing user-owned loopback diffusion process. It is opt-in, requires local model weights and a running local service, and is not described as serverless.
- **Not integrated:** neural speech recognition, neural speech synthesis, full computer-vision inference and embedding/vector retrieval. These remain unavailable until a compatible in-process/WASM runtime, model/license review, resource budget and tests are supplied.

Routing defaults to in-process capabilities only. App-process analysis is disabled in strict no-server mode unless explicitly enabled; a deployed app process may be remote. Optional companions require explicit opt-in. Missing capabilities return unavailable; they must not trigger a remote API fallback, hidden download, or fake/simulated success. Every registry entry declares zero service fee and forbids external-network execution.

The existing `aiLearningMemory.ts` provides bounded lexical note retrieval, not embedding-based semantic search. `conceptIntelligence.ts` provides deterministic heuristic prompt analysis, not a neural LLM. Procedural audio/video/3D-proxy output must not be described as neural generation or production-ready output. Runtime status is not proof of visual quality or target-device performance.

License gate: review source-code license, model-weight license, tokenizer/voice assets and training-data provenance separately before adding any third-party runtime or model. Do not vendor model weights into the web bundle or repository.


## 11. Browser-local neural runtime selection and resource guard

The selected runtime candidate for the first neural inference path is **Hugging Face Transformers.js** (Apache-2.0 runtime) backed by ONNX Runtime Web. It supports browser-side NLP, vision, audio and multimodal pipelines with WASM/CPU fallback and optional WebGPU acceleration. This is a candidate selection, not a claim that the runtime is installed. The package is intentionally not added to dependencies in this change because the repository uses a frozen Bun lockfile and this environment cannot regenerate it; adding only a package.json entry would break reproducible CI.

Before the runtime is installed, `src/lib/localAiRuntimePolicy.ts` provides local-only device capability detection plus the tested, fail-closed device and model budget policy. Hardware signals are read in memory and are never transmitted or persisted:
- Unknown memory receives a conservative 128 MiB model ceiling.
- Reported memory at or below 2 GiB disables neural model execution.
- Low-RAM mode clamps model allowance to 64 MiB.
- 4 GiB devices are limited to 128 MiB; 6 GiB to 384 MiB; larger devices to 768 MiB.
- Embedding/audio and vision tasks receive tighter budgets than language models.
- WebGPU is selected only when available, not in data-saver mode, and reported memory exceeds 4 GiB; otherwise WASM/CPU is selected.
- Worker concurrency is capped at two.
- Model files must already be local. Automatic downloads, remote model loading, external network access and remote fallbacks are disabled.

These are conservative admission-control heuristics, not measured memory guarantees. Real limits must be tuned from physical-device profiling. Browser-reported memory is approximate and may be unavailable. Runtime code, WASM binaries, model weights, tokenizer and model-specific licenses still require review and local packaging before inference can be marked available.

Model weights have their own license and acceptable-use terms, separate from the Apache-2.0 runtime. Model download can be a one-time user-controlled setup step only if the user chooses it; fully offline operation requires preloading the model and runtime assets locally.


## Third-party source intake: Wan2.2 and adjacent local-generation references

### Wan2.2 archive decision (2026-12-27)

The supplied `Wan2.2-main.zip` was inspected (102 archive entries, approximately 8.52 MB). It contains inference source, examples and documentation, but no model checkpoints/weights. Its `LICENSE.txt` is Apache License 2.0. Its Python package requires PyTorch 2.4+, Transformers, Diffusers, Accelerate, OpenCV, FlashAttention and related dependencies; optional speech-to-video adds further dependencies. The prompt-extension implementation has two materially different routes: local Qwen model inference, or DashScope API access requiring a credential. Only the former is compatible with the zero-service-fee/no-provider policy.

**Decision: reference/adaptation candidate; do not vendor the Wan2.2 Python tree or install its dependency stack into the QEngine web application.** Wan2.2 is a video-generation model family, not a general still-image, sprite-sheet, UI, procedural geometry or game-asset generator. The official TI2V-5B path documents a 24 GB GPU requirement for its 720p example. The A14B video/animation variants are substantially more demanding. This is not viable for the target low-entry Android device and does not satisfy the requirement for on-device generation on that device.

The current canonical QEngine video adapter is `src/lib/localVideoDiffusion.ts`, which talks to a separately running loopback `sd-server`-compatible `/sdcpp/v1` job API and validates WebM output, size, cancellation and job state. Wan2.2's Python CLI is not API-compatible with that contract. Do not claim it is connected merely because both projects generate video. A future optional workstation adapter may be considered only after a real local host exposes a documented, authenticated/local-only API that passes the existing capability, output validation, cancellation, CORS/private-network and asset-import contracts. Do not introduce a remote inference fallback.

For QEngine's eight-direction character assets, Wan2.2 may at most provide optional motion/reference footage for offline frame extraction; it does not replace the existing identity-locked image turnaround workflow, orthographic camera contract, per-view validation or sprite-atlas export. No Wan source files, weights, npm packages, Python packages, services, or credentials were added to QEngine in this intake.

### Ten mature open-source reference candidates (not a popularity ranking)

| Repository | Useful capability to study | Integration decision / license caution |
|---|---|---|
| [ComfyUI](https://github.com/Comfy-Org/ComfyUI) | Local graph-based image/video/audio/model workflows and API patterns. | Study workflow/API interoperability; GPL-3.0 means do not copy code into differently licensed QEngine files without a deliberate license decision. |
| [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp) | Native C/C++ local inference, quantization and low-memory GPU/CPU backends. | Highest-priority runtime reference for the existing local companion boundary; MIT. Verify exact model and endpoint support at runtime. |
| [InvokeAI](https://github.com/invoke-ai/InvokeAI) | Canvas, inpainting, regional control and workflow UX. | Study interaction patterns; Apache-2.0 repository. Avoid duplicating its whole application/runtime. |
| [Wan2.2](https://github.com/Wan-Video/Wan2.2) | High-quality text/image-to-video and character motion workflows. | Optional workstation video reference; Apache-2.0 code, but inspect each model/checkpoint and auxiliary asset's terms separately. |
| [HunyuanVideo-1.5](https://github.com/Tencent-Hunyuan/HunyuanVideo-1.5) | Image/text-to-video and distilled inference paths. | Reference only pending model-specific license review; published minimum is 14 GB NVIDIA GPU memory with offload, so not a low-end/mobile runtime. |
| [VideoX-Fun](https://github.com/aigc-apps/VideoX-Fun) | Modular image/video training and inference pipelines, including Wan-family workflows. | Study adapters/workflows only; Apache-2.0 repository does not automatically settle every upstream model's license. |
| [Blender](https://github.com/blender/blender) | Full 3D modeling, rigging, animation, simulation and physically based rendering. | External workstation asset-production tool; GPL-3.0. Do not vendor the application into the browser bundle. |
| [BlenderProc](https://github.com/DLR-RM/BlenderProc) | Scriptable procedural scenes, camera sampling, physics, PBR and photorealistic dataset/render output. | Strong offline asset/reference-render pipeline; GPL-3.0. Evaluate a separate tool invocation rather than copying its code into QEngine. |
| [ACE-Step 1.5](https://github.com/ACE-Music/ACE-Step-1.5) | Local music generation and audio editing. | Optional workstation audio candidate; repository MIT, but check each checkpoint/model card and its terms before commercial use. |
| [AudioCraft](https://github.com/facebookresearch/audiocraft) | MusicGen/AudioGen model architecture and audio tokenization. | Code MIT, published model weights CC-BY-NC 4.0; those weights are not suitable for a blanket commercial-use promise. |

### Assimilation rules

- Prefer adapting stable interfaces, prompt-conditioning ideas, test patterns and workflow schemas over copying entire upstream applications.
- Keep one canonical QEngine owner per responsibility: `creativeVariation.ts` for structured art direction, `aiLearningMemory.ts` for user-scoped memory, `localDiffusion.ts` / `localVideoDiffusion.ts` for local inference adapters, `offlineGameGenerator.ts` for deterministic procedural assets, and the existing asset import/manifest pipeline for validation and persistence.
- Every new runtime/model requires separate review of code license, model-weight license, auxiliary assets, hardware floor, runtime format, offline behavior, security boundary, mobile resource budget and repeatable tests.
- No service fee does not mean zero compute cost, zero hardware requirement, zero storage requirement or automatic commercial rights. Offline model weights must be downloaded/preloaded by the user and remain on their device or local workstation.
- Never label procedural placeholders as neural outputs, and never claim photorealism, identity consistency, eight-view completeness or rigged 3D from prompt text alone; inspect generated artifacts and run acceptance tests.

### User-owned repository intake — 2026-12-27

The linked account exposes several potentially relevant user-owned repositories. The following is a README-level discovery pass only; it is not yet a file-by-file code adoption or license approval:

| Repository | README-level capability signal | Safe next step |
|---|---|---|
| [MungilEngine](https://github.com/bowoheru37-crypto/MungilEngine) | React/TypeScript authoring, Kotlin Android host, Express API, C99/WASM runtime, Mungil typed compilation and MBIN2 direction. | Compare canonical prompt contracts, typed serialization, WASM boundaries and tests. Preserve QEngine's existing Mungil work; do not transplant the full app or duplicate runtime. |
| [Mungil-engine-prompt-](https://github.com/bowoheru37-crypto/Mungil-engine-prompt-) | Mobile-first prompt-driven audiovisual studio, procedural art styles, image/music/video generation and asset metadata. | Audit prompt trait schemas, seed handling, generator ownership and mobile budgets against QEngine before any selective adaptation. |
| [graphics-design-editor](https://github.com/bowoheru37-crypto/graphics-design-editor) | Native Android graphics editor, layers, gestures, bitmap caching, undo/redo and performance/security patterns. | Reuse only isolated algorithms or UX patterns where QEngine has a demonstrated gap; inspect source license and Android dependency cost first. |
| [asset-craft-studio](https://github.com/bowoheru37-crypto/asset-craft-studio) | Sprite, tileset, tilemap, atlas, background-removal and asset import/export workflow. | Compare asset contracts and editor flows with QEngine Asset Studio; merge only missing capabilities into canonical owners. |
| [T3d-Engine](https://github.com/bowoheru37-crypto/T3d-Engine) | Repository is accessible, but README retrieval was unavailable in this pass. | Inspect repository tree and license before drawing capability conclusions. |

Rules for this intake:
- Repository access or README similarity is not proof that code is owned, licensed for reuse, compatible or production-ready.
- Before copying any file, record exact source path, commit SHA, license, copyright notices, dependencies, target QEngine owner, required modifications and tests.
- Prefer small algorithmic adaptations and contract-compatible interfaces; do not copy complete parallel engines, asset stores, prompt builders, caches or memory systems.
- No code from these repositories was copied in this README-level pass. No dependency or new runtime was added.


## 11. File-level assimilation review — Mungil-engine-prompt- (2026-12-27)

Reviewed source files at pinned Git blobs:
- `src/engine/generators.ts` — blob `3c3215fea0792f1a310ab7a606867dce374115db` (1,695 lines; 62,673 characters).
- `src/engine/characterParts.ts` — blob `4a3681628b2dcd1b2eda168b9cc0065e7a39a9cd` (884 lines; 30,213 characters).
- Root `LICENSE` — blob `89b0b045fd8339210a552754dc760d88df3932b8`; MIT license, copyright notice must accompany copied substantial portions.

### Adoption matrix

| Source area | Existing QEngine owner / overlap | Decision |
|---|---|---|
| Seeded character generation, traits, palettes and archetypes in `generators.ts` | `offlineGameGenerator.ts`, `creativeVariation.ts`, `constructiveDrawing.ts`, `promptSemantics.ts` | Do not copy the generator. Existing canonical path already combines semantic prompt features, explicit seeds, art direction and shared humanoid construction. |
| Music tracker / SFX / cutscene / terrain / prop / UI / scene generation in `generators.ts` | `offlineMusicSynth.ts`, `offlineVideoAnimator.ts`, `offlineGameGenerator.ts`, existing asset and world-document contracts | Do not import the suite wholesale. It is coupled to eight sibling modules in the source repository and would introduce a second set of generators and schemas. Each candidate must be compared against its existing QEngine owner before any selective algorithm port. |
| Character metrics and Canvas 2D accessory layers in `characterParts.ts` | QEngine's canonical humanoid mesh, SVG projection and skinned GLB output in `offlineGameGenerator.ts` | No direct transplant. The source is a stylized Canvas 2D renderer; it is not a photorealistic renderer or a replacement for QEngine's shared 3D mesh. Its accessory ideas may inform later visual QA, but code adoption is not justified without an identified missing feature and rendered-artifact comparison. |
| Uploaded-image cache / perspective ground marker | Existing asset import, preview and camera contracts | No copy: source cache and preview behavior must not create a parallel image cache or bypass QEngine's validated asset pipeline. |

The source generator exports a broad suite, but its imports include `artStyles.ts`, `binaryFoundation.ts`, `catalogs.ts`, `dimensionEngine.ts`, `githubConnectors.ts`, `humanoid3d.ts`, `qolbuSpace3d.ts` and `traitOptions.ts`. Copying only the top-level file would be incomplete; copying all dependencies would duplicate substantial existing QEngine responsibilities.

### Verified QEngine baseline relevant to this comparison

- `offlineGameGenerator.ts` is the canonical offline asset/game generator and already creates semantic scene assets, a shared humanoid mesh, an eight-direction orthographic atlas and separate camera-study atlas.
- Its existing tests verify same-prompt/same-seed replay, changed-seed and changed-prompt scene output, actual SVG data URL differences, sanitized SVG, shared mesh hashes across all eight yaw views, and GLB structure with a 29-bone skin and 19 animation clips.
- `constructiveDrawing.ts` owns the drawing construction planner and the Loomis, Vilppu, Reilly, Bridgman, Asaro, Hogarth and architectural method guidance. These are planning constraints and must not be described as proof of photorealistic pixels.
- `aiLearningMemory.ts` remains explicit user-taught, bounded lexical retrieval; it is not neural model training or autonomous self-learning.

### Outcome

No source code was copied from these two files in this pass. This is a deliberate no-duplication decision after file-level review, not a claim that all user-owned repositories have been fully audited. The MIT license is recorded; any future substantial code reuse must retain its copyright and license notice. Remaining candidate repositories and their individual files still require their own provenance, license, overlap and test review.


## 2026-12-27 — Additional rig validation and source-authorization update

The user confirmed that all connected GitHub repositories are their own projects and authorized selective source reuse. Missing root LICENSE files in those connected repositories alone are not a blocker; third-party content embedded within a repository still requires separate provenance review.

QEngine's existing offlineGameGenerator.ts now validates the canonical 29-bone rest rig before skin-weight generation, including canonical order/count, unique names, finite transforms, valid parent references, one root and seven bilateral mirror pairs. Bone names, parents and transforms are included in the mesh content hash. The existing generator test parses the generated GLB and checks the seven pairs. No second humanoid generator or new file was added.

The owned Mungil RGBA art-style/scene renderer remains an evaluated candidate, not an integrated feature. Its raster output and encoding path need a compatible QEngine asset contract, bounded mobile memory profile and perceptual regression tests before adoption.


## 2026-12-27 — Shared online/offline art-style contract

The art-style profile registry is now owned by the existing browser-safe `src/lib/constructiveDrawing.ts` module. The server creative-variation layer imports and re-exports the canonical resolver for API compatibility; it no longer owns a second profile registry.

The existing offline generator accepts optional `visualStyle`, resolves the same profile used by online creative variation, exposes the profile in `OfflineGamePlan`, and passes the selected style into constructive character drawing. Style palette families now select the base palette used by offline scene generation. Explicit colors detected in the prompt continue to override style palette defaults. Existing user memory remains advisory and lower priority than explicit prompt/style constraints.

The change reuses existing source/test files and adds no new runtime, dependency, service, model download or hosted provider fallback. The same prompt + explicit seed remains deterministic; callers omitting a seed receive a fresh seed through the existing seed factory.

### Verification boundary

The new tests cover profile-family selection, style-dependent palette divergence, explicit color precedence, propagation into the constructive drawing guide and deterministic profile resolution. These checks establish contract wiring and structural variation, not perceptual quality or neural photorealism. Exact-head CI, real-output diversity review, live local model inference and physical low-entry Android profiling remain separate acceptance gates.

## 2026-12-27 — Offline audio variation and determinism contract

Offline BGM and sound effects use the existing canonical synthesizer (src/lib/offlineMusicSynth.ts) and existing offline game asset builder. The seed passed into each audio render now includes the prompt fingerprint plus the variation seed and broad game context. Therefore a distinct prompt can affect the actual generated WAV bytes even when the prompts resolve to the same theme, genre, archetype and synthesis mode.

**Determinism rule:** same normalized prompt + same explicit variation seed + same generator options must replay identical audio bytes. A different prompt identity with the same numeric seed must not reuse the same audio seed. Omitted variation seeds continue to be generated by the existing fresh-seed factory. Explicit user constraints remain authoritative; randomization is limited to unconstrained creative dimensions.

**Evidence boundary:** byte-level divergence verifies that content conditioning reaches the audio payload; it does not prove musical quality, arrangement sophistication, non-repetitive long-form composition or professional sound design. These require listening tests and broader musical evaluation. The synthesizer is local and procedural, not a neural music model.

## 10. Prompt-conditioned offline audio contract

The canonical offline game generator (`src/lib/offlineGameGenerator.ts`) passes the user's full normalized brief to the single existing synthesizer (`src/lib/offlineMusicSynth.ts`). `resolveOfflineMusicMode()` recognizes explicit ambient, soundtrack and jingle requests before falling back to the gameplay archetype. The existing prompt parser derives music style and mood from the original brief. The game asset builder routes explicitly requested coin/collectible, laser/energy, UI click/tap and impact/explosion effects to the existing bytebeat formulas; otherwise it keeps the archetype default.

BGM and SFX seed derivation includes the prompt fingerprint, explicit variation seed and game context. **Required determinism:** identical prompt + options + explicit seed must replay identical WAV bytes. **Required diversity:** prompts with the same broad game classification but different meaningful details must affect the actual audio bytes and, when expressed, the composition mode/style/mood and effect family. Explicit constraints must not be randomized away.

This is procedural local synthesis and bytebeat, with no external provider, sample pack, service or neural model. The checks prove deterministic byte-level conditioning only; they do not certify musical taste, long-form arrangement, expressive instrumentation or photorealistic audio quality. Neural-quality music requires compatible local model weights and suitable hardware, which are not bundled or claimed here.

## 11. Bounded transparent-sprite alpha-edge cleanup

The existing `src/lib/proceduralRefinement.ts` exposes `refineProceduralRgbaAlphaEdges()` for post-processing image data that already has transparency. It propagates RGB from nearby nearly-opaque foreground pixels into transparent/soft-alpha fringe pixels within a maximum six-pixel radius (Asset Studio uses four). The helper never changes alpha, does not create masks or remove backgrounds, and leaves pixels outside its radius intact. It rejects buffers above 1024×1024 / one megapixel for predictable mobile scratch memory.

The existing Asset Studio WebP path applies this operation to character, prop, HUD, parallax, sprite, spritesheet, atlas and VFX roles, sharing a single decode/encode pass with the existing tile/texture seam operation. If Canvas/ImageBitmap or WebP encoding is unavailable, the original bytes and legacy asset summary are preserved. If the input is opaque or has no fringe requiring RGB correction, it is not re-encoded.

Tests in the existing `src/lib/localDiffusion.test.ts` cover determinism, unchanged alpha, unchanged input buffer, bounded radius and distant transparent pixels. This is edge-colour cleanup only; it is not background removal, segmentation, learned transparency, palette quantization, pixel-grid recovery or visual-quality certification.

## 17. Negation-aware art-direction conditioning

Palette and style inference must use the canonical positive-prompt semantics helper. A color term inside a negated clause (for example, `without red or blue`) is an exclusion, not a positive palette constraint. The offline generator must preserve the selected art-style palette unless the prompt contains a positive color/style instruction. Explicit prompt constraints remain higher priority than learned memory and creative variation. Regression coverage belongs in the existing offline generator test suite; do not introduce a parallel negation parser.

## 18. Built-in local production skills and user-taught memory

QEngine may ship a small immutable set of original production skill summaries inside the existing `src/lib/aiLearningMemory.ts` retrieval owner. These records are reference knowledge, not user memories: retrieve them only when prompt terms are relevant, label them as built-in, and never write them into user-scoped storage. User-taught preferences, decisions and techniques remain separately scoped, bounded and removable. Explicit prompt constraints outrank both sources. Skill guidance must remain advisory, bounded by the existing context budget, and must not be presented as neural inference or automatic model training.

The user's MungilEngine v1.2.0 knowledge pack is a source reference. Adapt useful workflows selectively; do not transplant its Android `StorageRepository`, `LocalAiCore`, or separate knowledge index into the QEngine web app. Keep one canonical memory/retrieval owner and test relevance, exclusion of unrelated skills, storage isolation and context-size bounds.

## 19. Multi-axis seeded art direction for local diffusion

The single local diffusion prompt builder in `src/lib/localDiffusion.ts` now derives seven bounded creative axes from the original prompt, asset role, shared variation key and explicit seed: composition, lighting, surface treatment, line language, art-director approach, silhouette strategy and detail density. The extra four axes were selectively adapted from the user's GenQ `creativeVariation.ts` reference; no second variation planner, provider registry or package was added.

Each axis is selected deterministically from a domain-specific option list. The canonical `hasPositivePromptMatch` helper is used for explicit-axis detection, so a negated phrase does not accidentally lock the axis as a positive request. Positive, user-specified composition, light, surface, line, art-direction, silhouette and detail constraints are retained instead of randomized. The same explicit set seed and variation key replay the same direction; a fresh generation seed explores a different interpretation. Explicit seeds remain available for reproducible builds.

Eight-direction turnarounds pass the shared set seed and original brief as the variation key to every view; the per-view sampler seeds and camera directions remain distinct. This keeps art direction stable across the eight yaw views while changing only view-specific camera/inference state. The extra axes are prompt conditioning, not proof that a diffusion model obeys them; decoded image comparison and human visual QA remain required.

Regression tests live in the existing `src/lib/localDiffusion.test.ts`; no new file or npm dependency.

## 20. Separate offline procedural video from local neural video

The local-AI capability registry distinguishes:
- `video`: built-in, in-process procedural animation/video via `src/lib/offlineVideoAnimator.ts`, which works without model weights or a local service.
- `neural-video-generation`: opt-in local companion inference via `src/lib/localVideoDiffusion.ts`, which requires a user-owned local service and compatible loaded model weights.

The new neural capability is deliberately unavailable by default. It becomes selectable only when the caller explicitly allows local companions; runtime capability/model checks must still pass before a request. It never falls back to a hosted endpoint, API key, credit or paid provider. The existing `vid_gen` adapter remains the only owner for local async video submit/poll/cancel and WebM validation.

The user's Library archive `Wan2.2-main.zip` contains the Wan2.2 Python reference repository and an Apache-2.0 source LICENSE. Its Python/Torch/distributed runtime, FlashAttention setup and model-specific dependency stack were not copied into QEngine's browser/mobile bundle. Instead, the existing `stable-diffusion.cpp` local companion route is the integration boundary: current upstream documentation lists Wan2.1/Wan2.2 task variants, including Wan2.2 TI2V 5B, behind the native `vid_gen` API. Required components differ by checkpoint: text encoder and compatible VAE are common requirements; some Wan2.2 A14B paths require separate high-/low-noise experts; S2V requires an audio encoder. The Wan2.2 VAE is specific to TI2V 5B; other Wan variants use their compatible VAE. Check the exact model card and component licenses/requirements before downloading weights.

This is a supported integration route, not evidence that a model is loaded in the user's environment. The archive did not contain model weights, and no live Wan2.2 inference/CORS/device benchmark was performed. Keep weights outside the QEngine repository and asset bundle. A local PC/GPU host on a private LAN is the practical route for larger checkpoints; low-entry Android retains procedural fallback and must not be assumed capable of running 5B/14B video models.

References: [Wan model guide in stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp/blob/master/docs/models/wan.md), [stable-diffusion.cpp async video API](https://github.com/leejet/stable-diffusion.cpp/blob/master/examples/server/api.md), and [Wan2.2 upstream repository](https://github.com/Wan-Video/Wan2.2).



## 22. Local GGUF language model companion — implementation checkpoint

The first neural text-generation adapter is the existing optional-companion boundary, implemented in `src/lib/localLlmCompanion.ts`. It targets a user-run `llama.cpp` `llama-server` process through its documented `GET /health` and `POST /v1/chat/completions` endpoints. The standard default server address is `http://127.0.0.1:9931`; QEngine deliberately permits loopback hosts only (`localhost`, IPv4 127/8 and IPv6 ::1), not arbitrary private-LAN or public hosts.

- No npm runtime dependency, Python stack, server binary, GGUF file, tokenizer, model download or provider credential is bundled.
- The local LLM capability is disabled by default and becomes available only when the caller explicitly allows a local companion. A health check is still required before generation.
- The adapter bounds prompt/message count, total input, output tokens, response bytes and timeout; it does not retry, download a model, or fall back to an online provider.
- Use a model whose own license and use terms fit the intended project; the `llama.cpp` MIT code license does not automatically license a GGUF model or tokenizer.
- Example local-only setup (use a trusted model file and keep the process bound to loopback):

```sh
llama-server -m /path/to/model.gguf --host 127.0.0.1 --port 9931 --cors-origins https://bowoheru37-crypto.github.io --no-cors-credentials
```

Set `--cors-origins` to the exact QEngine origin actually used in the browser. The upstream server documentation describes `/health` readiness and the OpenAI-compatible chat-completions endpoint; its CORS default must not be assumed safe for every configuration. Do not bind to `0.0.0.0`, port-forward the service, expose it publicly or enable tools/MCP just for this adapter.

**Integration boundary:** this commit adds the typed loopback adapter and registers it in the existing capability inventory. It does not yet connect a new Prompt Studio control or agent workflow to this adapter. The current lexical memory, deterministic prompt analysis and procedural generation remain the always-available offline path. Live GGUF inference, browser CORS behavior and generation quality remain unverified until a compatible user-owned local model and runtime are launched and tested.

Source references: [llama.cpp server API and default loopback endpoint](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md), [CORS origin option](https://github.com/ggml-org/llama.cpp/blob/master/common/arg.cpp).


## 23. Prompt Studio → local GGUF → offline game generation

Prompt Studio now exposes the registered GGUF companion through an opt-in local panel. It reads and writes the LLM endpoint inside the existing `qengine-local-ai-settings-v1` settings record; it does not create a second settings store. The endpoint is sanitized by the companion's loopback-only URL validator. The default is the documented `http://127.0.0.1:9931` llama-server address.

- The user explicitly starts a health check or prompt refinement. Only then does Prompt Studio send the composed brief and relevant user-taught notes to the selected local loopback endpoint.
- The original structured form remains unchanged. The local model result is shown as a separate reviewable candidate; it is not auto-applied or executed.
- The user can explicitly select **Gunakan hasil & generate game offline**. The generation callback carries a `localOnly` flag; the application bypasses authentication/provider calls and invokes the existing `generateOfflineGame` path directly.
- That offline path reuses the canonical prompt parser, art-style/construction plan, seeded procedural scene/character/audio assets and existing asset bundle. It does not perform neural image, music or video inference. Model output can improve the prompt text, but procedural output quality remains bounded by QEngine's implemented renderers.
- Local refinement is disabled when Prompt Studio detects credential-like patterns in the brief. The adapter uses no auth headers and refuses non-loopback endpoints. A local CORS configuration is still required for the exact page origin.
- User cancellation aborts the local request; an unavailable or unloaded model does not fall back to Gemini, OpenAI or any hosted provider.

**Verification boundary:** URL persistence/sanitization and local-only application routing are regression-tested; the Prompt Studio production build and browser E2E validate the UI shell. A real browser-to-llama-server CORS run, a loaded GGUF model, prompt quality review and physical mobile test are still required before marking live local inference accepted.


## 24. Browser Local Network Access permission for loopback AI

The GGUF companion is a local-network connection from a hosted QEngine origin. Chromium's current Local Network Access model gates requests from a public HTTPS origin to loopback destinations such as `127.0.0.1`, `localhost` and `::1` behind the `loopback-network` permission. These permissions are secure-context-only; current Chrome releases split loopback access from the separate `local-network` permission. See [Chrome Local Network Access guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access) and [Chrome's rollout notes](https://developer.chrome.com/blog/local-network-access).

Prompt Studio now queries the permission state when its UI mounts, but does **not** make a model/server request on page load. If the browser reports `prompt`, the UI explains the request and the user explicitly clicks **Periksa model lokal**; that gesture initiates the first `/health` request and allows the browser permission prompt to appear. A denied state disables the connection actions and shows the Site settings remediation. Browsers that do not expose this permission name are handled as unsupported; the explicit button still performs a normal CORS request.

The server must allow the exact QEngine HTTPS origin with `--cors-origins`. Do not depend on the deprecated Private Network Access preflight headers; current Chrome guidance uses browser-side Local Network Access permissions plus ordinary CORS response headers. The actual GitHub Pages origin + device browser permission flow remains a live acceptance gate; Playwright's local server fixture verifies only the application-side gesture/order and CORS integration.



## 25. Exact-head integration and browser QA checkpoint

At exact code head `6d5c00b8bd3dcd6bdea436f9f94a33c30c93b45e`, all six workflow families passed. The dedicated Chromium test covers the application-side GGUF → prompt review → offline generation route with a mock local endpoint, including prompt-wide secret scanning and the no-auto-connect-on-load rule. Three Lighthouse audits report median Performance 98, Accessibility 100, Best Practices 100, SEO 100, LCP 1,976 ms, CLS 0 and TBT 0 ms. These results do not prove inference with a real GGUF or access permission on a deployed HTTPS browser.

PR #116 remains Draft/open/unmerged. Live model quality, real llama-server CORS and Chrome `loopback-network` grant/deny behavior on GitHub Pages, output-artifact review and physical low-end Android profiling remain required acceptance evidence.


## 27. Exact-head prompt integrity and visual-advisory contract

The local GGUF companion produces only additive visual notes (512 token cap, 1,600 character cap). The original structured prompt is passed byte-for-byte to the offline game generator. Model notes are carried separately as `localRefinementContext`.

The canonical offline generator applies advisory cues only where they match supported environment semantic features and adaptive palette inference. `hasNegatedPromptMatch` from the canonical `promptSemantics.ts` prevents a model suggestion from reintroducing a feature explicitly excluded by the user. The source prompt continues to control game archetype, genre, theme/title, character requirement, camera/construction plan and difficulty. User-taught palette preferences and explicit prompt colors outrank the advisory. Separate visual/gameplay seeds ensure visual variation does not alter gameplay difficulty.

At exact code head `39dca569fd0dfd397041ed4367505c4943ea71cd`, all six workflow families and the new unit/browser regressions passed. Three Lighthouse runs report median Performance 99, Accessibility/Best Practices/SEO 100, LCP 1,890.65ms, CLS 0, TBT 0ms, and unused JS reduction 64.79%.

Live GGUF inference, deployed HTTPS-origin browser permission/CORS, human review of model suggestions and rendered assets, and physical low-end Android profiling remain unverified.


## 28. Capability-gated local image-to-video conditioning

The existing local video adapter (src/lib/localVideoDiffusion.ts) now accepts optional initImageDataUrl and endImageDataUrl inputs. These map only to the documented native vid_gen fields init_image and end_image; they are not sent as ref_images, because the current upstream API documents ref_images for MiniMax-H3 Ref2VA and says other video model families ignore it. The adapter requires the loaded model to advertise the corresponding features_by_mode.vid_gen capability before submitting a job.

Input images are restricted to PNG/WebP data URLs, strict base64 syntax, validated file signatures/dimensions, and the existing MAX_SINGLE_ASSET_BYTES budget. Unsupported capabilities and malformed inputs fail before video submission; no hosted fallback or automatic model download is attempted. Results expose whether first/last-frame conditioning was applied. Existing text-to-video behavior remains unchanged when both inputs are omitted.

This enables a documented I2V-capable path for compatible local Wan recipes, but it does not guarantee every Wan checkpoint supports both start and end frames. Check the active model's capabilities and exact recipe/component requirements. In particular, control-frame arrays remain a separate VACE path and are not substituted for ordinary Wan initial-frame conditioning.

Source contract checked 2026-12-27: https://github.com/leejet/stable-diffusion.cpp/blob/master/examples/server/api.md (video request fields and image encoding) and https://github.com/leejet/stable-diffusion.cpp/blob/master/docs/models/wan.md. Unit tests cover capability gating, request mapping and malformed-input rejection; live Wan inference and perceptual video QA remain open.


## CPU-first serverless execution and connector isolation — 2026-12-27

The browser-local model admission policy is CPU/WASM-first. Ordinary device detection must not call `GPU.requestAdapter()` or otherwise probe/activate a GPU. `detectLocalAiDeviceSignals()` therefore performs passive hardware inspection by default; a caller may request a capability probe explicitly after a user action with `{ probeWebGpu: true }`. Even when WebGPU is available, `resolveLocalAiExecutionPlan()` selects WASM/CPU unless the caller explicitly sets `preferWebGpu: true`, the model is already local, the resource budget passes, and data-saver mode is off. Devices reporting 2 GiB or less remain rules-only for neural inference under the current conservative policy.

The no-server baseline is limited to existing in-process browser capabilities: constructive art direction, procedural 2D/3D-proxy assets, bounded local memory, procedural audio and procedural animation. Neural GGUF/image/video companions remain opt-in and require a separately running user-owned process; they are not part of the serverless baseline. No model downloads, remote model loading, paid provider fallback, or external-network inference is allowed in strict local-only mode.

ChatGPT/GitHub connector use is a development-time control plane only: repository reads/writes, issue/PR updates and CI inspection. QEngine runtime does not import, invoke, depend on, or route generation through ChatGPT connector plugins. Connector calls are not part of user-device generation or application performance. Cloud CI may validate builds/tests, but generated application features must remain usable without the connector, cloud inference, or a QEngine backend. Cloud CI compute is not represented as user-device inference or as zero-energy computation.

Regression tests verify passive detection (zero GPU probes by default), explicit opt-in probing, CPU/WASM default routing even when WebGPU exists, and explicit WebGPU selection only when requested. These policy tests do not prove physical-device performance; Android RAM, thermal and latency profiling remains required.

## Prompt-conditioned character gear, handedness and turnaround QA — 2026-12-27

The canonical offline humanoid generator now treats held gear and anatomical hand selection as geometry-bearing prompt semantics. Supported profiles include sword, staff, hammer, bow, lantern, torch, shield, book/spellbook, orb, spear-family weapons and compass. The added Indonesian and English aliases are resolved in the existing profile parser; they do not create a second prompt registry or asset subsystem.

Explicit left/right hand wording moves the held prop into the corresponding side of the canonical character rig. Do not mirror a rendered frame to fake a camera turn. A valid turnaround must use eight yaw projections of the same source mesh, preserve face/costume/gear identity, preserve anatomical asymmetry and hand ownership, and keep camera elevation/projection studies separate from yaw directions. A prop-specific prompt must change the actual mesh profile rather than merely its text label or palette.

Regression coverage compares the eight `data-view` mesh hashes within each generated atlas and confirms a single shared identity mesh across the eight yaw groups. Across variants, left/right torch and each tested gear type (torch, shield, lantern, book, orb, spear and compass) must result in distinct mesh hashes at a fixed seed. These hashes demonstrate distinct procedural inputs/geometries; they are not a perceptual or artistic quality score.

The local diffusion adapter's existing `referenceImage`/native `ref_images` path remains the single reference-image conditioning owner. It is enabled only when `features_by_mode.img_gen.ref_images` is advertised by the loaded local model, and malformed image bytes are rejected. Reference conditioning can improve continuity for a compatible model but does not guarantee eight-view identity, pose accuracy or photorealism. Do not add a duplicate image adapter or send unsupported conditioning fields.

Exact code/test head `26463e667fa5632049eb575a940b287bd2c10ffb` passed all six CI workflow families. Planning adapter tests passed 315/315. Three Lighthouse audits reported median Performance 99, Accessibility/Best Practices/SEO 100, LCP 1,728.18ms, CLS 0, TBT 0ms, and 64.79% less unused JS than the recorded baseline.

Remaining acceptance evidence: real local model inference using a licensed, locally installed checkpoint; side-by-side human review of eight-view identity, silhouette, occlusion, grip, materials and anatomy; real HTTPS-origin local-model permission/CORS behavior; and physical low-entry Android resource, latency and thermal profiling. Procedural low-poly meshes are not to be described as photorealistic diffusion output.

## Geometry-only identity fingerprint — 2026-12-27

The offline humanoid mesh fingerprint is geometry/rig identity, not a material or palette fingerprint. It hashes vertex positions, skin joint indices and normalized weights, triangle topology, and bone hierarchy/transforms; per-face material colors are deliberately excluded. This prevents a palette change from being incorrectly counted as a distinct silhouette/mesh in eight-view QC.

The turnaround invariant is therefore: one character generation has one geometry fingerprint across all eight yaw groups; prompt changes to held gear or anatomical hand selection produce different geometry at a fixed seed. The current regression exercises left/right torch and torch, shield, lantern, spellbook, orb, spear and compass variants. The hash is a structural regression signal only; it does not score image realism, anatomy quality, grip, occlusion or perceptual identity.

At exact code head `c23c5921d273334c967117dccfcd06fb1ea97142`, all six CI workflow families passed; planning adapter 315/315 and Chromium desktop/mobile + Godot headless E2E passed. Three Lighthouse runs: median Performance 99, Accessibility/Best Practices/SEO 100, LCP 1,930.33ms, CLS 0, TBT 0ms, unused JavaScript reduction 64.79%.

## Seeded humanoid silhouette variation — 2026-12-27

The canonical offline humanoid mesh varies its actual geometry using a resolved geometry-profile key (semantic body build, hair/headgear/cloak, weapon/hand and Loomis metrics) plus the explicit variation seed. Equivalent resolved character profiles therefore replay the same geometry at a fixed seed even when prompt wording differs. Four bounded parameters affect width (±6%), height (±3%), shoulder proportion (±4%) and head scale (±3%). Existing semantic body-build profiles, Loomis-derived proportion bounds, rig topology, bilateral construction and gear/hand constraints remain authoritative; the variation is not arbitrary per-vertex noise.

Contract:
- The same resolved humanoid geometry profile and seed must reproduce the same source-mesh geometry fingerprint, even when only wording differs; the profile includes semantic body build, hair/headgear/cloak, held gear/hand and Loomis geometry metrics.
- A different variation seed should change the source-mesh fingerprint for the same character brief, while keeping the same semantic body-build category and supported gear selection.
- Every one of the eight yaw atlas cells must project the same source mesh and carry one shared geometry fingerprint. Camera/elevation/perspective studies remain a separate output.
- Mesh identity hashing excludes face material colors and includes geometry/rig structure; palette changes alone are not counted as silhouette diversity.
- These are bounded procedural shape variations. They do not prove semantic likeness, realistic anatomy, photographic materials, artist-level quality or diffusion-equivalent image generation.

The existing src/lib/offlineGameGenerator.ts and src/lib/offlineGameGenerator.test.ts remain the sole implementation/test owners. No new file, package, runtime, server, model weight or provider request is introduced.

## Primary-subject routing and humanoid output boundary — 2026-12-27

The shared drawing planner resolves the earliest positive *specific subject class* using the existing negation-aware prompt semantic matcher. Generic `character` / `karakter` is a humanoid fallback only when no specific class is identified. This keeps both “dragon character” and “character concept of a dragon” in the creature category, while a generic “character concept” can still use the humanoid fallback.

The offline game planner emits its existing humanoid GLB and canonical eight-direction humanoid atlas only for positively identified humanoid subjects. Explicit humanoid terms such as warrior/knight are included even when the generic word “character” is absent. Animal and non-humanoid creature prompts do not receive a misleading biped rig. Their dedicated species-specific mesh/rig generators remain future work and are not represented as complete.

Regression coverage includes subject precedence, generic-character fallback, negation, warrior output, and dragon/wolf non-humanoid routing. The canonical owners remain `src/lib/constructiveDrawing.ts`, `src/lib/offlineGameGenerator.ts`, and their existing test files. No additional QEngine source file, package, model weight, service, or server component was introduced.

## Bounded multi-angle camera coverage matrix — 2026-12-27

`src/lib/cameraDirections.ts` is the canonical descriptor-only owner for broader character camera coverage. `buildCameraCoverageDescriptors()` emits camera metadata without creating a renderer, scene graph, image batch or GPU workload.

The default coverage matrix is eight subject yaw directions (0°, 45°, 90°, 135°, 180°, 225°, 270°, 315°) × three camera elevations (10°, 25°, 45°) × two projections (perspective and orthographic) × two orbit modes (`fixed` and `per-direction`) = 96 descriptors. Callers may request a smaller matrix and must stay within the hard 96-view budget. The helper never starts rendering those 96 views; it describes them for a later, explicitly selected generation/rendering stage.

The two orbit modes are independent of subject yaw:
- `fixed` keeps a constant world-camera azimuth while the subject yaw changes.
- `per-direction` offsets the camera orbit by the subject direction, preserving a selected camera-relative framing across the turnaround.

Perspective descriptors derive vertical FOV from focal length and sensor height unless a validated explicit FOV is supplied. Framing distance accounts for subject bounding-sphere radius, aspect ratio and padding. Orthographic descriptors expose width/height from subject radius, aspect ratio and padding and do not claim a perspective FOV. Lens, elevation, aspect ratio, padding, subject radius, projection and descriptor-budget inputs are bounded and rejected when invalid.

This matrix is separate from the canonical eight-view sprite turnaround: the turnaround remains eight same-elevation orthographic yaw projections of one source mesh. Camera-coverage studies vary elevation, projection and camera orbit as independent axes. They must not be presented as eight additional rendered game assets or as visual/photorealistic acceptance evidence.

The existing `src/lib/constructiveDrawing.test.ts` owns the camera-matrix regressions and is now included in the `test:planning-adapter` script. Tests cover all 96 unique descriptor combinations, fixed versus per-direction orbit, 50mm/24mm FOV and framing math, orthographic extents, invalid input rejection and the view budget. The helper is plain TypeScript and introduces no Three.js dependency or new file.



## Camera coverage matrix and renderer boundary — 2026-12-27

The canonical camera module emits a bounded matrix of camera descriptors: eight subject-facing yaw directions × three elevation presets × two projection modes × two orbit modes (96 descriptors at defaults). The function does not render images; an asset renderer must consume the descriptors separately. The eight-direction sprite/mesh atlas remains one identity-locked subject with consistent source mesh, while camera orbit is an independent camera variable.

Perspective framing derives FOV from lens/sensor dimensions. Orthographic framing preserves the full subject bounds for portrait and landscape aspect ratios. Coverage IDs include normalized camera-orbit azimuth so distinct camera positions do not collide. The descriptor budget is capped at 96 and unsupported aspect/lens/elevation/projection options fail before output.

## Engine-ready visual QA rules — adapted from the user's Library skill pack

The existing built-in Prompt Studio knowledge notes now include compact production checks for:
- sprite cells: uniform geometry, safe area, pivot/feet baseline, consistent subject scale, padding, no divider lines or edge crossing; separate action families and assemble final atlases only after per-sheet QC;
- character turnarounds: viewer-relative asymmetry map, same anatomical hand for held items, verified grip/contact, genuine yaw rotation, no mirrored-sprite shortcuts;
- tiles: true 2×2 seam inspection and transition direction; only rotate tiles when baked lighting and gravity cues are non-directional.

These are advisory QA rules that complement actual byte/geometry validators. They do not turn procedural drawing into neural image generation and do not claim a rendered asset passed visual inspection.


## 2026-12-27 — Development continuity checkpoint (PR #116)

### Repository and review state
- Canonical workstream: `feat/art-style-intelligence-foundation` → `main`; PR #116 remains OPEN / DRAFT / UNMERGED. Do not promote to main until all exact-head gates pass and human review is complete.
- Last inspected PR head before this documentation checkpoint: `f56e25f13bf176a250a63ebc501dd075a741049e`.
- Exact-head checks at inspection: production build/PWA PASS; Prompt Studio static checks PASS; headless API PASS; MCP bridge/security/bundle PASS; repository/history scan PASS; Chromium desktop/mobile E2E IN PROGRESS; Pages deploy SKIPPED by workflow policy. This is a mixed/pending result, not a green release.
- Main was not modified. Preserve all commit history and continue on the existing feature branch.

### Delivered capabilities already present on the branch
- Canonical prompt and offline game generation; semantic prompt routing and seed-aware creative variation.
- Structured art-style profiles integrated into the existing constructive drawing and offline generator owners.
- Loomis/constructive anatomy guidance and bounded eight-direction character turnaround; separate 96-entry camera descriptor matrix (8 yaw × 3 elevations × 2 projections × 2 orbit modes). Descriptors do not themselves render images.
- Humanoid rig validation (29-bone contract, bilateral checks), multi-view consistency diagnostics and bounded asset refinement.
- Prompt-conditioned procedural BGM/SFX variation with same-input/seed replay and prompt-sensitive output tests.
- Existing local learning memory is user-taught bounded retrieval, not autonomous neural training. Local diffusion remains an optional adapter requiring user-owned local runtime and model weights.
- Existing docs record selective source/license review; no blanket copying of third-party code, models, datasets or assets.

### Visual Lexicon v2 — source handoff and integration gate
The user supplied the specification for a 170-term / 15-category visual lexicon, including prompt tokens, GPU cost, impact score, tier mode, scene tags and fake/baked/native implementation modes. The specification is now recorded as a user-provided requirement, but the three named source artifacts (`QEngine-Visual-Lexicon-v2.md`, `visual-lexicon-v2.json`, `visualLexicon.ts`) were not present in the connected Library search or repository tree inspected for this checkpoint. Do not claim their source code was imported or fabricate the 170 complete records from category summaries.
- Next: ingest the exact artifacts when available; validate 170 unique IDs, 15 category counts (sum 170), 147 prompt-eligible vs 23 runtime-only entries, token budget ≤900 chars, conflict groups, tier budgets (28/55/110), ten scene presets and fallback declarations.
- Integrate into the existing canonical prompt/art-style resolver and runtime policy; do not create a competing registry or duplicate generator.
- Add the real seeded texture bake path (albedo, normal, ORM, curvature, weathering masks) only after profiling the existing asset pipeline and choosing its canonical owner. Verify color spaces, deterministic seed replay, output dimensions, memory budget and Godot material compatibility.
- Godot fallback contract: Forward+ effects must map to baked/probe/fog alternatives for Mobile/Compatibility/Web; no silent loss of critical appearance.

### Current open issues — keep OPEN / PARTIAL
- #104 eight-direction visual generator/camera/animation: camera descriptors and humanoid turnaround foundations exist; rendered multi-view identity/perceptual review and non-humanoid rigs remain open.
- #105 procedural asset/audio quality and variation: prompt-conditioned deterministic variation exists; perceptual diversity/fidelity corpus and further asset/audio coverage remain open.
- #106 integration cleanup/security/mobile QA/production acceptance: cloud checks are not physical-device certification; Android low-memory/thermal/recovery profiling and full acceptance remain open.
- #109 local AI brain/memory/skills/self-repair: bounded user-taught retrieval and safe capability policies exist; autonomous learning/self-repair is not claimed; model/runtime/evaluation gates remain.
- #110 2D maps/sprites/animation: existing offline generation and sprite pipeline remain canonical; broader rendered asset validation remains.
- #111 3D scene/constructive drawing/audio/video: constructive drawing, rig and audio foundations exist; real 3D scene rendering, video model inference and perceptual acceptance remain.
Issues #104–#106 and #109–#111 must not be closed until their own acceptance criteria have evidence.

### Work ownership and no-repeat handoff
1. Start from this branch, latest PR head, this log, `docs/WEB_EXECUTION_LEDGER.md`, `docs/LOCAL_AI_GENERATION_CONTRACT.md`, and `docs/LOCAL_AI_OPEN_SOURCE_REFERENCE_AUDIT.md`; do not repeat broad source discovery unless a gap or changed upstream revision is recorded.
2. Before changing code, inspect the current canonical owner and its tests; reuse existing files and APIs. Record exact file paths, commit SHAs, source revisions, license/provenance decisions and test evidence.
3. Separate prompt-only concepts from runtime features. Separate deterministic replay (same prompt/version/seed) from creative diversity (changed seed or explicit variation index). Never promise different output for identical deterministic inputs.
4. Track each acceptance gate as PASS / FAIL / PARTIAL / NOT RUN, tied to exact commit SHA. Never transfer a prior SHA's green result to a newer docs or code commit.
5. No new files, packages, model weights, servers or paid-provider dependencies unless the canonical-owner audit proves they are necessary and records why.
6. Next sequence: ingest lexicon artifacts → validate/schema/map to canonical resolver → texture bake + Godot material fallback → prompt/seed perceptual corpus → camera/8-view visual review → low-end Android profiling → exact-head CI → update issues/PR.

### Honest capability boundary
Offline procedural generation, CPU-friendly deterministic transforms and browser-local workflows can be free of provider service fees. Neural image/video/audio quality still depends on compatible model weights, runtime, RAM/compute and licensing. No claim of premium-provider parity, photorealistic artist-level output, autonomous model training, or physical itel A70 performance is accepted without measured evidence.


## Continuity checkpoint — 2026-12-27 (exact head 4c7118499086346f02245df3e8a298d57ba750e1)

- PR #116 remains Draft/open/unmerged on `feat/art-style-intelligence-foundation`; no change was made to `main`. GitHub reports the PR mergeable and the branch is 45 commits ahead / 0 behind at the latest compare snapshot.
- Exact-head CI at `4c7118499086346f02245df3e8a298d57ba750e1`: Prompt Studio static checks, production site build, root React/PWA build, headless API smoke test, Chromium desktop/mobile E2E, MCP Bridge/security/Worker bundle, and repository/history scan all completed successfully (7 successful checks). GitHub Pages deploy/smoke test was skipped by workflow policy; it is not counted as a pass.
- Re-audited the canonical Prompt Studio local GGUF integration. `src/components/PromptStudioView.tsx` already uses `src/lib/localLlmCompanion.ts`, persists the loopback endpoint through `src/lib/localAiSettings.ts`, checks llama-server health, supports cancellation, blocks detected credential patterns, and treats model output as bounded additive context while keeping the original brief authoritative. Do not create a second local-LLM client, settings store, or Prompt Studio panel.
- Existing adapter tests cover loopback-only URL validation, health readiness, bounded OpenAI-compatible completion requests, malformed/oversized responses, cancellation, and timeout behavior. Mocked tests do not prove live GGUF inference, model quality, browser loopback permission on every target, or thermal/memory suitability on a physical Android device.
- Searched the connected ChatGPT Library for `QEngine-Visual-Lexicon-v2.md`, `visual-lexicon-v2.json`, `visualLexicon.ts`, and `bakeTextures.ts`; no matching source artifact was returned. The only Library search hit was an unrelated image. The branch tree also contains no Visual Lexicon implementation/source files. Do not fabricate the 170 term records or claim the texture baker is implemented.
- Next implementation gates: (1) obtain the actual three Visual Lexicon source artifacts and validate all 170 records, category counts, conflict groups, prompt eligibility, tiers and presets; (2) integrate into one canonical prompt optimizer/runtime material path with schema and regression tests; (3) implement seeded texture baking only after source schema validation; (4) run live llama.cpp / local diffusion tests with user-owned compatible models; (5) profile real low-entry Android hardware. No paid inference, silent remote fallback, or unreviewed model weights are permitted.
- No production source code was changed in this checkpoint; it records the fresh exact-head evidence and prevents duplicate implementation. Existing green checks are tied only to `4c7118499086346f02245df3e8a298d57ba750e1`.


## Visual generation reference audit — 2026-12-27

These repositories are evaluated as external references/adapters, not as permission to bulk-copy code. The integration rule is to reuse only a compatible algorithm or adapter, preserve QEngine's existing canonical owners, and review both repository and model-weight licenses separately.

| Reference | License observed | Useful scope | QEngine decision |
|---|---|---|---|
| [Material Maker](https://github.com/RodZill4/material-maker) | MIT | Procedural material/texture node graphs and painting | Use as workflow and material-graph reference; do not add its Godot app/runtime as a dependency. |
| [Infinigen](https://github.com/princeton-vl/infinigen) | BSD-3-Clause | Procedural photoreal 3D scenes, natural assets and material variation | Reference algorithms and scene decomposition; Blender/Python/compute footprint is not a mobile runtime dependency. |
| [THREE.Terrain](https://github.com/IceCreamYou/THREE.Terrain) | MIT | Browser-side procedural terrain and heightfield techniques | Reference for terrain/heightmap algorithms; retain QEngine's own terrain and scene contracts. |
| [ZzFXM](https://github.com/keithclark/ZzFXM) | MIT | Tiny JavaScript procedural music synthesis | Candidate for later A/B comparison with the existing offline music synthesizer; do not create a second audio engine without measured benefit. |
| [ComfyUI](https://github.com/Comfy-Org/ComfyUI) | GPL-3.0 | Node-graph local multimodal inference orchestration | Optional external local runtime only; no direct GPL source merge until repository license compatibility is confirmed. |
| [Hugging Face Diffusers](https://github.com/huggingface/diffusers) | Apache-2.0 | Modular image/video/audio diffusion inference | Reference for the existing local diffusion adapter; Python/PyTorch and model weights remain optional desktop-class resources. |
| [Open-Sora](https://github.com/hpcaitech/Open-Sora) | Apache-2.0 | Open video generation research and pipelines | Optional offline workstation reference; not a low-RAM Android runtime. |
| [FastVideo](https://github.com/hao-ai-lab/FastVideo) | Apache-2.0 | Video inference acceleration and post-training | Reference for a future optional accelerator adapter; requires compatible compute/model stack. |
| [ACE Music V1 Flash](https://github.com/ACE-Music/ACE-Music-V1-Flash) | Apache-2.0 | Local text-to-music model pipeline | Optional user-owned local model path; model weights and RAM/compute requirements must be checked independently. |
| [HeartMuLa / heartlib](https://github.com/HeartMuLa/heartlib) | Apache-2.0 | Open music generation, covers and audio codec models | Optional user-owned local audio model reference; not a dependency for zero-GPU procedural audio. |

License guardrails:
- A repository's code license does not automatically license its model weights, datasets, sample assets, checkpoints or hosted APIs.
- GPL-3.0 projects are not copied into QEngine source in this pass; an isolated external runtime is a separate decision and must be reviewed for distribution implications.
- Heavy diffusion/video/music models cannot be represented as "runs smoothly on itel A70". QEngine's CPU procedural path remains the guaranteed no-provider-cost fallback; local neural models are capability-detected and optional.
- No external repository code or package was copied into this checkpoint. The list is a vetted reference shortlist for targeted future adaptation, not an assertion that all ten projects have been integrated.

## PBR texture baking contract

`src/lib/bakeTextures.ts` now provides deterministic CPU-only map synthesis, bounded to 512×512 (potato/balanced/cinematic defaults 128/256/512) and cancellable by AbortSignal:
- Albedo: unlit sRGB surface color with deterministic material variation and weathering.
- Tangent normal: derived from the height field and tagged linear.
- ORM: R=AO, G=roughness, B=metallic, A unused; data tagged linear.
- Curvature: R=convex, G=concave, B=cavity.
- Weathering: R=edge wear, G=rust, B=grime, A=dust.
- Height: grayscale linear data.
- `bakePresetMaterialTextures` uses the same lexicon preset, tier and seed, and only enables effects whose tier mode is explicitly baked.
- `buildGodotPresetMaterialTres` creates a Compatibility-safe StandardMaterial3D template with explicit ORM channel mapping.

Important delivery boundary: this first baker returns raw RGBA map buffers and a .tres resource string. PNG/WebP encoding, wiring those files into GeneratedGame/bundledAssets, writing a complete Godot project folder, Godot import validation and actual visual review are not yet complete. Do not mark the export pipeline as finished until those gates pass.


## Supplied archive compatibility review — 2026-12-27

| Supplied archive | Evidence observed | QEngine decision |
|---|---|---|
| Wan2.2-main.zip | Apache License 2.0 code; PyTorch, torchvision, diffusers, transformers, accelerate, OpenCV and flash-attn dependencies; dedicated video diffusion pipelines | Retain as optional workstation reference only. It cannot meet the no-heavy-GPU / low-end Android / browser-offline target; do not add its dependency stack or model weights to core. Code license does not establish checkpoint, dataset or sample-asset rights. |
| grok-workspace.zip | No root license file found in archive; individual skill folders include MIT notices. Asset-core, sprite, map and video-to-sprite workflows depend on Grok Build Imagine tools and xAI server credentials. | Adapt platform-neutral QC ideas (identity anchor, locked camera, consistent frame bounds, tile seam checks, crop/pivot validation, explicit capability gates). Do not import Grok-only API calls, assume free inference, or copy the entire workspace. |
| mungil-genq-merged.zip | User-supplied project archive; no root LICENSE file found in archive. Contains humanoid, prompt director, variation, PBR, asset intake and QA implementations overlapping QEngine modules. | Treat as user-authorized source for selective comparison. Preserve QEngine canonical owners; port only demonstrably missing algorithms with provenance and regression coverage. Do not add duplicate panels, generators, registries or runtime pipelines. |

The current Visual Lexicon and CPU PBR baker are already integrated on PR #116. The baker returns raw RGBA buffers and Godot material text; PNG/WebP encoding, asset-store/package wiring, Godot import validation and visual acceptance remain separate gates. Do not claim full engine-ready texture export from the presence of the baker alone.

## Bounded local knowledge retrieval update — 2026-12-27

- Adapted the BM25 ranking method from the user's connected MungilEngine LocalAiCore LightweightKnowledgeIndex into the existing canonical QEngine aiLearningMemory retrieval function. It is blended with the existing cosine token/bigram/prefix score (55% cosine, 45% normalized BM25); no second knowledge store or index service was introduced.
- BM25 uses bounded token sequences, per-document term frequencies, document frequency, inverse document frequency and document-length normalization. Retrieval remains local CPU-only and deterministic, with a 64-note memory cap, a 2,000-character context cap, global preferences bounded to two entries and prompt-matched notes bounded to three.
- Generation exposure is not counted as positive feedback; user-taught knowledge and preferences remain separate from learned quality ratings. This is lexical retrieval, not vector embeddings, neural training or autonomous self-learning.
- Regression test checks that multi-term relevant Loomis guidance ranks above a long repeated-term stuffing document. Test is registered through the existing planning-adapter test command.


## Local knowledge retrieval and local GGUF input budget — 2026-12-27

- Canonical local knowledge retrieval now blends cosine lexical similarity (55%) with normalized BM25 (45%). BM25 adds term-frequency saturation, IDF and document-length normalization. The implementation is bounded, deterministic, CPU-only and reuses the existing user-scoped memory store.
- Built-in skill references and user-taught notes remain distinct. Generation exposure is not positive feedback. This is lexical retrieval, not neural embeddings, fine-tuning or autonomous self-learning; explicit user feedback is required for future preference learning.
- Local GGUF companion input limits: per-message 16,000 characters; total input remains 24,000 characters. This accommodates a bounded original brief plus up to 2,000 characters of advisory local memory without truncating the original brief. Oversized input is rejected with a clear UI explanation; no remote fallback.
- Chrome E2E grants local-network-access only to the isolated test origin. Production still requires explicit user permission for loopback requests. The model endpoint remains loopback-only and sends no provider API key.
- Latest exact code head passed all six workflow families, including local GGUF browser refinement, offline handoff and Lighthouse gates.

## 2026-12-28 — Visual Lexicon / generator status and acceptance boundary

- Current implementation baseline is PR #116 code head `aaf5bc3c4598e11d576db0dab28cc1d2a6493626`. Its six required workflow families passed. The documentation changes appended in this checkpoint require a new exact-head run.
- Prompt generation and runtime rendering remain separate responsibilities: prompt tokens are optimized by relevance/impact/character budget; runtime features are selected by GPU tier and engine capability. Never pass runtime-only terms as image-model instructions.
- Variation must be intentional and testable. Same prompt + same engine version + same seed should be reproducible for deterministic paths; a changed seed should alter controlled composition/material/detail parameters; changed semantic intent must alter the blueprint. Do not add random noise merely to claim diversity, and do not promise every output is unique.
- Generator routing must report capability truthfully: procedural CPU output, local neural inference, optional connected provider, or unavailable. Offline mode must not silently call a remote provider. A free software license does not mean model weights, hardware or inference are cost-free.
- Local memory retrieval is bounded lexical/BM25 retrieval, not neural embeddings, fine-tuning or autonomous self-learning. User feedback must be explicit and quality-scored; generation exposure alone is not positive feedback.
- Eight-direction output is a production contract, not an automatic guarantee of a photorealistic turnaround. Require identity anchors, consistent anatomy/wardrobe/materials, fixed frame bounds, view labels, camera model, scale/pivot metadata and cross-view QA before marking an asset game-ready.
- CPU PBR baking is implemented, but PNG/WebP encoding, asset-store/package wiring and real Godot import/round-trip remain incomplete. Do not claim complete export until those gates pass.
- Target-device readiness remains unverified until physical low-entry Android profiling records peak memory, CPU time, thermal behavior and cancellation/recovery. CI/browser emulation is not a substitute for device evidence.

## Visual Lexicon v2 — local prompt contract (2026-12-28)

- Local diffusion prompts resolve the shared 170-term lexicon and matching scene preset/tags. Selected prompt tokens are bounded to 900 characters and appended after the user's original brief, role-specific invariants, constructive drawing/Loomis guidance and camera contract.
- A separate total prompt-cap calculation reserves space before lexicon insertion. If the combined prompt still exceeds the existing hard limit, generation fails closed rather than silently truncating user constraints.
- Offline game plans carry the same preset identity, positive/negative guidance, selected term IDs and independent runtime term budget. These are explicit planning metadata; the current Canvas prototype must not claim to render every lexicon effect.
- Prompt optimization is a deterministic 0/1 knapsack over relevance/impact utility and exact token character cost, with mutually exclusive terms filtered before selection. Same lexicon version, prompt, tags and tier produce the same selected terms.
- Variation contract remains: same prompt/profile/seed/version is reproducible; a fresh seed creates a new exploration. Do not promise a different output for an explicitly repeated identical seed.
- The CPU PBR baker now samples periodic noise and wrapped derivatives so all six raw RGBA maps have matching opposite edges. The encoder, asset-store/package wiring and Godot import/round-trip are not yet complete.
- Strict local-only routing remains mandatory: no hidden remote fallback. Procedural CPU generation is free of inference-provider fees but is not equivalent to high-end neural image/video/audio inference; local neural models still require compatible host compute and user-provided model weights.
- Local image, turnaround and video generation share the Visual Lexicon preset/tag resolver. Positive terms are bounded and appended after the source brief; negative terms are merged with the user's exclusions first, followed by tag-specific lexicon constraints. User clauses are not silently replaced. Local video still requires an installed compatible model and host runtime; lexicon conditioning does not guarantee temporal coherence.


## PBR output integrity — 2026-12-28

The canonical CPU PBR baker now enforces duplicated border texels in its shared map-construction path before computing checksums. The same rule applies to all six maps (sRGB albedo; linear normal, ORM, curvature, weathering and height). This is a seam-integrity guarantee at the raw RGBA buffer boundary; it is not yet proof of lossless encoded PNG/WebP output or a Godot-imported texture round-trip.

Regression evidence: the previous Validate run found two exact-seam failures in `bakeTextures.test.ts` (352 passing, 2 failing). The implementation repair is commit `1848bf0773f00c10d8fae67bb1690a05642a3131`; exact-head CI remains pending. Preserve the test's strict edge equality and report only results from this exact commit.

 
## PBR texture output contract — 2026-12-28
 
- The canonical CPU baker produces six maps: albedo (sRGB) and normal, ORM, curvature, weathering and height (linear data).
- The browser encoder processes maps one at a time to limit transient canvas memory. PNG is mandatory for all numeric data maps. Optional lossy WebP is limited to albedo; never use lossy WebP for tangent normals, packed ORM, curvature, weathering masks or height data.
- Encoding rejects unsupported canvas/MIME behavior instead of silently changing formats. It checks dimensions and RGBA buffer size, output MIME, per-map byte ceiling, total-set budget and cancellation; canvas dimensions are released after each map.
- Persistence reuses QEngine's existing project assetStore and validated asset import path. SHA-256 content IDs make repeated same-content output addressable; already-present checksums are reused. Atomic IndexedDB batch writes remain responsible for quota and race checks.
- The encoder/persistence functions are available in the existing src/lib/bakeTextures.ts; they do not create a second generator, asset manifest or storage subsystem.
- This contract does not claim automatic scene/game reference assignment, Godot ZIP export, .tres import success, lossless perceptual quality for WebP albedo, or device-level memory performance. These require separate integration and acceptance evidence.
- Commits: 3d45c73d441dd28705212f3a035f9d27c4f0fe45 and b9967c0470b936ee758faa28a386837466431b86. Exact-head CI is pending for the latter; do not infer success from earlier commits.

 
### Encoder cancellation precedence — 2026-12-28
 
A pre-aborted signal must be honored before environment capability checks. The encoder now returns the cancellation failure even when called in a non-browser environment without Canvas. This keeps cancellation semantics deterministic and makes browser support errors distinct from cancelled work. Repair commit: 9d4af87763196eca6a79c1fe1a8122b780167110; exact-head CI pending.


## Baked texture serialization and persistence — 2026-12-28

- CPU-generated maps are encoded sequentially in the browser to bound transient mobile canvas memory. Albedo defaults to PNG and may opt into WebP; normal, ORM, curvature, weathering and height remain PNG/lossless.
- Encoded output is bounded by per-map and aggregate byte limits. The encoder checks cancellation before browser capability checks and between maps, validates map dimensions/buffer lengths and MIME, and releases canvas backing stores after each map.
- Persist through the existing `assetManifest` / `assetStore` path. Stable SHA-256 IDs allow content reuse; encoded bytes are re-inspected before persistence; data maps cannot use lossy encoding. Do not create a second texture registry or store.
- The asset-store/persistence path is present, but final GeneratedGame/Godot export binding and real Godot import/material round-trip still require acceptance evidence. Latest code commit: `c6d83244ca1c295f39ce231568217666a0401d1c`; exact-head CI was partly in progress and E2E was cancelled before tests at the recorded checkpoint.

## 2026-12-28 — Generation contract clarification

- Prompt selection and runtime selection remain separate: prompt terms are selected under the 900-character cap; runtime features are admitted under tier GPU budgets and conflict constraints. Runtime-only terms never enter image prompts.
- Variation semantics are explicit: identical prompt + profile + seed + lexicon version is reproducible; a fresh seed explores. Never fake diversity by changing only IDs/metadata. Evaluate rendered pixels/audio and semantic adherence.
- Eight-direction output means eight distinct camera yaw conditions sharing identity anchors, handedness, pose/wardrobe constraints and framing. Camera coverage descriptors are planning metadata; they do not themselves render images. Perspective, orthographic, isometric, top-down and elevation studies remain separate camera choices.
- CPU procedural PBR maps and audio have no inference-provider fee. Neural image/video/audio requires a compatible user-owned local host/model; no remote or paid fallback is allowed in strict local-only mode. Do not equate procedural fallbacks with frontier neural quality.
- Self-learning is bounded user-scoped retrieval and explicit feedback; no neural training, autonomous source-code mutation or model-weight self-learning is claimed. Self-repair must be reviewed, tested, reversible and user-approved.
- Current open acceptance gates: actual perceptual eight-view and seed-corpus review, GeneratedGame/Godot material binding and import round-trip, live local model smoke, and physical low-entry Android resource profiling.

## Local procedural PBR output and Godot package contract — 2026-12-28

- Asset Studio can bake six seeded PBR maps on CPU, encode them sequentially under a bounded byte budget, and persist them to the existing project-scoped content-addressed asset store.
- Data maps (normal, ORM, curvature, weathering, height) are PNG-only and lossless; albedo may use PNG or WebP. Cancellation and per-project persistence remain explicit.
- The Godot package action emits a ZIP with all six maps, one StandardMaterial3D .tres, JSON metadata and an import README. Paths must match canonical asset IDs, and SHA-256 is revalidated before download.
- The package is portable but does not automatically bind the material to a generated scene. A real Godot editor import/material round-trip is still required before declaring end-to-end asset integration complete.

 
## Persistent PBR set and export contract — 2026-12-28
 
- Each bake persists the six content-addressed image records through the existing project asset store, then writes one qengine.assets/v1 project JSON manifest containing deduplicated asset records and six role references scoped to the active game ID.
- Repeated map content may share one asset ID; the manifest references the same ID under distinct roles. This is why the set manifest is required and must not be replaced by filename parsing or a second registry.
- Project Asset Library treats project JSON as metadata/Data, not audio or image media.
- The standalone Godot PBR ZIP is built from the validated in-memory package input and includes six maps, a Compatibility-safe StandardMaterial3D .tres, channel/colour-space metadata and an import README. It does not automatically assign the material to a generated scene.
- Exact-head CI on 8089b92287b409909d4a11f5fbb94420789d8428 passed all six workflow families, including actual browser PBR bake/save/download/reload recovery and headless Godot project validation. The separate Godot PBR ZIP still needs a Godot editor import/material round-trip.
 
## External repository shortlist and license gate — 2026-12-28
 
The following ten repositories were screened as candidate references. This is a shortlist, not a claim that their code or model weights were copied into QEngine:
 
1. JesseRWeigel/sfxforge — MIT; procedural CPU sound effects, promising for low-cost audio algorithm adaptation.
2. remarkablegames/game-sounds — MIT; procedural game sound generation reference.
3. PrayerT/retro-sfx-gen — MIT; compact retro sound effects reference.
4. crgimenes/gion — MIT; procedural audio/DSP reference, but Go-specific implementation should be ported selectively.
5. Jaysmito101/TerraForge3D — MIT; procedural terrain reference, not a direct QEngine runtime dependency.
6. ModelTC/LightX2V — Apache-2.0; video-generation research/framework, but model compute and memory requirements are not low-end Android suitable.
7. osfv/talus — Apache-2.0; procedural texture/material reference with a neural model path; keep as optional workstation-local research, not a mobile default.
8. manankarnik/bevy_generative — dual Apache-2.0/MIT source licensing; Bevy-specific dependencies should not be imported into the QEngine browser runtime.
9. r2d2m/godot-procedural-generation — README describes MIT code and CC-BY 4.0 assets, but a root license file was not independently confirmed in this screen; do not copy assets/code until file-level license verification and attribution review.
10. JaySpiffy/GameAssetStudio — repository API reports no SPDX license assertion despite README licensing claims; model/weight licenses are separate and must be checked individually before any reuse.
 
- License applies separately to source code, assets, checkpoints, model weights, fonts and datasets. A repository-level MIT/Apache license does not automatically license bundled third-party weights/assets.
- No external repository code, model weights or assets were bulk-copied in this increment. The next selective candidates are the MIT procedural audio algorithms (SFXForge, game-sounds, retro-sfx-gen, gion) after file-level review, then adapt only compatible algorithms into the existing canonical QEngine audio generator.
- Talus and LightX2V remain optional external-host/workstation candidates; they are not a no-GPU mobile solution. Do not promise frontier neural image/video/audio quality from CPU procedural fallbacks.


## Repository license and suitability verification follow-up — 2026-12-28

The GitHub repository pages were inspected after the initial API metadata screen. Corrections and useful technical details:

- JesseRWeigel/sfxforge: MIT license file visible. 14 commits. Dependency-free CPU synthesis using shaped noise, damped modal resonators, tonal sweeps and granular scattering; integer seeds make takes repeatable and sequential seeds create varied footsteps/impacts/UI sounds. Strong next candidate for QEngine's existing procedural audio generator.
- remarkablegames/game-sounds: MIT. Pure Python standard-library synthesis without samples or Python dependencies; four audio styles; 44.1 kHz mono WAV masters, with OGG/MP3 conversion requiring FFmpeg. Its per-sound manifest tracks style, variant, duration, peak/RMS and seed; useful metadata/QC pattern.
- PrayerT/retro-sfx-gen: MIT. Pure Python, zero-dependency, 16 categories, deterministic WAV output and a separate QC script. Useful category recipes and automated audio-quality checks.
- crgimenes/gion: MIT. Go-based 8-bit sound effects and chiptune workbench/library. Port synthesis concepts only; do not add a Go runtime to the browser bundle.
- Jaysmito101/TerraForge3D: MIT. Cross-platform procedural terrain generation and texturing; inspect individual modules before adapting algorithms, rather than adding the desktop application as a dependency.
- ModelTC/LightX2V: Apache-2.0. Image/video/multimodal inference framework with few-step inference, quantization, caching, offloading and parallel execution. The framework license does not itself license every model/checkpoint; not a default low-end Android inference path.
- osfv/talus: Apache-2.0. A 23-million-parameter diffusion model for terrain heightmaps. Potential optional local workstation experiment, but CPU speed, RAM and target-device performance have not been benchmarked by QEngine.
- manankarnik/bevy_generative: dual MIT/Apache-2.0. Procedural maps, textures, terrain and planets; supports native and WASM targets but is a Bevy plugin. Port algorithmic ideas behind QEngine's existing interfaces, not Bevy runtime dependencies.
- r2d2m/godot-procedural-generation: source code MIT; bundled art assets CC-BY 4.0 and require attribution to GDQuest and contributors. Code and asset licenses must be handled separately.
- JaySpiffy/GameAssetStudio: Studio code is MIT, but model weights/add-ons have separate terms. Its README identifies Apache-2.0 and MIT weights alongside TangoFlux research-only terms, Stable Audio Community License limits and MiniMax H3 regional restrictions. Wan 2.2 14B and related models are not low-end Android defaults. Never infer that the MIT code license covers all bundled/downloaded weights.

No external code, checkpoint or art asset from this shortlist was copied into QEngine during this increment. The high-value next adaptation candidates are the CPU-only procedural audio algorithms and QC/seed manifest patterns from SFXForge, game-sounds and retro-sfx-gen, merged into the existing canonical QEngine audio generator without adding parallel registries or mandatory Python/Go runtimes.

## 2026-12-28 — Visual Lexicon PBR graph and offline/online contract

- PBR outputs stay under the existing CPU baker and existing asset/graph stores. The six texture maps and internal PBR-set JSON record are saved via the canonical assetStore; six game-role references are then synchronized into the existing project graph with revision compare-and-swap and bounded retries.
- Set identity is deterministic over material + preset + seed. The graph role prefix is pbr.<material>.<preset>.<seed>, with suffixes albedo, normal, orm, curvature, weathering and height. Same set updates only its own references; other materials/seeds coexist. New random seed means a new bake variant; explicitly reused seed/profile remains reproducible.
- PBR JSON is not a general imported project JSON feature. ZIP import/export accepts only the QEngine internal PBR metadata record after strict manifest validation and confirms every embedded map id is present in the surrounding archive. Arbitrary JSON remains out of the project asset allowlist.
- Prompt terms and runtime effects remain separately optimized; the 170-term lexicon remains 147 promptable / 23 runtime-only, with independent prompt and tier GPU budgets. Do not put runtime-only performance controls into image prompts, and do not pretend prompt tokens execute engine effects.
- Strict local-only mode still forbids hidden remote fallback. CPU procedural assets have no inference-provider fee but do not equal neural frontier quality. Neural LLM/image/video/audio inference requires a user-owned local model and compatible host resources. Memory remains bounded retrieval plus explicit feedback; no autonomous weight training or unreviewed source mutation is claimed.
- Exact code/test head 60614bc4e8a73826f74697867e213e55f78a9cd0 passed all six CI workflow families. Lighthouse three-run metrics: Performance 99/99/98, Accessibility/Best Practices/SEO each 100, LCP under 2.06 s on the CI profile, CLS 0 and TBT 0. This is CI/browser evidence only, not physical Android or perceptual art acceptance.
- Open release gates: scene/map/level and main Godot ZIP automatic material binding, Godot editor material round-trip, perceptual prompt/seed and eight-view review, live user-owned neural companion smoke, and physical low-entry Android RAM/CPU/thermal/recovery profiling.

 
## 2026-12-28 — Generator diversity and multi-view acceptance contract

### Reproducibility and variation invariants
- Same normalized prompt + same explicit seed + same generator version must reproduce the same plan and procedural artifacts.
- Same normalized prompt + a different seed may vary only approved creative dimensions (composition, palette, lighting, surface, silhouette, detail density, supported asset grammar); hard constraints, asset role, requested genre and required view coverage remain invariant.
- Materially different prompt intent must change at least one relevant semantic feature or generation parameter. A seed-only cosmetic change is not sufficient evidence of semantic responsiveness.
- Missing seed means a fresh variation salt; it must be recorded in the generation manifest so the output can be replayed.
- Deduplication is content-addressed at the asset storage boundary. Do not deduplicate distinct requested variants merely because their prompts match; do not preserve duplicate byte-identical assets under different names.
- Local-only mode must fail closed when a requested neural capability/model is unavailable. It may offer a clearly identified CPU procedural fallback only when the task contract allows that fallback; it must not silently call a paid/remote provider.

### Eight-direction and camera QA
- Required directions: front, front-right, right, rear-right, back, rear-left, left, front-left.
- Camera studies must record projection, yaw, elevation, focal length/FOV, framing and subject scale. Do not conflate camera orbit with subject yaw.
- A valid multi-view set must share stable identity anchors and proportion/scale references while allowing perspective and occlusion changes appropriate to each camera.
- Automated gates: all requested views present; unique view IDs; finite camera values; valid projection; bounded framing; consistent character construction profile; no missing output file.
- Perceptual gates: identity, anatomy, silhouette, material continuity, left/right feature placement, occlusion and gameplay readability. Passing descriptor tests alone is not a visual-quality pass.

### Self-learning and self-repair boundaries
- Memory is user-scoped, bounded and advisory. Only explicit feedback/teaching becomes durable preference knowledge.
- Learning may propose prompt rules, regression fixtures or reviewed patches; it cannot silently mutate source code, execute arbitrary repository content, install packages or alter model weights.
- Self-repair must be transactional: reproduce failure, isolate minimal patch, run targeted tests and security checks, preserve rollback evidence, and require human approval before merging or changing production data.
- Model weights, inference runtimes and source code have separate licenses and resource requirements. Verify rights per artifact; do not assume every weight is unrestricted.

 
## 2026-12-28 — PBR export integration and prompt variation acceptance

### Canonical PBR export contract
- The Asset Studio PBR package remains the one canonical baked set; it must not be copied into a second asset store.
- Main Godot ZIP accepts that same package as an optional input. Validate each of the six map blob digests against its persisted asset record before archive creation.
- Package the six maps, internal PBR manifest and generated StandardMaterial3D `.tres` into the existing Godot project archive.
- Bind the material to unassigned MeshInstance3D and MultiMeshInstance3D nodes in the main TSCN. Preserve explicit per-node `material_override` and `surface_material_override/<index>` assignments; use stable collision-free external resource IDs; update load_steps; repeated binding must not duplicate resources or lose node headers.
- Reject unsafe archive paths, path collisions, malformed TSCN headers and digest mismatch. The PBR output is not silently attached to a 2D scene.
- Automated unit and browser/headless checks passed on PR #116 head `02866127e76a61682038bffc8a6fe51f6fc997fd`; an actual Godot editor appearance/save/reopen review remains separate.

### Prompt / seed variation contract
- Same prompt and same seed replay the same plan; same prompt with a distinct seed must alter at least one supported actual creative parameter while preserving explicit subject/genre/asset role/colors/exclusions.
- Materially distinct prompt intent under the same seed must yield changed semantic signals and direction-conditioning content.
- These tests validate the plan and deterministic procedural paths; they do not claim neural image outputs are perceptually unique or equivalent to paid frontier models.
- Asset checksum deduplication stays at the asset-store boundary, not at the prompt identity boundary.

### Local AI boundaries
- Strict local-only mode remains fail-closed: absent model/runtime is reported, not silently redirected to a paid provider.
- Memory/skills are bounded and user-scoped; feedback may propose a prompt rule/test or reviewed code patch, not autonomous unapproved source mutation or model weight modification.
- User-owned local model smoke and physical device measurements remain explicit acceptance items.

 
## 2026-12-28 — Mainline integration receipt: Visual Lexicon / Prompt / PBR generator

PR #116 is merged to `main` with merge commit `ce2f90000311b090d0bc280105c6b2d86b3af580`. The merge commit has two parents; history was preserved.

The mainline now contains:
- 170-term Visual Lexicon v2 with 147 promptable / 23 runtime-only terms, scene presets, conflict resolution and independent prompt/runtime budgets.
- Prompt semantic conditioning, local-only capability/runtime boundaries, seeded variation contracts and regression tests.
- Existing user-scoped local memory, optional local GGUF/diffusion companion boundaries and CPU procedural asset/audio paths.
- CPU PBR six-map bake and canonical asset-store/project-graph persistence.
- Main Godot ZIP inclusion of baked PBR maps, metadata and StandardMaterial3D .tres; TSCN binding for unassigned 3D mesh nodes while preserving explicit per-node materials.
- Eight-direction/camera and constructive drawing planning descriptors.

Verification: exact PR head `6947d562723e1671eb31a2f076a834687f3b2eb2` passed all six PR workflow families. Exact main merge commit `ce2f90000311b090d0bc280105c6b2d86b3af580` passed all four push workflow families, including full browser E2E, Godot 4 headless validation, Lighthouse/Web Vitals and GitHub Pages deploy/smoke-test.

Still not claimed complete: neural frontier parity, live user-owned neural model quality, physical itel A70 profiling, real Godot editor PBR visual round-trip, and perceptual eight-view photorealism. Follow the corresponding open issues rather than treating these as CI-completed tasks.


## 10. Visual Lexicon quality profile propagation and exclusion precedence

- The existing QEngine quality profiles map to the shared Visual Lexicon tiers: `low-entry-android → potato`, `mid-mobile → balanced`, `desktop-ultra → cinematic`. Unknown/missing profile input fails toward the conservative `potato` tier in the mapping helper.
- Online server creative variation and offline game generation use the same mapping. An explicit offline Visual Lexicon tier override takes precedence over the mapped quality profile.
- Asset Studio passes the selected profile into local image diffusion, video diffusion, eight-view turnaround/regeneration and PBR baking. A detected low-RAM device may conservatively lower PBR baking to `potato` even when the selected profile is higher.
- Visual Lexicon prompt terms and runtime terms remain separate. Fake, baked, native/real and prompt-only buckets are recorded distinctly; a prompt-only or fake mode must not be described as a native runtime implementation.
- Online creative variation, offline generation and local diffusion tag extraction reuse the canonical token-boundary matcher and shared negation parser. Explicit negative clauses override earlier positive mentions and filter contradicted preset defaults; common Indonesian aliases are supported.
- The bounded plan receipt records lexicon version, selected tier, prompt character count, implementation-mode buckets and runtime cost/budget. It does not persist the full prompt, generated source, credentials or provider payload.


## 11. Role-aware visual term selection

- The canonical lexicon module provides a bounded role-to-tag vocabulary for character, prop, HUD, parallax, texture, sprite/spritesheet/atlas, tile, VFX, mesh, shader, video and web assets. The map reuses existing lexicon tags; it does not introduce duplicate terms or a new vocabulary store.
- Character anatomy terms are only added for explicit character prompts or the character role. Sprite/spritesheet/atlas formats do not automatically imply a humanoid subject. Audio-only asset tasks bypass visual lexicon planning entirely.
- Props, HUD and VFX receive role-appropriate relevance tags. Audio and source-code tasks do not receive visual asset role defaults.
- Explicit negative clauses filter both prompt-inferred tags and role/preset defaults.


## 12. Prompt Studio built-in Visual Lexicon knowledge

- Prompt Studio's immutable built-in skill retrieval includes a compact Visual Lexicon v2 guidance note. It points to the canonical lexicon owner, shared tier mapping, negation/role semantics and the distinction between promptable/runtime-only and fake/baked/real/prompt-only modes.
- The note is retrieved only when relevant, is not written into user memory storage, and does not replace generation-time plan compilation or runtime capability checks.

## 2026-12-28 — Visual Lexicon term-level negative constraint enforcement

- Added a shared term-level exclusion check to the canonical Visual Lexicon selector and runtime planner. Explicit negative clauses can now exclude a named term (including its label words and role tags) even when another positive/shared tag, such as outdoor, would otherwise select it.
- The online creative-variation path, offline game planner and local diffusion selector pass the original user prompt as the exclusion source. Runtime plans apply the same exclusion rule as prompt-term plans.
- Added online and offline regression coverage for 'no volumetric fog' and 'no ambient occlusion' while retaining valid outdoor lighting terms.
- No schema version, registry, asset store or runtime dependency was added.
- Previous exact-head verification on 716d0dade88b53f061d293697cf0499808c2b66d: Validate `52211824874` PASS; E2E `52211824865` PASS; Build/Deploy `52211824851` PASS; Agent API `52211824999` PASS; MCP `52211824886` PASS; Secret Scanning `52211824904` PASS.
- New term-level negative implementation is committed separately and requires a fresh exact-head CI run. Preserve manual live-model, perceptual, Godot editor and physical low-entry Android acceptance gates.

## 2026-12-28 — Exact-head acceptance: Visual Lexicon term-level negative constraints

- Code/test head: `3fc251bdd03feb65a832a7e8fce23a9e35a1e126` on `feat/visual-lexicon-ecosystem-v1` / PR #120.
- Validate QEngine Web — run `52212452142`: PASS (production build/typecheck, deterministic planning adapter and repository checks).
- QEngine Web E2E — run `52212452202`: PASS (Redis, IndexedDB, legacy PWA, React mobile/game/offline browser tests, Godot 4 headless validation, three Lighthouse audits and Web Vitals thresholds).
- Build and deploy QEngine Web — run `52212452225`: production build PASS; Pages deploy/smoke step SKIPPED by the workflow's expected PR policy.
- QEngine Agent API Container — run `52212452167`: PASS.
- QEngine MCP Bridge — run `52212452140`: PASS.
- Secret scanning — run `52212452155`: PASS.
- This exact head verifies deterministic single-view seed replay and term-level Visual Lexicon exclusions across online, offline and local diffusion planning. Negative term constraints do not remove unrelated positive role tags such as `outdoor`.
- The automated gates are complete for this head. Manual acceptance remains open: real user-owned local image/video model inference and visual review; actual eight-view identity/anatomy/silhouette/occlusion/camera inspection; Godot editor PBR save/reopen/export; physical low-entry Android RAM/frame-time/thermal/cancellation/recovery profiling.
- Main remains unchanged; PR #120 remains Draft. Do not close linked issues or claim frontier-model/photorealistic parity from CI.
