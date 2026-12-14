/**
 * QEngine 11-Layer Engine Architecture (Layers 0-10, 51 Systems)
 *
 * Calibrated for low-entry Android ARM64 mobile browsers (e.g. itel A70 360x740)
 * alongside Mid Mobile and Desktop Ultra reference targets:
 * - World Scale Kernel (Layer 0.1): Double Precision + Origin Rebasing (Cell 1km -> [-500, 500])
 * - Job Task Graph Scheduler (Layer 0.2): Topological wave scheduler with cycle detection (4..128 lanes)
 * - Memory Budget Allocator (Layer 0.3): Pool quotas (Textures, Mesh, Audio, Simulation, Shaders) + LRU eviction
 * - Deterministic Sim Clock (Layer 0.4): Fixed-step 1/60s accumulator with dt clamp + Q16.16/PRNG lock
 * - Asset Pipeline Validator (Layer 1.2 & 1.5): 12-layer PBR+ mobile packing + Texel Density/UV/Poly checks
 * - World Simulation Snapshot (Layer 2.1-2.3): 500m predictive chunks + 4-season solar climate + bounded ecosystem step
 * - Frame Graph Profiler (Layer 9.3): Live timed kernel benchmark across Shadow/AI/Physics/Stream/Render/Audio
 * - Quality Preset & Accessibility Profile (Layer 10.2 & 10.3)
 */

import { DeterministicPrng, QASM_PRESETS, compileQasm, fromQ16, mulQ16, toQ16 } from './qengineBinary';

export type QualityPresetId = 'low-entry-android' | 'mid-mobile' | 'desktop-ultra';

export type ColorBlindMode = 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';

export interface UserEngineSettings {
  qualityPreset: QualityPresetId;
  reducedMotion: boolean;
  colorBlindMode: ColorBlindMode;
  highContrast: boolean;
  targetFps: 30 | 60;
  telemetryOptIn: boolean;
  updatedAt?: unknown;
}

export const DEFAULT_USER_ENGINE_SETTINGS: UserEngineSettings = {
  qualityPreset: 'low-entry-android',
  reducedMotion: false,
  colorBlindMode: 'none',
  highContrast: false,
  targetFps: 30,
  telemetryOptIn: false,
};

export type MemoryPoolName = 'textures' | 'mesh' | 'audio' | 'simulation' | 'shaders';

export interface QualityPresetProfile {
  id: QualityPresetId;
  label: string;
  targetDevice: string;
  targetFps: 30 | 60;
  maxDpr: number;
  workerLanes: number;
  msaa3d: 0 | 2 | 4;
  pbrMaxLayers: number;
  maxPooledParticles: number;
  maxCrowdAgents: number;
  rendererBackend: 'gl_compatibility' | 'forward_mobile' | 'forward_plus';
  totalBudgetMb: number;
  poolBudgetsMb: Record<MemoryPoolName, number>;
}

export const QUALITY_PRESETS: Record<QualityPresetId, QualityPresetProfile> = {
  'low-entry-android': {
    id: 'low-entry-android',
    label: 'Low-Entry Android (itel A70)',
    targetDevice: 'ARM64 3-4GB RAM · 360x740 Portrait WebView/GLES3',
    targetFps: 30,
    maxDpr: 1.0,
    workerLanes: 4,
    msaa3d: 0,
    pbrMaxLayers: 2,
    maxPooledParticles: 32,
    maxCrowdAgents: 12,
    rendererBackend: 'gl_compatibility',
    totalBudgetMb: 160,
    poolBudgetsMb: {
      textures: 80,
      mesh: 28,
      audio: 20,
      simulation: 20,
      shaders: 12,
    },
  },
  'mid-mobile': {
    id: 'mid-mobile',
    label: 'Mid-Range Mobile 60Hz',
    targetDevice: 'Adreno/Mali 6-8GB RAM · WebGL2 / Vulkan Mobile',
    targetFps: 60,
    maxDpr: 2.0,
    workerLanes: 8,
    msaa3d: 2,
    pbrMaxLayers: 6,
    maxPooledParticles: 160,
    maxCrowdAgents: 120,
    rendererBackend: 'forward_mobile',
    totalBudgetMb: 768,
    poolBudgetsMb: {
      textures: 384,
      mesh: 160,
      audio: 64,
      simulation: 96,
      shaders: 64,
    },
  },
  'desktop-ultra': {
    id: 'desktop-ultra',
    label: 'Desktop Ultra Reference (16 GB)',
    targetDevice: 'Workstation GPU · 128-Thread Task Graph & 16GB Reference Budget',
    targetFps: 60,
    maxDpr: 2.0,
    workerLanes: 128,
    msaa3d: 4,
    pbrMaxLayers: 12,
    maxPooledParticles: 1200,
    maxCrowdAgents: 10000,
    rendererBackend: 'forward_plus',
    totalBudgetMb: 16384,
    poolBudgetsMb: {
      textures: 8192,
      mesh: 2048,
      audio: 1024,
      simulation: 3072,
      shaders: 2048,
    },
  },
};

export interface EngineSystemSpec {
  id: string;
  layer: number;
  name: string;
  features: string;
  whyRealistic: string;
  mobileStrategy: string;
  godotReference: string;
  runtimeKernel: string;
}

export interface EngineLayerSpec {
  layer: number;
  code: string;
  title: string;
  motto: string;
  systems: EngineSystemSpec[];
}

