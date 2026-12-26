import type { BundledGameAsset, GeneratedGame } from '../types/game';
import { createProceduralRefinementSchedule, refineProceduralSignal, refineProceduralSvg, refineProceduralMesh, refineProceduralParallaxLayers } from './proceduralRefinement';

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
  /** Bounded, negation-aware semantic cues that directly shape procedural scene output. */
  semanticFeatures: readonly OfflineSemanticFeature[];
}


export type OfflineSemanticFeature =
  | 'moonlit' | 'fog' | 'rain' | 'snow' | 'sunrise' | 'storm'
  | 'temple' | 'ruins' | 'castle' | 'watchtower' | 'mushroom' | 'crystal'
  | 'dragon' | 'robot' | 'wood' | 'metal' | 'stone' | 'ship' | 'bridge' | 'glass';

const OFFLINE_SEMANTIC_FEATURE_RULES: readonly {
  id: OfflineSemanticFeature;
  pattern: RegExp;
}[] = [
  { id: 'moonlit', pattern: /\b(moonlit|moonlight|moon|rembulan|cahaya bulan)\b/iu },
  { id: 'fog', pattern: /\b(fog|foggy|mist|misty|kabut|berkabut)\b/iu },
  { id: 'rain', pattern: /\b(rain|rainy|rainfall|hujan|gerimis)\b/iu },
  { id: 'snow', pattern: /\b(snow|snowy|snowfall|salju|bersalju)\b/iu },
  { id: 'sunrise', pattern: /\b(sunrise|sunset|dawn|dusk|fajar|senja)\b/iu },
  { id: 'storm', pattern: /\b(storm|stormy|lightning|thunder|badai|petir)\b/iu },
  { id: 'temple', pattern: /\b(temple|shrine|kuil|candi|pura)\b/iu },
  { id: 'ruins', pattern: /\b(ruins|ruined|rubble|reruntuhan)\b/iu },
  { id: 'castle', pattern: /\b(castle|palace|fortress|kastil|istana|benteng)\b/iu },
  { id: 'watchtower', pattern: /\b(watchtower|guard tower|lookout tower|menara pengawas|tower|menara)\b/iu },
  { id: 'mushroom', pattern: /\b(mushroom|fungi|mushrooms|jamur)\b/iu },
  { id: 'crystal', pattern: /\b(crystal|crystalline|gemstone|kristal|batu permata)\b/iu },
  { id: 'dragon', pattern: /\b(dragon|naga|wyvern)\b/iu },
  { id: 'robot', pattern: /\b(robot|android|mech|mecha)\b/iu },
  { id: 'wood', pattern: /\b(wood|wooden|timber|kayu|bambu|bamboo)\b/iu },
  { id: 'metal', pattern: /\b(metal|metallic|steel|iron|logam|besi)\b/iu },
  { id: 'stone', pattern: /\b(stone|rocky|masonry|marble|batu|batuan|marmer)\b/iu },
  { id: 'ship', pattern: /\b(ship|boat|vessel|kapal|perahu)\b/iu },
  { id: 'bridge', pattern: /\b(bridge|jembatan)\b/iu },
  { id: 'glass', pattern: /\b(glass|glasslike|glass-like|kaca)\b/iu },
];

const NEGATED_FEATURE_PREFIX = /\b(no|not|without|exclude|excluding|avoid|avoiding|never|tanpa|bukan|jangan|hindari)\s+(?:[\p{L}\p{N}_-]+\s+){0,3}$/iu;

