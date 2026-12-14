import fs from 'fs';
import path from 'path';
import type { GoogleGenAI } from '@google/genai';
import { withAbortSignal } from './requestLifecycle.ts';

export interface GodotSubsystem {
  id: string;
  name: string;
  category: string;
  summary: string;
  files: string[];
  symbols: string[];
  godotApiHints: string[];
}

export interface GodotEcosystemStats {
  rootPath: string;
  available: boolean;
  totalFiles: number;
  headerFiles: number;
  cppFiles: number;
  glslShaders: number;
  editorIcons: number;
  subsystems: GodotSubsystem[];
}

const GODOT_ROOT = path.resolve(process.cwd(), 'engine', 'godot');

const SUBSYSTEM_TEMPLATES: Omit<GodotSubsystem, 'files' | 'symbols'>[] = [
  {
    id: 'scene-3d-rasterizer',
    name: '3D GLES3 Scene Rasterizer, Lighting, Fog & Mesh Storage',
    category: '3D / Rendering / PBR / Lighting',
    summary:
      'Godot 4 GLES3 3D scene rasterizer with mesh/light/material storage, exponential distance fog, GI probes, and mobile-friendly single-pass shading.',
    godotApiHints: [
      'Node3D + Camera3D (FOV 65-75, near=0.1, far=220) + DirectionalLight3D',
      'WorldEnvironment + ProceduralSkyMaterial + Fog (exponential distance fog)',
      'StandardMaterial3D with vertex_color_use_as_albedo & emission accents',
    ],
  },
  {
    id: 'spatial-3d-math',
    name: '3D Spatial Transform, Quaternion, Basis & Geometry3D',
    category: '3D / Math / Physics / Collision',
    summary:
      'Godot 4 3D spatial math primitives: Transform3D, Basis orthonormalization, Quaternion slerp, AABB bounds collision, Geometry3D, and Delaunay3D.',
    godotApiHints: [
      'Transform3D / Basis.looking_at() & Quaternion.slerp() smooth camera/ship banking',
      'AABB.intersects() & Geometry3D segment/sphere collision checks',
      'CharacterBody3D.move_and_slide() with Delta-Time velocity damping',
    ],
  },
  {
    id: 'gles3-shaders-fx',
    name: 'GLES3 Compatibility Shaders, Sky, Glow & Tonemapping',
    category: 'Shaders / PostFX / Sky / Tonemap',
    summary:
      'Godot 4 Web/Mobile Compatibility GLES3 shader pipeline including scene.glsl, sky.glsl, area_lights_inc.glsl, tonemap_inc.glsl, glow.glsl, and post_effects.',
    godotApiHints: [
      'shader_type spatial; render_mode unshaded / diffuse_lambert, specular_schlick_ggx;',
      'WorldEnvironment ACES / Reinhard tonemapping + subtle glow bloom',
      'ProceduralSkyMaterial horizon/zenith gradient + sun disc shading',
    ],
  },
  {
    id: 'particles-animation',
    name: 'GPU Particles, Skeleton & Animation State Machine',
    category: 'VFX / Particles / Animation',
    summary:
      'Godot 4 GLES3 particles storage/shaders, skeleton transforms, and AnimationTree / BlendSpace / StateMachine transitions.',
    godotApiHints: [
      'GPUParticles3D / CPUParticles3D pooled emitters (max 48-60 active bursts)',
      'AnimationPlayer + AnimationTree StateMachine smooth blend transitions',
      'Tween.tween_property() for juicy UI popups, hit-flash, and camera FOV punch',
    ],
  },
  {
    id: 'canvas-2d-input',
    name: '2D Canvas Rasterizer & Unified Touch/Keyboard Input',
    category: '2D / HUD / Mobile Touch Input',
    summary:
      'Godot 4 2D rendering pipeline with GLES3 canvas rasterizer, vector/rect math, InputMap, and multi-touch InputEventScreenTouch/Drag handling.',
    godotApiHints: [
      'CanvasLayer HUD + InputEventScreenTouch / InputEventScreenDrag virtual thumbstick',
      'Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down") unified input',
      'CanvasItem._draw() crisp HUD reticles, minimap, and floating damage/score text',
    ],
  },
  {
    id: 'ai-pathfinding-rng',
    name: 'A* Pathfinding, Navigation Grids & Deterministic PCG RNG',
    category: 'AI / Strategy / Procedural Worlds',
    summary:
      'Deterministic PCG random number generation, AStar3D / AStarGrid2D pathfinding, and procedural geometry triangulation.',
    godotApiHints: [
      'AStar3D / AStarGrid2D for wave routing, enemy steering, and obstacle avoidance',
      'RandomNumberGenerator with seeded PCG for infinite tracks, asteroids, or dungeons',
      'Geometry2D / Geometry3D spatial queries for spawn safety',
    ],
  },
  {
    id: 'audio-bus-mixer',
    name: 'Audio Drivers, Buses & Stream Randomizer',
    category: 'Audio / SFX / Feedback',
    summary:
      'Cross-platform audio driver abstraction, AudioServer bus routing, and AudioStreamRandomizer pitch/volume variance.',
    godotApiHints: [
      'AudioStreamPlayer3D / AudioStreamPlayer + AudioStreamRandomizer pitch variance',
      'AudioServer bus layout (Master, SFX, Music) with instant mute toggle',
      'Web Audio API multi-oscillator synth unlocked safely on first pointer/key gesture',
    ],
  },
  {
    id: 'core-object-signals',
    name: 'Core Object Model, ClassDB, Engine Loop & Callables',
    category: 'Architecture / State Machine / Signals',
    summary:
      'Godot 4 core Object signal/callable dispatch, ClassDB reflection, and fixed-timestep Engine runtime configuration.',
    godotApiHints: [
      'Signal-driven GameState machine (TITLE_MENU -> PLAYING -> PAUSED -> GAME_OVER)',
      'Engine.max_fps = 30 & clamped physics delta for low-entry mobile battery/thermal efficiency',
      'Pre-allocated object pools using Callable/Array reuse to eliminate GC stutters',
    ],
  },
  {
    id: 'web-mobile-export',
    name: 'ProjectSettings, ConfigFile Persistence & Web/Android Export',
    category: 'Export / Persistence / Low-Entry Mobile',
    summary:
      'Godot 4 ProjectSettings configuration, ConfigFile/JSON persistence, and EditorExportPreset pipelines targeting Web (HTML5) and Android.',
    godotApiHints: [
      'ConfigFile / FileAccess user://save.cfg high-score & settings persistence',
      'ProjectSettings rendering_method="gl_compatibility", msaa_2d=0, msaa_3d=0',
      'EditorExportPreset Web GLES3 single-threaded + Android armeabi-v7a/arm64-v8a',
    ],
  },
];