export const ENGINE_LAYERS: EngineLayerSpec[] = [
  {
    layer: 0,
    code: 'LAYER 0',
    title: 'Foundation',
    motto: 'Mesin Fisika Dunia',
    systems: [
      {
        id: '0.1',
        layer: 0,
        name: 'World Scale Engine',
        features: 'Double Precision, Origin Rebasing, Cell 1km',
        whyRealistic: 'Dunia 1000km2 tanpa floating point jitter atau error kamera.',
        mobileStrategy: 'Menggeser posisi relatif kamera ke sel 1000m [-500..500] lewat kernel QASM1 REBASE & Float64 CPU.',
        godotReference: 'engine/godot/core/math/transform_3d.h',
        runtimeKernel: 'WorldScaleKernel.rebaseOrigin',
      },
      {
        id: '0.2',
        layer: 0,
        name: 'Job System 128 Thread',
        features: 'Task Graph, Fiber, Dependency',
        whyRealistic: 'Memecah Physics, AI, Stream, Animation ke semua core CPU.',
        mobileStrategy: 'Wave topological scheduler adaptif (4 lane itel A70 hingga 128 lane desktop).',
        godotReference: 'engine/godot/core/object/worker_thread_pool.h',
        runtimeKernel: 'JobTaskGraphScheduler.schedule',
      },
      {
        id: '0.3',
        layer: 0,
        name: 'Memory Budgeting',
        features: 'Allocator per System, Auto Evict',
        whyRealistic: 'Kuota ketat Textures, Mesh, Audio, Sim dengan auto-evict sebelum OOM.',
        mobileStrategy: 'Batas perencanaan aset low-entry 160 MiB (80 MiB tekstur, 28 MiB mesh, 20 MiB audio); ini kuota engine, bukan klaim batas RAM proses browser.',
        godotReference: 'engine/godot/core/os/memory.h',
        runtimeKernel: 'MemoryBudgetAllocator.allocate',
      },
      {
        id: '0.4',
        layer: 0,
        name: 'Deterministic Sim',
        features: 'Fixed Point Q16.16, Seed Lock',
        whyRealistic: 'Replay, netcode, dan reproduksi bug 100% identik di setiap perangkat.',
        mobileStrategy: 'Fixed-step 1/60s clamped dt + Q16.16 & Mulberry32 seed lock + QEBN/WASM parity.',
        godotReference: 'engine/godot/core/math/random_number_generator.h',
        runtimeKernel: 'DeterministicSimClock + Q16.16',
      },
      {
        id: '0.5',
        layer: 0,
        name: 'Crash & Telemetry',
        features: 'Minidump, GPU Crash, Perf Capture',
        whyRealistic: 'Merekam error runtime, frame drop, dan laporan ringkas otomatis.',
        mobileStrategy: 'Tangkap error sandbox iframe ke /api/engine/telemetry tanpa data pribadi (ring buffer 32 entry).',
        godotReference: 'engine/godot/core/error/error_macros.h',
        runtimeKernel: 'TelemetryCaptureRing',
      },
    ],
  },
  {
    layer: 1,
    code: 'LAYER 1',
    title: 'Asset Pipeline',
    motto: 'Foto Nyata Jadi Game',
    systems: [
      {
        id: '1.1',
        layer: 1,
        name: 'Scan Pipeline',
        features: 'Photogrammetry, LiDAR, Quixel Bridge',
        whyRealistic: 'Batu, pohon, dan objek nyata masuk sebagai mesh padat teroptimasi.',
        mobileStrategy: 'Impor GLB/glTF tervalidasi + normal-map baking agar vertex tetap ringan di GPU mobile.',
        godotReference: 'engine/godot/scene/resources/mesh.h',
        runtimeKernel: 'parseGlbOrGltfInfo',
      },
      {
        id: '1.2',
        layer: 1,
        name: 'Material System PBR+',
        features: 'BaseColor, Normal, Rough, Metal, AO, Height, SSS, Clearcoat',
        whyRealistic: 'Hingga 12 layer material dengan subsurface kulit dan clearcoat cat.',
        mobileStrategy: 'Packing PBR 3-layer ringkas di GL Compatibility mobile; 12-layer penuh di Desktop Ultra.',
        godotReference: 'engine/godot/scene/resources/material.h',
        runtimeKernel: 'PBR_LAYER_CATALOG',
      },
      {
        id: '1.3',
        layer: 1,
        name: 'Virtual Texturing',
        features: 'MegaTexture 256K, Streaming Tile 128px',
        whyRealistic: 'Medan luas bertekstur tinggi tanpa lag atau kehabisan VRAM.',
        mobileStrategy: 'Atlas ubin 128px dengan LRU pool di dalam budget tekstur 80 MiB.',
        godotReference: 'engine/godot/servers/rendering/storage/texture_storage.h',
        runtimeKernel: 'MemoryBudgetAllocator(textures)',
      },
      {
        id: '1.4',
        layer: 1,
        name: 'Nanite/Lumen Style',
        features: 'Auto LOD, MicroPoly, GI RealTime',
        whyRealistic: 'Transisi LOD mulus tanpa pop-in dan pencahayaan pantulan alami.',
        mobileStrategy: 'Pemilih LOD 0..3 deterministik lewat instruksi WASM LOD_TIER + light probe ringan.',
        godotReference: 'engine/godot/scene/3d/mesh_instance_3d.h',
        runtimeKernel: 'QASM1.LOD_TIER',
      },
      {
        id: '1.5',
        layer: 1,
        name: 'Asset Validation',
        features: 'Texel Density, UV Check, Poly Budget',
        whyRealistic: 'Menolak otomatis aset boros poligon atau UV rusak sebelum masuk game.',
        mobileStrategy: 'Cek kepadatan texel, batas UV [0..1], poly cap, dan memori GLB sebelum render.',
        godotReference: 'engine/godot/editor/import/resource_importer_scene.h',
        runtimeKernel: 'validateMobileAssetBudget',
      },
    ],
  },
  {
    layer: 2,
    code: 'LAYER 2',
    title: 'World Simulation',
    motto: 'Dunia Hidup 24 Jam',
    systems: [
      {
        id: '2.1',
        layer: 2,
        name: 'World Streaming',
        features: 'Chunk 500m, Predictive, SSD Direct',
        whyRealistic: 'Bergerak cepat melintasi dunia tanpa layar loading.',
        mobileStrategy: 'Ring 3x3 chunk 500m berbasis vektor kecepatan untuk pre-evict & preload.',
        godotReference: 'engine/godot/core/io/resource_loader.h',
        runtimeKernel: 'stepWorldSimulationSnapshot',
      },
      {
        id: '2.2',
        layer: 2,
        name: 'Time & Climate',
        features: 'Sun, Moon, Star, Cloud Volumetric, Wind, Temp',
        whyRealistic: '4 musim dinamis: ketinggian matahari, suhu, awan, dan angin.',
        mobileStrategy: 'Kurva astronomi & suhu deterministik dengan fog eksponensial murah di shader.',
        godotReference: 'engine/godot/scene/3d/world_environment.h',
        runtimeKernel: 'computeClimateState',
      },
      {
        id: '2.3',
        layer: 2,
        name: 'Ecosystem Sim',
        features: 'Food Chain, Breeding, Migration, Death',
        whyRealistic: 'Rantai makanan predator-mangsa yang bereaksi terhadap musim.',
        mobileStrategy: 'Step agregat populasi O(1) per tick simulasi tanpa alokasi array baru.',
        godotReference: 'engine/godot/core/math/a_star_grid_2d.h',
        runtimeKernel: 'stepEcosystemTick',
      },
      {
        id: '2.4',
        layer: 2,
        name: 'Physics Simulation',
        features: 'RigidBody, Cloth, Fluid, Destruction, Erosion',
        whyRealistic: 'Tumbukan rigidbody, fraktur struktur, dan efek angin pada kain.',
        mobileStrategy: 'Fixed-step AABB/capsule solver + batas debris terpooling dengan target render 30 FPS yang stabil.',
        godotReference: 'engine/godot/servers/physics_server_3d.h',
        runtimeKernel: 'DeterministicSimClock',
      },
      {
        id: '2.5',
        layer: 2,
        name: 'Traffic & Crowd',
        features: '10.000 NPC, Job, Schedule, Memory',
        whyRealistic: 'Agen kota menjalankan jadwal kerja, pulang, dan memori kejadian.',
        mobileStrategy: '12 agen aktif terdekat dengan full AI + batch crowd imposter di jarak jauh.',
        godotReference: 'engine/godot/scene/3d/navigation_agent_3d.h',
        runtimeKernel: 'QUALITY_PRESETS.maxCrowdAgents',
      },
      {
        id: '2.6',
        layer: 2,
        name: 'Procedural Detail',
        features: 'Decal, Grass, Rock, Trash',
        whyRealistic: 'Detail permukaan jalan, retakan, rumput, dan genangan muncul otomatis.',
        mobileStrategy: 'Instancing prosedural berbasis seed sel 1km tanpa menyimpan mesh statis besar.',
        godotReference: 'engine/godot/scene/3d/multimesh_instance_3d.h',
        runtimeKernel: 'DeterministicPrng',
      },
    ],
  },
  {
    layer: 3,
    code: 'LAYER 3',
    title: 'Rendering',
    motto: 'Grafis Sinematik Efisien',
    systems: [
      {
        id: '3.1',
        layer: 3,
        name: 'Global Illumination',
        features: 'GI RealTime / Radiance Probes',
        whyRealistic: 'Pantulan cahaya tidak langsung antar dinding dan tanah.',
        mobileStrategy: 'Probe ambient + sky hemisphere di GL Compatibility tanpa raymarch berat.',
        godotReference: 'engine/godot/scene/3d/voxel_gi.h',
        runtimeKernel: 'GL_COMPAT_GI_PROXY',
      },
      {
        id: '3.2',
        layer: 3,
        name: 'Ray Traced Shadows',
        features: 'RT Shadows / Cascaded Mobile Proxy',
        whyRealistic: 'Bayangan tajam di dekat objek dan lembut di kejauhan.',
        mobileStrategy: '1-2 shadow cascade atau blob contact shadow pada Android entry-level.',
        godotReference: 'engine/godot/scene/3d/light_3d.h',
        runtimeKernel: 'ShadowPassBudget',
      },
      {
        id: '3.3',
        layer: 3,
        name: 'Ray Traced Reflection',
        features: 'RT Reflection / Cubemap Fallback',
        whyRealistic: 'Pantulan realistis pada kaca, air, dan bodi kendaraan metalik.',
        mobileStrategy: 'Fresnel skybox/cubemap reflection ringan dalam mobile_fx.gdshader.',
        godotReference: 'engine/godot/scene/3d/reflection_probe.h',
        runtimeKernel: 'mobile_fx.gdshader',
      },
      {
        id: '3.4',
        layer: 3,
        name: 'Atmosphere & Sky',
        features: 'ProceduralSkyMaterial, Rayleigh Haze, Horizon Fog',
        whyRealistic: 'Gradasi atmosfer senja, siang, dan malam berbintang.',
        mobileStrategy: 'Sky procedural single-pass + fog eksponensial berdasarkan jarak Z.',
        godotReference: 'engine/godot/scene/resources/sky_material.h',
        runtimeKernel: 'computeClimateState',
      },
      {
        id: '3.5',
        layer: 3,
        name: 'Water Simulation',
        features: 'Wave Crest, Depth Tint, Shore Foam',
        whyRealistic: 'Permukaan air bergerak responsif dengan efek buih tepian.',
        mobileStrategy: 'Vertex sine-gerstner 2-oktaf + foam threshold di fragment shader.',
        godotReference: 'engine/godot/servers/rendering/shader_language.h',
        runtimeKernel: 'Canvas/ShaderPass',
      },
      {
        id: '3.6',
        layer: 3,
        name: 'Hair & Fur',
        features: 'Strand Cards & Anisotropic Sheen',
        whyRealistic: 'Rambut dan bulu tidak terlihat kaku seperti plastik padat.',
        mobileStrategy: 'Alpha-tested card shell pada mobile; strand penuh di Desktop Ultra.',
        godotReference: 'engine/godot/scene/resources/surface_tool.h',
        runtimeKernel: 'PBR_LAYER_CATALOG',
      },
      {
        id: '3.7',
        layer: 3,
        name: 'Skin & Eye Shader',
        features: 'Subsurface Scattering & Cornea Specular',
        whyRealistic: 'Kulit tampak hidup dan mata memantulkan kilau cahaya.',
        mobileStrategy: 'Wrap-diffuse SSS approximasi 2-instruksi agar hemat ALU GPU Mali.',
        godotReference: 'engine/godot/scene/resources/material.h',
        runtimeKernel: 'PBR_LAYER_CATALOG(SSS)',
      },
      {
        id: '3.8',
        layer: 3,
        name: 'Post Process',
        features: 'ACES Tone Map, Bloom, Vignette, Accessibility Colorblind',
        whyRealistic: 'Kontras warna seimbang dan nyaman dibaca di layar smartphone.',
        mobileStrategy: 'ACES filmic + filter buta warna (Layer 10.2) dalam 1 pass tanpa DOF mahal.',
        godotReference: 'engine/godot/scene/resources/environment.h',
        runtimeKernel: 'AccessibilityFilterMatrix',
      },
    ],
  },
  {
    layer: 4,
    code: 'LAYER 4',
    title: 'Character & Animation',
    motto: 'Gerak Anatomis & Ekspresif',
    systems: [
      {
        id: '4.1',
        layer: 4,
        name: 'Facial Animation',
        features: 'FACS 52 Blendshapes & Viseme',
        whyRealistic: 'Ekspresi wajah karakter sinkron dengan dialog & emosi.',
        mobileStrategy: 'Subset 16 viseme utama untuk NPC jarak dekat; blendshape penuh di cutscene.',
        godotReference: 'engine/godot/scene/3d/mesh_instance_3d.h',
        runtimeKernel: 'AnimationTreeContract',
      },
      {
        id: '4.2',
        layer: 4,
        name: 'Motion Matching',
        features: 'Pose Trajectory Search & Blend',
        whyRealistic: 'Transisi lari, belok, dan berhenti tanpa patah-patah.',
        mobileStrategy: 'State machine berfitur velocity-blend di GDScript + Q16 interpolation.',
        godotReference: 'engine/godot/scene/animation/animation_tree.h',
        runtimeKernel: 'lerpQ16',
      },
      {
        id: '4.3',
        layer: 4,
        name: 'IK Full Body',
        features: 'Foot Locking & Hand Reach Solver',
        whyRealistic: 'Kaki karakter menapak tepat di tangga dan lereng tidak rata.',
        mobileStrategy: 'Analytic 2-bone IK pada raycast kaki hero saja.',
        godotReference: 'engine/godot/scene/3d/skeleton_ik_3d.h',
        runtimeKernel: 'TwoBoneIK_Q16',
      },
      {
        id: '4.4',
        layer: 4,
        name: 'Muscle Sim & Deform',
        features: 'Pose-Space Wrinkle & Volume Preserve',
        whyRealistic: 'Sendi siku dan bahu tetap berisi saat menekuk.',
        mobileStrategy: 'Dual-quaternion skinning ringan atau pose-driven normal wrinkle.',
        godotReference: 'engine/godot/scene/3d/skeleton_3d.h',
        runtimeKernel: 'DualQuatSkinning',
      },
      {
        id: '4.5',
        layer: 4,
        name: 'Damage & Wound',
        features: 'Hit Flash, Armor Dent & Scorch Mask',
        whyRealistic: 'Dampak serangan terlihat nyata pada objek dan karakter.',
        mobileStrategy: 'Uniform hit-flash + decal/palette swap tanpa realloc tekstur.',
        godotReference: 'engine/godot/scene/resources/shader_material.h',
        runtimeKernel: 'mobile_fx.gdshader',
      },
    ],
  },
  {
    layer: 5,
    code: 'LAYER 5',
    title: 'AI & Gameplay',
    motto: 'Agen Cerdas & Pertarungan Taktis',
    systems: [
      {
        id: '5.1',
        layer: 5,
        name: 'AI Perception',
        features: 'Vision Cone, Hearing Radius, Suspicion Decay',
        whyRealistic: 'Musuh bereaksi terhadap cahaya, suara langkah, dan garis pandang.',
        mobileStrategy: 'Staggered check tiap 4 frame dalam Job System agar hemat CPU.',
        godotReference: 'engine/godot/scene/3d/ray_cast_3d.h',
        runtimeKernel: 'JobTaskGraph(AI)',
      },
      {
        id: '5.2',
        layer: 5,
        name: 'Tactical AI',
        features: 'Cover Eval, Flanking, Squad Utility',
        whyRealistic: 'Kelompok musuh mencari perlindungan dan mengepung pemain.',
        mobileStrategy: 'Utility scoring terkuantisasi di Universal Game DNA `ai[]`.',
        godotReference: 'engine/godot/core/math/a_star.h',
        runtimeKernel: 'UniversalGameDNA.ai',
      },
      {
        id: '5.3',
        layer: 5,
        name: 'NPC Scheduler',
        features: '24-Hour Routine, Role & Memory',
        whyRealistic: 'Warga bekerja, makan, dan pulang sesuai jam dunia.',
        mobileStrategy: 'Evaluasi jadwal berdasar jam simulasi Layer 2.2 tanpa pathfinding penuh di luar kamera.',
        godotReference: 'engine/godot/core/object/object.h',
        runtimeKernel: 'computeClimateState(clock)',
      },
      {
        id: '5.4',
        layer: 5,
        name: 'Dialogue System',
        features: 'Context Graph + Gemini Story Hook + TTS Announcer',
        whyRealistic: 'Percakapan bercabang dan narator suara dinamis.',
        mobileStrategy: 'TTS di-cache LRU 16 entri di server (/api/games/tts) agar hemat kuota & data seluler.',
        godotReference: 'engine/godot/scene/gui/rich_text_label.h',
        runtimeKernel: 'GeminiTTS + UniversalDNA',
      },
      {
        id: '5.5',
        layer: 5,
        name: 'Physics Combat',
        features: 'Hitbox Impulse, Wall Penetration, Ragdoll',
        whyRealistic: 'Proyektil menghitung energi sisa dan impuls benturan fisik.',
        mobileStrategy: 'Dihitung deterministik lewat QASM1 `ballistic_penetration` & hit-stop camera kick.',
        godotReference: 'engine/godot/servers/physics_3d/godot_physics_server_3d.h',
        runtimeKernel: 'QASM1.ballistic_penetration',
      },
    ],
  },
  {
    layer: 6,
    code: 'LAYER 6',
    title: 'Audio',
    motto: 'Akustik Spasial Prosedural',
    systems: [
      {
        id: '6.1',
        layer: 6,
        name: '3D Audio HRTF',
        features: 'Binaural Panning, Distance Roll-off & Doppler',
        whyRealistic: 'Arah suara langkah dan proyektil terasa kiri-kanan-belakang.',
        mobileStrategy: 'Web Audio StereoPannerNode + Godot AudioStreamPlayer3D tanpa aset WAV raksasa.',
        godotReference: 'engine/godot/servers/audio_server.h',
        runtimeKernel: 'WebAudioSynthBank',
      },
      {
        id: '6.2',
        layer: 6,
        name: 'Reverb & Material',
        features: 'Room Raycast, Occlusion & Surface Damping',
        whyRealistic: 'Suara bergema di gua/ruangan dan teredam di balik tembok.',
        mobileStrategy: 'Low-pass filter & feedback delay ringan saat terhalang obstacle.',
        godotReference: 'engine/godot/servers/audio/effects/audio_effect_reverb.h',
        runtimeKernel: 'AudioBusBudget(24MB)',
      },
      {
        id: '6.3',
        layer: 6,
        name: 'Dynamic Music',
        features: 'Adaptive Intensity Tempo & Harmonic Stems',
        whyRealistic: 'Musik menanjak otomatis saat gelombang musuh memanas.',
        mobileStrategy: 'Synthesizer prosedural berbasis tension gameplay (0..1).',
        godotReference: 'engine/godot/scene/audio/audio_stream_player.h',
        runtimeKernel: 'CrossModalAudioEvent',
      },
      {
        id: '6.4',
        layer: 6,
        name: 'Foley System',
        features: 'Velocity Pitch Variance & Impact Layering',
        whyRealistic: 'Benturan pelan dan keras terdengar berbeda secara alami.',
        mobileStrategy: 'AudioStreamRandomizer di Godot & jitter frekuensi +/-8% di Web Audio.',
        godotReference: 'engine/godot/servers/audio/audio_stream.h',
        runtimeKernel: 'AudioStreamRandomizer',
      },
    ],
  },
  {
    layer: 7,
    code: 'LAYER 7',
    title: 'Interaction & Gameplay',
    motto: 'Mekanik Dunia & Kendaraan',
    systems: [
      {
        id: '7.1',
        layer: 7,
        name: 'Interaction System',
        features: 'Touch Context Prompts, Pickup & Inventory Graph',
        whyRealistic: 'Pemain langsung berinteraksi dengan objek di layar sentuh maupun keyboard.',
        mobileStrategy: 'Kontrol sentuh virtual >= 52px dengan pointercancel safety + node Workflow Editor.',
        godotReference: 'engine/godot/core/input/input.h',
        runtimeKernel: 'WorkflowMechanicGraph',
      },
      {
        id: '7.2',
        layer: 7,
        name: 'Survival System',
        features: 'Stamina, Thermal Budget, Crafting Loop',
        whyRealistic: 'Suhu cuaca Layer 2.2 mempengaruhi ketahanan dan strategi bertahan hidup.',
        mobileStrategy: 'State survival disatukan dalam Universal Game DNA v1.',
        godotReference: 'engine/godot/scene/main/node.h',
        runtimeKernel: 'UniversalGameDNA.gameplay',
      },
      {
        id: '7.3',
        layer: 7,
        name: 'Vehicle Sim',
        features: 'Raycast Suspension, Tire Friction, Drift Banking',
        whyRealistic: 'Kendaraan miring saat menikung dan memantul di permukaan kasar.',
        mobileStrategy: 'Model suspensi 4-titik deterministik dalam Q16.16 fixed-point.',
        godotReference: 'engine/godot/scene/3d/vehicle_body_3d.h',
        runtimeKernel: 'Q16.16 VehicleStep',
      },
      {
        id: '7.4',
        layer: 7,
        name: 'Crime & Law System',
        features: 'Heat Tier, Witness Propagation, Pursuit FSM',
        whyRealistic: 'Tindakan pemain memicu respon penjaga secara bertahap.',
        mobileStrategy: 'FSM bertingkat dengan cooldown patroli ringan.',
        godotReference: 'engine/godot/core/templates/hash_map.h',
        runtimeKernel: 'UniversalGameDNA.ai',
      },
    ],
  },
  {
    layer: 8,
    code: 'LAYER 8',
    title: 'Network & Persistence',
    motto: 'Keamanan & Sinkronisasi Cloud',
    systems: [
      {
        id: '8.1',
        layer: 8,
        name: 'Server Authoritative',
        features: 'Snapshot Delta, Prediction & Bounds Check',
        whyRealistic: 'Status skor, generasi game, dan validasi biner dikendalikan server.',
        mobileStrategy: 'SSE stream + validasi /api/dna/validate & /api/engine/verify-binary.',
        godotReference: 'engine/godot/modules/multiplayer/scene_multiplayer.h',
        runtimeKernel: 'POST /api/engine/verify-binary',
      },
      {
        id: '8.2',
        layer: 8,
        name: 'World Persistence',
        features: 'Cloud Firestore Sync, Delta Save, Local Offline Cache',
        whyRealistic: 'Game, leaderboard skor, dan pengaturan engine tersimpan lintas perangkat.',
        mobileStrategy: 'Firebase Auth + Firestore Eight-Pillars Rules (/games, /scores, /userSettings).',
        godotReference: 'engine/godot/core/io/file_access.h',
        runtimeKernel: 'gameRepository + Firebase',
      },
      {
        id: '8.3',
        layer: 8,
        name: 'Anti Cheat Kernel',
        features: 'FNV-1a Checksum, Strict Rules, Rate Limits',
        whyRealistic: 'Skor tidak valid, biner korup, dan penulisan ilegal otomatis ditolak.',
        mobileStrategy: 'Checksum FNV-1a pada QEBN/MGB1 + validasi tipe & batas Firestore Rules + rate limiter server.',
        godotReference: 'engine/godot/core/crypto/hashing_context.h',
        runtimeKernel: 'QEBN FNV-1a + firestore.rules',
      },
    ],
  },
  {
    layer: 9,
    code: 'LAYER 9',
    title: 'Editor & Dev Tools',
    motto: 'Produksi Terpadu di Browser',
    systems: [
      {
        id: '9.1',
        layer: 9,
        name: 'World Editor',
        features: 'Multi-Tab Web IDE, Scene Hierarchy & Node Inspector',
        whyRealistic: 'Ubah kode HTML5, .tscn, GDScript, Mungil, dan QASM1 langsung di HP/Desktop.',
        mobileStrategy: 'Panel mobile-tabbed di WebIdeView + live property editor.',
        godotReference: 'engine/godot/editor/editor_node.h',
        runtimeKernel: 'WebIdeView',
      },
      {
        id: '9.2',
        layer: 9,
        name: 'Cinematic Tools',
        features: 'Prompt-to-Scene, Cross-Modal Timeline, GLB Turntable',
        whyRealistic: 'Atur kamera, aset GLB, shader rim, dan event timeline lintas modal.',
        mobileStrategy: 'AssetStudioView turntable + WorkflowEditorView cross-modal matrix.',
        godotReference: 'engine/godot/scene/animation/animation_player.h',
        runtimeKernel: 'AssetStudio + WorkflowEditor',
      },
      {
        id: '9.3',
        layer: 9,
        name: 'Profiler Super Deep',
        features: 'Frame Graph Pass Timing, Pool Usage & Auto Diagnostics',
        whyRealistic: 'Lihat berapa milidetik tiap pass (Shadow, AI, Physics, Render) memakan frame.',
        mobileStrategy: 'Benchmark real-time <16.6ms di Engine Core & 5 self-test di Quality Center.',
        godotReference: 'engine/godot/core/profiling/profiling.h',
        runtimeKernel: 'runFrameGraphBenchmark',
      },
    ],
  },
  {
    layer: 10,
    code: 'LAYER 10',
    title: 'Accessibility & Polish',
    motto: 'Nyaman Untuk Semua Perangkat',
    systems: [
      {
        id: '10.1',
        layer: 10,
        name: 'Photo Mode',
        features: 'Pause Frame, Camera Freeze & PNG Snapshot',
        whyRealistic: 'Membekukan momen aksi game 3D untuk inspeksi komposisi visual.',
        mobileStrategy: 'Pause/Capture kanvas di Asset Studio & overlay kontrol tanpa beban memori ekstra.',
        godotReference: 'engine/godot/scene/main/viewport.h',
        runtimeKernel: 'AssetStudio Canvas Capture',
      },
      {
        id: '10.2',
        layer: 10,
        name: 'Accessibility',
        features: 'Colorblind Filter, High Contrast, Reduced Motion, 44px Touch',
        whyRealistic: 'Semua pemain bisa menikmati game meski sensitif gerak atau buta warna.',
        mobileStrategy: 'Tersinkronisasi ke root CSS class & tersimpan ke Firebase /userSettings/{uid}.',
        godotReference: 'engine/godot/servers/display_server.h',
        runtimeKernel: 'UserEngineSettings',
      },
      {
        id: '10.3',
        layer: 10,
        name: 'Quality Preset',
        features: 'Low-Entry Android (itel A70), Mid Mobile, Desktop Ultra',
        whyRealistic: 'Skala otomatis DPR, jumlah partikel, thread job, dan batas VRAM sesuai HP pengguna.',
        mobileStrategy: 'Default low-entry-android (DPR <= 1.0, 160 MiB planning budget, GL Compatibility, MSAA 0, 30 FPS target).',
        godotReference: 'engine/godot/core/config/project_settings.h',
        runtimeKernel: 'QUALITY_PRESETS',
      },
    ],
  },
];

