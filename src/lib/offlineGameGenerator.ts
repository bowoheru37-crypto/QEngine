import type { BundledGameAsset, GeneratedGame } from '../types/game';

export type OfflineGameArchetype = 'arena' | 'runner' | 'puzzle' | 'tower-defense';

export interface OfflineGameOptions {
  prompt: string;
  /** Supply a seed for reproducible output. Omit to create a fresh variation. */
  seed?: number;
  /** Explicitly taught user knowledge; advisory only. */
  localMemoryContext?: string;
}

export interface OfflineGamePlan {
  schemaVersion: 1;
  seed: number;
  fingerprint: string;
  archetype: OfflineGameArchetype;
  genre: string;
  theme: string;
  title: string;
  palette: readonly [string, string, string, string];
  difficulty: number;
  worldDetail: number;
  characterAsset: boolean;
}

const PALETTES: ReadonlyArray<readonly [string, string, string, string]> = [
  ['#07111f', '#42d6c7', '#f8c15c', '#ff6688'],
  ['#170f2d', '#a78bfa', '#67e8f9', '#fb7185'],
  ['#111827', '#a3e635', '#fbbf24', '#f97316'],
  ['#1b1220', '#fb7185', '#f9a8d4', '#facc15'],
  ['#0b1720', '#60a5fa', '#a7f3d0', '#fda4af'],
  ['#18181b', '#e4e4e7', '#facc15', '#a78bfa'],
];

function hash32(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function freshSeed(): number {
  try {
    const values = new Uint32Array(1);
    globalThis.crypto?.getRandomValues(values);
    if (values[0] !== undefined) return values[0];
  } catch {
    // Use the non-cryptographic fallback only for visual variation, not security.
  }
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}

function choose<T>(items: readonly T[], seed: number, offset = 0): T {
  return items[(seed + offset) % items.length]!;
}

function inferArchetype(prompt: string): { archetype: OfflineGameArchetype; genre: string } {
  const value = prompt.toLocaleLowerCase('id');
  if (/tower[ -]?defen[cs]e|tower defense|menara pertahanan|pertahanan menara|td game/.test(value)) {
    return { archetype: 'tower-defense', genre: 'Tower Defense' };
  }
  if (/puzzle|match[ -]?3|tile|teka[ -]?teki|cocokkan|pencocokan|block puzzle/.test(value)) {
    return { archetype: 'puzzle', genre: 'Puzzle' };
  }
  if (/platformer|platform game|side[ -]?scroller|runner|endless run|lompati rintangan|lompat/.test(value)) {
    return { archetype: 'runner', genre: /runner|endless run/.test(value) ? 'Endless Runner' : 'Platformer' };
  }
  if (/shooter|shoot[ -]?em[ -]?up|bullet|tembak|survival|arena|roguelike|roguelite|action rpg/.test(value)) {
    return { archetype: 'arena', genre: /shooter|tembak|bullet/.test(value) ? 'Arena Shooter' : 'Survival Arena' };
  }
  return { archetype: 'arena', genre: 'Arcade Action' };
}

function inferTheme(prompt: string): string {
  const value = prompt.toLocaleLowerCase('id');
  if (/space|spatial|galaxy|planet|star|cosmic|angkasa|luar angkasa|bintang/.test(value)) return 'Cosmic';
  if (/cyber|neon|hacker|digital|siber|futur/.test(value)) return 'Cyber';
  if (/forest|jungle|nature|nature|hutan|alam|tumbuhan/.test(value)) return 'Wildwood';
  if (/horror|ghost|haunted|dark|horor|hantu|seram/.test(value)) return 'Nocturne';
  if (/fantasy|magic|wizard|dragon|medieval|sihir|naga|kerajaan/.test(value)) return 'Mythic';
  if (/ocean|underwater|sea|laut|samudra/.test(value)) return 'Abyssal';
  if (/desert|sand|gurun|pasir/.test(value)) return 'Dune';
  return 'Prismatic';
}

function titleCase(value: string): string {
  return value.replace(/(^|[\s-])([\p{L}])/gu, (_match, prefix: string, letter: string) => prefix + letter.toLocaleUpperCase('id'));
}

function inferMemoryPalettePreference(context: string): readonly number[] | undefined {
  const value = context.normalize('NFC').toLocaleLowerCase('id').slice(0, 1600);
  if (/\b(pastel|soft pastel|lembut)\b/.test(value)) return [1, 3, 4];
  if (/\b(warm|hangat|earth tone|earthy)\b/.test(value)) return [0, 3, 5];
  if (/\b(cool|dingin|sejuk)\b/.test(value)) return [1, 4, 5];
  if (/\b(neon|vibrant|high contrast|kontras tinggi)\b/.test(value)) return [0, 2, 3];
  if (/\b(muted|desaturated|redup)\b/.test(value)) return [4, 5, 0];
  return undefined;
}

export function buildOfflineGamePlan(input: OfflineGameOptions): OfflineGamePlan {
  if (!input || typeof input.prompt !== 'string' || input.prompt.trim().length < 3) {
    throw new TypeError('OFFLINE_GAME_PROMPT_INVALID');
  }
  const prompt = input.prompt.normalize('NFC').trim().slice(0, 12_000);
  const seed = input.seed === undefined ? freshSeed() : input.seed;
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError('OFFLINE_GAME_SEED_INVALID');
  }
  const archetype = inferArchetype(prompt);
  const theme = inferTheme(prompt);
  const fingerprint = hash32(prompt.toLocaleLowerCase('id')).toString(16).padStart(8, '0');
  const mixedSeed = hash32(`${prompt.toLocaleLowerCase('id')}|${seed}`);
  const memoryPalette = inferMemoryPalettePreference(
    typeof input.localMemoryContext === 'string' ? input.localMemoryContext : ''
  );
  const promptHasPaletteConstraint = /\b(red|blue|green|yellow|purple|pink|orange|black|white|brown|gold|silver|cyan|teal|magenta|navy|beige|cream|maroon|turquoise|merah|biru|hijau|kuning|ungu|hitam|putih|cokelat|emas|perak|jingga|krem|monochrome|monokrom|pastel|neon|warm|cool)\b/i.test(prompt);
  const palette = !promptHasPaletteConstraint && memoryPalette
    ? PALETTES[choose(memoryPalette, mixedSeed)]!
    : choose(PALETTES, mixedSeed);
  const words = prompt.replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter((word) => word.length > 3);
  const subject = words.slice(0, 3).map((word) => titleCase(word)).join(' ');
  const modeLabel: Record<OfflineGameArchetype, string> = {
    arena: 'Arena',
    runner: 'Run',
    puzzle: 'Puzzle',
    'tower-defense': 'Defense',
  };
  return {
    schemaVersion: 1,
    seed,
    fingerprint,
    archetype: archetype.archetype,
    genre: archetype.genre,
    theme,
    title: subject ? `${theme} ${subject}` : `${theme} ${modeLabel[archetype.archetype]}`,
    palette,
    difficulty: 1 + (mixedSeed % 4),
    worldDetail: 3 + ((mixedSeed >>> 5) % 6),
    characterAsset: /\b(character|karakter|humanoid|hero|protagonist|npc|monster|creature|avatar|sprite|tokoh|pahlawan|musuh)\b/i.test(prompt),
  };
}

