import {
  MUNGIL_BYTECODE_VERSION,
  MUNGIL_COMPACT_BYTECODE_VERSION,
  MUNGIL_LANGUAGE_VERSION,
  MUNGIL_V2_SHOWCASE,
  MUNGIL_V3_PHYSICS_PRESET,
  MUNGIL_V4_AV_PRESET,
  MUNGIL_V4_SURROUND_3D_PRESET,
  MUNGIL_V4_UNIVERSAL_PRESET,
  MUNGIL_V4_WEBGL_3D_PRESET,
  analyzeMungilPortability,
  compileMungil,
  compileMungilOptimized,
  disassembleMgbBytecode,
  emitMungilPortableC99,
  emitMungilWebAudioWorklet,
  emitMungilWebAudiovisualBundle,
  emitMungilWebGl2dShader,
  emitMungilWebGl3dShader,
  emitMungilWebJsModule,
  emitMungilWebPngBytes,
  emitMungilWebSurroundWavBytes,
  emitMungilWebSvgLayer,
  emitMungilWebVideoVtt,
  emitMungilWebWavBytes,
  inspectMungilBytecode,
  minifyMungilSource,
  type MungilBytecodeInspection,
  type MungilCompileOptions,
  type MungilCompileResult,
  type MungilWebAudiovisualBundle,
  type MungilWebAvOptions,
  type MungilWebGlShaderOutput,
} from './mungilToolchain';
import { dataUrlToBytes } from './gameAssets';
import type { GeneratedGame } from '../types/game';
import type {
  UniversalGameDNA,
  MechanicNode,
  MechanicEdge,
  CrossModalEvent,
} from '../../server/universalGameDNA';
import type { QEngineWorldDocumentV1 } from './worldDocuments';

export {
  MUNGIL_V2_SHOWCASE,
  MUNGIL_V3_PHYSICS_PRESET,
  MUNGIL_V4_AV_PRESET,
  MUNGIL_V4_SURROUND_3D_PRESET,
  MUNGIL_V4_UNIVERSAL_PRESET,
  MUNGIL_V4_WEBGL_3D_PRESET,
  analyzeMungilPortability,
  compileMungilOptimized,
  disassembleMgbBytecode,
  emitMungilPortableC99,
  emitMungilWebAudioWorklet,
  emitMungilWebAudiovisualBundle,
  emitMungilWebGl2dShader,
  emitMungilWebGl3dShader,
  emitMungilWebJsModule,
  emitMungilWebPngBytes,
  emitMungilWebSurroundWavBytes,
  emitMungilWebSvgLayer,
  emitMungilWebVideoVtt,
  emitMungilWebWavBytes,
  minifyMungilSource,
  type MungilWebAudiovisualBundle,
  type MungilWebAvOptions,
  type MungilWebGlShaderOutput,
};

export type WorkspaceFileLanguage = 'html' | 'ini' | 'gdscript' | 'shader' | 'mungil' | 'qasm' | 'json';

export interface WorkspaceFile {
  path: string;
  label: string;
  language: WorkspaceFileLanguage;
  content: string;
  editable: boolean;
  bytes: number;
}

export interface GodotSceneNode {
  id: string;
  name: string;
  type: string;
  parent: string;
  lineIndex: number;
  properties: Record<string, string>;
}

export interface DiagnosticCheckItem {
  id: string;
  category: 'html5' | 'godot' | 'mobile' | 'dna';
  severity: 'ok' | 'warn' | 'error';
  title: string;
  detail: string;
}

export interface ConsoleLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  source: 'iframe' | 'studio' | 'wasm' | 'ai';
  message: string;
}

export interface DecodedGlbMesh {
  vertices: Float32Array;
  indices: Uint32Array;
  vertexCount: number;
  triangleCount: number;
  boundsRadius: number;
  truncated: boolean;
}

export interface ParsedGlbInfo {
  fileName: string;
  format: 'GLB' | 'glTF' | 'Procedural';
  version?: number;
  byteLength: number;
  meshCount: number;
  materialCount: number;
  nodeCount: number;
  textureCount: number;
  sceneCount: number;
  meshNames: string[];
  materialNames: string[];
  nodeNames: string[];
  generator?: string;
  warnings: string[];
  externalDependencies: string[];
  hasRealGeometry: boolean;
  decodedMesh?: DecodedGlbMesh;
  previewPolygons: Array<{ points: Array<[number, number, number]>; color: string }>;
}

/**
 * Compatibility aliases for existing workspace consumers.
 * The canonical schema and node/event contracts live in server/universalGameDNA.ts.
 */
export type UniversalDnaNodeLike = MechanicNode;
export type UniversalDnaEdgeLike = MechanicEdge;
export type UniversalDnaCrossModalEventLike = CrossModalEvent;
export type UniversalGameDnaDocument = UniversalGameDNA;

export const DEFAULT_MUNGIL_SOURCE = `// QEngine Mungil v${MUNGIL_LANGUAGE_VERSION} -> MGB1 / WASM MVP
fn main() -> f64 {
  return (100 + 35) * 1;
}`;

export const DEFAULT_QASM_SOURCE = `; QASM1 - Layer 0.1 World Origin Rebasing (Cell 1km)
const cell_size 1000
load_param r0, 0
load_k r1, cell_size
rebase r2, r0, r1
halt r2`;

function simpleChecksum(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `fnv1a-${hash.toString(16).padStart(8, '0')}`;
}

export function slugifyId(raw: string, fallback = 'qengine-game'): string {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return cleaned || fallback;
}