export const TOTAL_ENGINE_SYSTEMS = ENGINE_LAYERS.reduce((sum, l) => sum + l.systems.length, 0);

// ==================== Layer 0.1: World Scale Kernel (Double Precision & 1km Rebase) ====================

export interface RebasedWorldCoord {
  cellX: number;
  cellY: number;
  cellZ: number;
  localX: number;
  localY: number;
  localZ: number;
  cellSizeMeters: number;
  maxLocalMagnitude: number;
}

export class WorldScaleKernel {
  readonly cellSizeMeters: number;

  constructor(cellSizeMeters = 1000) {
    if (!Number.isFinite(cellSizeMeters) || cellSizeMeters <= 0) {
      throw new Error('Cell size harus > 0 meter.');
    }
    this.cellSizeMeters = cellSizeMeters;
  }

  rebaseOrigin(worldX: number, worldY: number, worldZ: number): RebasedWorldCoord {
    if (!Number.isFinite(worldX) || !Number.isFinite(worldY) || !Number.isFinite(worldZ)) {
      throw new Error('Koordinat dunia harus angka finite.');
    }
    const cellX = Math.round(worldX / this.cellSizeMeters);
    const cellY = Math.round(worldY / this.cellSizeMeters);
    const cellZ = Math.round(worldZ / this.cellSizeMeters);
    const localX = worldX - cellX * this.cellSizeMeters;
    const localY = worldY - cellY * this.cellSizeMeters;
    const localZ = worldZ - cellZ * this.cellSizeMeters;
    const maxLocalMagnitude = Math.max(Math.abs(localX), Math.abs(localY), Math.abs(localZ));

    return {
      cellX,
      cellY,
      cellZ,
      localX,
      localY,
      localZ,
      cellSizeMeters: this.cellSizeMeters,
      maxLocalMagnitude,
    };
  }