function htmlEscape(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char] ?? char);
}

function toSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildOfflineSceneSvg(plan: OfflineGamePlan): string {
  const [background, accent, gold, danger] = plan.palette;
  const stars = Array.from({ length: plan.worldDetail * 18 }, (_, index) => {
    const value = hash32(`${plan.seed}:star:${index}`);
    const x = value % 960;
    const y = (value >>> 9) % 380;
    const radius = 0.7 + ((value >>> 17) % 18) / 10;
    const opacity = 0.18 + ((value >>> 23) % 55) / 100;
    return `<circle cx="${x}" cy="${y}" r="${radius.toFixed(1)}" fill="#ffffff" opacity="${opacity.toFixed(2)}"/>`;
  }).join('');
  const horizon = plan.theme === 'Abyssal' ? 330 : plan.theme === 'Dune' ? 350 : 320;
  const terrain = plan.archetype === 'runner'
    ? `<path d="M0 ${horizon} Q150 ${horizon - 32} 310 ${horizon + 4} T640 ${horizon - 8} T960 ${horizon + 8} V540 H0Z" fill="${accent}" opacity=".24"/>`
    : `<path d="M0 ${horizon + 30} L150 ${horizon - 65} L270 ${horizon + 12} L430 ${horizon - 102} L610 ${horizon + 6} L770 ${horizon - 70} L960 ${horizon + 4} V540 H0Z" fill="${accent}" opacity=".18"/>`;
  const motif = plan.theme === 'Cosmic'
    ? `<circle cx="760" cy="112" r="46" fill="${gold}" opacity=".22"/><circle cx="760" cy="112" r="66" fill="none" stroke="${gold}" opacity=".34"/>`
    : plan.theme === 'Cyber'
      ? `<path d="M620 0V420M700 0V420M780 0V420M860 0V420" stroke="${accent}" opacity=".13"/><path d="M560 250H960M560 300H960M560 350H960" stroke="${gold}" opacity=".16"/>`
      : plan.theme === 'Abyssal'
        ? `<path d="M0 180 Q160 120 320 180 T640 180 T960 180M0 240 Q160 180 320 240 T640 240 T960 240" fill="none" stroke="${accent}" stroke-width="4" opacity=".18"/>`
        : `<circle cx="780" cy="150" r="68" fill="${gold}" opacity=".12"/><path d="M0 270 Q240 210 480 270 T960 260" fill="none" stroke="${danger}" stroke-width="3" opacity=".18"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${background}"/><stop offset="1" stop-color="#020617"/></linearGradient><linearGradient id="ground" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${accent}" stop-opacity=".28"/><stop offset="1" stop-color="${background}" stop-opacity=".04"/></linearGradient></defs>
<rect width="960" height="540" fill="url(#sky)"/>${stars}${motif}${terrain}
<path d="M0 390 Q240 330 480 388 T960 370 V540 H0Z" fill="url(#ground)"/>
<path d="M0 460 Q220 405 450 452 T960 440" fill="none" stroke="${gold}" stroke-width="2" opacity=".22"/>
</svg>`;
}