/** Extract only supported positive cues; a negated feature never enters the scene plan. */
export function extractOfflineSemanticFeatures(prompt: string): OfflineSemanticFeature[] {
  const normalized = prompt.normalize('NFC').slice(0, 12_000);
  return OFFLINE_SEMANTIC_FEATURE_RULES
    .filter(({ pattern }) => {
      const matcher = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g');
      let match: RegExpExecArray | null;
      while ((match = matcher.exec(normalized)) !== null) {
        const prefix = normalized.slice(Math.max(0, match.index - 56), match.index);
        if (!NEGATED_FEATURE_PREFIX.test(prefix)) return true;
        if (matcher.lastIndex === match.index) matcher.lastIndex += 1;
      }
      return false;
    })
    .map(({ id }) => id);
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

/**
 * Create a per-generation seed. Crypto is used when available; the fallback
 * deliberately runs when the API is absent as well as when it throws.
 * This seed is for creative variation only, never for security decisions.
 */
export function createOfflineSeed(
  cryptoSource: Pick<Crypto, 'getRandomValues'> | null = globalThis.crypto,
  fallbackNow = Date.now(),
  fallbackRandom = Math.random()
): number {
  try {
    if (cryptoSource && typeof cryptoSource.getRandomValues === 'function') {
      const values = new Uint32Array(1);
      cryptoSource.getRandomValues(values);
      return values[0]!;
    }
  } catch {
    // Continue to the non-cryptographic fallback for visual variation only.
  }
  return (fallbackNow ^ Math.floor(fallbackRandom * 0xffffffff)) >>> 0;
}

function freshSeed(): number {
  return createOfflineSeed();
}

function choose<T>(items: readonly T[], seed: number, offset = 0): T {
  return items[(seed + offset) % items.length]!;
}


const PROMPT_COLOR_MAP: ReadonlyArray<readonly [RegExp, string]> = [
  [/\b(crimson|ruby|red|merah|scarlet)\b/i, '#ef4444'],
  [/\b(blue|biru|cobalt|navy)\b/i, '#3b82f6'],
  [/\b(green|hijau|emerald|sage)\b/i, '#22c55e'],
  [/\b(yellow|kuning|gold|golden|emas)\b/i, '#eab308'],
  [/\b(purple|ungu|violet|indigo)\b/i, '#a855f7'],
  [/\b(pink|merah muda|sakura)\b/i, '#ec4899'],
  [/\b(orange|jingga|oranye)\b/i, '#f97316'],
  [/\b(black|hitam|noir)\b/i, '#111827'],
  [/\b(white|putih|ivory)\b/i, '#f8fafc'],
  [/\b(brown|cokelat|terracotta)\b/i, '#92400e'],
  [/\b(silver|perak|chrome)\b/i, '#cbd5e1'],
  [/\b(cyan|teal|turquoise|tosca)\b/i, '#06b6d4'],
];

function applyExplicitPromptColors(
  prompt: string,
  palette: readonly [string, string, string, string]
): readonly [string, string, string, string] {
  const matches: Array<{ index: number; color: string; token: string }> = [];
  for (const [pattern, color] of PROMPT_COLOR_MAP) {
    const re = new RegExp(pattern.source, 'gi');
    let match: RegExpExecArray | null;
    while ((match = re.exec(prompt)) !== null) {
      const prefix = prompt.slice(Math.max(0, match.index - 48), match.index);
      if (/\b(no|not|without|exclude|avoid|tanpa|bukan|jangan|hindari)\s+(?:[\p{L}\p{N}_-]+\s+){0,3}$/iu.test(prefix)) continue;
      matches.push({ index: match.index, color, token: match[0].toLocaleLowerCase('id') });
    }
  }
  matches.sort((left, right) => left.index - right.index);
  const unique = matches.filter((item, index) => matches.findIndex((candidate) => candidate.token === item.token) === index);
  if (!unique.length) return palette;
  return [
    palette[0],
    unique[0]!.color,
    unique[1]?.color ?? palette[2],
    unique[2]?.color ?? palette[3],
  ];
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
  if (/forest|jungle|nature|hutan|alam|tumbuhan/.test(value)) return 'Wildwood';
  if (/horror|ghost|haunted|dark|horor|hantu|seram/.test(value)) return 'Nocturne';
  if (/fantasy|magic|wizard|dragon|medieval|sihir|naga|kerajaan/.test(value)) return 'Mythic';
  if (/ocean|underwater|sea|laut|samudra/.test(value)) return 'Abyssal';
  if (/desert|sand|gurun|pasir/.test(value)) return 'Dune';
  if (/steampunk|clockwork|brass|airship|mesin uap|roda gigi/.test(value)) return 'Clockwork';
  if (/volcano|volcanic|lava|magma|gunung berapi|lahar/.test(value)) return 'Volcanic';
  if (/arctic|ice kingdom|frozen|snow|salju|es abadi|kutub/.test(value)) return 'Frost';
  if (/cityscape|metropolis|urban|city streets|kota futuristik|gedung pencakar/.test(value)) return 'Urban';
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
  const basePalette = !promptHasPaletteConstraint && memoryPalette
    ? PALETTES[choose(memoryPalette, mixedSeed)]!
    : choose(PALETTES, mixedSeed);
  const palette = applyExplicitPromptColors(prompt, basePalette);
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
    semanticFeatures: extractOfflineSemanticFeatures(prompt),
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
    // Bind procedural scene composition to both the explicit seed and prompt fingerprint.
    // Same prompt + seed replays exactly; a changed brief changes the visual field even at the same seed.
    const value = hash32(`${plan.fingerprint}:${plan.seed}:star:${index}`);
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
  let motif: string;
  switch (plan.theme) {
    case 'Cosmic':
      motif = `<circle cx="760" cy="112" r="46" fill="${gold}" opacity=".22"/><circle cx="760" cy="112" r="66" fill="none" stroke="${gold}" opacity=".34"/><path d="M620 150Q760 40 900 150" fill="none" stroke="${accent}" stroke-width="2" opacity=".3"/>`;
      break;
    case 'Cyber':
      motif = `<path d="M620 0V420M700 0V420M780 0V420M860 0V420" stroke="${accent}" opacity=".13"/><path d="M560 250H960M560 300H960M560 350H960" stroke="${gold}" opacity=".16"/><path d="M600 200L700 130 790 200 880 110" fill="none" stroke="${danger}" stroke-width="3" opacity=".42"/>`;
      break;
    case 'Wildwood':
      motif = `<g fill="${accent}" opacity=".24"><circle cx="110" cy="235" r="76"/><circle cx="205" cy="190" r="96"/><circle cx="320" cy="248" r="68"/><circle cx="850" cy="225" r="94"/></g><g stroke="${gold}" stroke-width="12" opacity=".22"><path d="M110 230V430M205 185V430M320 245V430M850 220V430"/></g><g fill="${danger}" opacity=".35"><circle cx="175" cy="170" r="7"/><circle cx="280" cy="215" r="6"/><circle cx="820" cy="180" r="8"/></g>`;
      break;
    case 'Nocturne':
      motif = `<circle cx="760" cy="120" r="58" fill="${gold}" opacity=".2"/><path d="M600 360V220L650 170 700 220V360M720 360V190L790 120 860 190V360" fill="${background}" stroke="${danger}" stroke-width="5" opacity=".7"/><path d="M120 170q28-28 56 0q28-28 56 0" fill="none" stroke="${gold}" stroke-width="4" opacity=".45"/>`;
      break;
    case 'Mythic':
      motif = `<path d="M100 380L220 180 330 380 450 130 590 380 720 205 850 380" fill="${accent}" opacity=".2"/><path d="M610 360V230L680 160 750 230V360M650 360V275H710V360" fill="${background}" stroke="${gold}" stroke-width="5"/><circle cx="680" cy="245" r="24" fill="none" stroke="${danger}" stroke-width="3" opacity=".65"/>`;
      break;
    case 'Abyssal':
      motif = `<path d="M0 180 Q160 120 320 180 T640 180 T960 180M0 240 Q160 180 320 240 T640 240 T960 240" fill="none" stroke="${accent}" stroke-width="4" opacity=".18"/><g fill="none" stroke="${gold}" stroke-width="3" opacity=".3"><path d="M160 120q-30 35 0 70q30-35 0-70M820 150q-30 35 0 70q30-35 0-70"/></g>`;
      break;
    case 'Dune':
      motif = `<circle cx="760" cy="125" r="56" fill="${gold}" opacity=".25"/><path d="M0 300Q180 210 360 300T720 300T1080 300M0 355Q220 270 440 355T880 355" fill="none" stroke="${danger}" stroke-width="7" opacity=".28"/><path d="M180 330V245M160 270l20-22 20 22M820 350V285" stroke="${accent}" stroke-width="9" opacity=".45"/>`;
      break;
    case 'Clockwork':
      motif = `<g fill="none" stroke="${gold}" opacity=".34"><circle cx="720" cy="170" r="84" stroke-width="12"/><circle cx="720" cy="170" r="28" stroke-width="8"/><path d="M720 72V108M720 232V268M622 170H658M782 170H818M650 100L676 126M764 214L790 240M790 100L764 126M676 214L650 240" stroke-width="12"/></g><path d="M560 340L650 250 740 340 830 250 920 340" fill="none" stroke="${accent}" stroke-width="8" opacity=".24"/>`;
      break;
    case 'Volcanic':
      motif = `<path d="M0 380L180 250 290 330 450 110 610 340 760 210 960 380" fill="${background}" stroke="${danger}" stroke-width="8"/><path d="M390 210L450 110 510 210 480 260 420 260Z" fill="${gold}" opacity=".5"/><path d="M450 105q-40-60 10-90q35 40 15 85" fill="${danger}" opacity=".42"/>`;
      break;
    case 'Frost':
      motif = `<g fill="${accent}" opacity=".22"><path d="M80 380L170 130 260 380ZM260 380L370 180 480 380ZM700 380L810 100 920 380Z"/></g><g stroke="${gold}" stroke-width="4" opacity=".35"><path d="M170 130L170 270M130 225L210 225M810 100V280M770 220H850"/></g>`;
      break;
    case 'Urban':
      motif = `<g fill="${background}" stroke="${accent}" stroke-width="4" opacity=".75"><path d="M80 390V210H190V390ZM210 390V130H350V390ZM370 390V250H470V390ZM690 390V170H810V390ZM830 390V220H930V390Z"/></g><g fill="${gold}" opacity=".5"><path d="M110 240h18v28h-18zM150 240h18v28h-18zM245 170h20v28h-20zM290 170h20v28h-20zM730 210h18v25h-18zM770 210h18v25h-18z"/></g>`;
      break;
    default:
      motif = `<circle cx="780" cy="150" r="68" fill="${gold}" opacity=".12"/><path d="M0 270 Q240 210 480 270 T960 260" fill="none" stroke="${danger}" stroke-width="3" opacity=".18"/>`;
  }

  const semanticOverlay: Record<OfflineSemanticFeature, string> = {
    moonlit: '<g data-qengine-feature="moonlit"><circle cx="746" cy="112" r="62" fill="' + gold + '" opacity=".12"/><circle cx="746" cy="112" r="39" fill="' + gold + '" opacity=".48"/></g>',
    fog: '<g data-qengine-feature="fog" fill="#e2e8f0" opacity=".14"><path d="M0 280Q160 235 320 280T640 280T960 280V355Q800 320 640 355T320 355T0 355Z"/><path d="M0 340Q180 300 360 340T720 340T960 340V405H0Z" opacity=".7"/></g>',
    rain: '<g data-qengine-feature="rain" stroke="#bfdbfe" stroke-width="2" opacity=".48"><path d="M85 40L65 88M190 18L170 66M305 76L285 124M420 28L400 76M535 62L515 110M650 14L630 62M765 70L745 118M880 22L860 70"/></g>',
    snow: '<g data-qengine-feature="snow" fill="#f8fafc" opacity=".72"><circle cx="112" cy="120" r="4"/><circle cx="246" cy="205" r="3"/><circle cx="380" cy="94" r="5"/><circle cx="532" cy="188" r="3"/><circle cx="684" cy="118" r="4"/><circle cx="842" cy="220" r="5"/></g>',
    sunrise: '<g data-qengine-feature="sunrise"><circle cx="760" cy="276" r="66" fill="' + gold + '" opacity=".34"/><path d="M660 300Q760 205 860 300" fill="none" stroke="' + gold + '" stroke-width="8" opacity=".55"/></g>',
    storm: '<g data-qengine-feature="storm" fill="' + gold + '" stroke="' + gold + '" opacity=".68"><path d="M728 30L680 155H725L694 244L790 104H740L772 30Z"/></g>',
    temple: '<g data-qengine-feature="temple" fill="' + background + '" stroke="' + gold + '" stroke-width="6" opacity=".82"><path d="M615 350V250L680 195L745 250V350Z"/><path d="M600 250L680 175L760 250M625 350V270H650V350M670 350V270H695V350M715 350V270H740V350M590 355H770V374H590Z"/></g>',
    ruins: '<g data-qengine-feature="ruins" fill="none" stroke="' + gold + '" stroke-width="11" opacity=".64"><path d="M580 360V235L602 215L625 235V360M680 360V275L704 254L725 275V360M760 360V190L782 165"/></g>',
    castle: '<g data-qengine-feature="castle" fill="' + background + '" stroke="' + accent + '" stroke-width="5" opacity=".84"><path d="M590 360V235H650V360M650 360V190H760V360M760 360V235H820V360M580 235L620 190L660 235M640 190L705 135L770 190M750 235L790 190L830 235"/></g>',
    watchtower: '<g data-qengine-feature="watchtower" fill="' + background + '" stroke="' + gold + '" stroke-width="6" opacity=".88"><path d="M710 365L730 205H790L810 365Z"/><path d="M700 205L760 150L820 205Z"/><path d="M720 240H800M728 280H792M736 320H784"/></g>',
    mushroom: '<g data-qengine-feature="mushroom" fill="' + danger + '" stroke="' + gold + '" stroke-width="3" opacity=".88"><path d="M190 355V310Q165 270 125 300Q155 238 210 260Q265 238 295 300Q255 270 230 310V355Z"/><path d="M830 380V340Q805 308 775 330Q800 280 840 300Q880 280 905 330Q870 308 855 340V380Z"/></g>',
    crystal: '<g data-qengine-feature="crystal" fill="' + accent + '" stroke="#e0f2fe" stroke-width="3" opacity=".76"><path d="M500 360L535 250L570 360Z"/><path d="M540 360L590 205L640 360Z"/><path d="M620 360L660 275L700 360Z"/></g>',
    dragon: '<g data-qengine-feature="dragon" fill="none" stroke="' + danger + '" stroke-width="18" stroke-linecap="round" opacity=".7"><path d="M260 245Q330 165 410 225T555 215Q605 185 630 130M380 220L335 160L445 205M560 215L625 168L655 238"/></g>',
    robot: '<g data-qengine-feature="robot" fill="' + accent + '" stroke="' + gold + '" stroke-width="5" opacity=".82"><rect x="780" y="220" width="76" height="90" rx="12"/><rect x="790" y="175" width="56" height="45" rx="10"/><path d="M808 175V153M828 175V153M790 310L772 365M846 310L864 365M780 245H750M856 245H886"/></g>',
    wood: '<g data-qengine-feature="wood" fill="none" stroke="' + gold + '" stroke-width="4" opacity=".34"><path d="M80 360V250M96 360V250M112 360V250M128 360V250M144 360V250M160 360V250M176 360V250"/></g>',
    metal: '<g data-qengine-feature="metal" fill="none" stroke="#cbd5e1" stroke-width="5" opacity=".55"><path d="M525 320H625M525 345H625M545 300V365M605 300V365"/><circle cx="545" cy="310" r="5"/><circle cx="605" cy="310" r="5"/></g>',
    stone: '<g data-qengine-feature="stone" fill="' + background + '" stroke="' + gold + '" stroke-width="3" opacity=".54"><path d="M220 400L245 380L285 388L300 420H230Z"/><path d="M315 432L345 395L390 407L405 445H320Z"/></g>',
    ship: '<g data-qengine-feature="ship" fill="' + background + '" stroke="' + gold + '" stroke-width="5" opacity=".8"><path d="M560 330H770L730 380H600Z"/><path d="M665 330V180L745 290H665M650 215L590 300H650"/></g>',
    bridge: '<g data-qengine-feature="bridge" fill="none" stroke="' + gold + '" stroke-width="11" opacity=".68"><path d="M90 355Q260 210 430 355M90 355H430M150 315V355M215 270V355M305 270V355M370 315V355"/></g>',
    glass: '<g data-qengine-feature="glass" fill="#bae6fd" stroke="#e0f2fe" stroke-width="3" opacity=".28"><path d="M420 350L455 215L490 350Z"/><path d="M455 215V350M435 300H475"/></g>',
  };
  const semanticMarkup = plan.semanticFeatures.map((feature) => semanticOverlay[feature]).join('');

  const layerContent: Record<string, string> = {
    sky: stars,
    backdrop: motif + semanticMarkup,
    playfield: terrain,
    foreground: `<path d="M0 390 Q240 330 480 388 T960 370 V540 H0Z" fill="url(#ground)"/><path d="M0 460 Q220 405 450 452 T960 440" fill="none" stroke="${gold}" stroke-width="2" opacity=".22"/>`,
  };
  const layerSeed = hash32(`${plan.fingerprint}:${plan.seed}:parallax`);
  const parallaxLayers = refineProceduralParallaxLayers([
    { id: 'sky', depth: 0.08, offsetX: 0, offsetY: 0, scale: 1, opacity: 1 },
    { id: 'backdrop', depth: 0.28, offsetX: ((layerSeed & 7) - 3) * 0.15, offsetY: 0, scale: 1, opacity: 0.96 },
    { id: 'playfield', depth: 0.62, offsetX: (((layerSeed >>> 4) & 7) - 3) * 0.2, offsetY: 0, scale: 1, opacity: 1 },
    { id: 'foreground', depth: 0.9, offsetX: (((layerSeed >>> 8) & 7) - 3) * 0.25, offsetY: 0, scale: 1, opacity: 0.9 },
  ], createProceduralRefinementSchedule({ domain: 'parallax', quality: 'balanced', seed: plan.seed }));
  const parallaxMarkup = parallaxLayers.map((layer) =>
    `<g data-parallax-layer="${layer.id}" data-depth="${layer.depth.toFixed(2)}" transform="translate(${layer.offsetX ?? 0} ${layer.offsetY ?? 0}) scale(${layer.scale ?? 1})" opacity="${layer.opacity ?? 1}">${layerContent[layer.id]}</g>`
  ).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" data-theme="${plan.theme}" data-qengine-semantic-features="${plan.semanticFeatures.join(' ')}" data-parallax-contract="qengine.parallax/v1" width="960" height="540" viewBox="0 0 960 540">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${background}"/><stop offset="1" stop-color="#020617"/></linearGradient><linearGradient id="ground" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${accent}" stop-opacity=".28"/><stop offset="1" stop-color="${background}" stop-opacity=".04"/></linearGradient></defs>
<rect width="960" height="540" fill="url(#sky)"/>${parallaxMarkup}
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

interface OfflineFigureStudy {
  id: string;
  yaw: number;
  projection: 'orthographic' | 'perspective';
  elevation: number;
}

const OFFLINE_CAMERA_STUDIES: readonly OfflineFigureStudy[] = [
  { id: 'front-ortho', yaw: 0, projection: 'orthographic', elevation: 0 },
  { id: 'side-ortho', yaw: 90, projection: 'orthographic', elevation: 0 },
  { id: 'rear-ortho', yaw: 180, projection: 'orthographic', elevation: 0 },
  { id: 'eye-level', yaw: 35, projection: 'perspective', elevation: 0 },
  { id: 'high-angle', yaw: 35, projection: 'perspective', elevation: 35 },
  { id: 'low-angle', yaw: 35, projection: 'perspective', elevation: -25 },
  { id: 'isometric', yaw: 45, projection: 'orthographic', elevation: 35.264 },
];

interface OfflineFigureMetrics {
  headScale: number;
  verticalSquash: number;
  shoulderScale: number;
  pelvisScale: number;
  legScale: number;
  shadowY: number;
}

function getOfflineFigureMetrics(study: OfflineFigureStudy): OfflineFigureMetrics {
  switch (study.id) {
    case 'high-angle':
      return { headScale: 1.16, verticalSquash: 0.88, shoulderScale: 1.12, pelvisScale: 0.84, legScale: 0.82, shadowY: 8 };
    case 'low-angle':
      return { headScale: 0.9, verticalSquash: 1.02, shoulderScale: 0.94, pelvisScale: 1.14, legScale: 1.12, shadowY: 3 };
    case 'isometric':
      return { headScale: 1.08, verticalSquash: 0.84, shoulderScale: 1.08, pelvisScale: 0.9, legScale: 0.9, shadowY: 10 };
    default:
      return { headScale: 1, verticalSquash: 1, shoulderScale: 1, pelvisScale: 1, legScale: 1, shadowY: 5 };
  }
}

function buildOfflineFigureMarkup(
  plan: OfflineGamePlan,
  study: OfflineFigureStudy,
  centerX: number,
  cellTop: number,
  cellWidth: number,
  cellHeight: number,
  label: string
): string {
  const [background, accent, gold, danger] = plan.palette;
  const metrics = getOfflineFigureMetrics(study);
  const yawRadians = study.yaw * Math.PI / 180;
  const cosine = Math.cos(yawRadians);
  const sine = Math.sin(yawRadians);
  const profile = Math.abs(cosine) < 0.35;
  const backFacing = cosine < -0.35;
  const yawWidth = profile ? 0.58 : (Math.abs(cosine) < 0.9 ? 0.84 : 1);
  const facingSign = sine >= 0 ? 1 : -1;
  const baseY = cellTop + cellHeight * 0.91;
  const figureTop = cellTop + cellHeight * 0.13;
  const figureHeight = (baseY - figureTop) * metrics.verticalSquash;
  const headUnit = figureHeight / 7.5;
  const headRx = headUnit * 0.48 * metrics.headScale;
  const headRy = headUnit * 0.58 * metrics.headScale;
  const headCy = figureTop + headRy + 3;
  const neckY = headCy + headRy * 0.82;
  const shoulderY = figureTop + figureHeight * 0.29;
  const ribTop = shoulderY + headUnit * 0.3;
  const ribBottom = ribTop + headUnit * 1.12;
  const pelvisTop = ribBottom + headUnit * 0.1;
  const pelvisBottom = pelvisTop + headUnit * 0.76;
  const shoulderSpan = headUnit * 0.91 * metrics.shoulderScale * yawWidth;
  const pelvisSpan = headUnit * 0.62 * metrics.pelvisScale * yawWidth;
  const elbowY = shoulderY + headUnit * 1.0;
  const wristY = elbowY + headUnit * 0.86;
  const hipY = pelvisTop + headUnit * 0.22;
  const kneeY = pelvisBottom + headUnit * 1.0 * metrics.legScale;
  const ankleY = Math.min(baseY - headUnit * 0.18, kneeY + headUnit * 0.98 * metrics.legScale);
  const leftShoulderX = centerX - shoulderSpan;
  const rightShoulderX = centerX + shoulderSpan;
  const leftHipX = centerX - pelvisSpan * 0.62;
  const rightHipX = centerX + pelvisSpan * 0.62;
  const limbStroke = Math.max(4, headUnit * 0.28);
  const legStroke = Math.max(5, headUnit * 0.34);
  const sideOffset = profile ? facingSign * headUnit * 0.12 : 0;
  const headCenterX = centerX + (profile ? facingSign * headUnit * 0.1 : 0);
  const eyeMarkup = backFacing
    ? ''
    : profile
      ? '<ellipse cx="' + (headCenterX + facingSign * headRx * 0.52) + '" cy="' + (headCy - headRy * 0.03) + '" rx="' + (headRx * 0.08) + '" ry="' + (headRy * 0.1) + '" fill="#172033"/>'
      : '<ellipse cx="' + (headCenterX - headRx * 0.36) + '" cy="' + (headCy - headRy * 0.02) + '" rx="' + (headRx * 0.08) + '" ry="' + (headRy * 0.1) + '" fill="#172033"/><ellipse cx="' + (headCenterX + headRx * 0.36) + '" cy="' + (headCy - headRy * 0.02) + '" rx="' + (headRx * 0.08) + '" ry="' + (headRy * 0.1) + '" fill="#172033"/>';
  const faceCenterline = backFacing
    ? ''
    : '<path d="M' + (headCenterX + sideOffset) + ' ' + (headCy - headRy * 0.72) + ' Q' + (headCenterX + sideOffset * 1.5) + ' ' + headCy + ' ' + (headCenterX + sideOffset) + ' ' + (headCy + headRy * 0.77) + '" fill="none" stroke="#713f32" stroke-width="1.1" opacity=".58"/>';
  const hairMarkup = backFacing
    ? '<path d="M' + (headCenterX - headRx * 1.02) + ' ' + (headCy - headRy * 0.15) + ' Q' + headCenterX + ' ' + (headCy - headRy * 1.3) + ' ' + (headCenterX + headRx * 1.02) + ' ' + (headCy - headRy * 0.15) + ' L' + (headCenterX + headRx * .84) + ' ' + (headCy + headRy * .95) + ' Q' + headCenterX + ' ' + (headCy + headRy * 1.15) + ' ' + (headCenterX - headRx * .84) + ' ' + (headCy + headRy * .95) + 'Z" fill="' + background + '" stroke="' + gold + '" stroke-width="1.7"/>'
    : '<path d="M' + (headCenterX - headRx) + ' ' + (headCy - headRy * .12) + ' Q' + (headCenterX - headRx * .88) + ' ' + (headCy - headRy * 1.2) + ' ' + headCenterX + ' ' + (headCy - headRy * 1.12) + ' Q' + (headCenterX + headRx * 1.04) + ' ' + (headCy - headRy * .9) + ' ' + (headCenterX + headRx) + ' ' + (headCy - headRy * .08) + ' L' + (headCenterX + headRx * .56) + ' ' + (headCy - headRy * .32) + ' Q' + headCenterX + ' ' + (headCy - headRy * .64) + ' ' + (headCenterX - headRx * .58) + ' ' + (headCy - headRy * .28) + 'Z" fill="' + background + '" stroke="' + gold + '" stroke-width="1.7"/>';
  const capeMarkup = backFacing
    ? '<path d="M' + (centerX - shoulderSpan * .8) + ' ' + (shoulderY + 2) + ' Q' + centerX + ' ' + (shoulderY - 3) + ' ' + (centerX + shoulderSpan * .8) + ' ' + (shoulderY + 2) + ' L' + (centerX + pelvisSpan * .9) + ' ' + (baseY - headUnit * .6) + ' Q' + centerX + ' ' + (baseY + 2) + ' ' + (centerX - pelvisSpan * .9) + ' ' + (baseY - headUnit * .6) + 'Z" fill="' + danger + '" opacity=".42" stroke="' + gold + '" stroke-opacity=".45" stroke-width="1.3"/>'
    : '';
  const labelSize = Math.max(7, cellWidth * 0.055);
  const viewLabel = '<text x="' + centerX + '" y="' + (cellTop + 13) + '" fill="#e2e8f0" font-size="' + labelSize + '" text-anchor="middle" font-family="system-ui,sans-serif">' + label + '</text>';
  const horizonY = figureTop + figureHeight * (study.elevation > 0 ? 0.24 : (study.elevation < 0 ? 0.68 : 0.47));
  const cameraHorizon = study.projection === 'perspective'
    ? '<path d="M' + (centerX - cellWidth * .37) + ' ' + horizonY + ' H' + (centerX + cellWidth * .37) + '" stroke="#cbd5e1" stroke-width=".8" stroke-dasharray="3 3" opacity=".25"/>'
    : '';
  const armPath = 'M' + leftShoulderX + ' ' + (shoulderY + headUnit * .1) + ' Q' + (leftShoulderX - headUnit * .45) + ' ' + (elbowY - headUnit * .12) + ' ' + (centerX - shoulderSpan * .82) + ' ' + elbowY + ' L' + (centerX - shoulderSpan * .72) + ' ' + wristY + ' M' + rightShoulderX + ' ' + (shoulderY + headUnit * .1) + ' Q' + (rightShoulderX + headUnit * .45) + ' ' + (elbowY - headUnit * .12) + ' ' + (centerX + shoulderSpan * .82) + ' ' + elbowY + ' L' + (centerX + shoulderSpan * .72) + ' ' + wristY;
  const legPath = 'M' + leftHipX + ' ' + hipY + ' L' + (leftHipX - headUnit * .08) + ' ' + kneeY + ' L' + (leftHipX - headUnit * .1) + ' ' + ankleY + ' M' + rightHipX + ' ' + hipY + ' L' + (rightHipX + headUnit * .08) + ' ' + kneeY + ' L' + (rightHipX + headUnit * .1) + ' ' + ankleY;
  const figureTransform = study.id === 'isometric' ? ' transform="skewX(-8)"' : '';
  return viewLabel + cameraHorizon + '<g data-view="' + study.id + '" data-yaw="' + study.yaw + '" data-projection="' + study.projection + '" data-elevation="' + study.elevation + '"' + figureTransform + '>' +
    '<ellipse cx="' + (centerX + cellWidth * .025) + '" cy="' + (baseY + metrics.shadowY) + '" rx="' + (headUnit * (profile ? .7 : 1)) + '" ry="' + (headUnit * .12) + '" fill="#020617" opacity=".42"/>' +
    capeMarkup +
    '<path d="M' + leftShoulderX + ' ' + shoulderY + ' Q' + centerX + ' ' + (shoulderY - headUnit * .28) + ' ' + rightShoulderX + ' ' + shoulderY + ' L' + (centerX + pelvisSpan * .65) + ' ' + pelvisTop + ' Q' + centerX + ' ' + (pelvisTop + headUnit * .12) + ' ' + (centerX - pelvisSpan * .65) + ' ' + pelvisTop + 'Z" fill="url(#offline-torso)" stroke="' + background + '" stroke-width="1.3"/>' +
    '<ellipse cx="' + centerX + '" cy="' + ((ribTop + ribBottom) / 2) + '" rx="' + (headUnit * .67 * metrics.shoulderScale * yawWidth) + '" ry="' + (headUnit * .67) + '" fill="url(#offline-skin)" stroke="#f8fafc" stroke-opacity=".35" stroke-width="1.1"/>' +
    '<path d="M' + (centerX - pelvisSpan) + ' ' + (pelvisTop + headUnit * .1) + ' Q' + centerX + ' ' + (pelvisTop - headUnit * .1) + ' ' + (centerX + pelvisSpan) + ' ' + (pelvisTop + headUnit * .1) + ' L' + (centerX + pelvisSpan * .82) + ' ' + pelvisBottom + ' Q' + centerX + ' ' + (pelvisBottom + headUnit * .24) + ' ' + (centerX - pelvisSpan * .82) + ' ' + pelvisBottom + 'Z" fill="' + danger + '" stroke="' + gold + '" stroke-width="1.4"/>' +
    '<path d="M' + (centerX - pelvisSpan * .74) + ' ' + (pelvisTop + headUnit * .18) + ' Q' + centerX + ' ' + (pelvisTop + headUnit * .42) + ' ' + (centerX + pelvisSpan * .74) + ' ' + (pelvisTop + headUnit * .18) + '" fill="none" stroke="' + gold + '" stroke-width="1.3" opacity=".8"/>' +
    '<path d="M' + (centerX - headUnit * .16) + ' ' + (neckY - 2) + ' L' + (centerX + headUnit * .16) + ' ' + (neckY - 2) + ' L' + (centerX + headUnit * .2) + ' ' + (shoulderY + headUnit * .25) + ' L' + (centerX - headUnit * .2) + ' ' + (shoulderY + headUnit * .25) + 'Z" fill="#b7795b" stroke="' + background + '" stroke-width="1"/>' +
    '<path d="' + armPath + '" fill="none" stroke="' + gold + '" stroke-width="' + (limbStroke + 2) + '" stroke-linecap="round"/>' +
    '<path d="' + armPath + '" fill="none" stroke="url(#offline-skin)" stroke-width="' + limbStroke + '" stroke-linecap="round"/>' +
    '<path d="' + legPath + '" fill="none" stroke="' + danger + '" stroke-width="' + (legStroke + 2) + '" stroke-linecap="round"/>' +
    '<path d="' + legPath + '" fill="none" stroke="url(#offline-skin)" stroke-width="' + legStroke + '" stroke-linecap="round"/>' +
    '<path d="M' + (leftHipX - headUnit * .12) + ' ' + ankleY + ' L' + (leftHipX - headUnit * .34) + ' ' + (baseY - 2) + ' L' + (leftHipX + headUnit * .2) + ' ' + (baseY - 2) + ' M' + (rightHipX + headUnit * .12) + ' ' + ankleY + ' L' + (rightHipX + headUnit * .34) + ' ' + (baseY - 2) + ' L' + (rightHipX - headUnit * .2) + ' ' + (baseY - 2) + '" fill="none" stroke="#cbd5e1" stroke-width="' + Math.max(3, limbStroke * .72) + '" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M' + leftShoulderX + ' ' + shoulderY + ' L' + leftHipX + ' ' + hipY + ' M' + rightShoulderX + ' ' + shoulderY + ' L' + rightHipX + ' ' + hipY + '" fill="none" stroke="' + gold + '" stroke-width="' + Math.max(1, headUnit * .08) + '" opacity=".85"/>' +
    '<path d="M' + (centerX - headUnit * .55 * yawWidth) + ' ' + (ribTop + headUnit * .4) + ' Q' + centerX + ' ' + (ribTop + headUnit * .58) + ' ' + (centerX + headUnit * .55 * yawWidth) + ' ' + (ribTop + headUnit * .4) + ' M' + (centerX - headUnit * .48 * yawWidth) + ' ' + (ribBottom - headUnit * .25) + ' Q' + centerX + ' ' + (ribBottom - headUnit * .06) + ' ' + (centerX + headUnit * .48 * yawWidth) + ' ' + (ribBottom - headUnit * .25) + '" fill="none" stroke="#f8fafc" stroke-opacity=".42" stroke-width="1.1"/>' +
    '<path d="M' + (centerX - headUnit * .46 * yawWidth) + ' ' + (shoulderY + headUnit * .04) + ' Q' + centerX + ' ' + (shoulderY - headUnit * .38) + ' ' + (centerX + headUnit * .46 * yawWidth) + ' ' + (shoulderY + headUnit * .04) + '" fill="none" stroke="' + gold + '" stroke-width="' + Math.max(2, headUnit * .18) + '" stroke-linecap="round"/>' +
    '<ellipse cx="' + leftShoulderX + '" cy="' + shoulderY + '" rx="' + (headUnit * .25) + '" ry="' + (headUnit * .3) + '" fill="' + accent + '" stroke="' + gold + '" stroke-width="1.3"/>' +
    '<ellipse cx="' + rightShoulderX + '" cy="' + shoulderY + '" rx="' + (headUnit * .25) + '" ry="' + (headUnit * .3) + '" fill="' + accent + '" stroke="' + gold + '" stroke-width="1.3"/>' +
    '<circle cx="' + (centerX - shoulderSpan * .82) + '" cy="' + elbowY + '" r="' + (headUnit * .13) + '" fill="' + gold + '" stroke="' + background + '" stroke-width="1"/>' +
    '<circle cx="' + (centerX + shoulderSpan * .82) + '" cy="' + elbowY + '" r="' + (headUnit * .13) + '" fill="' + gold + '" stroke="' + background + '" stroke-width="1"/>' +
    '<circle cx="' + leftHipX + '" cy="' + hipY + '" r="' + (headUnit * .12) + '" fill="' + gold + '"/>' +
    '<circle cx="' + rightHipX + '" cy="' + hipY + '" r="' + (headUnit * .12) + '" fill="' + gold + '"/>' +
    '<circle cx="' + (leftHipX - headUnit * .08) + '" cy="' + kneeY + '" r="' + (headUnit * .17) + '" fill="' + accent + '" stroke="' + gold + '" stroke-width="1.2"/>' +
    '<circle cx="' + (rightHipX + headUnit * .08) + '" cy="' + kneeY + '" r="' + (headUnit * .17) + '" fill="' + accent + '" stroke="' + gold + '" stroke-width="1.2"/>' +
    '<path d="M' + (centerX - headUnit * .7 * yawWidth) + ' ' + (ribTop + headUnit * .1) + ' L' + centerX + ' ' + (ribTop + headUnit * .32) + ' L' + (centerX + headUnit * .7 * yawWidth) + ' ' + (ribTop + headUnit * .1) + '" fill="none" stroke="' + gold + '" stroke-width="1.1" opacity=".72"/>' +
    '<ellipse cx="' + headCenterX + '" cy="' + headCy + '" rx="' + headRx + '" ry="' + headRy + '" fill="url(#offline-skin)" stroke="' + background + '" stroke-width="1.4"/>' +
    '<path d="M' + (headCenterX - headRx * .72) + ' ' + (headCy + headRy * .25) + ' Q' + headCenterX + ' ' + (headCy + headRy * 1.2) + ' ' + (headCenterX + headRx * .72) + ' ' + (headCy + headRy * .25) + ' Q' + headCenterX + ' ' + (headCy + headRy * .5) + ' ' + (headCenterX - headRx * .72) + ' ' + (headCy + headRy * .25) + 'Z" fill="' + gold + '" fill-opacity=".18" stroke="' + background + '" stroke-opacity=".35" stroke-width=".8"/>' +
    hairMarkup + eyeMarkup + faceCenterline +
    '<path d="M' + (headCenterX - headRx * .7) + ' ' + (headCy - headRy * .2) + ' Q' + headCenterX + ' ' + (headCy - headRy * .38) + ' ' + (headCenterX + headRx * .7) + ' ' + (headCy - headRy * .2) + '" fill="none" stroke="' + background + '" stroke-width="1.2" opacity=".65"/>' +
    '<path d="M' + (centerX - headUnit * .38 * yawWidth) + ' ' + (shoulderY + headUnit * .48) + ' Q' + centerX + ' ' + (shoulderY + headUnit * .68) + ' ' + (centerX + headUnit * .38 * yawWidth) + ' ' + (shoulderY + headUnit * .48) + '" fill="none" stroke="' + gold + '" stroke-width="1.6" opacity=".8"/>' +
    '<path d="M' + (centerX - headUnit * .16) + ' ' + (pelvisTop + headUnit * .18) + ' L' + (centerX + headUnit * .16) + ' ' + (pelvisTop + headUnit * .18) + ' L' + (centerX + headUnit * .2) + ' ' + (pelvisBottom - headUnit * .06) + ' L' + (centerX - headUnit * .2) + ' ' + (pelvisBottom - headUnit * .06) + 'Z" fill="' + background + '" opacity=".42"/>' +
    '</g>';
}

function buildOfflineFigureSheet(
  plan: OfflineGamePlan,
  studies: readonly OfflineFigureStudy[],
  columns: number,
  cellWidth: number,
  cellHeight: number,
  assetId: string,
  assetName: string,
  godotPath: string,
  summary: string
): BundledGameAsset {
  const rows = Math.ceil(studies.length / columns);
  const [background, accent, gold, danger] = plan.palette;
  const cells = studies.map((study, index) => {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const x = col * cellWidth;
    const y = row * cellHeight;
    const center = x + cellWidth / 2;
    const label = study.id + ' · ' + study.yaw + '°';
    return '<g data-cell="' + index + '" data-id="' + study.id + '">' +
      buildOfflineFigureMarkup(plan, study, center, y, cellWidth, cellHeight, label) +
      '</g>';
  }).join('');
  const separators = studies.map((_study, index) => {
    const col = index % columns;
    const row = Math.floor(index / columns);
    return '<rect x="' + (col * cellWidth) + '" y="' + (row * cellHeight) + '" width="' + cellWidth + '" height="' + cellHeight + '" fill="none" stroke="#cbd5e1" stroke-opacity=".2" stroke-width="1"/>';
  }).join('');
  const width = columns * cellWidth;
  const height = rows * cellHeight;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '" data-methods="Vilppu Loomis Reilly Bridgman Asaro Hampton Bargue Notan">' +
    '<defs>' +
    '<linearGradient id="offline-skin" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f5c7a2"/><stop offset=".55" stop-color="#c68b68"/><stop offset="1" stop-color="#6b4438"/></linearGradient>' +
    '<linearGradient id="offline-torso" x1="0" y1="0" x2="0" y2="1"><stop stop-color="' + accent + '"/><stop offset=".48" stop-color="' + background + '"/><stop offset="1" stop-color="' + danger + '"/></linearGradient>' +
    '<linearGradient id="offline-metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="' + gold + '"/><stop offset=".5" stop-color="#f8fafc"/><stop offset="1" stop-color="' + accent + '"/></linearGradient>' +
    '</defs><rect width="' + width + '" height="' + height + '" fill="' + background + '"/>' +
    separators + cells + '</svg>';
  const svgStages = createProceduralRefinementSchedule({ domain: 'spritesheet', quality: 'balanced', seed: plan.seed });
  const refinedSvg = refineProceduralSvg(svg, svgStages, plan.seed);
  const dataUrl = toSvgDataUrl(refinedSvg);
  return {
    id: assetId,
    name: assetName,
    role: 'spritesheet',
    format: 'svg',
    mimeType: 'image/svg+xml',
    byteLength: new TextEncoder().encode(refinedSvg).byteLength,
    dataUrl,
    godotPath,
    summary,
    width,
    height,
    cols: columns,
    rows,
    atlasFrames: studies.map((study, index) => ({
      name: study.id,
      x: (index % columns) * cellWidth,
      y: Math.floor(index / columns) * cellHeight,
      w: cellWidth,
      h: cellHeight,
    })),
  };
}

/** Eight distinct, same-elevation orthographic views for sprite/turnaround use. */
function buildOfflineCharacterAtlas(plan: OfflineGamePlan): BundledGameAsset {
  return buildOfflineFigureSheet(
    plan,
    CHARACTER_DIRECTIONS.map((direction) => ({
      id: direction.name,
      yaw: direction.yaw,
      projection: 'orthographic',
      elevation: 0,
    })),
    8,
    128,
    256,
    'offline-8dir-' + plan.fingerprint + '-' + plan.seed.toString(16),
    'Offline 8-Direction Character Atlas ' + plan.fingerprint,
    'assets/offline_character_8dir_' + plan.fingerprint + '.svg',
    'Loomis-informed orthographic vector construction study: 8 directions at fixed 45-degree yaw increments, with gesture, ribcage/pelvis masses, joint landmarks and consistent ground plane. This is a vector proxy, not photorealistic artwork or rigged animation.'
  );
}

/** Separate camera sheet: perspective studies do not alter canonical turnaround views. */
function buildOfflineCameraStudyAtlas(plan: OfflineGamePlan): BundledGameAsset {
  return buildOfflineFigureSheet(
    plan,
    OFFLINE_CAMERA_STUDIES,
    4,
    256,
    256,
    'offline-camera-' + plan.fingerprint + '-' + plan.seed.toString(16),
    'Offline Character Camera Study Atlas ' + plan.fingerprint,
    'assets/offline_character_camera_studies_' + plan.fingerprint + '.svg',
    'Separate camera matrix: front/side/rear orthographic, eye-level/high-angle/low-angle perspective, and isometric orthographic. The perspective studies adjust form projection cues and horizon, and are not interchangeable with canonical turnaround views.'
  );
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
  const samples = new Float32Array(sampleCount);
  const seed = hash32(`${plan.seed}:audio:${plan.theme}:${plan.archetype}`);
  let state = seed || 0x6d2b79f5;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
  const scales: Record<OfflineGameArchetype, readonly number[]> = {
    arena: [0, 3, 5, 7, 10],
    runner: [0, 2, 4, 7, 9],
    puzzle: [0, 2, 4, 7, 9],
    'tower-defense': [0, 2, 3, 5, 7, 9, 10],
  };
  const tempos: Record<OfflineGameArchetype, number> = {
    arena: 112,
    runner: 124,
    puzzle: 88,
    'tower-defense': 100,
  };
  const scale = scales[plan.archetype];
  const tempo = tempos[plan.archetype];
  const rootFrequency = 82 + (hash32(`${plan.theme}:root`) % 60);
  const stepSamples = Math.max(1, Math.floor(sampleRate * 30 / tempo));
  const eventCount = Math.ceil(sampleCount / stepSamples);

  for (let event = 0; event < eventCount; event += 1) {
    const start = event * stepSamples;
    const note = scale[Math.floor(random() * scale.length)]!;
    const octave = random() < 0.24 ? 2 : 1;
    const frequency = rootFrequency * Math.pow(2, note / 12) * octave;
    const duration = Math.floor(stepSamples * (0.38 + random() * 0.4));
    const amplitude = 0.14 + random() * 0.055;

    for (let offset = 0; offset < duration && start + offset < sampleCount; offset += 1) {
      const time = offset / sampleRate;
      const attack = Math.min(1, offset / Math.max(1, sampleRate * 0.012));
      const envelope = attack * Math.exp(-time * 3.2);
      const fundamental = Math.sin(2 * Math.PI * frequency * time);
      const overtone = Math.sin(4 * Math.PI * frequency * time) * 0.22;
      samples[start + offset]! += (fundamental + overtone) * amplitude * envelope;
    }

    if (event % 2 === 0) {
      const bassFrequency = rootFrequency * 0.5;
      const bassDuration = Math.min(stepSamples, Math.floor(sampleRate * 0.12));
      for (let offset = 0; offset < bassDuration && start + offset < sampleCount; offset += 1) {
        const time = offset / sampleRate;
        const envelope = Math.exp(-time * 18);
        samples[start + offset]! += Math.sin(2 * Math.PI * bassFrequency * time) * 0.12 * envelope;
      }

      const hatDuration = Math.min(700, sampleCount - start);
      for (let offset = 0; offset < hatDuration; offset += 1) {
        const envelope = Math.exp(-offset / 150);
        samples[start + offset]! += (random() * 2 - 1) * 0.035 * envelope;
      }
    }
  }

  // Multi-pass, edge-aware denoising/refinement is shared with QEngine's other offline domains.
  // The audio profile preserves transients while gently reducing procedural noise between notes.
  const audioStages = createProceduralRefinementSchedule({ domain: 'audio', quality: 'balanced', seed: plan.seed });
  const refinedSamples = refineProceduralSignal(samples, audioStages);

  let peak = 0.001;
  for (let index = 0; index < sampleCount; index += 1) {
    const fade = Math.min(1, index / 320, (sampleCount - 1 - index) / 320);
    refinedSamples[index] *= Math.max(0, fade);
    peak = Math.max(peak, Math.abs(refinedSamples[index]!));
  }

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
  for (let index = 0; index < sampleCount; index += 1) {
    const normalized = Math.max(-1, Math.min(1, refinedSamples[index]! / peak * 0.88));
    view.setInt16(44 + index * 2, Math.round(normalized * 32767), true);
  }

  const dataUrl = `data:audio/wav;base64,${encodeBase64(bytes)}`;
  return {
    id: `offline-audio-${plan.fingerprint}-${plan.seed.toString(16)}`,
    name: `Offline ${plan.theme} ${plan.archetype} Loop.wav`,
    role: 'audio',
    format: 'wav',
    mimeType: 'audio/wav',
    byteLength: bytes.byteLength,
    dataUrl,
    godotPath: `assets/audio/offline_${plan.fingerprint}.wav`,
    summary: `Two-second seeded procedural music loop: ${tempo} BPM, genre-aware scale, bass pulse and synthesized percussion. No external audio provider or sample library.`,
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

  const meshStages = createProceduralRefinementSchedule({ domain: 'mesh', quality: 'detail', seed: plan.seed });
  const refinedMesh = refineProceduralMesh({
    positions: new Float32Array(positions),
    indices: new Uint32Array(indices),
  }, meshStages);
  positions.splice(0, positions.length, ...refinedMesh.positions);
  indices.splice(0, indices.length, ...refinedMesh.indices);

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

function buildOfflineTileAsset(plan: OfflineGamePlan): BundledGameAsset {
  const [background, accent, gold, danger] = plan.palette;
  const tileSeed = hash32(`${plan.fingerprint}:${plan.seed}:tile:${plan.theme}`);
  const marks = Array.from({ length: 18 }, (_, index) => {
    const value = hash32(`${tileSeed}:mark:${index}`);
    const x = 4 + (value % 56);
    const y = 4 + ((value >>> 8) % 56);
    const radius = 0.6 + ((value >>> 17) % 16) / 10;
    const color = index % 3 === 0 ? gold : index % 3 === 1 ? accent : danger;
    const opacity = 0.08 + ((value >>> 24) % 24) / 100;
    return `<circle cx="${x}" cy="${y}" r="${radius.toFixed(1)}" fill="${color}" opacity="${opacity.toFixed(2)}"/>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256" data-theme="${plan.theme}" data-tile-contract="qengine.tile/v1">
<defs>
  <pattern id="qengine-tile" patternUnits="userSpaceOnUse" width="64" height="64">
    <rect width="64" height="64" fill="${background}"/>
    <path d="M0 16H64M0 48H64M16 0V64M48 0V64" stroke="${accent}" stroke-opacity=".16" stroke-width="1"/>
    <path d="M0 0H64V64H0Z" fill="none" stroke="${gold}" stroke-opacity=".12"/>
    ${marks}
  </pattern>
  <linearGradient id="qengine-tile-shade" x1="0" y1="0" x2="1" y2="1">
    <stop stop-color="${accent}" stop-opacity=".12"/><stop offset="1" stop-color="${background}" stop-opacity=".04"/>
  </linearGradient>
</defs>
<rect width="256" height="256" fill="url(#qengine-tile)"/>
<rect width="256" height="256" fill="url(#qengine-tile-shade)"/>
</svg>`;
  const stages = createProceduralRefinementSchedule({ domain: 'tile', quality: 'balanced', seed: plan.seed });
  const refinedSvg = refineProceduralSvg(svg, stages, plan.seed);
  return {
    id: `offline-tile-${plan.fingerprint}-${plan.seed.toString(16)}`,
    name: `Offline ${plan.theme} Seamless Tile`,
    role: 'sprite',
    format: 'svg',
    mimeType: 'image/svg+xml',
    byteLength: new TextEncoder().encode(refinedSvg).byteLength,
    dataUrl: toSvgDataUrl(refinedSvg),
    godotPath: `assets/offline_tile_${plan.fingerprint}.svg`,
    summary: `Seeded seamless 64×64 repeating SVG tile for ${plan.theme}; review palette/material response in-engine.`,
    width: 256,
    height: 256,
  };
}

function buildOfflineVfxSpritesheet(plan: OfflineGamePlan): BundledGameAsset {
  const [_background, accent, gold, danger] = plan.palette;
  const cellSize = 128;
  const frames = Array.from({ length: 4 }, (_, frame) => {
    const cx = frame * cellSize + cellSize / 2;
    const cy = cellSize / 2;
    const radius = 13 + frame * 12;
    const opacity = 0.9 - frame * 0.17;
    const sparks = Array.from({ length: 18 }, (_, index) => {
      const value = hash32(`${plan.fingerprint}:${plan.seed}:vfx:${frame}:${index}`);
      const angle = (Math.PI * 2 * index) / 18 + (value % 100) / 1000;
      const inner = radius * (0.58 + ((value >>> 8) % 24) / 100);
      const outer = radius + 12 + ((value >>> 16) % 18);
      const x1 = cx + Math.cos(angle) * inner;
      const y1 = cy + Math.sin(angle) * inner;
      const x2 = cx + Math.cos(angle) * outer;
      const y2 = cy + Math.sin(angle) * outer;
      const color = index % 3 === 0 ? gold : index % 3 === 1 ? accent : danger;
      return `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${color}" stroke-width="${(1 + (value % 3)).toFixed(1)}" stroke-linecap="round" opacity="${(opacity * 0.72).toFixed(2)}"/>`;
    }).join('');
    return `<g data-vfx-frame="${frame}" data-time-slice="${frame}/4">
      <circle cx="${cx}" cy="${cy}" r="${radius.toFixed(1)}" fill="none" stroke="${frame % 2 ? accent : gold}" stroke-width="${Math.max(1, 5 - frame)}" opacity="${opacity.toFixed(2)}"/>
      <circle cx="${cx}" cy="${cy}" r="${(radius * 0.42).toFixed(1)}" fill="${danger}" opacity="${(opacity * 0.16).toFixed(2)}"/>
      ${sparks}
    </g>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="128" viewBox="0 0 512 128" data-vfx-contract="qengine.vfx/v1">${frames}</svg>`;
  const refinedSvg = refineProceduralSvg(
    svg,
    createProceduralRefinementSchedule({ domain: 'vfx', quality: 'balanced', seed: plan.seed }),
    plan.seed
  );
  return {
    id: `offline-vfx-${plan.fingerprint}-${plan.seed.toString(16)}`,
    name: `Offline ${plan.theme} VFX Burst Sheet`,
    role: 'spritesheet',
    format: 'svg',
    mimeType: 'image/svg+xml',
    byteLength: new TextEncoder().encode(refinedSvg).byteLength,
    dataUrl: toSvgDataUrl(refinedSvg),
    godotPath: `assets/offline_vfx_${plan.fingerprint}.svg`,
    summary: 'Seeded four-frame radial burst VFX spritesheet; frames progress from a compact core to an expanded dissipating ring.',
    width: 512,
    height: 128,
    cols: 4,
    rows: 1,
    atlasFrames: Array.from({ length: 4 }, (_, index) => ({
      name: `burst-${index}`,
      x: index * cellSize,
      y: 0,
      w: cellSize,
      h: cellSize,
    })),
  };
}

function buildOfflineSceneAsset(plan: OfflineGamePlan, svg: string): BundledGameAsset {
  const stages = createProceduralRefinementSchedule({ domain: 'scene', quality: 'balanced', seed: plan.seed });
  const refinedSvg = refineProceduralSvg(svg, stages, plan.seed);
  return {
    id: `offline-scene-${plan.fingerprint}-${plan.seed.toString(16)}`,
    name: `Offline ${plan.theme} Scene Background`,
    role: 'sprite',
    format: 'svg',
    mimeType: 'image/svg+xml',
    byteLength: new TextEncoder().encode(refinedSvg).byteLength,
    dataUrl: toSvgDataUrl(refinedSvg),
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
    buildOfflineTileAsset(plan),
  ];
  if (plan.characterAsset) {
    generatedAssets.push(buildOfflineCharacterAtlas(plan), buildOfflineCameraStudyAtlas(plan), buildLowPolyCharacterGlb(plan));
  }
  generatedAssets.push(buildOfflineVfxSpritesheet(plan));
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
      'Seeded SVG scene background with four ordered parallax groups',
      'Seeded 64×64 seamless repeating SVG tile texture',
      'Seeded four-frame radial VFX burst spritesheet',
      ...(plan.characterAsset ? ['Procedural 8-direction orthographic character atlas (vector construction study; 45-degree yaw steps)', 'Separate 7-view camera study atlas: 3 orthographic, 3 perspective, 1 isometric (vector proxy)'] : []),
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
    engineeringPrompt: `Offline procedural generation; archetype=${plan.archetype}; theme=${plan.theme}; seed=${plan.seed}; fingerprint=${plan.fingerprint}. This is a lightweight Canvas prototype, not an LLM- or diffusion-generated artifact.${plan.characterAsset ? ' Character sheet yaw views: front 0°, front-right 45°, right 90°, rear-right 135°, back 180°, rear-left 225°, left 270°, front-left 315° (orthographic). Separate generated camera study atlas: front/side/rear orthographic, eye-level/high-angle/low-angle perspective, and 35.264°/45° isometric orthographic.' : ''}`,
    godotModules: [],
    promptUsed: prompt,
  };
}