  toWorldPosition(rebased: RebasedWorldCoord): { x: number; y: number; z: number } {
    return {
      x: rebased.cellX * rebased.cellSizeMeters + rebased.localX,
      y: rebased.cellY * rebased.cellSizeMeters + rebased.localY,
      z: rebased.cellZ * rebased.cellSizeMeters + rebased.localZ,
    };
  }
}

// ==================== Layer 0.2: Job System Task Graph ====================

export type EngineTaskDomain = 'Stream' | 'Physics' | 'AI' | 'Animation' | 'Audio' | 'Render';

export interface EngineJobNode {
  id: string;
  domain: EngineTaskDomain;
  costMs: number;
  deps: string[];
}

export interface ScheduledJobWave {
  waveIndex: number;
  lanesUsed: number;
  tasks: Array<{ id: string; domain: EngineTaskDomain; lane: number; costMs: number }>;
  waveCostMs: number;
}

export interface JobScheduleResult {
  workerLanes: number;
  totalTasks: number;
  waves: ScheduledJobWave[];
  criticalPathMs: number;
  serialCostMs: number;
  parallelSpeedup: number;
}

export const DEFAULT_ENGINE_TASK_GRAPH: EngineJobNode[] = [
  { id: 'stream-chunks', domain: 'Stream', costMs: 1.4, deps: [] },
  { id: 'input-sample', domain: 'Physics', costMs: 0.4, deps: [] },
  { id: 'physics-step', domain: 'Physics', costMs: 2.6, deps: ['input-sample', 'stream-chunks'] },
  { id: 'ai-perception', domain: 'AI', costMs: 1.5, deps: ['stream-chunks'] },
  { id: 'ai-tactical', domain: 'AI', costMs: 1.8, deps: ['ai-perception', 'physics-step'] },
  { id: 'anim-ik', domain: 'Animation', costMs: 1.6, deps: ['physics-step'] },
  { id: 'audio-hrtf', domain: 'Audio', costMs: 0.9, deps: ['physics-step', 'ai-tactical'] },
  { id: 'render-submit', domain: 'Render', costMs: 3.1, deps: ['physics-step', 'anim-ik', 'ai-tactical'] },
];