const CHARACTER_DIRECTIONS = [
  { name: 'front', yaw: 0 },
  { name: 'front-right', yaw: 45 },
  { name: 'right', yaw: 90 },
  { name: 'rear-right', yaw: 135 },
  { name: 'back', yaw: 180 },
  { name: 'rear-left', yaw: 225 },
  { name: 'left', yaw: 270 },
  { name: 'front-left', yaw: 315 },
] as const;

function buildOfflineCharacterAtlas(plan: OfflineGamePlan): BundledGameAsset {
  const [background, accent, gold, danger] = plan.palette;
  const cells = CHARACTER_DIRECTIONS.map((direction, index) => {
    const center = index * 128 + 64;
    const profile = direction.yaw === 90 || direction.yaw === 270;
    const threeQuarter = direction.yaw === 45 || direction.yaw === 135 || direction.yaw === 225 || direction.yaw === 315;
    const width = profile ? 0.48 : threeQuarter ? 0.78 : 1;
    const faceVisible = direction.yaw !== 180 && direction.yaw !== 135 && direction.yaw !== 225;
    const eye = faceVisible ? `<circle cx="5" cy="59" r="2.3" fill="#111827"/>` : '';
    const nose = direction.yaw === 45 || direction.yaw === 90 || direction.yaw === 315
      ? `<path d="M13 64 L24 69 L13 72Z" fill="${gold}"/>`
      : '';
    const rearMark = direction.yaw === 180 || direction.yaw === 135 || direction.yaw === 225
      ? `<path d="M-14 88 Q0 78 14 88 L18 150 Q0 160 -18 150Z" fill="${danger}" opacity=".55"/>`
      : '';
    const flip = direction.yaw >= 180 ? -1 : 1;
    return `<g transform="translate(${center} 0) scale(${flip * width} 1)">
<ellipse cx="0" cy="226" rx="30" ry="7" fill="#020617" opacity=".55"/>
<path d="M-12 76 Q0 69 12 76 L22 143 L-22 143Z" fill="${accent}" stroke="#f8fafc" stroke-opacity=".5" stroke-width="2"/>
<path d="M-10 84 L-27 91 L-32 137 L-22 139 L-12 112 M10 84 L27 91 L32 137 L22 139 L12 112" fill="none" stroke="${gold}" stroke-width="9" stroke-linecap="round"/>
<path d="M-18 140 L-18 197 L-24 220 L-7 222 L0 160 L7 222 L24 220 L18 197 L18 140Z" fill="${danger}" stroke="#f8fafc" stroke-opacity=".36" stroke-width="2"/>
<path d="M-19 220 L-27 231 L-3 231 L-1 220 M19 220 L27 231 L3 231 L1 220" fill="#cbd5e1"/>
<path d="M-16 84 Q0 73 16 84 L22 102 L0 117 L-22 102Z" fill="${gold}" opacity=".88"/>
<ellipse cx="0" cy="57" rx="16" ry="20" fill="#d6a27b" stroke="#f8fafc" stroke-opacity=".55" stroke-width="2"/>
<path d="M-16 55 Q-14 34 0 35 Q16 36 16 55 L10 49 Q0 44 -10 50Z" fill="${background}" stroke="${gold}" stroke-width="2"/>
${eye}${nose}${rearMark}
<path d="M-12 70 Q0 76 12 70" fill="none" stroke="#7c2d12" stroke-width="2" opacity=".7"/>
</g>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="256" viewBox="0 0 1024 256">${cells}</svg>`;
  const dataUrl = toSvgDataUrl(svg);
  return {
    id: `offline-8dir-${plan.fingerprint}-${plan.seed.toString(16)}`,
    name: `Offline 8-Direction Character Atlas ${plan.fingerprint}`,
    role: 'spritesheet',
    format: 'svg',
    mimeType: 'image/svg+xml',
    byteLength: new TextEncoder().encode(svg).byteLength,
    dataUrl,
    godotPath: `assets/offline_character_8dir_${plan.fingerprint}.svg`,
    summary: 'Procedural orthographic vector proxy atlas; 8 directions at 45-degree yaw increments. It is a lightweight placeholder, not a photorealistic image or rigged character.',
    width: 1024,
    height: 256,
    cols: 8,
    rows: 1,
    atlasFrames: CHARACTER_DIRECTIONS.map((direction, index) => ({
      name: direction.name,
      x: index * 128,
      y: 0,
      w: 128,
      h: 256,
    })),
  };
}

function encodeBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary);
}