const CANDIDATE_FILES: Record<string, string[]> = {
  'scene-3d-rasterizer': [
    'drivers/gles3/rasterizer_scene_gles3.h',
    'drivers/gles3/environment/fog.h',
    'drivers/gles3/environment/gi.h',
    'drivers/gles3/storage/mesh_storage.h',
    'drivers/gles3/storage/light_storage.h',
    'drivers/gles3/storage/material_storage.h',
  ],
  'spatial-3d-math': [
    'core/math/transform_3d.h',
    'core/math/quaternion.h',
    'core/math/basis.h',
    'core/math/aabb.h',
    'core/math/geometry_3d.h',
    'core/math/delaunay_3d.h',
  ],
  'gles3-shaders-fx': [
    'drivers/gles3/shaders/scene.glsl',
    'drivers/gles3/shaders/sky.glsl',
    'drivers/gles3/shaders/tonemap_inc.glsl',
    'drivers/gles3/shaders/effects/glow.glsl',
    'drivers/gles3/shaders/area_lights_inc.glsl',
    'drivers/gles3/effects/post_effects.h',
  ],
  'particles-animation': [
    'drivers/gles3/storage/particles_storage.h',
    'drivers/gles3/shaders/particles.glsl',
    'drivers/gles3/shaders/particles_copy.glsl',
    'drivers/gles3/shaders/skeleton.glsl',
    'editor/animation/animation_tree_editor_plugin.h',
    'editor/animation/animation_state_machine_editor.h',
  ],
  'canvas-2d-input': [
    'drivers/gles3/rasterizer_canvas_gles3.h',
    'core/input/input.h',
    'core/input/input_enums.h',
    'core/input/input_event.h',
    'core/input/input_map.h',
    'core/math/vector2.h',
  ],
  'ai-pathfinding-rng': [
    'core/math/a_star.h',
    'core/math/a_star_grid_2d.h',
    'core/math/random_number_generator.h',
    'core/math/random_pcg.h',
    'core/math/delaunay_2d.h',
    'core/math/geometry_2d.h',
  ],
  'audio-bus-mixer': [
    'editor/audio/audio_stream_randomizer_editor_plugin.h',
    'editor/audio/editor_audio_buses.h',
    'drivers/pulseaudio/audio_driver_pulseaudio.h',
    'drivers/wasapi/audio_driver_wasapi.h',
    'drivers/coreaudio/audio_driver_coreaudio.h',
  ],
  'core-object-signals': [
    'core/object/object.h',
    'core/object/class_db.h',
    'core/object/callable_mp.h',
    'core/config/engine.h',
  ],
  'web-mobile-export': [
    'core/config/project_settings.h',
    'core/io/config_file.h',
    'core/io/json.h',
    'core/io/file_access.h',
    'editor/export/editor_export_preset.h',
    'editor/export/shader_baker/shader_baker_export_plugin.h',
  ],
};