export function buildUniversalGameDNAFromGame(game: GeneratedGame): UniversalGameDnaDocument {
  const is3D = game.dimension === '3D' || /type="Node3D"/i.test(game.godotMainScene || '');
  const id = slugifyId(game.id || game.title || 'qengine-project');
  const name = (game.title || 'QEngine Project').trim();
  const hasGodot = Boolean(game.godotProject?.trim());
  const genreSlug = slugifyId(game.genre || (is3D ? '3d-arcade' : 'arcade'), 'arcade');
  const checksum = simpleChecksum(`${name}:${game.promptUsed}:${game.htmlGame.length}`);

  return {
    schema: 'qengine.universal-game-dna/v1',
    version: 1,
    identity: {
      id,
      name,
      summary: (game.summary || 'Mobile-first playable HTML5 game built in QEngine Studio.').trim(),
      pillars: ['mobile-first-ergonomics', 'deterministic-loop', hasGodot ? 'godot4-compatible' : 'browser-first'],
      locks: [
        {
          id: 'lock-dimension',
          path: 'runtime.dimension',
          value: is3D ? '3D' : '2D',
          strength: 'hard',
          reason: 'Matches generated renderer and Godot scene root.',
        },
      ],
    },
    experience: {
      genres: [{ id: genreSlug, weight: 0.9 }],
      moods: [{ id: 'energetic', weight: 0.8 }],
      axes: [
        { id: 'tempo', value: 0.65, min: -1, max: 1 },
        { id: 'skill-depth', value: 0.45, min: -1, max: 1 },
      ],
      pacing: 'fast',
      playerAgency: 0.85,
      challenge: 0.6,
    },
    world: {
      setting: game.genre || 'Arcade Arena',
      themes: ['neon-contrast', 'procedural-assets'],
      spatialScale: 'level',
      simulation: {
        mode: 'continuous',
        timeModel: 'real-time',
        tickRateHz: 60,
        determinism: 'best-effort',
        systems: [
          { id: 'core-loop', kind: 'custom', update: 'tick', enabled: true },
          { id: 'hazard-spawner', kind: 'hazard', update: 'tick', enabled: true },
        ],
      },
    },
    camera: {
      view: is3D ? 'third-person' : 'top-down',
      projection: is3D ? 'perspective' : 'orthographic',
      fov: is3D ? 70 : undefined,
      follow: 'spring',
    },
    art: {
      style: [{ id: 'crisp-geometric', weight: 0.9 }],
      rendering: [{ id: is3D ? 'gl-compatibility-3d' : 'canvas-2d', weight: 1 }],
      palette: ['#090d18', '#a4f36c', '#38bdf8', '#f59e0b'],
    },
    audioVisual: {
      spatialAudio: 'stereo',
      events: [
        {
          id: 'ev-score-pickup',
          trigger: 'player.score_gained',
          cues: [
            { channel: 'sound-effect', action: 'synth-chime', intensity: 0.7, durationMs: 140 },
            { channel: 'vfx', action: 'particle-burst', intensity: 0.6, durationMs: 220 },
          ],
        },
        {
          id: 'ev-damage-hit',
          trigger: 'player.hazard_collision',
          cues: [
            { channel: 'camera', action: 'screen-shake', intensity: 0.8, durationMs: 180 },
            { channel: 'sound-effect', action: 'impact-thud', intensity: 0.9, durationMs: 240 },
          ],
        },
      ],
    },
    characters: [
      {
        id: 'player',
        role: 'protagonist',
        movement: { modes: [is3D ? 'flying' : 'grounded', 'combat'] },
        states: [
          { id: 'idle', layer: 'locomotion', initial: true },
          { id: 'active', layer: 'locomotion' },
          { id: 'boost', layer: 'action' },
        ],
        stateTransitions: [
          { from: 'idle', to: 'active', event: 'input.move' },
          { from: 'active', to: 'boost', event: 'input.action' },
          { from: 'boost', to: 'active', event: 'cooldown.done' },
        ],
      },
    ],
    gameplay: {
      coreLoop: ['spawn-and-navigate', 'dodge-hazards', 'collect-objectives', 'score-progression'],
      goals: ['survive-waves', 'maximize-score'],
      mechanics: [
        { id: 'input-controller', type: 'input-handler', inputs: ['touch', 'keyboard'], outputs: ['move_vector', 'action_trigger'] },
        { id: 'physics-step', type: 'kinematic-integrator', inputs: ['move_vector'], outputs: ['player_transform'], parameters: { maxDtSec: 0.05 } },
        { id: 'hazard-director', type: 'wave-spawner', inputs: ['elapsed_time'], outputs: ['enemy_spawn'], parameters: { pooledLimit: 48 } },
        { id: 'collision-solver', type: 'aabb-overlap', inputs: ['player_transform', 'enemy_spawn'], outputs: ['score_event', 'damage_event'] },
        { id: 'hud-telemetry', type: 'ui-presenter', inputs: ['score_event', 'damage_event'], outputs: ['post_message_score'] },
      ],
      mechanicEdges: [
        { from: 'input-controller', to: 'physics-step', event: 'on_frame' },
        { from: 'physics-step', to: 'collision-solver', event: 'position_updated' },
        { from: 'hazard-director', to: 'collision-solver', event: 'entity_step' },
        { from: 'collision-solver', to: 'hud-telemetry', event: 'qengine_score' },
      ],
    },
    ai: [
      { id: 'wave-director', actor: 'director', approach: 'utility' },
    ],
    interface: {
      layout: { responsive: true, safeAreaInsets: true, minTapTargetPx: 44 },
      input: [
        { action: 'steer', devices: ['touch', 'keyboard', 'pointer'] },
        { action: 'primary_action', devices: ['touch', 'keyboard', 'pointer'] },
      ],
    },
    runtime: {
      platform: 'pwa',
      dimension: is3D ? '3D' : '2D',
      renderer: hasGodot ? 'html5-canvas + godot4-gl_compatibility' : 'html5-canvas',
      capabilities: [
        { id: 'touch-input', status: 'required', fallback: 'keyboard-wasd' },
        { id: 'web-audio-synth', status: 'optional', fallback: 'silent-visual-feedback' },
        { id: 'wasm-mvp-mungil', status: 'optional', fallback: 'mgb1-vm' },
      ],
      performance: { targetFps: 60, maxInitialBundleKb: 250, qualityPreset: 'low-entry-mobile' },
    },
    provenance: {
      source: 'agent',
      sourceChecksum: checksum,
      analyzer: { id: 'qengine-workspace-adapter', version: '1.0.0', mode: 'heuristic' },
    },
  };
}

