import fs from 'fs';
import path from 'path';
import type { GoogleGenAI } from '@google/genai';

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
    id: 'canvas-2d-input',
    name: '2D Canvas Rasterizer & Input Pipeline',
    category: '2D / Arcade / Platformer',
    summary:
      'Godot 4 2D rendering pipeline with GLES3 canvas rasterizer, vector/rect math, and unified keyboard/mouse/touch input event dispatch.',
    godotApiHints: [
      'CharacterBody2D / Area2D movement with Vector2.normalized()',
      'Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")',
      'CanvasItem._draw() & GpuParticles2D compatibility shaders',
    ],
  },
  {
    id: 'gles3-shaders-fx',
    name: 'GLES3 Compatibility Shaders & VFX',
    category: 'Shaders / Particles / Lighting',
    summary:
      'Godot 4 Web/Mobile Compatibility GLES3 shader suite including canvas SDF, glow bloom, blur, tonemapping, and GPU particle copy/update shaders.',
    godotApiHints: [
      'ProjectSettings rendering/renderer/rendering_method="gl_compatibility"',
      'WorldEnvironment Glow + CanvasMaterial shader_type canvas_item',
      'GPUParticles2D / CPUParticles2D burst emitters',
    ],
  },
  {
    id: 'spatial-3d-math',
    name: '3D Spatial Transform, Quaternion & Scene Shaders',
    category: '3D / Racing / First-Person',
    summary:
      'Godot 4 3D math primitives (Vector3, Quaternion, Basis, Transform3D, AABB) paired with GLES3 scene, sky, and area light shaders.',
    godotApiHints: [
      'Node3D / CharacterBody3D with Transform3D.basis',
      'Camera3D + DirectionalLight3D + ProceduralSkyMaterial',
      'WebGL2 / GLES3 compatible StandardMaterial3D',
    ],
  },
  {
    id: 'ai-pathfinding-rng',
    name: 'A* Pathfinding, Grid2D & Procedural RNG',
    category: 'Strategy / Puzzle / Roguelike / Defense',
    summary:
      'Deterministic PCG random number generation, AStar2D and AStarGrid2D pathfinding, Delaunay triangulation, and convex hull algorithms.',
    godotApiHints: [
      'AStarGrid2D for tile-based enemy navigation and tower defense',
      'RandomNumberGenerator with explicit seed for reproducible runs',
      'Geometry2D / convex_hull for procedural arena generation',
    ],
  },
  {
    id: 'audio-bus-mixer',
    name: 'Audio Drivers & Stream Randomizer',
    category: 'Audio / Feedback / Rhythm',
    summary:
      'Cross-platform audio driver abstraction and AudioStreamRandomizer pitch/volume modulation for responsive game SFX and music buses.',
    godotApiHints: [
      'AudioStreamPlayer2D + AudioStreamRandomizer pitch variance',
      'AudioServer bus layout (Master, SFX, Music)',
      'Web Audio unlock on first pointer/key gesture',
    ],
  },
  {
    id: 'web-mobile-export',
    name: 'ProjectSettings, ResourceIO & Web/Android Export',
    category: 'Export / Persistence / Mobile',
    summary:
      'Godot 4 ProjectSettings configuration, ConfigFile/JSON persistence, and EditorExportPreset pipelines targeting Web (HTML5/WASM) and Android.',
    godotApiHints: [
      'ConfigFile / FileAccess user://save.cfg persistence',
      'DisplayServer stretch mode canvas_items + aspect expand',
      'EditorExportPreset Web GLES3 single-threaded compatibility',
    ],
  },
];

const CANDIDATE_FILES: Record<string, string[]> = {
  'canvas-2d-input': [
    'core/input/input_enums.h',
    'core/input/input_event.h',
    'core/input/input_map.h',
    'core/math/vector2.h',
    'core/math/rect2.h',
    'drivers/gles3/rasterizer_canvas_gles3.h',
  ],
  'gles3-shaders-fx': [
    'drivers/gles3/shaders/canvas.glsl',
    'drivers/gles3/shaders/canvas_sdf.glsl',
    'drivers/gles3/shaders/particles.glsl',
    'drivers/gles3/shaders/effects/glow.glsl',
    'drivers/gles3/shaders/tonemap_inc.glsl',
  ],
  'spatial-3d-math': [
    'core/math/vector3.h',
    'core/math/quaternion.h',
    'core/math/transform_3d.h',
    'core/math/aabb.h',
    'drivers/gles3/shaders/scene.glsl',
    'drivers/gles3/shaders/sky.glsl',
  ],
  'ai-pathfinding-rng': [
    'core/math/a_star.h',
    'core/math/a_star_grid_2d.h',
    'core/math/random_number_generator.h',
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
  'web-mobile-export': [
    'core/config/project_settings.h',
    'core/io/config_file.h',
    'core/io/json.h',
    'core/io/file_access.h',
    'editor/export/editor_export_preset.h',
    'editor/export/shader_baker/shader_baker_export_plugin.h',
  ],
};

function extractSymbolsFromFile(relPath: string): string[] {
  const fullPath = path.resolve(GODOT_ROOT, relPath);
  if (!fullPath.startsWith(GODOT_ROOT + path.sep) || !fs.existsSync(fullPath)) {
    return [];
  }
  try {
    const content = fs.readFileSync(fullPath, 'utf-8').slice(0, 6000);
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

let cachedStats: GodotEcosystemStats | null = null;
let cachedEmbeddings: Map<string, number[]> | null = null;
let embeddingCooldownUntil = 0;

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

function lexicalScore(query: string, sub: GodotSubsystem): number {
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);
  const haystack = `${sub.name} ${sub.category} ${sub.summary} ${sub.godotApiHints.join(' ')} ${sub.symbols.join(' ')}`.toLowerCase();
  let score = 0;
  for (const t of terms) {
    if (haystack.includes(t)) score += 1;
  }
  if (sub.id === 'canvas-2d-input' || sub.id === 'web-mobile-export') score += 0.5;
  return score;
}

export async function matchGodotSubsystems(
  prompt: string,
  ai?: GoogleGenAI | null,
  topK = 3
): Promise<{ subsystems: GodotSubsystem[]; method: 'gemini-embedding-2' | 'lexical-index' }> {
  const stats = getGodotEcosystemStats();

  if (ai && process.env.GEMINI_API_KEY && Date.now() >= embeddingCooldownUntil) {
    try {
      if (!cachedEmbeddings) {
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
        }
      }

      if (cachedEmbeddings && cachedEmbeddings.size > 0) {
        const qRes = await ai.models.embedContent({
          model: 'gemini-embedding-2',
          contents: prompt,
        });
        const qVec = qRes.embeddings?.[0]?.values;
        if (qVec) {
          const ranked = [...stats.subsystems]
            .map((sub) => ({
              sub,
              score: cosineSimilarity(qVec, cachedEmbeddings!.get(sub.id) || []),
            }))
            .sort((a, b) => b.score - a.score)
            .slice(0, topK)
            .map((x) => x.sub);
          return { subsystems: ranked, method: 'gemini-embedding-2' };
        }
      }
    } catch {
      embeddingCooldownUntil = Date.now() + 5 * 60_000;
    }
  }

  const ranked = [...stats.subsystems]
    .map((sub) => ({ sub, score: lexicalScore(prompt, sub) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((x) => x.sub);

  return { subsystems: ranked, method: 'lexical-index' };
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