function buildOfflineAudioAsset(plan: OfflineGamePlan): BundledGameAsset {
  const sampleRate = 16_000;
  const seconds = 2;
  const sampleCount = sampleRate * seconds;
  const bytes = new Uint8Array(44 + sampleCount * 2);
  const view = new DataView(bytes.buffer);
  const writeAscii = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index += 1) bytes[offset + index] = value.charCodeAt(index);
  };
  writeAscii(0, 'RIFF');
  view.setUint32(4, bytes.byteLength - 8, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, sampleCount * 2, true);
  const baseFrequency = 110 + (hash32(`${plan.seed}:music`) % 220);
  const notes = [1, 1.25, 1.5, 1.25, 1.125, 1.5, 1.25, 1];
  for (let index = 0; index < sampleCount; index += 1) {
    const time = index / sampleRate;
    const note = notes[Math.floor(time * 2) % notes.length]!;
    const frequency = baseFrequency * note;
    const envelope = 0.55 + 0.45 * Math.sin(Math.PI * (time / seconds));
    const fundamental = Math.sin(2 * Math.PI * frequency * time);
    const overtone = Math.sin(2 * Math.PI * frequency * 2.01 * time) * 0.22;
    const sample = Math.max(-1, Math.min(1, (fundamental + overtone) * 0.12 * envelope));
    view.setInt16(44 + index * 2, Math.round(sample * 32767), true);
  }
  const dataUrl = `data:audio/wav;base64,${encodeBase64(bytes)}`;
  return {
    id: `offline-audio-${plan.fingerprint}-${plan.seed.toString(16)}`,
    name: `Offline ${plan.theme} Loop.wav`,
    role: 'audio',
    format: 'wav',
    mimeType: 'audio/wav',
    byteLength: bytes.byteLength,
    dataUrl,
    godotPath: `assets/audio/offline_${plan.fingerprint}.wav`,
    summary: 'Two-second seeded mono PCM loop synthesized locally. No external audio provider or sample library.',
    durationSec: seconds,
  };
}

function buildLowPolyCharacterGlb(plan: OfflineGamePlan): BundledGameAsset {
  const positions: number[] = [];
  const indices: number[] = [];
  const addBox = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number) => {
    const start = positions.length / 3;
    for (const [x, y, z] of [
      [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
      [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
    ]) positions.push(cx + x * sx / 2, cy + y * sy / 2, cz + z * sz / 2);
    for (const value of [
      0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7,
      0, 1, 5, 0, 5, 4, 2, 3, 7, 2, 7, 6,
      0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5,
    ]) indices.push(start + value);
  };
  const addOctahedron = (cx: number, cy: number, cz: number, radius: number) => {
    const start = positions.length / 3;
    positions.push(
      cx, cy + radius, cz,
      cx + radius, cy, cz,
      cx, cy, cz + radius,
      cx - radius, cy, cz,
      cx, cy, cz - radius,
      cx, cy - radius, cz,
    );
    for (const value of [
      0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1,
      5, 2, 1, 5, 3, 2, 5, 4, 3, 5, 1, 4,
    ]) indices.push(start + value);
  };

  addBox(0, 1.22, 0, 0.72, 0.88, 0.38); // torso
  addOctahedron(0, 1.98, 0, 0.27); // head
  addBox(-0.49, 1.3, 0, 0.2, 0.74, 0.22); // left arm
  addBox(0.49, 1.3, 0, 0.2, 0.74, 0.22); // right arm
  addBox(-0.2, 0.43, 0, 0.23, 0.82, 0.25); // left leg
  addBox(0.2, 0.43, 0, 0.23, 0.82, 0.25); // right leg
  addBox(-0.2, 0.08, 0.09, 0.3, 0.16, 0.48); // left foot
  addBox(0.2, 0.08, 0.09, 0.3, 0.16, 0.48); // right foot

  const vertexCount = positions.length / 3;
  const positionBytes = positions.length * 4;
  const indexBytes = indices.length * 2;
  const binary = new Uint8Array(positionBytes + indexBytes);
  const binaryView = new DataView(binary.buffer);
  positions.forEach((value, index) => binaryView.setFloat32(index * 4, value, true));
  indices.forEach((value, index) => binaryView.setUint16(positionBytes + index * 2, value, true));
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let index = 0; index < positions.length; index += 3) {
    for (let axis = 0; axis < 3; axis += 1) {
      min[axis] = Math.min(min[axis]!, positions[index + axis]!);
      max[axis] = Math.max(max[axis]!, positions[index + axis]!);
    }
  }
  const color = plan.palette[1];
  const materialColor = [
    Number.parseInt(color.slice(1, 3), 16) / 255,
    Number.parseInt(color.slice(3, 5), 16) / 255,
    Number.parseInt(color.slice(5, 7), 16) / 255,
    1,
  ];
  const document = {
    asset: { version: '2.0', generator: 'QEngine Offline Procedural Generator' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: 'QEngine_Offline_LowPoly_Character', mesh: 0 }],
    meshes: [{
      name: 'Procedural Humanoid Proxy',
      primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0, mode: 4 }],
    }],
    materials: [{
      name: 'Seeded PBR Material',
      pbrMetallicRoughness: { baseColorFactor: materialColor, metallicFactor: 0.12, roughnessFactor: 0.78 },
      doubleSided: true,
    }],
    buffers: [{ byteLength: binary.byteLength }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: positionBytes, target: 34962 },
      { buffer: 0, byteOffset: positionBytes, byteLength: indexBytes, target: 34963 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: vertexCount, type: 'VEC3', min, max },
      { bufferView: 1, componentType: 5123, count: indices.length, type: 'SCALAR' },
    ],
  };
  const json = new TextEncoder().encode(JSON.stringify(document));
  const jsonLength = Math.ceil(json.byteLength / 4) * 4;
  const binaryLength = Math.ceil(binary.byteLength / 4) * 4;
  const totalLength = 12 + 8 + jsonLength + 8 + binaryLength;
  const glb = new Uint8Array(totalLength);
  const glbView = new DataView(glb.buffer);
  glbView.setUint32(0, 0x46546c67, true);
  glbView.setUint32(4, 2, true);
  glbView.setUint32(8, totalLength, true);
  glbView.setUint32(12, jsonLength, true);
  glbView.setUint32(16, 0x4e4f534a, true);
  glb.set(json, 20);
  glb.fill(0x20, 20 + json.byteLength, 20 + jsonLength);
  const binaryHeader = 20 + jsonLength;
  glbView.setUint32(binaryHeader, binaryLength, true);
  glbView.setUint32(binaryHeader + 4, 0x004e4942, true);
  glb.set(binary, binaryHeader + 8);
  const dataUrl = `data:model/gltf-binary;base64,${encodeBase64(glb)}`;
  return {
    id: `offline-glb-${plan.fingerprint}-${plan.seed.toString(16)}`,
    name: 'Offline Low-Poly Character Proxy.glb',
    role: 'model-3d',
    format: 'glb',
    mimeType: 'model/gltf-binary',
    byteLength: glb.byteLength,
    dataUrl,
    godotPath: `assets/models/offline_character_${plan.fingerprint}.glb`,
    summary: 'Static low-poly humanoid proxy mesh with one PBR material. No skeleton, skinning or animation is included.',
    modelInfo: {
      format: 'GLB',
      meshCount: 1,
      materialCount: 1,
      animationCount: 0,
      nodeNames: ['QEngine_Offline_LowPoly_Character'],
      materialNames: ['Seeded PBR Material'],
      warnings: ['Static proxy geometry only; not photorealistic, rigged or animated.'],
    },
  };
}