export class JobTaskGraphScheduler {
  static schedule(nodes: EngineJobNode[], workerLanes = 4): JobScheduleResult {
    const lanes = Math.max(1, Math.min(128, Math.floor(workerLanes)));
    const byId = new Map<string, EngineJobNode>();
    for (const node of nodes) {
      if (byId.has(node.id)) throw new Error(`Job duplikat: ${node.id}`);
      byId.set(node.id, node);
    }

    const remainingDeps = new Map<string, Set<string>>();
    const dependents = new Map<string, string[]>();
    for (const node of nodes) {
      for (const dep of node.deps) {
        if (!byId.has(dep)) throw new Error(`Dependensi job "${dep}" tidak ditemukan.`);
        const arr = dependents.get(dep) ?? [];
        arr.push(node.id);
        dependents.set(dep, arr);
      }
      remainingDeps.set(node.id, new Set(node.deps));
    }

    let ready = nodes.filter((n) => n.deps.length === 0).map((n) => n.id);
    const waves: ScheduledJobWave[] = [];
    let processed = 0;

    while (ready.length > 0) {
      // Execute up to `lanes` tasks per fiber wave
      const batchIds = ready.slice(0, lanes);
      const deferred = ready.slice(lanes);
      const waveTasks: ScheduledJobWave['tasks'] = [];
      let maxWaveTaskCost = 0;

      batchIds.forEach((taskId, idx) => {
        const node = byId.get(taskId)!;
        processed += 1;
        maxWaveTaskCost = Math.max(maxWaveTaskCost, node.costMs);
        waveTasks.push({
          id: node.id,
          domain: node.domain,
          lane: idx % lanes,
          costMs: node.costMs,
        });
      });

      waves.push({
        waveIndex: waves.length,
        lanesUsed: Math.min(lanes, waveTasks.length),
        tasks: waveTasks,
        waveCostMs: Number(maxWaveTaskCost.toFixed(2)),
      });

      const newlyReady: string[] = [];
      for (const completedId of batchIds) {
        for (const childId of dependents.get(completedId) ?? []) {
          const deps = remainingDeps.get(childId)!;
          deps.delete(completedId);
          if (deps.size === 0) newlyReady.push(childId);
        }
      }
      ready = [...deferred, ...newlyReady];
    }

    if (processed !== nodes.length) {
      throw new Error('Terdeteksi siklus dependensi pada Job Task Graph.');
    }

    const serialCostMs = Number(nodes.reduce((sum, n) => sum + n.costMs, 0).toFixed(2));
    const criticalPathMs = Number(waves.reduce((sum, w) => sum + w.waveCostMs, 0).toFixed(2));
    const parallelSpeedup = Number((serialCostMs / Math.max(0.01, criticalPathMs)).toFixed(2));

    return {
      workerLanes: lanes,
      totalTasks: nodes.length,
      waves,
      criticalPathMs,
      serialCostMs,
      parallelSpeedup,
    };
  }
}

