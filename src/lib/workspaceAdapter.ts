import {
  MUNGIL_BYTECODE_VERSION,
  MUNGIL_LANGUAGE_VERSION,
  compileMungil,
  inspectMungilBytecode,
  type MungilCompileResult,
} from './mungilToolchain';
import type { GeneratedGame } from '../types/game';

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
  previewPolygons: Array<{ points: Array<[number, number, number]>; color: string }>;
}

export interface UniversalDnaNodeLike {
  id: string;
  type: string;
  inputs?: string[];
  outputs?: string[];
  parameters?: Record<string, string | number | boolean | null>;
}

export interface UniversalDnaEdgeLike {
  from: string;
  to: string;
  event?: string;
}

export interface UniversalDnaCrossModalEventLike {
  id: string;
  trigger: string;
  cues: Array<{
    channel: 'camera' | 'music' | 'ambience' | 'sound-effect' | 'voice' | 'vfx' | 'lighting';
    action: string;
    intensity?: number;
    durationMs?: number;
  }>;
}

export interface UniversalGameDnaDocument {
  schema: 'qengine.universal-game-dna/v1';
  version: 1;
  identity: {
    id: string;
    name: string;
    summary?: string;
    pillars: string[];
    locks: Array<{ id: string; path: string; value: string; strength: 'hard' | 'soft'; reason?: string }>;
  };
  experience: {
    genres: Array<{ id: string; weight: number }>;
    moods: Array<{ id: string; weight: number }>;
    axes: Array<{ id: string; value: number; min?: number; max?: number }>;
    pacing?: 'slow' | 'moderate' | 'fast' | 'variable';
    playerAgency?: number;
    challenge?: number;
  };
  world: {
    setting?: string;
    themes?: string[];
    spatialScale?: 'room' | 'level' | 'region' | 'open-world' | 'abstract';
    simulation?: {
      mode: 'static' | 'rule-based' | 'event-driven' | 'continuous' | 'hybrid' | 'unspecified';
      timeModel?: 'real-time' | 'turn-based' | 'tick-based' | 'paused' | 'hybrid';
      tickRateHz?: number;
      determinism?: 'strict' | 'best-effort' | 'not-required';
      systems?: Array<{ id: string; kind: 'weather' | 'day-night' | 'ecosystem' | 'economy' | 'quest' | 'hazard' | 'custom'; update: 'event' | 'tick' | 'on-demand'; enabled: boolean }>;
    };
  };
  camera: {
    view: 'first-person' | 'third-person' | 'top-down' | 'isometric' | 'side-view' | 'fixed' | 'free' | 'hybrid' | 'unspecified';
    projection: 'perspective' | 'orthographic' | 'hybrid' | 'unspecified';
    fov?: number;
    follow?: 'none' | 'target' | 'spring' | 'rail' | 'scripted';
  };
  art: {
    style: Array<{ id: string; weight: number }>;
    rendering?: Array<{ id: string; weight: number }>;
    palette?: string[];
  };
  audioVisual: {
    spatialAudio?: 'none' | 'stereo' | 'positional' | 'binaural';
    events?: UniversalDnaCrossModalEventLike[];
  };
  characters: Array<{
    id: string;
    role?: string;
    movement?: { modes: Array<'grounded' | 'airborne' | 'climbing' | 'swimming' | 'flying' | 'sliding' | 'crouching' | 'combat' | 'interaction' | 'custom'> };
    states?: Array<{ id: string; layer: 'locomotion' | 'action' | 'condition' | 'equipment' | 'custom'; initial?: boolean }>;
    stateTransitions?: Array<{ from: string; to: string; event: string }>;
  }>;
  gameplay: {
    coreLoop?: string[];
    goals?: string[];
    mechanics: UniversalDnaNodeLike[];
    mechanicEdges?: UniversalDnaEdgeLike[];
  };
  ai: Array<{
    id: string;
    actor: 'enemy' | 'npc' | 'companion' | 'wildlife' | 'director' | 'world' | 'custom';
    approach: 'fsm' | 'hfsm' | 'behavior-tree' | 'utility' | 'goap' | 'scripted' | 'provider-assisted';
  }>;
  interface: {
    layout?: { responsive?: boolean; safeAreaInsets?: boolean; minTapTargetPx?: number };
    input?: Array<{ action: string; devices: Array<'keyboard' | 'pointer' | 'touch' | 'gamepad' | 'virtual'> }>;
  };
  runtime: {
    platform: 'web' | 'pwa' | 'desktop' | 'mobile' | 'console' | 'unspecified';
    dimension: '2D' | '2.5D' | '3D' | 'mixed' | 'unspecified';
    renderer?: string;
    capabilities: Array<{ id: string; status: 'required' | 'preferred' | 'optional' | 'unsupported'; fallback?: string }>;
    performance?: { targetFps?: number; maxInitialBundleKb?: number; qualityPreset?: string };
  };
  provenance: {
    source: 'user' | 'import' | 'agent' | 'template' | 'migration';
    sourceChecksum: string;
    createdAt?: string;
    analyzer: { id: string; version: string; mode: 'heuristic' | 'learned' | 'manual' };
  };
}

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
  qasmSource = DEFAULT_QASM_SOURCE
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

export async function compileAndRunMungilWasm(source: string): Promise<{
  compiled: MungilCompileResult;
  vmResult: number;
  wasmResult: number | null;
  wasmSupported: boolean;
}> {
  const compiled = compileMungil(source);
  const vmResult = inspectMungilBytecode(compiled.bytecode).result;
  let wasmResult: number | null = null;
  let wasmSupported = false;

  if (typeof WebAssembly !== 'undefined' && typeof WebAssembly.instantiate === 'function') {
    wasmSupported = true;
    const wasmCopy = new Uint8Array(compiled.wasm.length);
    wasmCopy.set(compiled.wasm);
    const instantiated = await WebAssembly.instantiate(wasmCopy.buffer, {});
    const runFn = (instantiated.instance.exports as { run?: () => number }).run;
    if (typeof runFn === 'function') {
      wasmResult = runFn();
    }
  }

  return { compiled, vmResult, wasmResult, wasmSupported };
}

export function formatMungilVersionBanner(): string {
  return `Mungil v${MUNGIL_LANGUAGE_VERSION} · MGB1 v${MUNGIL_BYTECODE_VERSION}`;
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

export function parseGlbOrGltfInfo(data: ArrayBuffer | string, fileName: string): ParsedGlbInfo {
  const warnings: string[] = [];
  let jsonPayload: Record<string, unknown> | null = null;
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
      const chunkLength = view.getUint32(12, true);
      const chunkType = view.getUint32(16, true);
      if (chunkType === 0x4e4f534a && 20 + chunkLength <= bytes.byteLength) {
        const jsonStr = new TextDecoder().decode(bytes.subarray(20, 20 + chunkLength));
        try {
          jsonPayload = JSON.parse(jsonStr) as Record<string, unknown>;
        } catch {
          warnings.push('Chunk JSON GLB tidak dapat di-parse.');
        }
      } else {
        warnings.push('Header chunk JSON GLB tidak standar.');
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

  if (byteLength > 2 * 1024 * 1024) {
    warnings.push('Ukuran aset > 2 MB: disarankan kompresi mesh/tekstur untuk perangkat Android entry-level.');
  }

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
    previewPolygons: [
      { points: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], color: '#a4f36c' },
      { points: [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]], color: '#38bdf8' },
    ],
  };
}