export function detectGameDimension(prompt: string): '3D' | '2D' {
  const lower = prompt.toLowerCase();
  if (
    /\b(3d|3-d|tiga\s*dimensi|fps|tps|first[\s-]*person|third[\s-]*person|voxel|low[\s-]*poly|flight|cockpit|3d\s*runner|3d\s*racing|balap\s*3d|kart\s*3d|dungeon\s*3d|open[\s-]*world)\b/i.test(
      lower
    )
  ) {
    return '3D';
  }
  return '2D';
}

function extractSymbolsFromFile(relPath: string): string[] {
  const fullPath = path.resolve(GODOT_ROOT, relPath);
  if (!fullPath.startsWith(GODOT_ROOT + path.sep) || !fs.existsSync(fullPath)) {
    return [];
  }
  try {
    const content = fs.readFileSync(fullPath, 'utf-8').slice(0, 7000);
    const matches = new Set<string>();
    const classRegex = /\b(?:class|struct|enum)\s+([A-Z][A-Za-z0-9_]{2,40})/g;
    let m: RegExpExecArray | null;
    while ((m = classRegex.exec(content)) !== null && matches.size < 4) {
      matches.add(m[1]);
    }
    const uniformRegex = /\b(?:uniform|layout)\s+[^\n;]{4,50}/g;
    if (relPath.endsWith('.glsl')) {
      while ((m = uniformRegex.exec(content)) !== null && matches.size < 3) {
        matches.add(m[0].trim().slice(0, 48));
      }
    }
    return [...matches];
  } catch {
    return [];
  }
}

const MAX_QUERY_EMBEDDING_CACHE = 64;
let cachedStats: GodotEcosystemStats | null = null;
let cachedEmbeddings: Map<string, number[]> | null = null;
let inFlightDocEmbeddings: Promise<Map<string, number[]> | null> | null = null;
const cachedQueryEmbeddings = new Map<string, number[]>();
let embeddingCooldownUntil = 0;

function getCachedQueryEmbedding(key: string): number[] | undefined {
  const hit = cachedQueryEmbeddings.get(key);
  if (!hit) return undefined;
  cachedQueryEmbeddings.delete(key);
  cachedQueryEmbeddings.set(key, hit);
  return hit;
}

function setCachedQueryEmbedding(key: string, vec: number[]): void {
  if (cachedQueryEmbeddings.has(key)) cachedQueryEmbeddings.delete(key);
  cachedQueryEmbeddings.set(key, vec);
  if (cachedQueryEmbeddings.size > MAX_QUERY_EMBEDDING_CACHE) {
    const oldest = cachedQueryEmbeddings.keys().next().value;
    if (oldest !== undefined) cachedQueryEmbeddings.delete(oldest);
  }
}

export function getGodotEmbeddingDiagnostics(): {
  docVectorsCached: number;
  queryVectorsCached: number;
  cooldownActive: boolean;
} {
  return {
    docVectorsCached: cachedEmbeddings?.size ?? 0,
    queryVectorsCached: cachedQueryEmbeddings.size,
    cooldownActive: Date.now() < embeddingCooldownUntil,
  };
}