// ==================== Layer 0.3: Memory Budget Allocator ====================

export interface MemoryAllocationEntry {
  id: string;
  pool: MemoryPoolName;
  bytes: number;
  pinned: boolean;
  lastUsedTick: number;
}

export interface MemoryPoolStatus {
  pool: MemoryPoolName;
  usedMb: number;
  budgetMb: number;
  utilizationPct: number;
  entries: number;
}

export class MemoryBudgetAllocator {
  private readonly budgetBytes: Record<MemoryPoolName, number>;
  private readonly entries = new Map<string, MemoryAllocationEntry>();
  private tick = 0;
  private evictedIds: string[] = [];

  constructor(preset: QualityPresetId = 'low-entry-android') {
    const prof = QUALITY_PRESETS[preset];
    this.budgetBytes = {
      textures: prof.poolBudgetsMb.textures * 1024 * 1024,
      mesh: prof.poolBudgetsMb.mesh * 1024 * 1024,
      audio: prof.poolBudgetsMb.audio * 1024 * 1024,
      simulation: prof.poolBudgetsMb.simulation * 1024 * 1024,
      shaders: prof.poolBudgetsMb.shaders * 1024 * 1024,
    };
  }

  private usedBytesInPool(pool: MemoryPoolName): number {
    let total = 0;
    for (const item of this.entries.values()) {
      if (item.pool === pool) total += item.bytes;
    }
    return total;
  }

  allocate(id: string, pool: MemoryPoolName, bytes: number, pinned = false): { ok: boolean; evicted: string[] } {
    if (!Number.isFinite(bytes) || bytes <= 0) {
      throw new Error('Ukuran alokasi memori harus > 0 bytes.');
    }
    const maxPoolBytes = this.budgetBytes[pool];
    if (bytes > maxPoolBytes) {
      throw new Error(
        `Aset "${id}" (${(bytes / (1024 * 1024)).toFixed(2)} MB) melebihi kuota pool "${pool}" (${(maxPoolBytes / (1024 * 1024)).toFixed(0)} MB).`
      );
    }

    this.tick += 1;
    if (this.entries.has(id)) {
      this.entries.delete(id);
    }

    const evictedNow: string[] = [];
    while (this.usedBytesInPool(pool) + bytes > maxPoolBytes) {
      let oldest: MemoryAllocationEntry | null = null;
      for (const candidate of this.entries.values()) {
        if (candidate.pool !== pool || candidate.pinned) continue;
        if (!oldest || candidate.lastUsedTick < oldest.lastUsedTick) {
          oldest = candidate;
        }
      }
      if (!oldest) {
        throw new Error(`Pool "${pool}" penuh dengan aset pinned; gagal membebaskan ruang.`);
      }
      this.entries.delete(oldest.id);
      evictedNow.push(oldest.id);
      this.evictedIds.push(oldest.id);
    }

    this.entries.set(id, {
      id,
      pool,
      bytes,
      pinned,
      lastUsedTick: this.tick,
    });

    return { ok: true, evicted: evictedNow };
  }