export function buildWorkspaceFiles(
  game: GeneratedGame,
  mungilSource = DEFAULT_MUNGIL_SOURCE,
  customDna?: UniversalGameDnaDocument,
  qasmSource = DEFAULT_QASM_SOURCE,
  worldDocuments?: QEngineWorldDocumentV1[]
): WorkspaceFile[] {
  const dna = customDna ?? buildUniversalGameDNAFromGame(game);
  const dnaJson = JSON.stringify(dna, null, 2);
  const items: Array<{ path: string; label: string; language: WorkspaceFileLanguage; content: string; editable: boolean }> = [
    {
      path: 'index.html',
      label: 'index.html (HTML5 Playable)',
      language: 'html',
      content: game.htmlGame || '',
      editable: true,
    },
    {
      path: 'scenes/main.tscn',
      label: 'scenes/main.tscn (Godot Scene)',
      language: 'ini',
      content: game.godotMainScene || '[gd_scene format=3]\n[node name="Main" type="Node2D"]\n',
      editable: true,
    },
    {
      path: 'scripts/main.gd',
      label: 'scripts/main.gd (GDScript)',
      language: 'gdscript',
      content: game.godotMainScript || 'extends Node\n',
      editable: true,
    },
    {
      path: 'scripts/assets.gd',
      label: 'scripts/assets.gd (Asset Factory)',
      language: 'gdscript',
      content: game.godotAssetsScript || 'extends Node\n',
      editable: true,
    },
    {
      path: 'shaders/mobile_fx.gdshader',
      label: 'shaders/mobile_fx.gdshader',
      language: 'shader',
      content: game.godotShader || '// GL Compatibility Shader\nshader_type canvas_item;\n',
      editable: true,
    },
    {
      path: 'project.godot',
      label: 'project.godot',
      language: 'ini',
      content: game.godotProject || '; Browser-only project\nconfig_version=5\n',
      editable: true,
    },
    {
      path: 'export_presets.cfg',
      label: 'export_presets.cfg',
      language: 'ini',
      content: game.godotExportPreset || '',
      editable: true,
    },
    {
      path: 'logic.mgl',
      label: `logic.mgl (Mungil v${MUNGIL_LANGUAGE_VERSION})`,
      language: 'mungil',
      content: mungilSource,
      editable: true,
    },
    {
      path: 'logic.qasm',
      label: 'logic.qasm (QASM1 -> QEBN/WASM)',
      language: 'qasm',
      content: qasmSource,
      editable: true,
    },
    {
      path: 'game.dna.json',
      label: 'game.dna.json (Universal DNA v1)',
      language: 'json',
      content: dnaJson,
      editable: false,
    },
  ];

  if (game.bundledAssets?.length) {
    items.push({
      path: 'assets/manifest.json',
      label: `assets/manifest.json (${game.bundledAssets.length} aset)`,
      language: 'json',
      content: JSON.stringify(
        game.bundledAssets.map((a) => ({
          id: a.id,
          name: a.name,
          role: a.role,
          format: a.format,
          godotPath: `res://${a.godotPath}`,
          byteLength: a.byteLength,
          summary: a.summary,
        })),
        null,
        2
      ),
      editable: false,
    });
  }

  if (worldDocuments?.length) {
    items.push({
      path: 'world-documents.json',
      label: `world-documents.json (${worldDocuments.length} scene/map/level)`,
      language: 'json',
      content: JSON.stringify(worldDocuments, null, 2),
      editable: false,
    });
  }

  const enc = new TextEncoder();
  return items.map((item) => ({
    ...item,
    bytes: enc.encode(item.content).byteLength,
  }));
}

export function applyWorkspaceEditToGame(game: GeneratedGame, filePath: string, content: string): GeneratedGame {
  switch (filePath) {
    case 'index.html':
      return { ...game, htmlGame: content };
    case 'scenes/main.tscn':
      return { ...game, godotMainScene: content };
    case 'scripts/main.gd':
      return { ...game, godotMainScript: content };
    case 'scripts/assets.gd':
      return { ...game, godotAssetsScript: content };
    case 'shaders/mobile_fx.gdshader':
      return { ...game, godotShader: content };
    case 'project.godot':
      return { ...game, godotProject: content };
    case 'export_presets.cfg':
      return { ...game, godotExportPreset: content };
    default:
      return game;
  }
}

export function parseGodotSceneNodes(tscnText: string): GodotSceneNode[] {
  const lines = (tscnText || '').split(/\r?\n/);
  const nodes: GodotSceneNode[] = [];
  let current: GodotSceneNode | null = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line || line.startsWith(';')) continue;
    if (line.startsWith('[')) {
      current = null;
      if (line.startsWith('[node ')) {
        const nameMatch = line.match(/\bname="([^"]+)"/);
        const typeMatch = line.match(/\btype="([^"]+)"/);
        const parentMatch = line.match(/\bparent="([^"]+)"/);
        const name = nameMatch?.[1] || `Node_${i}`;
        const type = typeMatch?.[1] || 'Node';
        const parent = parentMatch?.[1] || '(root)';
        current = {
          id: `${parent}:${name}:${i}`,
          name,
          type,
          parent,
          lineIndex: i,
          properties: {},
        };
        nodes.push(current);
      }
      continue;
    }
    if (current) {
      const eqIdx = line.indexOf('=');
      if (eqIdx > 0) {
        const k = line.slice(0, eqIdx).trim();
        const v = line.slice(eqIdx + 1).trim();
        current.properties[k] = v;
      }
    }
  }
  return nodes;
}

export function updateGodotSceneNodeProperty(
  tscnText: string,
  nodeId: string,
  propKey: string,
  propValue: string
): string {
  const nodes = parseGodotSceneNodes(tscnText);
  const target = nodes.find((n) => n.id === nodeId);
  if (!target) return tscnText;

  const lines = tscnText.split(/\r?\n/);
  let endLine = lines.length;
  for (let i = target.lineIndex + 1; i < lines.length; i += 1) {
    if (lines[i].trim().startsWith('[')) {
      endLine = i;
      break;
    }
  }

  for (let i = target.lineIndex + 1; i < endLine; i += 1) {
    const trimmed = lines[i].trim();
    if (trimmed.startsWith(`${propKey} =`) || trimmed.startsWith(`${propKey}=`)) {
      lines[i] = `${propKey} = ${propValue}`;
      return lines.join('\n');
    }
  }

  lines.splice(endLine, 0, `${propKey} = ${propValue}`);
  return lines.join('\n');
}