function walkCounts(dir: string, acc: { total: number; h: number; cpp: number; glsl: number; svg: number }) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkCounts(full, acc);
    } else if (entry.isFile()) {
      acc.total++;
      if (entry.name.endsWith('.h')) acc.h++;
      else if (entry.name.endsWith('.cpp')) acc.cpp++;
      else if (entry.name.endsWith('.glsl')) acc.glsl++;
      else if (entry.name.endsWith('.svg') && full.includes(`${path.sep}icons${path.sep}`)) acc.svg++;
    }
  }
}

export function getGodotEcosystemStats(): GodotEcosystemStats {
  if (cachedStats) return cachedStats;

  const available = fs.existsSync(GODOT_ROOT);
  const acc = { total: 0, h: 0, cpp: 0, glsl: 0, svg: 0 };
  if (available) {
    walkCounts(GODOT_ROOT, acc);
  }

  const subsystems: GodotSubsystem[] = SUBSYSTEM_TEMPLATES.map((tpl) => {
    const candidates = CANDIDATE_FILES[tpl.id] || [];
    const existingFiles = candidates.filter((rel) => {
      const full = path.resolve(GODOT_ROOT, rel);
      return full.startsWith(GODOT_ROOT + path.sep) && fs.existsSync(full);
    });
    const symbols = Array.from(
      new Set(existingFiles.flatMap((rel) => extractSymbolsFromFile(rel)))
    ).slice(0, 8);

    return {
      ...tpl,
      files: existingFiles.map((f) => `engine/godot/${f}`),
      symbols,
    };
  });

  cachedStats = {
    rootPath: 'engine/godot',
    available,
    totalFiles: acc.total,
    headerFiles: acc.h,
    cppFiles: acc.cpp,
    glslShaders: acc.glsl,
    editorIcons: acc.svg,
    subsystems,
  };
  return cachedStats;
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

function lexicalScore(query: string, sub: GodotSubsystem, dimension: '3D' | '2D'): number {
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);
  const haystack = `${sub.name} ${sub.category} ${sub.summary} ${sub.godotApiHints.join(' ')} ${sub.symbols.join(' ')}`.toLowerCase();
  let score = 0;
  for (const t of terms) {
    if (haystack.includes(t)) score += 1.2;
  }
  if (dimension === '3D') {
    if (
      sub.id === 'scene-3d-rasterizer' ||
      sub.id === 'spatial-3d-math' ||
      sub.id === 'gles3-shaders-fx'
    ) {
      score += 4.5;
    }
    if (sub.id === 'particles-animation' || sub.id === 'audio-bus-mixer') {
      score += 2.0;
    }
  }
  if (
    sub.id === 'canvas-2d-input' ||
    sub.id === 'core-object-signals' ||
    sub.id === 'web-mobile-export'
  ) {
    score += 1.0;
  }
  return score;
}