  touch(id: string): void {
    const item = this.entries.get(id);
    if (item) {
      this.tick += 1;
      item.lastUsedTick = this.tick;
    }
  }

  snapshot(): { pools: MemoryPoolStatus[]; totalUsedMb: number; totalBudgetMb: number; evictedIds: string[] } {
    const poolNames: MemoryPoolName[] = ['textures', 'mesh', 'audio', 'simulation', 'shaders'];
    let totalUsed = 0;
    let totalBudget = 0;
    const pools: MemoryPoolStatus[] = poolNames.map((pool) => {
      const usedBytes = this.usedBytesInPool(pool);
      const budgetBytes = this.budgetBytes[pool];
      totalUsed += usedBytes;
      totalBudget += budgetBytes;
      let count = 0;
      for (const entry of this.entries.values()) {
        if (entry.pool === pool) count += 1;
      }
      return {
        pool,
        usedMb: Number((usedBytes / (1024 * 1024)).toFixed(2)),
        budgetMb: Number((budgetBytes / (1024 * 1024)).toFixed(0)),
        utilizationPct: Number(((usedBytes / budgetBytes) * 100).toFixed(1)),
        entries: count,
      };
    });

    return {
      pools,
      totalUsedMb: Number((totalUsed / (1024 * 1024)).toFixed(2)),
      totalBudgetMb: Number((totalBudget / (1024 * 1024)).toFixed(0)),
      evictedIds: [...this.evictedIds],
    };
  }
}

// ==================== Layer 0.4: Deterministic Fixed-Step Clock ====================

export class DeterministicSimClock {
  readonly fixedStepSec = 1 / 60;
  readonly maxFrameDtSec = 0.05;
  readonly prng: DeterministicPrng;
  private accumulatorSec = 0;
  private tickCount = 0;
  private stateHash = 0x811c9dc5;

  constructor(seed = 20261213) {
    this.prng = new DeterministicPrng(seed);
  }

  advance(rawDeltaSec: number, onFixedStep?: (tick: number, rollQ16: number) => void): {
    stepsExecuted: number;
    tickCount: number;
    clampedDtSec: number;
    stateChecksumHex: string;
  } {
    const clampedDtSec = Math.max(0, Math.min(this.maxFrameDtSec, Number.isFinite(rawDeltaSec) ? rawDeltaSec : 0));
    this.accumulatorSec += clampedDtSec;
    let stepsExecuted = 0;

    while (this.accumulatorSec + 1e-9 >= this.fixedStepSec && stepsExecuted < 8) {
      this.accumulatorSec -= this.fixedStepSec;
      this.tickCount += 1;
      stepsExecuted += 1;
      const rollQ16 = mulQ16(toQ16(this.prng.nextFloat()), toQ16(100));
      this.stateHash ^= (this.tickCount ^ rollQ16) >>> 0;
      this.stateHash = Math.imul(this.stateHash, 0x01000193) >>> 0;
      onFixedStep?.(this.tickCount, fromQ16(rollQ16));
    }

    return {
      stepsExecuted,
      tickCount: this.tickCount,
      clampedDtSec,
      stateChecksumHex: (this.stateHash >>> 0).toString(16).padStart(8, '0'),
    };
  }
}

// ==================== Layer 1.2 & 1.5: PBR+ Channels & Asset Validation ====================

export const PBR_PLUS_CHANNELS = [
  { id: 'BaseColor', role: 'Albedo sRGB (linearized)', mobileFast: true },
  { id: 'Normal', role: 'Tangent-space micro-relief', mobileFast: true },
  { id: 'Roughness', role: 'Microfacet specular scatter', mobileFast: true },
  { id: 'Metallic', role: 'Dielectric vs conductor mask', mobileFast: false },
  { id: 'AO', role: 'Ambient occlusion cavity', mobileFast: false },
  { id: 'Height', role: 'Parallax / displacement', mobileFast: false },
  { id: 'SSS', role: 'Subsurface skin/foliage wrap', mobileFast: false },
  { id: 'Clearcoat', role: 'Car paint / lacquer lobe', mobileFast: false },
] as const;

export interface MobileAssetValidationInput {
  name: string;
  triangleCount: number;
  textureSizePx: number;
  worldExtentMeters: number;
  uvMinU: number;
  uvMaxU: number;
  uvMinV: number;
  uvMaxV: number;
  fileSizeBytes: number;
  preset?: QualityPresetId;
}

export interface MobileAssetValidationReport {
  accepted: boolean;
  texelDensityPxPerMeter: number;
  polyBudgetMax: number;
  byteBudgetMax: number;
  issues: string[];
}

export function validateMobileAssetBudget(input: MobileAssetValidationInput): MobileAssetValidationReport {
  const preset = input.preset ?? 'low-entry-android';
  const polyBudgetMax = preset === 'low-entry-android' ? 18_000 : preset === 'mid-mobile' ? 65_000 : 2_000_000;
  const byteBudgetMax = preset === 'low-entry-android' ? 2 * 1024 * 1024 : preset === 'mid-mobile' ? 8 * 1024 * 1024 : 64 * 1024 * 1024;
  const minTexelDensity = 128;
  const maxTexelDensity = preset === 'low-entry-android' ? 2048 : 8192;

  const extent = Math.max(0.25, input.worldExtentMeters);
  const texelDensityPxPerMeter = Number((input.textureSizePx / extent).toFixed(1));
  const issues: string[] = [];

  if (!Number.isInteger(input.triangleCount) || input.triangleCount < 1) {
    issues.push('Jumlah poligon (triangleCount) harus >= 1.');
  } else if (input.triangleCount > polyBudgetMax) {
    issues.push(`Poligon ${input.triangleCount.toLocaleString()} melebihi budget ${polyBudgetMax.toLocaleString()} untuk ${preset}.`);
  }

  if (input.fileSizeBytes > byteBudgetMax) {
    issues.push(`Ukuran berkas ${(input.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB melampaui batas ${(byteBudgetMax / (1024 * 1024)).toFixed(0)} MB.`);
  }

  if (
    input.uvMinU < 0 ||
    input.uvMinV < 0 ||
    input.uvMaxU > 1 ||
    input.uvMaxV > 1 ||
    input.uvMaxU <= input.uvMinU ||
    input.uvMaxV <= input.uvMinV
  ) {
    issues.push('UV berada di luar rentang atlas [0..1] atau terbalik.');
  }

  if (texelDensityPxPerMeter < minTexelDensity) {
    issues.push(`Texel density terlalu buram (${texelDensityPxPerMeter} px/m < ${minTexelDensity} px/m).`);
  } else if (texelDensityPxPerMeter > maxTexelDensity) {
    issues.push(`Texel density boros VRAM (${texelDensityPxPerMeter} px/m > ${maxTexelDensity} px/m).`);
  }

  return {
    accepted: issues.length === 0,
    texelDensityPxPerMeter,
    polyBudgetMax,
    byteBudgetMax,
    issues,
  };
}

// ==================== Layer 2: World Streaming, Climate & Ecosystem ====================

export type SeasonName = 'Spring' | 'Summer' | 'Autumn' | 'Winter';