function buildOfflineSceneAsset(plan: OfflineGamePlan, svg: string): BundledGameAsset {
  return {
    id: `offline-scene-${plan.fingerprint}-${plan.seed.toString(16)}`,
    name: `Offline ${plan.theme} Scene Background`,
    role: 'sprite',
    format: 'svg',
    mimeType: 'image/svg+xml',
    byteLength: new TextEncoder().encode(svg).byteLength,
    dataUrl: toSvgDataUrl(svg),
    godotPath: `assets/offline_scene_${plan.fingerprint}.svg`,
    summary: `Seeded procedural ${plan.theme.toLowerCase()} scene background for ${plan.genre}.`,
    width: 960,
    height: 540,
  };
}

function buildOfflineHtml(plan: OfflineGamePlan, sceneDataUrl: string): string {
  const config = JSON.stringify({ ...plan, sceneDataUrl }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="theme-color" content="${plan.palette[0]}">
<title>${htmlEscape(plan.title)}</title>
<style>
:root{color-scheme:dark;font-family:system-ui,-apple-system,Segoe UI,sans-serif;background:${plan.palette[0]};color:#f8fafc}
*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:${plan.palette[0]}}
body{display:grid;place-items:center;touch-action:none}.shell{width:100%;height:100%;max-width:980px;display:flex;flex-direction:column;padding:clamp(8px,2vw,18px);gap:10px}
header{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px}
.brand{min-width:0}.brand strong{display:block;font-size:clamp(13px,2.6vw,18px);letter-spacing:.04em}.brand small{display:block;color:#b8c6d8;font-size:10px}
.stats{display:flex;gap:7px;flex-wrap:wrap;justify-content:flex-end}.stat{border:1px solid #ffffff22;background:#ffffff0b;border-radius:10px;padding:6px 9px;font-size:11px;white-space:nowrap}
.stage{position:relative;flex:1;min-height:180px;border:1px solid #ffffff24;border-radius:18px;overflow:hidden;background:radial-gradient(ellipse at 50% 10%,${plan.palette[1]}24,transparent 65%),linear-gradient(160deg,${plan.palette[0]},#020617)}
canvas{display:block;width:100%;height:100%;touch-action:none}
footer{display:flex;align-items:center;justify-content:space-between;gap:8px;color:#cbd5e1;font-size:11px;min-height:42px}
button{border:1px solid #ffffff2b;border-radius:11px;background:${plan.palette[1]}22;color:#fff;padding:9px 13px;font-weight:700;font-size:12px;min-height:40px}
#hint{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media(orientation:landscape) and (max-height:480px){.shell{padding:6px;gap:5px}header,footer{min-height:30px}.stat{padding:4px 7px}.stage{min-height:120px}}
</style>
</head>
<body>
<div class="shell">
<header><div class="brand"><strong>${htmlEscape(plan.title)}</strong><small>${htmlEscape(plan.theme)} · Offline procedural prototype</small></div>
<div class="stats"><span class="stat">Score <b id="score">0</b></span><span class="stat">Credits <b id="credits">50</b></span><span class="stat">Lives <b id="lives">3</b></span><span class="stat" id="mode">${htmlEscape(plan.genre)}</span></div></header>
<div class="stage"><canvas id="game" aria-label="Interactive offline game canvas"></canvas></div>
<footer><span id="hint">Loading game…</span><button id="restart" type="button">Restart</button></footer>
</div>
<script>
(function(){
'use strict';
const C=${config};
const canvas=document.getElementById('game'),ctx=canvas.getContext('2d',{alpha:false});
const scoreEl=document.getElementById('score'),creditsEl=document.getElementById('credits'),livesEl=document.getElementById('lives'),hint=document.getElementById('hint');
const [bg,accent,gold,danger]=C.palette;
const sceneImage=new Image();sceneImage.src=C.sceneDataUrl;
let W=360,H=640,D=1,last=0,elapsed=0,score=0,credits=50,lives=3,over=false,paused=false;
let player={x:180,y:500,vy:0,grounded:true};
let enemies=[],shots=[],obstacles=[],towers=[],board=[],particles=[],spawn=0,audio=null;
const keys=new Set(),rng=(()=>{let n=(C.seed^0x9e3779b9)>>>0;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};})();
const rand=(a,b)=>a+rng()*(b-a),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function resize(){const r=canvas.getBoundingClientRect();D=Math.min(window.devicePixelRatio||1,1.5);W=Math.max(240,r.width);H=Math.max(180,r.height);canvas.width=Math.round(W*D);canvas.height=Math.round(H*D);ctx.setTransform(D,0,0,D,0,0);player.x=clamp(player.x,18,W-18);player.y=clamp(player.y,30,H-25);if(C.archetype==='puzzle'&&!board.length)initBoard();}
function initBoard(){board=Array.from({length:25},()=>Math.floor(rng()*4));}
function sound(freq){try{audio=audio||new(window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();const o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.value=freq;g.gain.setValueAtTime(.045,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.09);o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.1);}catch(_){}}
function updateHud(){scoreEl.textContent=String(score);creditsEl.textContent=String(credits);livesEl.textContent=String(lives);}
function reset(){score=0;credits=50;lives=3;over=false;paused=false;elapsed=0;spawn=0;player={x:W*.5,y:H*.76,vy:0,grounded:true};enemies=[];shots=[];obstacles=[];towers=[];particles=[];initBoard();updateHud();hint.textContent=helpText();}
function helpText(){if(C.archetype==='runner')return 'Tap / Space to jump over obstacles.';if(C.archetype==='puzzle')return 'Tap adjacent tiles of the same color to clear them.';if(C.archetype==='tower-defense')return 'Tap a lane to place a defense tower (cost 10).';return 'Drag to move. Avoid enemies; your pulse attacks automatically.';}
function loseLife(){if(over)return;lives--;updateHud();if(lives<=0){over=true;hint.textContent='Game over — press Restart to play again.';sound(110);}}
function burst(x,y,color){for(let i=0;i<8;i++)particles.push({x,y,vx:rand(-70,70),vy:rand(-80,45),life:rand(.2,.55),color});}
function pointer(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
canvas.addEventListener('pointerdown',e=>{e.preventDefault();canvas.setPointerCapture?.(e.pointerId);const p=pointer(e);if(over){reset();return;}if(C.archetype==='runner'){if(player.grounded){player.vy=-Math.max(330,H*.62);player.grounded=false;sound(420);}return;}if(C.archetype==='puzzle'){const size=Math.min((W-28)/5,(H-50)/5),ox=(W-size*5)/2,oy=(H-size*5)/2,cx=Math.floor((p.x-ox)/size),cy=Math.floor((p.y-oy)/size);if(cx>=0&&cx<5&&cy>=0&&cy<5)clearGroup(cy*5+cx);return;}if(C.archetype==='tower-defense'){const lane=clamp(Math.floor(p.y/(H/4)),0,3);if(credits>=10&&towers.filter(t=>t.lane===lane).length<5){credits-=10;towers.push({lane,x:W*.28+rand(-12,12),y:(lane+.5)*H/4,cool:0});updateHud();sound(520);}return;}player.x=p.x;player.y=p.y;});
canvas.addEventListener('pointermove',e=>{if(e.buttons&&C.archetype==='arena'){const p=pointer(e);player.x=p.x;player.y=p.y;}});
function clearGroup(index){const color=board[index],stack=[index],seen=new Set(stack),group=[];while(stack.length){const i=stack.pop();group.push(i);const x=i%5,y=Math.floor(i/5);for(const n of [x>0?i-1:-1,x<4?i+1:-1,y>0?i-5:-1,y<4?i+5:-1])if(n>=0&&!seen.has(n)&&board[n]===color){seen.add(n);stack.push(n);}}if(group.length<2){board[index]=(board[index]+1)%4;sound(260);return;}for(const i of group)board[i]=-1;score+=group.length*10;updateHud();sound(660);for(let i=0;i<25;i++)if(board[i]<0)board[i]=Math.floor(rng()*4);}
window.addEventListener('keydown',e=>{keys.add(e.key.toLowerCase());if(e.key===' '){e.preventDefault();if(C.archetype==='runner'&&player.grounded){player.vy=-Math.max(330,H*.62);player.grounded=false;}}if(e.key.toLowerCase()==='p')paused=!paused;});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
function update(dt){if(over||paused)return;elapsed+=dt;spawn-=dt;const speed=90+C.difficulty*16+Math.min(elapsed*1.7,90);
if(C.archetype==='arena'){const dx=(keys.has('arrowright')||keys.has('d')?1:0)-(keys.has('arrowleft')||keys.has('a')?1:0),dy=(keys.has('arrowdown')||keys.has('s')?1:0)-(keys.has('arrowup')||keys.has('w')?1:0);player.x=clamp(player.x+dx*230*dt,15,W-15);player.y=clamp(player.y+dy*230*dt,45,H-20);if(spawn<=0){enemies.push({x:rand(20,W-20),y:-20,r:rand(9,17),hp:1+C.difficulty*.2});spawn=clamp(1.15-C.difficulty*.12,.38,1.1);}for(const e of enemies){const a=Math.atan2(player.y-e.y,player.x-e.x);e.x+=Math.cos(a)*speed*dt;e.y+=Math.sin(a)*speed*dt;if(Math.hypot(player.x-e.x,player.y-e.y)<e.r+13){e.dead=true;loseLife();}}if(elapsed>.25&&(!shots.length||elapsed-(shots[shots.length-1].at||0)>.3)){const target=enemies.filter(e=>!e.dead).sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y))[0];if(target){shots.push({x:player.x,y:player.y,tx:target.x,ty:target.y,at:elapsed,life:.35});target.hp-=1;if(target.hp<=0){target.dead=true;score+=10;updateHud();burst(target.x,target.y,gold);}}}enemies=enemies.filter(e=>!e.dead&&e.y<H+35);shots=shots.filter(s=>elapsed-s.at<s.life);}
else if(C.archetype==='runner'){if(spawn<=0){obstacles.push({x:W+20,w:rand(18,30),h:rand(28,58)});spawn=rand(.85,1.45)-C.difficulty*.04;}player.y+=player.vy*dt;player.vy+=900*dt;const floor=H*.82;if(player.y>=floor-24){player.y=floor-24;player.vy=0;player.grounded=true;}for(const o of obstacles){o.x-=speed*dt;if(o.x<W*.23+28&&o.x+o.w>W*.23-12&&player.y>floor-o.h-16){o.dead=true;loseLife();}}obstacles=obstacles.filter(o=>!o.dead&&o.x>-40);score=Math.floor(elapsed*10);updateHud();player.x=W*.23;player.y=clamp(player.y,40,floor-20);}
else if(C.archetype==='tower-defense'){if(spawn<=0){enemies.push({x:-15,y:(Math.floor(rand(0,4))+.5)*H/4,r:11,hp:1+C.difficulty*.6});spawn=clamp(1.35-C.difficulty*.16,.45,1.3);}for(const e of enemies){e.x+=speed*.62*dt;if(e.x>W+20){e.dead=true;loseLife();}}for(const t of towers){t.cool-=dt;const target=enemies.find(e=>!e.dead&&Math.abs(e.y-t.y)<H/8&&Math.abs(e.x-t.x)<170);if(target&&t.cool<=0){target.hp--;t.cool=.55;burst(target.x,target.y,accent);if(target.hp<=0){target.dead=true;score+=10;credits+=5;updateHud();}}}enemies=enemies.filter(e=>!e.dead);}
for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;}particles=particles.filter(p=>p.life>0);}
function polygon(x,y,r,n,rotation,color){ctx.fillStyle=color;ctx.beginPath();for(let i=0;i<n;i++){const a=rotation+i*Math.PI*2/n,px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);}ctx.closePath();ctx.fill();}
function render(){ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);if(sceneImage.complete&&sceneImage.naturalWidth>0){ctx.drawImage(sceneImage,0,0,W,H);}for(let i=0;i<C.worldDetail*10;i++){const x=(i*97+C.seed%W)%W,y=(i*151+C.seed%H)%H;ctx.fillStyle='#ffffff18';ctx.fillRect(x,y,2,2);}
if(C.archetype==='puzzle'){const size=Math.min((W-28)/5,(H-50)/5),gap=5,ox=(W-size*5)/2,oy=(H-size*5)/2,cols=[accent,gold,danger,'#a5b4fc'];board.forEach((v,i)=>{const x=ox+(i%5)*size,y=oy+Math.floor(i/5)*size;ctx.fillStyle=cols[v]||'#64748b';ctx.beginPath();ctx.roundRect(x+gap,y+gap,size-gap*2,size-gap*2,9);ctx.fill();});}
else if(C.archetype==='runner'){const floor=H*.82;ctx.fillStyle=accent+'55';ctx.fillRect(0,floor,W,H-floor);for(const o of obstacles){ctx.fillStyle=danger;ctx.fillRect(o.x,floor-o.h,o.w,o.h);}polygon(player.x,player.y,18,4,Math.PI/4,gold);}
else if(C.archetype==='tower-defense'){for(let i=1;i<4;i++){ctx.strokeStyle='#ffffff28';ctx.beginPath();ctx.moveTo(0,i*H/4);ctx.lineTo(W,i*H/4);ctx.stroke();}for(const t of towers){polygon(t.x,t.y,14,6,0,accent);}for(const e of enemies)polygon(e.x,e.y,e.r,5,Math.PI/5,danger);}
else{for(const e of enemies)polygon(e.x,e.y,e.r,6,elapsed,danger);polygon(player.x,player.y,17,4,Math.PI/4,accent);ctx.strokeStyle=gold;ctx.lineWidth=2;ctx.beginPath();ctx.arc(player.x,player.y,25+Math.sin(elapsed*5)*3,0,Math.PI*2);ctx.stroke();}
for(const p of particles){ctx.globalAlpha=Math.max(0,p.life*2);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,4,4);}ctx.globalAlpha=1;
if(paused||over){ctx.fillStyle='#020617bb';ctx.fillRect(0,0,W,H);ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font='700 24px system-ui';ctx.fillText(over?'GAME OVER':'PAUSED',W/2,H/2);ctx.font='12px system-ui';ctx.fillText('Tap Restart to continue',W/2,H/2+25);}}
function loop(now){const dt=Math.min(.04,Math.max(0,(now-last)/1000||0));last=now;if(!document.hidden)update(dt);render();requestAnimationFrame(loop);}
document.getElementById('restart').addEventListener('click',reset);
window.addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{last=performance.now();});
resize();reset();requestAnimationFrame(loop);
})();
</script>
</body>
</html>`;
}

export function generateOfflineGame(input: OfflineGameOptions): GeneratedGame {
  const plan = buildOfflineGamePlan(input);
  const prompt = input.prompt.normalize('NFC').trim().slice(0, 12_000);
  const shortHash = plan.fingerprint;
  const sceneSvg = buildOfflineSceneSvg(plan);
  const generatedAssets: BundledGameAsset[] = [
    buildOfflineSceneAsset(plan, sceneSvg),
    buildOfflineAudioAsset(plan),
  ];
  if (plan.characterAsset) {
    generatedAssets.push(buildOfflineCharacterAtlas(plan), buildLowPolyCharacterGlb(plan));
  }
  return {
    id: `offline-${shortHash}-${plan.seed.toString(16)}`,
    title: plan.title,
    dimension: '2D',
    genre: plan.genre,
    summary: `Offline procedural ${plan.archetype} prototype for the ${plan.theme.toLocaleLowerCase('id')} theme. The concept is derived locally from the prompt and variation seed.`,
    controls: plan.archetype === 'runner'
      ? ['Mobile: tap the play area to jump', 'Desktop: Space to jump; P to pause']
      : plan.archetype === 'puzzle'
        ? ['Mobile/Desktop: tap adjacent matching tiles to clear a group', 'Restart: reset the board']
        : plan.archetype === 'tower-defense'
          ? ['Mobile/Desktop: tap a lane to place a defense tower', 'P: pause; Restart: reset the wave']
          : ['Mobile: drag to move the player', 'Desktop: WASD / Arrow keys; P to pause'],
    announcerLine: `${plan.theme} ${plan.genre} — generated offline by QEngine procedural rules.`,
    assetManifest: [
      'Seeded SVG scene background',
      ...(plan.characterAsset ? ['Procedural 8-direction orthographic character atlas (vector proxy; 45-degree yaw steps)'] : []),
      'Canvas 2D vector scene rendering',
      'Seeded palette and geometric character/enemy silhouettes',
      'Procedural particles and Web Audio oscillator effects',
      'Responsive HUD and touch interaction layout',
    ],
    bundledAssets: generatedAssets,
    htmlGame: buildOfflineHtml(plan, toSvgDataUrl(sceneSvg)),
    godotProject: '',
    godotMainScene: '',
    godotMainScript: '',
    godotAssetsScript: '',
    godotShader: '',
    godotExportPreset: '',
    engineeringPrompt: `Offline procedural generation; archetype=${plan.archetype}; theme=${plan.theme}; seed=${plan.seed}; fingerprint=${plan.fingerprint}. This is a lightweight Canvas prototype, not an LLM- or diffusion-generated artifact.${plan.characterAsset ? ' Character sheet yaw views: front 0°, front-right 45°, right 90°, rear-right 135°, back 180°, rear-left 225°, left 270°, front-left 315° (orthographic). Separate future camera studies: front/side/rear orthographic, eye-level/high-angle/low-angle perspective, and 35.264°/45° isometric orthographic.' : ''}`,
    godotModules: [],
    promptUsed: prompt,
  };
}