export async function matchGodotSubsystems(
  prompt: string,
  ai?: GoogleGenAI | null,
  topK = 6,
  signal?: AbortSignal
): Promise<{
  subsystems: GodotSubsystem[];
  method: 'gemini-embedding-2' | 'lexical-index';
  dimension: '3D' | '2D';
}> {
  const stats = getGodotEcosystemStats();
  const dimension = detectGameDimension(prompt);

  const ensureDimensionCoverage = (list: GodotSubsystem[]): GodotSubsystem[] => {
    const byId = new Map(stats.subsystems.map((s) => [s.id, s]));
    const selected = [...list];
    const mustInclude =
      dimension === '3D'
        ? [
            'scene-3d-rasterizer',
            'spatial-3d-math',
            'gles3-shaders-fx',
            'particles-animation',
            'canvas-2d-input',
            'web-mobile-export',
          ]
        : ['canvas-2d-input', 'gles3-shaders-fx', 'particles-animation', 'audio-bus-mixer', 'web-mobile-export'];

    for (const id of mustInclude) {
      if (!selected.some((s) => s.id === id)) {
        const sub = byId.get(id);
        if (sub) selected.push(sub);
      }
    }
    return selected.slice(0, Math.max(topK, mustInclude.length));
  };

  if (ai && process.env.GEMINI_API_KEY && Date.now() >= embeddingCooldownUntil) {
    try {
      if (!cachedEmbeddings) {
        if (!inFlightDocEmbeddings) {
          inFlightDocEmbeddings = (async () => {
            try {
              const docs = stats.subsystems.map(
                (s) => `${s.name} (${s.category}): ${s.summary} APIs: ${s.godotApiHints.join('; ')}`
              );
              const res = await ai.models.embedContent({
                model: 'gemini-embedding-2',
                contents: docs,
              });
              const map = new Map<string, number[]>();
              res.embeddings?.forEach((emb, idx) => {
                if (emb.values && stats.subsystems[idx]) {
                  map.set(stats.subsystems[idx].id, emb.values);
                }
              });
              if (map.size === stats.subsystems.length) {
                cachedEmbeddings = map;
                return map;
              }
              return null;
            } finally {
              inFlightDocEmbeddings = null;
            }
          })();
        }
        await withAbortSignal(inFlightDocEmbeddings, signal);
      }

      if (cachedEmbeddings && cachedEmbeddings.size > 0) {
        const cacheKey = prompt.trim().toLowerCase().slice(0, 512);
        let qVec = getCachedQueryEmbedding(cacheKey);
        if (!qVec) {
          const qRes = await withAbortSignal(ai.models.embedContent({
            model: 'gemini-embedding-2',
            contents: prompt,
            config: { abortSignal: signal },
          }), signal);
          const fetchedVec = qRes.embeddings?.[0]?.values;
          if (fetchedVec) {
            setCachedQueryEmbedding(cacheKey, fetchedVec);
            qVec = fetchedVec;
          }
        }
        if (qVec) {
          const ranked = [...stats.subsystems]
            .map((sub) => ({
              sub,
              score: cosineSimilarity(qVec!, cachedEmbeddings!.get(sub.id) || []),
            }))
            .sort((a, b) => b.score - a.score)
            .slice(0, topK)
            .map((x) => x.sub);
          return {
            subsystems: ensureDimensionCoverage(ranked),
            method: 'gemini-embedding-2',
            dimension,
          };
        }
      }
    } catch (err) {
      if (signal?.aborted) throw err;
      embeddingCooldownUntil = Date.now() + 5 * 60_000;
    }
  }

  const ranked = [...stats.subsystems]
    .map((sub) => ({ sub, score: lexicalScore(prompt, sub, dimension) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((x) => x.sub);

  return {
    subsystems: ensureDimensionCoverage(ranked),
    method: 'lexical-index',
    dimension,
  };
}

export function readGodotSourceFiles(relativePaths: string[]): { path: string; content: string; size: number }[] | null {
  if (!Array.isArray(relativePaths) || relativePaths.length < 1 || relativePaths.length > 16) return null;
  const uniquePaths = [...new Set(relativePaths)];
  if (uniquePaths.length !== relativePaths.length) return null;

  const allowedPaths = new Set(Object.values(CANDIDATE_FILES).flat());
  const files: { path: string; content: string; size: number }[] = [];
  let totalBytes = 0;

  for (const relativePath of uniquePaths) {
    if (typeof relativePath !== 'string' || !relativePath.startsWith('engine/godot/')) return null;
    const cleaned = relativePath.slice('engine/godot/'.length);
    if (!cleaned || cleaned.includes('..') || !allowedPaths.has(cleaned)) return null;

    const resolved = path.resolve(GODOT_ROOT, cleaned);
    if (!resolved.startsWith(GODOT_ROOT + path.sep) || !fs.existsSync(resolved)) return null;
    const stat = fs.statSync(resolved);
    if (!stat.isFile() || stat.size > 1024 * 1024) return null;

    const content = fs.readFileSync(resolved, 'utf-8');
    if (content.includes('\u0000')) return null;
    const size = Buffer.byteLength(content, 'utf-8');
    totalBytes += size;
    if (totalBytes > 2 * 1024 * 1024) return null;
    files.push({ path: `engine/godot/${cleaned}`, content, size });
  }

  return files;
}

export function readGodotSourceSnippet(relativePath: string): { path: string; content: string } | null {
  const cleaned = relativePath.replace(/^engine\/godot\//, '').replace(/^\/+/, '');
  const resolved = path.resolve(GODOT_ROOT, cleaned);
  if (!resolved.startsWith(GODOT_ROOT + path.sep) || !fs.existsSync(resolved)) {
    return null;
  }
  const stat = fs.statSync(resolved);
  if (!stat.isFile()) return null;
  const content = fs.readFileSync(resolved, 'utf-8').slice(0, 12000);
  return { path: `engine/godot/${cleaned}`, content };
}