export interface WorldSimulationSnapshot {
  rebasedPlayer: RebasedWorldCoord;
  activeChunks500m: Array<{ cx: number; cz: number; priority: 'loaded' | 'prefetch' }>;
  timeOfDayHours: number;
  sunElevationDeg: number;
  season: SeasonName;
  temperatureC: number;
  windMetersPerSec: number;
  ecosystem: {
    floraBiomass: number;
    herbivores: number;
    predators: number;
  };
}

export function stepWorldSimulationSnapshot(params: {
  worldX: number;
  worldY: number;
  worldZ: number;
  velocityX?: number;
  velocityZ?: number;
  dayFraction?: number;
  dayOfYear?: number;
  herbivores?: number;
  predators?: number;
  floraBiomass?: number;
}): WorldSimulationSnapshot {
  const kernel = new WorldScaleKernel(1000);
  const rebasedPlayer = kernel.rebaseOrigin(params.worldX, params.worldY, params.worldZ);

  const chunkSize = 500;
  const cx0 = Math.floor(params.worldX / chunkSize);
  const cz0 = Math.floor(params.worldZ / chunkSize);
  const leadX = Math.sign(params.velocityX ?? 0);
  const leadZ = Math.sign(params.velocityZ ?? 0);

  const activeChunks500m: WorldSimulationSnapshot['activeChunks500m'] = [];
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dz = -1; dz <= 1; dz += 1) {
      const cx = cx0 + dx;
      const cz = cz0 + dz;
      const isPrefetch = (leadX !== 0 && dx === leadX) || (leadZ !== 0 && dz === leadZ);
      activeChunks500m.push({
        cx,
        cz,
        priority: dx === 0 && dz === 0 ? 'loaded' : isPrefetch ? 'prefetch' : 'loaded',
      });
    }
  }

  const dayFrac = ((params.dayFraction ?? 0.42) % 1 + 1) % 1;
  const timeOfDayHours = Number((dayFrac * 24).toFixed(2));
  const sunElevationDeg = Number((Math.sin((dayFrac - 0.25) * Math.PI * 2) * 68).toFixed(1));
  const dayYear = ((params.dayOfYear ?? 120) % 360 + 360) % 360;
  const season: SeasonName =
    dayYear < 90 ? 'Spring' : dayYear < 180 ? 'Summer' : dayYear < 270 ? 'Autumn' : 'Winter';
  const seasonalBaseC = season === 'Summer' ? 29 : season === 'Winter' ? -3 : season === 'Spring' ? 18 : 14;
  const diurnalSwing = Math.sin((dayFrac - 0.3) * Math.PI * 2) * 5.5;
  const temperatureC = Number((seasonalBaseC + diurnalSwing).toFixed(1));
  const windMetersPerSec = Number((4.5 + Math.abs(Math.cos(dayYear * 0.1)) * 7.2).toFixed(1));

  // Bounded O(1) ecological food-chain step: flora -> herbivores -> predators
  const flora0 = Math.max(20, Math.min(2000, params.floraBiomass ?? 640));
  const herb0 = Math.max(5, Math.min(500, params.herbivores ?? 96));
  const pred0 = Math.max(1, Math.min(150, params.predators ?? 14));
  const seasonGrowth = season === 'Winter' ? 0.94 : season === 'Spring' ? 1.05 : 1.01;
  const nextFlora = Math.max(20, Math.min(2000, Math.round(flora0 * seasonGrowth - herb0 * 0.18 + 18)));
  const nextHerb = Math.max(5, Math.min(500, Math.round(herb0 + (nextFlora * 0.015 - pred0 * 0.42))));
  const nextPred = Math.max(1, Math.min(150, Math.round(pred0 + (nextHerb * 0.025 - pred0 * 0.12))));

  return {
    rebasedPlayer,
    activeChunks500m,
    timeOfDayHours,
    sunElevationDeg,
    season,
    temperatureC,
    windMetersPerSec,
    ecosystem: {
      floraBiomass: nextFlora,
      herbivores: nextHerb,
      predators: nextPred,
    },
  };
}

// ==================== Layer 9.3: Frame Graph Profiler Benchmark ====================

export interface FrameGraphPassSample {
  pass: 'WorldRebase' | 'JobGraph' | 'QASM1_VM' | 'MemoryBudget' | 'AssetCheck' | 'RenderBudget';
  durationMs: number;
  budgetMs: number;
  withinBudget: boolean;
}

export interface FrameGraphBenchmarkReport {
  preset: QualityPresetId;
  totalDurationMs: number;
  frameBudgetMs: number;
  estimatedFps: number;
  passes: FrameGraphPassSample[];
}

export function runFrameGraphBenchmark(preset: QualityPresetId = 'low-entry-android'): FrameGraphBenchmarkReport {
  const prof = QUALITY_PRESETS[preset];
  const frameBudgetMs = Number((1000 / prof.targetFps).toFixed(2));
  const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const passes: FrameGraphPassSample[] = [];

  const measure = (
    pass: FrameGraphPassSample['pass'],
    budgetMs: number,
    fn: () => void
  ) => {
    const start = nowMs();
    fn();
    const durationMs = Number(Math.max(0.02, nowMs() - start).toFixed(3));
    passes.push({
      pass,
      durationMs,
      budgetMs,
      withinBudget: durationMs <= budgetMs,
    });
  };

  measure('WorldRebase', 1.2, () => {
    const k = new WorldScaleKernel(1000);
    for (let i = 0; i < 64; i += 1) {
      k.rebaseOrigin(452310 + i * 17.25, 12.5, -912040 + i * 9.5);
    }
  });

  measure('JobGraph', 1.8, () => {
    JobTaskGraphScheduler.schedule(DEFAULT_ENGINE_TASK_GRAPH, prof.workerLanes);
  });

  measure('QASM1_VM', 1.5, () => {
    compileQasm(QASM_PRESETS.origin_rebase_step.source, QASM_PRESETS.origin_rebase_step.defaultParams);
    compileQasm(QASM_PRESETS.lod_budget_select.source, QASM_PRESETS.lod_budget_select.defaultParams);
  });

  measure('MemoryBudget', 1.4, () => {
    const alloc = new MemoryBudgetAllocator(preset);
    alloc.allocate('sky-dome', 'textures', 4 * 1024 * 1024, true);
    alloc.allocate('hero-ship', 'mesh', 2 * 1024 * 1024, true);
    alloc.allocate('sfx-bank', 'audio', 1 * 1024 * 1024, false);
    alloc.snapshot();
  });

  measure('AssetCheck', 1.2, () => {
    validateMobileAssetBudget({
      name: 'OrbitalShipLOD0',
      triangleCount: 4200,
      textureSizePx: 1024,
      worldExtentMeters: 3.5,
      uvMinU: 0.02,
      uvMaxU: 0.98,
      uvMinV: 0.02,
      uvMaxV: 0.98,
      fileSizeBytes: 512 * 1024,
      preset,
    });
  });

  measure('RenderBudget', 4.5, () => {
    stepWorldSimulationSnapshot({ worldX: 452310, worldY: 18, worldZ: -912040, velocityX: 80, velocityZ: -40 });
  });

  const totalDurationMs = Number(passes.reduce((s, p) => s + p.durationMs, 0).toFixed(3));
  const estimatedFps = Math.min(120, Math.round(1000 / Math.max(totalDurationMs + 3.5, 1000 / prof.targetFps)));

  return {
    preset,
    totalDurationMs,
    frameBudgetMs,
    estimatedFps,
    passes,
  };
}