export function runStaticDiagnostics(game: GeneratedGame): DiagnosticCheckItem[] {
  const checks: DiagnosticCheckItem[] = [];
  const html = game.htmlGame || '';
  const hasViewport = /<meta[^>]+name=["']viewport["']/i.test(html);
  const hasScoreMsg = /qengine-score/i.test(html);
  const hasDprCap = /devicePixelRatio|dpr/i.test(html);
  const hasExternalUrl = /https?:\/\/|src=["']\/\//i.test(html);
  const htmlBytes = new TextEncoder().encode(html).byteLength;

  checks.push({
    id: 'html-doc',
    category: 'html5',
    severity: /<html/i.test(html) && /<\/html>/i.test(html) ? 'ok' : 'error',
    title: 'Dokumen HTML5 Mandiri',
    detail: htmlBytes > 0 ? `${(htmlBytes / 1024).toFixed(1)} KB inline bundle` : 'HTML game masih kosong.',
  });
  checks.push({
    id: 'html-offline',
    category: 'mobile',
    severity: !hasExternalUrl ? 'ok' : 'warn',
    title: 'Zero External CDN / Offline Ready',
    detail: !hasExternalUrl ? 'Tidak ada URL eksternal atau skrip pihak ketiga.' : 'Terdeteksi URL http/https di dalam HTML5.',
  });
  checks.push({
    id: 'html-viewport',
    category: 'mobile',
    severity: hasViewport && hasDprCap ? 'ok' : 'warn',
    title: 'Optimasi Viewport & DPR Mobile',
    detail: hasViewport ? 'Viewport meta aktif' + (hasDprCap ? ' & DPR cap terdeteksi.' : ', pertimbangkan cap DPR <= 1.5.') : 'Meta viewport belum ditemukan.',
  });
  checks.push({
    id: 'html-score',
    category: 'html5',
    severity: hasScoreMsg ? 'ok' : 'warn',
    title: 'Sinkronisasi Skor (postMessage)',
    detail: hasScoreMsg ? 'Event qengine-score terpasang.' : 'Tambahkan postMessage qengine-score agar leaderboard aktif.',
  });

  const hasWebAudio = /AudioContext|webkitAudioContext|AudioWorklet/i.test(html);
  const hasMuteControl = /mute|suara|audio-btn|toggleAudio/i.test(html);
  checks.push({
    id: 'html-audio',
    category: 'html5',
    severity: hasWebAudio && hasMuteControl ? 'ok' : 'warn',
    title: 'Engine Web Audio & Kontrol Mute',
    detail: hasWebAudio
      ? hasMuteControl
        ? 'Web Audio API & kontrol mute terdeteksi.'
        : 'Web Audio API aktif; tambahkan tombol mute yang mudah dijangkau.'
      : 'Belum ada sintesis Web Audio API di dalam HTML5.',
  });

  const hasSpatial3d = /createPanner\(|panningModel\s*=\s*['"]HRTF['"]|PannerNode/i.test(html);
  const hasConvolver = /createConvolver\(|ConvolverNode/i.test(html);
  checks.push({
    id: 'html-spatial-audio',
    category: 'html5',
    severity: hasWebAudio ? 'ok' : 'warn',
    title: 'Audio 3D Surround (HRTF & Reverb)',
    detail: hasSpatial3d
      ? `Sintesis 3D HRTF aktif${hasConvolver ? ' + ConvolverNode reverb' : ''}.`
      : hasWebAudio
      ? 'Web Audio API standar aktif (opsional: tambahkan PannerNode HRTF untuk surround 3D).'
      : 'Tambahkan Web Audio API / PannerNode HRTF untuk suara latar 3D.',
  });

  const hasCanvas = /<canvas\b|getContext\(['"](?:2d|webgl|webgl2|experimental-webgl)['"]\)/i.test(html);
  const hasWebGl = /getContext\(['"](?:webgl2?|experimental-webgl)['"]\)|\bgl_Position\b|\bgl_FragColor\b/i.test(html);
  const hasContextLoss = /webglcontextlost/i.test(html);
  const hasSvg = /<svg\b/i.test(html);
  const hasWebp = /image\/webp/i.test(html);
  const hasWebm = /video\/webm/i.test(html);
  const hasVideoCapture = /captureStream\(|MediaRecorder|<video\b/i.test(html);
  const hasImageApi = /toDataURL\(|toBlob\(|<img\b|new Image\(/i.test(html);
  const visualTags = [
    hasWebGl ? 'WebGL' : '',
    hasCanvas && !hasWebGl ? 'Canvas' : '',
    hasSvg ? 'SVG' : '',
    hasWebp ? 'WebP' : hasImageApi ? 'Image/PNG' : '',
    hasWebm ? 'WebM' : hasVideoCapture ? 'Video/MediaRecorder' : '',
  ].filter(Boolean);
  checks.push({
    id: 'html-visual-stack',
    category: 'html5',
    severity: hasCanvas || hasSvg || hasWebGl ? 'ok' : 'warn',
    title: 'Lapisan Visual & Media Web (Canvas/WebGL/SVG/WebP/WebM)',
    detail: visualTags.length
      ? `${visualTags.join(' + ')} terdeteksi.`
      : 'Tambahkan Canvas 2D/WebGL atau inline SVG untuk rendering visual.',
  });
  checks.push({
    id: 'html-webgl-safety',
    category: 'html5',
    severity: !hasWebGl || hasContextLoss ? 'ok' : 'warn',
    title: 'Stabilitas Konteks WebGL (2D/3D)',
    detail: !hasWebGl
      ? 'Tidak memakai WebGL (mode Canvas/SVG aman).'
      : hasContextLoss
      ? 'Handler webglcontextlost terdeteksi.'
      : 'Tambahkan listener webglcontextlost dan fallback Canvas 2D untuk ketahanan GPU mobile.',
  });

  const hasFluidCss = /clamp\(|@media|--[a-z0-9-]+\s*:/i.test(html);
  const hasReducedMotion = /prefers-reduced-motion/i.test(html);
  checks.push({
    id: 'html-css-motion',
    category: 'mobile',
    severity: hasFluidCss && hasReducedMotion ? 'ok' : 'warn',
    title: 'CSS Responsif & Reduced Motion',
    detail: hasFluidCss
      ? hasReducedMotion
        ? 'CSS fluid/custom properties & prefers-reduced-motion aktif.'
        : 'CSS responsif terdeteksi; pertimbangkan @media (prefers-reduced-motion: reduce).'
      : 'Gunakan CSS custom properties dan clamp() untuk tata letak lintas viewport.',
  });

  const hasGodot = Boolean(game.godotProject?.trim());
  if (hasGodot) {
    const isGlCompat = /renderer\/rendering_method\s*=\s*"gl_compatibility"/.test(game.godotProject);
    const msaaZero = /anti_aliasing\/quality\/msaa_3d\s*=\s*0/.test(game.godotProject);
    checks.push({
      id: 'godot-compat',
      category: 'godot',
      severity: isGlCompat && msaaZero ? 'ok' : 'warn',
      title: 'Godot 4 GL Compatibility (Low-Entry Android)',
      detail: isGlCompat && msaaZero ? 'gl_compatibility aktif dengan MSAA 3D = 0.' : 'Pastikan gl_compatibility dan msaa_3d=0 aktif di project.godot.',
    });
    if (game.dimension === '3D') {
      const nodes = parseGodotSceneNodes(game.godotMainScene);
      const types = new Set(nodes.map((n) => n.type));
      const missing3D = ['Node3D', 'Camera3D', 'WorldEnvironment', 'DirectionalLight3D'].filter((t) => !types.has(t));
      checks.push({
        id: 'godot-3d-tree',
        category: 'godot',
        severity: missing3D.length === 0 ? 'ok' : 'error',
        title: 'Hierarki Scene 3D Godot 4',
        detail: missing3D.length === 0 ? `${nodes.length} node 3D terverifikasi.` : `Node 3D kurang: ${missing3D.join(', ')}`,
      });
    }
  } else {
    checks.push({
      id: 'godot-browser-only',
      category: 'godot',
      severity: 'ok',
      title: 'Mode Browser-First HTML5',
      detail: 'Game berjalan mandiri tanpa bundel proyek Godot opsional.',
    });
  }

  return checks;
}

export interface PreparedMungilWasmRunner {
  compiled: MungilCompileResult;
  wasmSupported: boolean;
  run(params?: number[]): {
    inspection: MungilBytecodeInspection;
    vmResult: number;
    wasmResult: number | null;
    wasmSupported: boolean;
  };
}

/**
 * Compile and instantiate a Mungil program once, then reuse its VM bytecode and
 * WebAssembly instance for repeated simulation ticks. This avoids reparsing,
 * re-optimizing, re-emitting and re-instantiating the same program per frame.
 */
export async function prepareMungilWasmRunner(
  source: string,
  options: MungilCompileOptions = {}
): Promise<PreparedMungilWasmRunner> {
  const compiled = compileMungil(source, options);
  let wasmRun: ((...params: number[]) => number) | null = null;

  if (typeof WebAssembly !== 'undefined' && typeof WebAssembly.instantiate === 'function') {
    const wasmCopy = new Uint8Array(compiled.wasm.length);
    wasmCopy.set(compiled.wasm);
    const instantiated = await WebAssembly.instantiate(wasmCopy.buffer, {});
    const candidate = (instantiated.instance.exports as { run?: (...params: number[]) => number }).run;
    if (typeof candidate === 'function') wasmRun = candidate;
  }

  const wasmSupported = wasmRun !== null;
  return {
    compiled,
    wasmSupported,
    run(params: number[] = []) {
      const inspection = inspectMungilBytecode(compiled.bytecode, {
        params,
        fuelLimit: options.fuelLimit,
      });
      const vmResult = inspection.result;
      const wasmResult = wasmRun ? wasmRun(...params) : null;
      return { inspection, vmResult, wasmResult, wasmSupported };
    },
  };
}

export async function compileAndRunMungilWasm(
  source: string,
  options?: MungilCompileOptions
): Promise<{
  compiled: MungilCompileResult;
  inspection: MungilBytecodeInspection;
  vmResult: number;
  wasmResult: number | null;
  wasmSupported: boolean;
}> {
  const runner = await prepareMungilWasmRunner(source, options);
  return { compiled: runner.compiled, ...runner.run(options?.params ?? []) };
}

export function formatMungilVersionBanner(): string {
  return `Mungil v${MUNGIL_LANGUAGE_VERSION} · MGB${MUNGIL_COMPACT_BYTECODE_VERSION} + MGB${MUNGIL_BYTECODE_VERSION} / WASM32 / C99`;
}

export function generateAssetSvgThumbnail(label: string, accentHex = '#a4f36c', kind = 'mesh'): string {
  const safeLabel = label.replace(/[<>&"']/g, '').slice(0, 26);
  const hash = simpleChecksum(`${label}:${kind}`);
  const hueOffset = parseInt(hash.slice(-2), 16) % 36;
  const secondary = kind.includes('shader') ? '#38bdf8' : kind.includes('audio') ? '#f59e0b' : '#22d3ee';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 96">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#090d18"/>
        <stop offset="100%" stop-color="#111d34"/>
      </linearGradient>
    </defs>
    <rect width="160" height="96" rx="10" fill="url(#bg)"/>
    <path d="M0 74 L160 74 M24 96 L56 54 M136 96 L104 54" stroke="#1e293b" stroke-width="1"/>
    <polygon points="80,16 112,34 112,62 80,78 48,62 48,34" fill="none" stroke="${accentHex}" stroke-width="2.2"/>
    <polygon points="80,16 112,34 80,50 48,34" fill="${secondary}" fill-opacity="0.22"/>
    <circle cx="${68 + (hueOffset % 24)}" cy="42" r="5" fill="${accentHex}" opacity="0.85"/>
    <text x="10" y="88" fill="#cbd5e1" font-family="monospace" font-size="8.5">${safeLabel}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const MAX_PREVIEW_TRIS = 2400;

interface GltfBufferDef {
  uri?: string;
  byteLength?: number;
}

interface GltfBufferViewDef {
  buffer?: number;
  byteOffset?: number;
  byteLength?: number;
  byteStride?: number;
}

interface GltfAccessorDef {
  bufferView?: number;
  byteOffset?: number;
  componentType?: number;
  count?: number;
  type?: string;
  normalized?: boolean;
}

interface GltfPrimitiveDef {
  attributes?: Record<string, number>;
  indices?: number;
  mode?: number;
}

interface GltfMeshDef {
  name?: string;
  primitives?: GltfPrimitiveDef[];
}

function componentByteSize(componentType: number): number {
  switch (componentType) {
    case 5120:
    case 5121:
      return 1;
    case 5122:
    case 5123:
      return 2;
    case 5125:
    case 5126:
      return 4;
    default:
      return 0;
  }
}

function readScalarComponent(view: DataView, offset: number, componentType: number, normalized = false): number {
  switch (componentType) {
    case 5126:
      return view.getFloat32(offset, true);
    case 5120: {
      const v = view.getInt8(offset);
      return normalized ? Math.max(-1, v / 127) : v;
    }
    case 5121: {
      const v = view.getUint8(offset);
      return normalized ? v / 255 : v;
    }
    case 5122: {
      const v = view.getInt16(offset, true);
      return normalized ? Math.max(-1, v / 32767) : v;
    }
    case 5123: {
      const v = view.getUint16(offset, true);
      return normalized ? v / 65535 : v;
    }
    case 5125:
      return view.getUint32(offset, true);
    default:
      return 0;
  }
}

interface SafeGltfAccessorRange {
  base: number;
  stride: number;
  count: number;
}

function getSafeGltfAccessorRange(
  view: GltfBufferViewDef,
  accessor: GltfAccessorDef,
  bufferByteLength: number,
  declaredBufferByteLength: number | undefined,
  elementByteLength: number,
  componentByteLength: number
): SafeGltfAccessorRange | null {
  const viewOffset = view.byteOffset ?? 0;
  const viewLength = view.byteLength;
  const accessorOffset = accessor.byteOffset ?? 0;
  const count = accessor.count;
  const explicitStride = view.byteStride;
  const stride = explicitStride ?? elementByteLength;
  const availableLength =
    Number.isSafeInteger(declaredBufferByteLength) && (declaredBufferByteLength ?? -1) >= 0
      ? Math.min(bufferByteLength, declaredBufferByteLength as number)
      : bufferByteLength;

  if (
    !Number.isSafeInteger(viewOffset) || viewOffset < 0 ||
    !Number.isSafeInteger(viewLength) || (viewLength ?? -1) < 0 ||
    !Number.isSafeInteger(accessorOffset) || accessorOffset < 0 ||
    !Number.isSafeInteger(count) || (count ?? 0) < 1 ||
    !Number.isSafeInteger(stride) || stride < elementByteLength ||
    !Number.isSafeInteger(elementByteLength) || elementByteLength < 1 ||
    !Number.isSafeInteger(componentByteLength) || componentByteLength < 1 ||
    stride % componentByteLength !== 0 ||
    accessorOffset % componentByteLength !== 0 ||
    (explicitStride !== undefined && (stride < 4 || stride > 252 || stride % 4 !== 0))
  ) {
    return null;
  }

  const safeViewLength = viewLength as number;
  const viewEnd = viewOffset + safeViewLength;
  const accessorEnd = accessorOffset + ((count as number) - 1) * stride + elementByteLength;
  const base = viewOffset + accessorOffset;

  if (
    !Number.isSafeInteger(viewEnd) ||
    !Number.isSafeInteger(accessorEnd) ||
    !Number.isSafeInteger(base) ||
    viewEnd > availableLength ||
    accessorEnd > safeViewLength ||
    base % componentByteLength !== 0
  ) {
    return null;
  }

  return { base, stride, count: count as number };
}

function decodeGltfGeometry(
  jsonPayload: Record<string, unknown> | null,
  binChunk: Uint8Array | null,
  warnings: string[],
  externalDependencies: string[]
): DecodedGlbMesh | undefined {
  if (!jsonPayload) return undefined;

  const bufferDefs = Array.isArray(jsonPayload.buffers) ? (jsonPayload.buffers as GltfBufferDef[]) : [];
  const bufferViews = Array.isArray(jsonPayload.bufferViews) ? (jsonPayload.bufferViews as GltfBufferViewDef[]) : [];
  const accessors = Array.isArray(jsonPayload.accessors) ? (jsonPayload.accessors as GltfAccessorDef[]) : [];
  const meshes = Array.isArray(jsonPayload.meshes) ? (jsonPayload.meshes as GltfMeshDef[]) : [];
  const images = Array.isArray(jsonPayload.images) ? (jsonPayload.images as Array<{ uri?: string }>) : [];

  for (const img of images) {
    if (typeof img?.uri === 'string' && !img.uri.startsWith('data:')) {
      externalDependencies.push(img.uri);
    }
  }

  const resolvedBuffers: Array<Uint8Array | null> = bufferDefs.map((buf, idx) => {
    if (!buf?.uri) {
      return idx === 0 ? binChunk : null;
    }
    if (buf.uri.startsWith('data:')) {
      const decoded = /^data:[^;,]+(?:;[^;,]+)*;base64,/i.test(buf.uri) ? dataUrlToBytes(buf.uri) : null;
      if (!decoded) warnings.push(`Buffer glTF data URI #${idx} gagal didekode.`);
      return decoded;
    }
    externalDependencies.push(buf.uri);
    return null;
  });

  if (externalDependencies.length > 0) {
    warnings.push(
      `Dependensi eksternal belum dibundel (${externalDependencies.slice(0, 3).join(', ')}${
        externalDependencies.length > 3 ? ` +${externalDependencies.length - 3}` : ''
      }).`
    );
  }

  if (meshes.length === 0 || accessors.length === 0 || bufferViews.length === 0) {
    return undefined;
  }

  const rawVerts: number[] = [];
  const rawIndices: number[] = [];
  let truncated = false;

  for (const mesh of meshes.slice(0, 4)) {
    const primitives = Array.isArray(mesh.primitives) ? mesh.primitives : [];
    for (const prim of primitives) {
      if (prim.mode !== undefined && prim.mode !== 4) continue;
      const posAccessorIdx = prim.attributes?.POSITION;
      if (typeof posAccessorIdx !== 'number') continue;
      const posAcc = accessors[posAccessorIdx];
      if (!posAcc || posAcc.type !== 'VEC3' || typeof posAcc.bufferView !== 'number') continue;

      const posViewDef = bufferViews[posAcc.bufferView];
      if (!posViewDef || typeof posViewDef.buffer !== 'number') continue;
      const posBuf = resolvedBuffers[posViewDef.buffer];
      if (!posBuf) continue;

      const compType = posAcc.componentType ?? 5126;
      const compBytes = componentByteSize(compType);
      const posRange = compBytes > 0
        ? getSafeGltfAccessorRange(
            posViewDef,
            posAcc,
            posBuf.byteLength,
            bufferDefs[posViewDef.buffer]?.byteLength,
            compBytes * 3,
            compBytes
          )
        : null;
      if (!posRange || posRange.count < 3) {
        warnings.push('Accessor POSITION glTF berada di luar batas bufferView/buffer atau memiliki stride/offset tidak valid.');
        continue;
      }

      const count = Math.min(posRange.count, MAX_PREVIEW_TRIS * 3);
      const posStride = posRange.stride;
      const posBase = posRange.base;
      const dataView = new DataView(posBuf.buffer, posBuf.byteOffset, posBuf.byteLength);

      const vertBase = rawVerts.length / 3;
      let readableVerts = 0;
      for (let v = 0; v < count; v += 1) {
        const off = posBase + v * posStride;
        if (off + compBytes * 3 > posBuf.byteLength) break;
        const x = readScalarComponent(dataView, off, compType, Boolean(posAcc.normalized));
        const y = readScalarComponent(dataView, off + compBytes, compType, Boolean(posAcc.normalized));
        const z = readScalarComponent(dataView, off + compBytes * 2, compType, Boolean(posAcc.normalized));
        rawVerts.push(
          Number.isFinite(x) ? x : 0,
          Number.isFinite(y) ? y : 0,
          Number.isFinite(z) ? z : 0
        );
        readableVerts += 1;
      }

      if (readableVerts < 3) continue;

      const triRemaining = MAX_PREVIEW_TRIS - Math.floor(rawIndices.length / 3);
      if (triRemaining <= 0) {
        truncated = true;
        break;
      }

      if (typeof prim.indices === 'number' && accessors[prim.indices]) {
        const idxAcc = accessors[prim.indices];
        const idxViewDef = typeof idxAcc.bufferView === 'number' ? bufferViews[idxAcc.bufferView] : undefined;
        const idxBufferIndex = idxViewDef?.buffer;
        const idxBuf = typeof idxBufferIndex === 'number' ? resolvedBuffers[idxBufferIndex] : null;
        if (idxAcc && idxViewDef && typeof idxBufferIndex === 'number' && idxBuf) {
          const idxComp = idxAcc.componentType ?? 5123;
          const idxCompSize = componentByteSize(idxComp);
          const idxRange = idxAcc.type === 'SCALAR' && [5121, 5123, 5125].includes(idxComp) && idxCompSize > 0
            ? getSafeGltfAccessorRange(
                idxViewDef,
                idxAcc,
                idxBuf.byteLength,
                bufferDefs[idxBufferIndex]?.byteLength,
                idxCompSize,
                idxCompSize
              )
            : null;
          if (!idxRange) {
            warnings.push('Accessor indices glTF berada di luar batas bufferView/buffer atau memiliki tipe/stride/offset tidak valid.');
          }
          const idxCount = idxRange ? Math.min(idxRange.count, triRemaining * 3) : 0;
          if (idxRange && idxRange.count > triRemaining * 3) truncated = true;
          if (idxRange && idxCount >= 3) {
            const idxStride = idxRange.stride;
            const idxBase = idxRange.base;
            const idxView = new DataView(idxBuf.buffer, idxBuf.byteOffset, idxBuf.byteLength);
            const usableCount = idxCount - (idxCount % 3);
            for (let k = 0; k < usableCount; k += 3) {
              const o0 = idxBase + k * idxStride;
              const o1 = idxBase + (k + 1) * idxStride;
              const o2 = idxBase + (k + 2) * idxStride;
              if (o2 + idxCompSize > idxBuf.byteLength) break;
              const a = readScalarComponent(idxView, o0, idxComp);
              const b = readScalarComponent(idxView, o1, idxComp);
              const c = readScalarComponent(idxView, o2, idxComp);
              if (a < readableVerts && b < readableVerts && c < readableVerts) {
                rawIndices.push(vertBase + a, vertBase + b, vertBase + c);
              }
            }
          }
        }
      } else {
        const seqLimit = Math.min(readableVerts - (readableVerts % 3), triRemaining * 3);
        if (readableVerts > triRemaining * 3) truncated = true;
        for (let k = 0; k < seqLimit; k += 3) {
          rawIndices.push(vertBase + k, vertBase + k + 1, vertBase + k + 2);
        }
      }
    }
    if (truncated) break;
  }

  const vertexCount = rawVerts.length / 3;
  const triangleCount = Math.floor(rawIndices.length / 3);
  if (vertexCount < 3 || triangleCount < 1) {
    return undefined;
  }

  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < rawVerts.length; i += 3) {
    const x = rawVerts[i];
    const y = rawVerts[i + 1];
    const z = rawVerts[i + 2];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  }

  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const halfExtent = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 1e-4) * 0.5;
  const normVerts = new Float32Array(rawVerts.length);
  for (let i = 0; i < rawVerts.length; i += 3) {
    normVerts[i] = (rawVerts[i] - cx) / halfExtent;
    normVerts[i + 1] = (rawVerts[i + 1] - cy) / halfExtent;
    normVerts[i + 2] = (rawVerts[i + 2] - cz) / halfExtent;
  }

  return {
    vertices: normVerts,
    indices: Uint32Array.from(rawIndices.slice(0, triangleCount * 3)),
    vertexCount,
    triangleCount,
    boundsRadius: Number(halfExtent.toFixed(3)),
    truncated,
  };
}

export function parseGlbOrGltfInfo(data: ArrayBuffer | string, fileName: string): ParsedGlbInfo {
  const warnings: string[] = [];
  const externalDependencies: string[] = [];
  let jsonPayload: Record<string, unknown> | null = null;
  let binChunk: Uint8Array | null = null;
  let version: number | undefined;
  let byteLength = 0;
  let format: ParsedGlbInfo['format'] = 'glTF';

  if (typeof data === 'string') {
    byteLength = new TextEncoder().encode(data).byteLength;
    try {
      jsonPayload = JSON.parse(data) as Record<string, unknown>;
    } catch {
      warnings.push('File .gltf bukan JSON yang valid.');
    }
  } else {
    byteLength = data.byteLength;
    const bytes = new Uint8Array(data);
    if (bytes.byteLength >= 20 && bytes[0] === 0x67 && bytes[1] === 0x6c && bytes[2] === 0x54 && bytes[3] === 0x46) {
      format = 'GLB';
      const view = new DataView(data);
      version = view.getUint32(4, true);
      let offset = 12;
      let sawJson = false;
      while (offset + 8 <= bytes.byteLength) {
        const chunkLength = view.getUint32(offset, true);
        const chunkType = view.getUint32(offset + 4, true);
        const dataStart = offset + 8;
        const dataEnd = dataStart + chunkLength;
        if (dataEnd > bytes.byteLength) {
          warnings.push('Chunk GLB terpotong melewati panjang berkas.');
          break;
        }
        if (chunkType === 0x4e4f534a && !sawJson) {
          sawJson = true;
          const jsonStr = new TextDecoder().decode(bytes.subarray(dataStart, dataEnd));
          try {
            jsonPayload = JSON.parse(jsonStr) as Record<string, unknown>;
          } catch {
            warnings.push('Chunk JSON GLB tidak dapat di-parse.');
          }
        } else if (chunkType === 0x004e4942 && !binChunk) {
          binChunk = bytes.subarray(dataStart, dataEnd);
        }
        const paddedLen = (chunkLength + 3) & ~3;
        offset = dataStart + paddedLen;
      }
      if (!sawJson) {
        warnings.push('Chunk JSON GLB tidak ditemukan.');
      }
    } else {
      warnings.push('Magic bytes "glTF" tidak ditemukan pada berkas biner.');
    }
  }

  const meshes = Array.isArray(jsonPayload?.meshes) ? (jsonPayload.meshes as Array<{ name?: string }>) : [];
  const materials = Array.isArray(jsonPayload?.materials) ? (jsonPayload.materials as Array<{ name?: string }>) : [];
  const nodes = Array.isArray(jsonPayload?.nodes) ? (jsonPayload.nodes as Array<{ name?: string }>) : [];
  const textures = Array.isArray(jsonPayload?.textures) ? jsonPayload.textures : [];
  const scenes = Array.isArray(jsonPayload?.scenes) ? jsonPayload.scenes : [];
  const assetMeta = jsonPayload?.asset as { version?: string; generator?: string } | undefined;

  const decodedMesh = decodeGltfGeometry(jsonPayload, binChunk, warnings, externalDependencies);

  if (byteLength > 2 * 1024 * 1024) {
    warnings.push('Ukuran aset > 2 MB: disarankan kompresi mesh/tekstur untuk perangkat Android entry-level.');
  }

  const previewPolygons: ParsedGlbInfo['previewPolygons'] = decodedMesh
    ? Array.from({ length: Math.min(16, decodedMesh.triangleCount) }, (_, t) => {
        const i0 = decodedMesh.indices[t * 3] * 3;
        const i1 = decodedMesh.indices[t * 3 + 1] * 3;
        const i2 = decodedMesh.indices[t * 3 + 2] * 3;
        return {
          points: [
            [decodedMesh.vertices[i0], decodedMesh.vertices[i0 + 1], decodedMesh.vertices[i0 + 2]],
            [decodedMesh.vertices[i1], decodedMesh.vertices[i1 + 1], decodedMesh.vertices[i1 + 2]],
            [decodedMesh.vertices[i2], decodedMesh.vertices[i2 + 1], decodedMesh.vertices[i2 + 2]],
          ],
          color: t % 2 === 0 ? '#a4f36c' : '#38bdf8',
        };
      })
    : [
        { points: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], color: '#a4f36c' },
        { points: [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]], color: '#38bdf8' },
      ];

  return {
    fileName,
    format,
    version: version ?? (assetMeta?.version ? Number.parseFloat(assetMeta.version) : 2),
    byteLength,
    meshCount: meshes.length,
    materialCount: materials.length,
    nodeCount: nodes.length,
    textureCount: textures.length,
    sceneCount: scenes.length,
    meshNames: meshes.map((m, idx) => m.name || `Mesh_${idx}`).slice(0, 12),
    materialNames: materials.map((m, idx) => m.name || `Material_${idx}`).slice(0, 12),
    nodeNames: nodes.map((n, idx) => n.name || `Node_${idx}`).slice(0, 12),
    generator: assetMeta?.generator,
    warnings,
    externalDependencies,
    hasRealGeometry: Boolean(decodedMesh && decodedMesh.triangleCount > 0),
    decodedMesh,
    previewPolygons,
  };
}
