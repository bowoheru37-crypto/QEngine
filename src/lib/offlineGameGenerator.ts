import type { BundledGameAsset, GeneratedGame } from '../types/game';
import {
  buildConstructiveDrawingPlan,
  inferDrawingCategory,
  resolveArtStyleProfile,
  type ArtStyleProfile,
  type ArtStylePalette,
  generateConstructiveFaceLandmarks68,
  type ConstructiveDrawingPlan,
} from './constructiveDrawing';
import { EIGHT_DIRECTION_VIEWS, OFFLINE_CAMERA_STUDY_VIEWS } from './cameraDirections';
import { hasNegatedPromptMatch, hasPositivePromptMatch, isPromptClauseNegatedAt } from './promptSemantics';
import { bytesToBase64 } from './gameAssets';
import { VISUAL_LEXICON, buildNegative, getVisualRoleTags, isVisualTagNegated, matchesPositiveVisualTag, planRuntime, resolveVisualPreset, selectVisualTerms, visualTierForQualityPreset, type VisualTier } from './visualLexicon.ts';
import { resolveOfflineMusicMode, synthesizeBytebeatWav, synthesizeOfflineMusicWav } from './offlineMusicSynth';
import {
  createCreativeSeed32,
  createProceduralRefinementSchedule,
  hashString32,
  refineProceduralParallaxLayers,
  refineProceduralSvg,
} from './proceduralRefinement';

export type OfflineGameArchetype = 'arena' | 'runner' | 'puzzle' | 'tower-defense';

export interface OfflineGameOptions {
  prompt: string;
  /** Supply a seed for reproducible output. Omit to create a fresh variation. */
  seed?: number;
  /** Explicitly taught user knowledge; advisory only. */
  localMemoryContext?: string;
  /** Model-suggested visual cues; bounded and lower priority than explicit user prompt constraints. */
  localRefinementContext?: string;
  /** Optional explicit visual style; when absent, style is inferred from the prompt. */
  visualStyle?: string;
  /** Independent prompt/runtime quality tier for the shared visual lexicon. */
  visualTier?: VisualTier;
  /** Existing engine performance profile; mapped to the shared visual tier when no override is supplied. */
  qualityPreset?: 'low-entry-android' | 'mid-mobile' | 'desktop-ultra';
}

export interface OfflineGamePlan {
  schemaVersion: 1;
  seed: number;
  fingerprint: string;
  archetype: OfflineGameArchetype;
  genre: string;
  /** True only when the prompt explicitly requests a boss-led shooter loop. */
  shooter: boolean;
  bossShooter: boolean;
  theme: string;
  title: string;
  palette: readonly [string, string, string, string];
  difficulty: number;
  worldDetail: number;
  characterAsset: boolean;
  /** Bounded, negation-aware semantic cues that directly shape procedural scene output. */
  semanticFeatures: readonly OfflineSemanticFeature[];
  /** One canonical construction plan shared by the local mesh, camera sheets and prompt evidence. */
  constructionPlan: ConstructiveDrawingPlan | null;
  /** Canonical style contract shared with online creative variation and drawing construction. */
  artStyleProfile: ArtStyleProfile;
  visualLexicon: {
    lexiconVersion: number;
    promptCharCount: number;
    implementationModes: { fake: string[]; baked: string[]; real: string[]; promptOnly: string[] };
    presetId: string | null;
    tier: VisualTier;
    positivePrompt: string;
    negativePrompt: string;
    selectedTermIds: string[];
    runtimeTermIds: string[];
    runtimeCost: number;
    runtimeBudget: number;
  };
}


export type OfflineSemanticFeature =
  | 'moonlit' | 'fog' | 'rain' | 'snow' | 'sunrise' | 'storm'
  | 'temple' | 'ruins' | 'castle' | 'watchtower' | 'mushroom' | 'crystal'
  | 'dragon' | 'robot' | 'wood' | 'metal' | 'stone' | 'ship' | 'bridge' | 'glass'
  | 'waterfall' | 'mountain' | 'cave' | 'village' | 'windmill';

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
  { id: 'waterfall', pattern: /\b(waterfall|cascade|air terjun|curug)\b/iu },
  { id: 'mountain', pattern: /\b(mountain|mountains|mountainous|peak|summit|gunung|pegunungan|puncak)\b/iu },
  { id: 'cave', pattern: /\b(cave|cavern|grotto|gua|goa)\b/iu },
  { id: 'village', pattern: /\b(village|hamlet|settlement|kampung|desa|perkampungan)\b/iu },
  { id: 'windmill', pattern: /\b(windmill|kincir angin|kincir)\b/iu },
];

/** Extract only supported positive cues; a negated feature never enters the scene plan. */
export function extractOfflineSemanticFeatures(
  prompt: string,
  advisoryContext = '',
): OfflineSemanticFeature[] {
  const normalized = prompt.normalize('NFC').slice(0, 12_000);
  const advisory = advisoryContext.normalize('NFC').trim().slice(0, 1_600);
  return OFFLINE_SEMANTIC_FEATURE_RULES
    .filter(({ pattern }) => {
      if (hasPositivePromptMatch(normalized, pattern)) return true;
      if (hasNegatedPromptMatch(normalized, pattern)) return false;
      return advisory.length > 0 && hasPositivePromptMatch(advisory, pattern);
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

const STYLE_PALETTE_INDICES: Readonly<Record<ArtStylePalette, readonly number[]>> = {
  'warm-analogous': [3, 0],
  'cool-analogous': [4, 1],
  complementary: [1, 2],
  'earth-muted': [2, 5],
  'high-key-pastel': [3, 4],
  'low-key-dramatic': [0],
  'limited-accent': [5],
  naturalistic: [4, 5],
};

function hash32(value: string): number {
  return hashString32(value);
}

export const createOfflineSeed = createCreativeSeed32;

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
      if (isPromptClauseNegatedAt(prompt, match.index, 48)) continue;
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

function firstPositiveMatchIndex(prompt: string, pattern: RegExp): number {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  const matcher = new RegExp(pattern.source, flags);
  let match: RegExpExecArray | null;
  while ((match = matcher.exec(prompt)) !== null) {
    if (!isPromptClauseNegatedAt(prompt, match.index, 48)) return match.index;
    if (match[0].length === 0) matcher.lastIndex += 1;
  }
  return Number.POSITIVE_INFINITY;
}

/**
 * Resolve the primary requested game type by its first positive, explicit genre
 * phrase. Secondary mentions (for example "tile assets" in a shooter brief)
 * must never replace the game's primary genre merely because their regex runs first.
 */
function extractPrimaryGenreOverride(prompt: string): string | null {
  return prompt.match(/(?:primary game genre|genre utama)\s*:\s*([^\n.;]+)/iu)?.[1]?.trim() || null;
}

function inferArchetype(prompt: string): { archetype: OfflineGameArchetype; genre: string } {
  const primaryGenreOverride = extractPrimaryGenreOverride(prompt);
  const value = (primaryGenreOverride || prompt).normalize('NFC').toLocaleLowerCase('id');
  const candidates: Array<{
    archetype: OfflineGameArchetype;
    genre: string;
    pattern: RegExp;
    specificity: number;
  }> = [
    {
      archetype: 'tower-defense',
      genre: 'Tower Defense',
      pattern: /tower[ -]?defen[cs]e|menara pertahanan|pertahanan menara|td game/iu,
      specificity: 4,
    },
    {
      archetype: 'puzzle',
      genre: 'Puzzle',
      pattern: /\b(puzzle|match[ -]?3|tile puzzle|tile matching|block puzzle|teka[ -]?teki|cocokkan|pencocokan)\b/iu,
      specificity: 3,
    },
    {
      archetype: 'runner',
      genre: 'Endless Runner',
      pattern: /\b(runner|endless run|endless runner)\b/iu,
      specificity: 3,
    },
    {
      archetype: 'runner',
      genre: 'Platformer',
      pattern: /\b(lompati rintangan|lompat)\b/iu,
      specificity: 2,
    },
    {
      archetype: 'arena',
      genre: 'Arena Shooter',
      pattern: /\b(shooter|shoot[ -]?em[ -]?up|bullet[ -]?hell|twin[ -]?stick|shmup|tembak|menembak)\b/iu,
      specificity: 3,
    },
    {
      archetype: 'arena',
      genre: 'Survival Arena',
      pattern: /\b(survival arena|arena survival|action arena|arena game|roguelike|roguelite)\b/iu,
      specificity: 2,
    },
  ];
  const matches = candidates
    .map((candidate, order) => ({
      ...candidate,
      index: firstPositiveMatchIndex(value, candidate.pattern),
      order,
    }))
    .filter((candidate) => Number.isFinite(candidate.index))
    .sort((left, right) =>
      left.index - right.index ||
      right.specificity - left.specificity ||
      left.order - right.order
    );
  const primary = matches[0];
  return primary
    ? { archetype: primary.archetype, genre: primary.genre }
    : { archetype: 'arena', genre: 'Arcade Action' };
}

export interface OfflineGameClarification {
  status: 'clarify';
  question: string;
  reason: 'missing-primary-genre' | 'unsupported-primary-genre' | 'conflicting-primary-genres';
  options: readonly string[];
}

export interface OfflineGamePromptAnalysis {
  status: 'ready' | 'clarify';
  archetype: OfflineGameArchetype | null;
  genre: string | null;
  clarification: OfflineGameClarification | null;
}

const OFFLINE_GENRE_CHOICES = [
  'Top-down shooter',
  'Endless runner',
  'Puzzle',
  'Tower defense',
  'Survival arena',
] as const;

/**
 * Preflight the static/offline path before spending time generating assets.
 * Unsupported or missing primary genres must be clarified rather than silently
 * falling through to the generic arena prototype.
 */
export function analyzeOfflineGamePrompt(prompt: string): OfflineGamePromptAnalysis {
  const normalized = prompt.normalize('NFC').trim().slice(0, 12_000);
  const primaryGenreOverride = extractPrimaryGenreOverride(normalized);
  // Once a user explicitly confirms a genre, classify that decision rather than
  // re-interpreting incidental or superseded genres in the original brief.
  const intentPrompt = primaryGenreOverride || normalized;
  const supported = inferArchetype(normalized);
  const supportedIndex = firstPositiveMatchIndex(intentPrompt, /\b(tower[ -]?defen[cs]e|menara pertahanan|pertahanan menara|td game|puzzle|match[ -]?3|tile puzzle|tile matching|block puzzle|teka[ -]?teki|cocokkan|pencocokan|runner|endless run|lompati rintangan|lompat|shooter|shoot[ -]?em[ -]?up|bullet[ -]?hell|twin[ -]?stick|shmup|tembak|menembak|survival arena|arena survival|action arena|arena game|roguelike|roguelite)\b/iu);
  const unsupportedGenres = [
    { label: 'platformer', pattern: /\b(platformer|platform game|side[ -]?scroller)\b/iu },
    { label: 'racing', pattern: /\b(racing|race game|racing simulator|game balap|balapan|balap)\b/iu },
    { label: 'role-playing', pattern: /\b(rpg game|role[ -]?playing game|action rpg|jrpg|crpg)\b/iu },
    { label: 'adventure', pattern: /\b(adventure game|game petualangan|point[ -]?and[ -]?click)\b/iu },
    { label: 'horror survival', pattern: /\b(survival horror|horror game|game horor|game horror)\b/iu },
    { label: 'fighting', pattern: /\b(fighting game|game fighting|beat[ -]?em[ -]?up)\b/iu },
    { label: 'sports', pattern: /\b(sports game|football game|soccer game|basketball game|game olahraga)\b/iu },
    { label: 'simulation', pattern: /\b(simulation game|simulator game|game simulasi|farming game|city[ -]?builder)\b/iu },
    { label: 'stealth', pattern: /\b(stealth game|game stealth)\b/iu },
    { label: 'horror', pattern: /\b(horror game|game horor|game horror|survival horror)\b/iu },
    { label: 'rhythm', pattern: /\b(rhythm|ritme|music game|game musik)\b/iu },
    { label: 'real-time strategy', pattern: /\b(real[ -]?time strategy|rts game|rts)\b/iu },
    { label: 'turn-based strategy', pattern: /\b(turn[ -]?based strategy|4x strategy)\b/iu },
    { label: 'card battler', pattern: /\b(card battler|deck[ -]?builder|collectible card game|ccg)\b/iu },
    { label: 'visual novel', pattern: /\b(visual novel|interactive fiction|branching narrative)\b/iu },
    { label: 'MOBA', pattern: /\b(moba|multiplayer online battle arena)\b/iu },
    { label: 'battle royale', pattern: /\b(battle royale)\b/iu },
    { label: 'party game', pattern: /\b(party game|social deduction|deduction game)\b/iu },
    { label: 'idle game', pattern: /\b(idle game|incremental game|clicker game|idle clicker)\b/iu },
    { label: 'sandbox', pattern: /\b(sandbox game|creative sandbox|open[ -]?ended sandbox)\b/iu },
    { label: 'city builder', pattern: /\b(city[ -]?builder|base building|tycoon)\b/iu },
    { label: 'metroidvania', pattern: /\b(metroidvania)\b/iu },
    { label: 'survival', pattern: /\b(survival game|survival crafting)\b/iu },
    { label: 'strategy', pattern: /\b(strategy game|strategi game)\b/iu },
  ];
  const unsupported = unsupportedGenres
    .map((item) => ({ ...item, index: firstPositiveMatchIndex(intentPrompt, item.pattern) }))
    .filter((item) => Number.isFinite(item.index))
    .sort((a, b) => a.index - b.index)[0];

  const supportedMentions = [
    { label: 'Top-down shooter', pattern: /\b(shooter|shoot[ -]?em[ -]?up|bullet[ -]?hell|shmup|tembak|menembak)\b/iu },
    { label: 'Endless runner', pattern: /\b(runner|endless run|endless runner)\b/iu },
    { label: 'Puzzle', pattern: /\b(puzzle|match[ -]?3|tile puzzle|tile matching|block puzzle|teka[ -]?teki|cocokkan|pencocokan)\b/iu },
    { label: 'Tower defense', pattern: /\b(tower[ -]?defen[cs]e|menara pertahanan|pertahanan menara|td game)\b/iu },
    { label: 'Survival arena', pattern: /\b(survival arena|arena survival|action arena|arena game|roguelike|roguelite)\b/iu },
  ].map((item) => ({ ...item, index: firstPositiveMatchIndex(intentPrompt, item.pattern) }))
    .filter((item) => Number.isFinite(item.index))
    .sort((a, b) => a.index - b.index);
  const firstMention = supportedMentions[0];
  const secondMention = supportedMentions.find((item) => item.label !== firstMention?.label);
  if (firstMention && secondMention) {
    const between = intentPrompt.slice(
      Math.min(firstMention.index, secondMention.index),
      Math.max(firstMention.index, secondMention.index),
    );
    const join = /\b(and|or|dan|atau)\b/iu.exec(between);
    const beforeJoin = join ? between.slice(0, join.index).trim() : '';
    const afterJoin = join ? between.slice(join.index + join[0].length).trim() : '';
    const isCoordinatedGenrePair = Boolean(
      join
      && !/[.!?;]/u.test(between)
      && beforeJoin.length <= 12
      && afterJoin.length <= 12,
    );
    if (isCoordinatedGenrePair) {
      return {
        status: 'clarify',
        archetype: null,
        genre: null,
        clarification: {
          status: 'clarify',
          reason: 'conflicting-primary-genres',
          question: `Brief menyebut ${firstMention.label} dan ${secondMention.label}. Mana yang menjadi gameplay utama?`,
          options: OFFLINE_GENRE_CHOICES,
        },
      };
    }
  }

  if (primaryGenreOverride && !Number.isFinite(supportedIndex) && !unsupported) {
    const requestedGenre = primaryGenreOverride.replace(/\s+/g, ' ').slice(0, 60);
    return {
      status: 'clarify',
      archetype: null,
      genre: null,
      clarification: {
        status: 'clarify',
        reason: 'unsupported-primary-genre',
        question: `Brief utama meminta genre “${requestedGenre}”, tetapi generator offline belum memiliki gameplay khusus untuk genre tersebut. Genre offline mana yang ingin Anda gunakan sebagai pengganti?`,
        options: OFFLINE_GENRE_CHOICES,
      },
    };
  }

  if (unsupported && (!Number.isFinite(supportedIndex) || unsupported.index <= supportedIndex)) {
    return {
      status: 'clarify',
      archetype: null,
      genre: null,
      clarification: {
        status: 'clarify',
        reason: 'unsupported-primary-genre',
        question: `Brief utama meminta genre ${unsupported.label}, tetapi generator offline belum memiliki gameplay khusus untuk genre tersebut. Genre offline mana yang ingin Anda gunakan sebagai pengganti?`,
        options: OFFLINE_GENRE_CHOICES,
      },
    };
  }

  if (!Number.isFinite(supportedIndex)) {
    return {
      status: 'clarify',
      archetype: null,
      genre: null,
      clarification: {
        status: 'clarify',
        reason: 'missing-primary-genre',
        question: 'Genre atau gameplay utama apa yang Anda inginkan?',
        options: OFFLINE_GENRE_CHOICES,
      },
    };
  }

  return { status: 'ready', archetype: supported.archetype, genre: supported.genre, clarification: null };
}

function inferTheme(prompt: string): string {
  const value = prompt.toLocaleLowerCase('id');
  const matches = (pattern: RegExp): boolean => hasPositivePromptMatch(value, pattern);
  if (matches(/space|spatial|galaxy|planet|star|cosmic|angkasa|luar angkasa|bintang/)) return 'Cosmic';
  if (matches(/cyber|neon|hacker|digital|siber|futur/)) return 'Cyber';
  if (matches(/forest|jungle|nature|hutan|alam|tumbuhan/)) return 'Wildwood';
  if (matches(/horror|ghost|haunted|dark|horor|hantu|seram/)) return 'Nocturne';
  if (matches(/fantasy|magic|wizard|dragon|medieval|sihir|naga|kerajaan/)) return 'Mythic';
  if (matches(/ocean|underwater|sea|laut|samudra/)) return 'Abyssal';
  if (matches(/desert|sand|gurun|pasir/)) return 'Dune';
  if (matches(/steampunk|clockwork|brass|airship|mesin uap|roda gigi/)) return 'Clockwork';
  if (matches(/volcano|volcanic|lava|magma|gunung berapi|lahar/)) return 'Volcanic';
  if (matches(/arctic|ice kingdom|frozen|snow|salju|es abadi|kutub/)) return 'Frost';
  if (matches(/cityscape|metropolis|urban|city streets|kota futuristik|gedung pencakar/)) return 'Urban';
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

function resolveOfflineVisualTags(prompt: string, role: string, presetTags: readonly string[]): string[] {
  const tags = new Set<string>(['all', role, ...getVisualRoleTags(role, prompt)]);
  for (const tag of presetTags) {
    if (!isVisualTagNegated(prompt, tag)) tags.add(tag);
  }
  for (const term of VISUAL_LEXICON.terms) {
    for (const tag of term.tags) {
      if (tag !== 'all' && !tags.has(tag) && matchesPositiveVisualTag(prompt, tag)) tags.add(tag);
    }
  }
  return [...tags];
}

export function buildOfflineGamePlan(input: OfflineGameOptions): OfflineGamePlan {
  if (!input || typeof input.prompt !== 'string' || input.prompt.trim().length < 3) {
    throw new TypeError('OFFLINE_GAME_PROMPT_INVALID');
  }
  const prompt = input.prompt.normalize('NFC').trim().slice(0, 12_000);
  const localRefinementContext = typeof input.localRefinementContext === 'string'
    ? input.localRefinementContext.normalize('NFC').trim().slice(0, 1_600)
    : '';
  const variationSource = localRefinementContext
    ? `${prompt}
LOCAL REFINEMENT ADVISORY:
${localRefinementContext}`
    : prompt;
  const seed = input.seed === undefined ? freshSeed() : input.seed;
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError('OFFLINE_GAME_SEED_INVALID');
  }
  const archetype = inferArchetype(prompt);
  const shooter = archetype.archetype === 'arena' && hasPositivePromptMatch(
    prompt,
    /\b(shooter|shoot[ -]?em[ -]?up|bullet[ -]?hell|shmup|tembak|menembak)\b/iu,
  );
  const bossShooter = shooter && hasPositivePromptMatch(prompt, /\b(boss|bosses|boss fight|multi[ -]?phase|bos)\b/iu);
  const theme = inferTheme(prompt);
  const fingerprint = hash32(variationSource.toLocaleLowerCase('id')).toString(16).padStart(8, '0');
  const mixedSeed = hash32(`${prompt.toLocaleLowerCase('id')}|${seed}`);
  const refinementSeed = hash32(`${variationSource.toLocaleLowerCase('id')}|${seed}`);
  const visualStyle = typeof input.visualStyle === 'string' ? input.visualStyle.normalize('NFC').trim().slice(0, 120) : '';
  const artStyleProfile = resolveArtStyleProfile(visualStyle || prompt);
  const memoryPalette = inferMemoryPalettePreference(
    typeof input.localMemoryContext === 'string' ? input.localMemoryContext : ''
  );
  const refinementPalette = inferMemoryPalettePreference(localRefinementContext);
  const promptHasPaletteConstraint = hasPositivePromptMatch(
    prompt,
    /\b(red|blue|green|yellow|purple|pink|orange|black|white|brown|gold|silver|cyan|teal|magenta|navy|beige|cream|maroon|turquoise|merah|biru|hijau|kuning|ungu|hitam|putih|cokelat|emas|perak|jingga|krem|monochrome|monokrom|pastel|neon|warm|cool)\b/i,
  );
  const stylePaletteIndices = STYLE_PALETTE_INDICES[artStyleProfile.palette];
  const palettePrioritySeed = promptHasPaletteConstraint || artStyleProfile.family !== 'adaptive' || memoryPalette
    ? hash32(`${prompt.toLocaleLowerCase('id')}|${seed}`)
    : refinementSeed;
  const basePalette = promptHasPaletteConstraint
    ? choose(PALETTES, palettePrioritySeed)
    : artStyleProfile.family !== 'adaptive'
      ? PALETTES[choose(stylePaletteIndices, palettePrioritySeed)]!
      : memoryPalette
        ? PALETTES[choose(memoryPalette, palettePrioritySeed)]!
        : refinementPalette
          ? PALETTES[choose(refinementPalette, refinementSeed)]!
          : choose(PALETTES, refinementSeed);
  const palette = applyExplicitPromptColors(prompt, basePalette);
  const words = prompt.replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter((word) => word.length > 3);
  const subject = words.slice(0, 3).map((word) => titleCase(word)).join(' ');
  const modeLabel: Record<OfflineGameArchetype, string> = {
    arena: 'Arena',
    runner: 'Run',
    puzzle: 'Puzzle',
    'tower-defense': 'Defense',
  };
  const characterAsset = inferDrawingCategory(prompt) === 'humanoid' && hasPositivePromptMatch(
    prompt,
    /\b(human|person|man|woman|boy|girl|humanoid|warrior|knight|samurai|mage|wizard|hero|guardian|paladin|hunter|ranger|archer|fighter|soldier|rogue|assassin|character|karakter|protagonist|npc|avatar|sprite|gadis|pria|wanita|pendekar|ksatria|prajurit|pejuang|tokoh|pahlawan|musuh)\b/i,
  );
  const constructionPlan = characterAsset ? buildConstructiveDrawingPlan(prompt, seed, visualStyle) : null;
  const visualTier = input.visualTier ?? visualTierForQualityPreset(input.qualityPreset);
  const visualPreset = resolveVisualPreset(prompt);
  const visualTags = resolveOfflineVisualTags(prompt, characterAsset ? 'character' : 'scene', visualPreset?.preset.tags ?? []);
  const visualSelection = selectVisualTerms(
    VISUAL_LEXICON,
    [prompt, visualPreset?.preset.mood ?? '', theme, archetype.genre].join(', '),
    visualTags,
    visualTier,
    900,
    prompt,
  );
  const visualRuntime = planRuntime(VISUAL_LEXICON, visualTags, visualTier, prompt);
  const visualLexicon = {
    lexiconVersion: VISUAL_LEXICON.version,
    promptCharCount: visualSelection.usedChars,
    implementationModes: visualSelection.implementationModes,
    presetId: visualPreset?.id ?? null,
    tier: visualTier,
    positivePrompt: visualSelection.prompt,
    negativePrompt: buildNegative(visualTags),
    selectedTermIds: visualSelection.terms.map((term) => term.id),
    runtimeTermIds: visualRuntime.enabled.map((term) => term.id),
    runtimeCost: visualRuntime.totalCost,
    runtimeBudget: visualRuntime.budget,
  };
  return {
    schemaVersion: 1,
    seed,
    fingerprint,
    archetype: archetype.archetype,
    genre: archetype.genre,
    shooter,
    bossShooter,
    theme,
    title: subject ? `${theme} ${subject}` : `${theme} ${modeLabel[archetype.archetype]}`,
    palette,
    difficulty: 1 + (mixedSeed % 4),
    worldDetail: 3 + ((refinementSeed >>> 5) % 6),
    characterAsset,
    semanticFeatures: extractOfflineSemanticFeatures(prompt, localRefinementContext),
    constructionPlan,
    artStyleProfile,
    visualLexicon,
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
    waterfall: '<g data-qengine-feature="waterfall" fill="none" stroke="#7dd3fc" stroke-linecap="round"><path d="M470 175Q488 205 478 250T490 350M492 180Q510 215 500 260T512 360M514 190Q532 225 520 270T534 350" stroke-width="12" opacity=".62"/><path d="M452 355Q500 340 552 355" stroke-width="18" opacity=".42"/><path d="M468 345l-18 18m80-18 18 18" stroke-width="5" opacity=".72"/></g>',
    mountain: '<g data-qengine-feature="mountain" fill="' + background + '" stroke="' + accent + '" stroke-width="5" opacity=".72"><path d="M40 365L190 118L345 365Z"/><path d="M250 365L430 82L610 365Z"/><path d="M540 365L710 142L900 365Z"/><path d="M150 184L190 118L232 185L204 171L190 185L176 170Z" fill="#f8fafc" stroke="none" opacity=".72"/></g>',
    cave: '<g data-qengine-feature="cave"><path d="M230 370Q240 275 330 245Q420 270 430 370Z" fill="#020617" stroke="' + gold + '" stroke-width="7" opacity=".82"/><path d="M265 370Q275 300 330 285Q385 300 395 370" fill="none" stroke="' + accent + '" stroke-width="5" opacity=".48"/></g>',
    village: '<g data-qengine-feature="village" stroke="' + gold + '" stroke-width="4" fill="' + background + '" opacity=".82"><path d="M620 365V300L670 258L720 300V365Z"/><path d="M730 365V315L775 278L820 315V365Z"/><path d="M835 365V310L875 278L915 310V365Z"/><path d="M600 300L670 242L740 300M715 315L775 263L835 315M820 310L875 264L930 310"/><path d="M665 365V325H682V365M770 365V330H787V365M868 365V328H882V365" fill="none" stroke="' + accent + '" stroke-width="5"/></g>',
    windmill: '<g data-qengine-feature="windmill" stroke="' + gold + '" fill="none" stroke-linecap="round" opacity=".8"><path d="M780 365L795 225H825L840 365Z" fill="' + background + '" stroke-width="5"/><circle cx="810" cy="210" r="10" fill="' + gold + '"/><path d="M810 210L810 112M810 210L718 210M810 210L810 302M810 210L902 210" stroke-width="10"/><path d="M810 112L790 130L830 130ZM718 210L736 190L736 230ZM810 302L790 282L830 282ZM902 210L884 190L884 230Z" fill="' + accent + '" stroke-width="3"/></g>',
  };
  const semanticMarkup = plan.semanticFeatures.map((feature) => semanticOverlay[feature]).join('');

  const glowSeed = hash32(`${plan.fingerprint}:${plan.seed}:glow`);
  const glowX = 160 + (glowSeed % 640);
  const glowY = 95 + ((glowSeed >>> 10) % 165);
  const glowR = 170 + ((glowSeed >>> 18) % 120);
  const midgroundRidge = Array.from({ length: 8 }, (_, idx) => {
    const val = hash32(`${plan.fingerprint}:${plan.seed}:ridge:${idx}`);
    const rx = Math.round((idx / 7) * 960);
    const ry = horizon - 18 - (val % 68);
    return `${idx === 0 ? 'M0 ' + (horizon + 24) + ' L' : 'L'}${rx} ${ry}`;
  }).join(' ') + ' L960 540 H0Z';
  const fgProps = Array.from({ length: 4 + (plan.worldDetail % 3) }, (_, idx) => {
    const val = hash32(`${plan.fingerprint}:${plan.seed}:fg:${idx}`);
    const px = 40 + (val % 880);
    const pw = 18 + ((val >>> 10) % 36);
    const ph = 24 + ((val >>> 16) % 58);
    const py = 465 + ((val >>> 22) % 55);
    return `<path d="M${px} ${py + ph} L${px + Math.round(pw * 0.25)} ${py} L${px + Math.round(pw * 0.72)} ${py + Math.round(ph * 0.18)} L${px + pw} ${py + ph}Z" fill="#020617" opacity=".48"/>`;
  }).join('');
  const atmosphericHaze = `<ellipse cx="${glowX}" cy="${glowY}" rx="${glowR}" ry="${Math.round(glowR * 0.72)}" fill="url(#atmoGlow)"/>`;

  const layerContent: Record<string, string> = {
    sky: stars + atmosphericHaze,
    backdrop: motif + semanticMarkup,
    playfield: `<path d="${midgroundRidge}" fill="url(#midRidge)" opacity=".62"/>` + terrain,
    foreground: `<path d="M0 390 Q240 330 480 388 T960 370 V540 H0Z" fill="url(#ground)"/><path d="M0 460 Q220 405 450 452 T960 440" fill="none" stroke="${gold}" stroke-width="2" opacity=".24"/>${fgProps}`,
  };
  const layerSeed = hash32(`${plan.fingerprint}:${plan.seed}:parallax`);
  const parallaxLayers = refineProceduralParallaxLayers([
    { id: 'sky', depth: 0.08, offsetX: 0, offsetY: 0, scale: 1, opacity: 1 },
    { id: 'backdrop', depth: 0.28, offsetX: ((layerSeed & 7) - 3) * 0.15, offsetY: 0, scale: 1, opacity: 0.96 },
    { id: 'playfield', depth: 0.62, offsetX: (((layerSeed >>> 4) & 7) - 3) * 0.2, offsetY: 0, scale: 1, opacity: 1 },
    { id: 'foreground', depth: 0.9, offsetX: (((layerSeed >>> 8) & 7) - 3) * 0.25, offsetY: 0, scale: 1, opacity: 0.92 },
  ], createProceduralRefinementSchedule({ domain: 'parallax', quality: 'balanced', seed: plan.seed }));
  const parallaxMarkup = parallaxLayers.map((layer) =>
    `<g data-parallax-layer="${layer.id}" data-depth="${layer.depth.toFixed(2)}" transform="translate(${layer.offsetX ?? 0} ${layer.offsetY ?? 0}) scale(${layer.scale ?? 1})" opacity="${layer.opacity ?? 1}">${layerContent[layer.id]}</g>`
  ).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" data-theme="${plan.theme}" data-qengine-semantic-features="${plan.semanticFeatures.join(' ')}" data-parallax-contract="qengine.parallax/v1" width="960" height="540" viewBox="0 0 960 540">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${background}"/><stop offset="1" stop-color="#020617"/></linearGradient><radialGradient id="atmoGlow" cx="50%" cy="50%" r="50%"><stop stop-color="${gold}" stop-opacity=".28"/><stop offset=".55" stop-color="${accent}" stop-opacity=".1"/><stop offset="1" stop-color="${background}" stop-opacity="0"/></radialGradient><linearGradient id="midRidge" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${accent}" stop-opacity=".26"/><stop offset="1" stop-color="#020617" stop-opacity=".75"/></linearGradient><linearGradient id="ground" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${accent}" stop-opacity=".32"/><stop offset="1" stop-color="${background}" stop-opacity=".06"/></linearGradient></defs>
<rect width="960" height="540" fill="url(#sky)"/>${parallaxMarkup}
</svg>`;
}

interface OfflineFigureStudy {
  id: string;
  yaw: number;
  projection: 'orthographic' | 'perspective';
  elevation: number;
}

const OFFLINE_CAMERA_STUDIES: readonly OfflineFigureStudy[] = OFFLINE_CAMERA_STUDY_VIEWS;

type OfflineMeshVertex = { x: number; y: number; z: number; jointIndices: [number, number, number, number]; jointWeights: [number, number, number, number] };
type OfflineMeshTriangle = { a: number; b: number; c: number; color: string };
interface OfflineHumanoidBone { name: string; parent: string | null; position: [number, number, number] }
interface OfflineHumanoidMesh {
  vertices: OfflineMeshVertex[];
  triangles: OfflineMeshTriangle[];
  bones: OfflineHumanoidBone[];
  hash: string;
}
const OFFLINE_HUMANOID_BONE_NAMES = [
  'Root', 'Hips', 'Spine', 'Chest', 'UpperChest', 'Neck', 'Head',
  'LeftShoulder', 'LeftUpperArm', 'LeftLowerArm', 'LeftHand',
  'LeftThumbProximal', 'LeftIndexProximal', 'LeftMiddleProximal',
  'RightShoulder', 'RightUpperArm', 'RightLowerArm', 'RightHand',
  'RightThumbProximal', 'RightIndexProximal', 'RightMiddleProximal',
  'LeftUpperLeg', 'LeftLowerLeg', 'LeftFoot', 'LeftToes',
  'RightUpperLeg', 'RightLowerLeg', 'RightFoot', 'RightToes',
] as const;

function buildOfflineHumanoidBones(widthScale: number, heightScale: number, shoulderScale = 1, headScale = 1): OfflineHumanoidBone[] {
  const x = (value: number) => Number((value * widthScale).toFixed(5));
  const shoulderX = (value: number) => Number((value * widthScale * shoulderScale).toFixed(5));
  const y = (value: number) => Number((value * heightScale).toFixed(5));
  return [
    { name: 'Root', parent: null, position: [0, 0, 0] },
    { name: 'Hips', parent: 'Root', position: [0, y(0.88), 0] },
    { name: 'Spine', parent: 'Hips', position: [0, y(0.08), 0] },
    { name: 'Chest', parent: 'Spine', position: [0, y(0.19), 0] },
    { name: 'UpperChest', parent: 'Chest', position: [0, y(0.18), 0] },
    { name: 'Neck', parent: 'UpperChest', position: [0, y(0.14), 0] },
    { name: 'Head', parent: 'Neck', position: [0, y(0.14 * headScale), 0] },
    { name: 'LeftShoulder', parent: 'UpperChest', position: [shoulderX(-0.21), y(0.01), 0] },
    { name: 'LeftUpperArm', parent: 'LeftShoulder', position: [shoulderX(-0.07), y(-0.14), 0.02] },
    { name: 'LeftLowerArm', parent: 'LeftUpperArm', position: [shoulderX(-0.05), y(-0.17), 0.05] },
    { name: 'LeftHand', parent: 'LeftLowerArm', position: [shoulderX(-0.02), y(-0.10), 0.06] },
    { name: 'LeftThumbProximal', parent: 'LeftHand', position: [shoulderX(-0.035), y(-0.018), 0.035] },
    { name: 'LeftIndexProximal', parent: 'LeftHand', position: [shoulderX(-0.018), y(-0.018), 0.065] },
    { name: 'LeftMiddleProximal', parent: 'LeftHand', position: [shoulderX(-0.018), y(-0.018), 0.015] },
    { name: 'RightShoulder', parent: 'UpperChest', position: [shoulderX(0.21), y(0.01), 0] },
    { name: 'RightUpperArm', parent: 'RightShoulder', position: [shoulderX(0.07), y(-0.14), 0.02] },
    { name: 'RightLowerArm', parent: 'RightUpperArm', position: [shoulderX(0.05), y(-0.17), 0.05] },
    { name: 'RightHand', parent: 'RightLowerArm', position: [shoulderX(0.02), y(-0.10), 0.06] },
    { name: 'RightThumbProximal', parent: 'RightHand', position: [shoulderX(0.035), y(-0.018), 0.035] },
    { name: 'RightIndexProximal', parent: 'RightHand', position: [shoulderX(0.018), y(-0.018), 0.065] },
    { name: 'RightMiddleProximal', parent: 'RightHand', position: [shoulderX(0.018), y(-0.018), 0.015] },
    { name: 'LeftUpperLeg', parent: 'Hips', position: [x(-0.105), y(-0.12), 0] },
    { name: 'LeftLowerLeg', parent: 'LeftUpperLeg', position: [0, y(-0.38), 0] },
    { name: 'LeftFoot', parent: 'LeftLowerLeg', position: [0, y(-0.34), 0.03] },
    { name: 'LeftToes', parent: 'LeftFoot', position: [0, 0, 0.13] },
    { name: 'RightUpperLeg', parent: 'Hips', position: [x(0.105), y(-0.12), 0] },
    { name: 'RightLowerLeg', parent: 'RightUpperLeg', position: [0, y(-0.38), 0] },
    { name: 'RightFoot', parent: 'RightLowerLeg', position: [0, y(-0.34), 0.03] },
    { name: 'RightToes', parent: 'RightFoot', position: [0, 0, 0.13] },
  ];
}

function offlineBoneWorldPositions(bones: readonly OfflineHumanoidBone[]): Array<[number, number, number]> {
  const indices = new Map(bones.map((bone, index) => [bone.name, index]));
  const world: Array<[number, number, number] | undefined> = new Array(bones.length);
  const resolve = (index: number): [number, number, number] => {
    const existing = world[index];
    if (existing) return existing;
    const bone = bones[index]!;
    const parentIndex = bone.parent === null ? undefined : indices.get(bone.parent);
    if (bone.parent !== null && parentIndex === undefined) throw new Error('OFFLINE_HUMANOID_BONE_PARENT_MISSING');
    const parent = parentIndex === undefined ? [0, 0, 0] as [number, number, number] : resolve(parentIndex);
    const value: [number, number, number] = [
      parent[0] + bone.position[0],
      parent[1] + bone.position[1],
      parent[2] + bone.position[2],
    ];
    world[index] = value;
    return value;
  };
  for (let index = 0; index < bones.length; index += 1) resolve(index);
  return world as Array<[number, number, number]>;
}

const OFFLINE_HUMANOID_SYMMETRIC_BONE_PAIRS = [
  ['LeftShoulder', 'RightShoulder'],
  ['LeftUpperArm', 'RightUpperArm'],
  ['LeftLowerArm', 'RightLowerArm'],
  ['LeftHand', 'RightHand'],
  ['LeftUpperLeg', 'RightUpperLeg'],
  ['LeftLowerLeg', 'RightLowerLeg'],
  ['LeftFoot', 'RightFoot'],
] as const;

/**
 * Fail-closed structural and bilateral-rig check adapted from the owned
 * MungilEngine verifier. This validates the canonical lightweight rig before
 * skin weights/GLB serialization; it does not claim pose or visual realism.
 */
function validateOfflineHumanoidRig(bones: readonly OfflineHumanoidBone[]): {
  valid: boolean;
  boneCount: number;
  checkedSymmetricPairs: number;
  maxSymmetryError: number;
  issues: string[];
} {
  const issues: string[] = [];
  const names = new Set<string>();
  const availableNames = new Set(bones.map((bone) => bone.name));
  if (bones.length !== OFFLINE_HUMANOID_BONE_NAMES.length) {
    issues.push('BONE_COUNT_MISMATCH');
  }
  for (let index = 0; index < bones.length; index += 1) {
    const bone = bones[index]!;
    if (names.has(bone.name)) issues.push('DUPLICATE_BONE_NAME');
    names.add(bone.name);
    if (bone.name !== OFFLINE_HUMANOID_BONE_NAMES[index]) issues.push('NON_CANONICAL_BONE_ORDER');
    if (!bone.position.every(Number.isFinite)) issues.push('NON_FINITE_BONE_POSITION');
    if (bone.parent !== null && (bone.parent === bone.name || !availableNames.has(bone.parent))) {
      issues.push('INVALID_BONE_PARENT');
    }
  }
  if (bones.filter((bone) => bone.parent === null).length !== 1 || bones[0]?.parent !== null) {
    issues.push('ROOT_HIERARCHY_INVALID');
  }

  let checkedSymmetricPairs = 0;
  let maxSymmetryError = 0;
  const byName = new Map(bones.map((bone) => [bone.name, bone]));
  for (const [leftName, rightName] of OFFLINE_HUMANOID_SYMMETRIC_BONE_PAIRS) {
    const left = byName.get(leftName);
    const right = byName.get(rightName);
    if (!left || !right) {
      issues.push('SYMMETRIC_BONE_PAIR_MISSING');
      continue;
    }
    checkedSymmetricPairs += 1;
    const error = Math.hypot(
      left.position[0] + right.position[0],
      left.position[1] - right.position[1],
      left.position[2] - right.position[2],
    );
    maxSymmetryError = Math.max(maxSymmetryError, error);
  }
  if (checkedSymmetricPairs !== OFFLINE_HUMANOID_SYMMETRIC_BONE_PAIRS.length) {
    issues.push('SYMMETRIC_BONE_PAIR_COVERAGE_INCOMPLETE');
  }
  if (maxSymmetryError > 0.015) issues.push('BILATERAL_SYMMETRY_TOLERANCE_EXCEEDED');

  return {
    valid: issues.length === 0,
    boneCount: bones.length,
    checkedSymmetricPairs,
    maxSymmetryError,
    issues: [...new Set(issues)],
  };
}

function distanceSquaredToOfflineBoneSegment(
  point: OfflineMeshVertex,
  start: readonly number[],
  end: readonly number[],
): number {
  const vx = end[0]! - start[0]!, vy = end[1]! - start[1]!, vz = end[2]! - start[2]!;
  const lengthSquared = vx * vx + vy * vy + vz * vz;
  const px = point.x - start[0]!, py = point.y - start[1]!, pz = point.z - start[2]!;
  const projection = lengthSquared > 1e-10
    ? Math.max(0, Math.min(1, (px * vx + py * vy + pz * vz) / lengthSquared))
    : 0;
  const dx = point.x - (start[0]! + vx * projection);
  const dy = point.y - (start[1]! + vy * projection);
  const dz = point.z - (start[2]! + vz * projection);
  return dx * dx + dy * dy + dz * dz;
}

function applyOfflineHumanoidSkinWeights(
  vertices: OfflineMeshVertex[],
  bones: readonly OfflineHumanoidBone[],
): { normalizedVertices: number; maxInfluences: number } {
  if (bones.length !== 29 || bones.map((bone) => bone.name).some((name, index) => name !== OFFLINE_HUMANOID_BONE_NAMES[index])) {
    throw new Error('OFFLINE_HUMANOID_BONE_MAP_INVALID');
  }
  const world = offlineBoneWorldPositions(bones);
  const indices = new Map(bones.map((bone, index) => [bone.name, index]));
  const segments = bones.flatMap((bone, index) => {
    if (!bone.parent) return [];
    const parentIndex = indices.get(bone.parent);
    if (parentIndex === undefined) throw new Error('OFFLINE_HUMANOID_BONE_PARENT_MISSING');
    return [{ boneIndex: index, start: world[parentIndex]!, end: world[index]! }];
  });
  let normalizedVertices = 0;
  let maxInfluences = 0;
  for (const vertex of vertices) {
    const nearest = segments
      .map((segment) => ({ boneIndex: segment.boneIndex, distance: distanceSquaredToOfflineBoneSegment(vertex, segment.start, segment.end) }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 4);
    if (nearest.length !== 4) throw new Error('OFFLINE_HUMANOID_SKIN_SEGMENTS_INSUFFICIENT');
    const raw = nearest.map((entry) => 1 / Math.max(0.0004, entry.distance));
    const total = raw.reduce((sum, weight) => sum + weight, 0);
    if (!Number.isFinite(total) || total <= 0) throw new Error('OFFLINE_HUMANOID_SKIN_WEIGHT_TOTAL_INVALID');
    vertex.jointIndices = [nearest[0]!.boneIndex, nearest[1]!.boneIndex, nearest[2]!.boneIndex, nearest[3]!.boneIndex];
    vertex.jointWeights = [
      raw[0]! / total,
      raw[1]! / total,
      raw[2]! / total,
      raw[3]! / total,
    ];
    const sum = vertex.jointWeights.reduce((value, weight) => value + weight, 0);
    if (Math.abs(sum - 1) > 0.001 || vertex.jointIndices.some((index) => index < 0 || index >= bones.length)) {
      throw new Error('OFFLINE_HUMANOID_SKIN_WEIGHTS_INVALID');
    }
    normalizedVertices += 1;
    maxInfluences = Math.max(maxInfluences, vertex.jointWeights.filter((weight) => weight > 1e-5).length);
  }
  return { normalizedVertices, maxInfluences };
}

export interface OfflineHumanoidProfile {
  bodyBuild: 'armored' | 'slim' | 'chibi' | 'tall_mystic' | 'athletic';
  hairStyle: 'short' | 'ponytail' | 'long_flowing' | 'twin_tails' | 'spiky';
  headgear: 'none' | 'mage_hat' | 'royal_crown' | 'knight_visor';
  cloak: boolean;
  weapon: 'sword' | 'staff' | 'hammer' | 'bow' | 'lantern' | 'torch' | 'shield' | 'book' | 'orb' | 'spear' | 'compass' | 'none';
  weaponHand: 'left' | 'right';
}

function appendOfflineLoftedLimb(
  vertices: OfflineMeshVertex[],
  triangles: OfflineMeshTriangle[],
  rings: readonly { cx: number; cy: number; cz: number; rx: number; rz: number }[],
  sides: number,
  color: string,
  capEnds = true
): void {
  if (rings.length < 2) return;
  const safeSides = Math.max(4, Math.min(10, Math.floor(sides)));
  const starts: number[] = [];
  for (const ring of rings) {
    starts.push(vertices.length);
    for (let side = 0; side < safeSides; side += 1) {
      const angle = side / safeSides * Math.PI * 2;
      vertices.push({
        x: Number((ring.cx + Math.cos(angle) * ring.rx).toFixed(5)),
        y: Number(ring.cy.toFixed(5)),
        z: Number((ring.cz + Math.sin(angle) * ring.rz).toFixed(5)),
        jointIndices: [0, 0, 0, 0],
        jointWeights: [1, 0, 0, 0],
      });
    }
  }
  for (let ring = 0; ring < rings.length - 1; ring += 1) {
    const lower = starts[ring]!;
    const upper = starts[ring + 1]!;
    for (let side = 0; side < safeSides; side += 1) {
      const next = (side + 1) % safeSides;
      triangles.push(
        { a: lower + side, b: upper + side, c: upper + next, color },
        { a: lower + side, b: upper + next, c: lower + next, color },
      );
    }
  }
  if (capEnds) {
    const first = rings[0]!;
    const bottom = vertices.length;
    vertices.push({ x: first.cx, y: first.cy, z: first.cz, jointIndices: [0, 0, 0, 0], jointWeights: [1, 0, 0, 0] });
    for (let side = 0; side < safeSides; side += 1) {
      const next = (side + 1) % safeSides;
      triangles.push({ a: starts[0]! + next, b: starts[0]! + side, c: bottom, color });
    }
    const last = rings[rings.length - 1]!;
    const top = vertices.length;
    vertices.push({ x: last.cx, y: last.cy, z: last.cz, jointIndices: [0, 0, 0, 0], jointWeights: [1, 0, 0, 0] });
    const topRing = starts[starts.length - 1]!;
    for (let side = 0; side < safeSides; side += 1) {
      const next = (side + 1) % safeSides;
      triangles.push({ a: topRing + side, b: topRing + next, c: top, color });
    }
  }
}

export function inferOfflineHumanoidProfile(prompt: string, plan: OfflineGamePlan): OfflineHumanoidProfile {
  const text = (prompt + ' ' + plan.theme + ' ' + plan.title).toLocaleLowerCase('id');
  const has = (pattern: RegExp) => hasPositivePromptMatch(text, pattern);
  const excludes = (pattern: RegExp) => hasNegatedPromptMatch(text, pattern);

  const hasExplicitArmor = has(/\b(?:armou?r(?:ed)?|heavy[- ]armor|heavy[- ]armour|body armor|body armour)\b/i);
  const excludesArmor = !hasExplicitArmor && (
    has(/\b(?:unarmou?red|armorless|armourless)\b/i)
    || excludes(/\b(?:armou?r(?:ed)?|heavy[- ]armor|heavy[- ]armour|body armor|body armour)\b/i)
  );
  const bodyBuild: OfflineHumanoidProfile['bodyBuild'] =
    has(/\b(chibi|mini|cute|mascot|imut)\b/i) ? 'chibi' :
    has(/\b(tall|mystic|wizard|mage|penyihir)\b/i) ? 'tall_mystic' :
    !excludesArmor && has(/\b(armou?r|knight|guardian|warrior|tank|golem|brute|kesatria)\b/i) ? 'armored' :
    has(/\b(assassin|rogue|ranger|slender|slim|pencuri)\b/i) ? 'slim' : 'athletic';

  const hairStyle: OfflineHumanoidProfile['hairStyle'] =
    has(/\b(twin.?tail|kuncir.?dua)\b/i) ? 'twin_tails' :
    has(/\b(ponytail|kuncir|ikat.?rambut)\b/i) ? 'ponytail' :
    has(/\b(long.?hair|long.?flowing|rambut.?panjang)\b/i) ? 'long_flowing' :
    has(/\b(spiky|spike|rambut.?runcing)\b/i) ? 'spiky' : 'short';

  const hasExplicitHat = has(/\b(?:mage.?hat|wizard.?hat|witch.?hat|pointed hat|top hat|hat)\b/i);
  const hasExplicitCrown = has(/\b(crown|diadem|tiara|mahkota)\b/i);
  const hasExplicitHelmet = has(/\b(helmet|helm|visor|helmets)\b/i);
  const headgear: OfflineHumanoidProfile['headgear'] =
    hasExplicitCrown ? 'royal_crown' :
    hasExplicitHelmet ? 'knight_visor' :
    hasExplicitHat ? 'mage_hat' :
    has(/\b(mage|wizard|sorcerer|witch|penyihir)\b/i) && !excludes(/\b(hat|headgear|hood)\b/i) ? 'mage_hat' :
    has(/\b(king|queen|raja|ratu)\b/i) && !excludes(/\b(crown|diadem|tiara|mahkota)\b/i) ? 'royal_crown' :
    has(/\b(knight|guardian|kesatria)\b/i) && !excludes(/\b(helmet|helm|visor|headgear)\b/i) ? 'knight_visor' : 'none';

  const weapon: OfflineHumanoidProfile['weapon'] =
    has(/\b(lantern|lamp|lentera|lantern-bearer)\b/i) ? 'lantern' :
    has(/\b(torch|obor|flaming torch)\b/i) ? 'torch' :
    has(/\b(shield|buckler|perisai)\b/i) ? 'shield' :
    has(/\b(grimoire|spellbook|tome|book|buku)\b/i) ? 'book' :
    has(/\b(orb|crystal ball|magic sphere|bola kristal)\b/i) ? 'orb' :
    has(/\b(compass|kompas)\b/i) ? 'compass' :
    has(/\b(spear|halberd|lance|tombak|lembing)\b/i) ? 'spear' :
    has(/\b(staff|wand|tongkat|sihir)\b/i) ? 'staff' :
    has(/\b(hammer|maul|palu)\b/i) ? 'hammer' :
    has(/\b(bow|archer|panah|busur)\b/i) ? 'bow' :
    has(/\b(sword|blade|saber|katana|pedang)\b/i) ? 'sword' :
    has(/\b(unarmed|weaponless|bare hands|fists only|tanpa senjata|tidak bersenjata)\b/i)
      || excludes(/\b(weapons?|swords?|blades?|sabers?|katanas?|pedang|staffs?|staves|wands?|hammers?|mauls?|bows?|spears?|shields?|lanterns?|torches?|orbs?|books?|compasses?)\b/i)
      ? 'none' : 'sword';

  const handHints = [...prompt.matchAll(/\b(left|right)[\s-]+hand(?:ed)?\b/gi)];
  const weaponHand: OfflineHumanoidProfile['weaponHand'] =
    handHints.length > 0 && handHints[handHints.length - 1]?.[1]?.toLocaleLowerCase('en-US') === 'left'
      ? 'left'
      : 'right';
  const explicitCloak = has(/\b(cloak|cape|mantle|jubah)\b/i);
  const cloak: boolean = explicitCloak
    || (!excludes(/\b(cloak|cape|mantle|jubah)\b/i) && has(/\b(guardian|knight|mage|wizard)\b/i));

  return { bodyBuild, hairStyle, headgear, cloak, weapon, weaponHand };
}

/**
 * Lightweight 7.5-head anatomical construction adapted from the user's MIT-licensed
 * Mungil Engine V7 humanoid mesh pipeline. Pure typed-array/geometry data only:
 * no Three.js runtime, network, model weights or provider dependency.
 */
function buildOfflineHumanoidMesh(plan: OfflineGamePlan, prompt: string): OfflineHumanoidMesh {
  const profile = inferOfflineHumanoidProfile(prompt, plan);
  const [background, accent, gold, danger] = plan.palette;
  const primary = accent;
  const secondary = danger;
  const cloak = danger;
  const hair = background;
  const skin = '#e7b995';
  const metal = gold;
  // Reproducible silhouette variants are keyed to resolved character semantics, not raw prompt text.
  // Semantically equivalent paraphrases must keep the same base geometry at a fixed seed.
  const metrics = plan.constructionPlan?.loomisMetrics;
  const geometryProfileKey = [
    profile.bodyBuild, profile.hairStyle, profile.headgear, profile.cloak ? 'cloak' : 'no-cloak',
    profile.weapon, profile.weaponHand,
    metrics?.headUnits ?? 7.5, metrics?.shoulderToPelvisRatio ?? 1.22, metrics?.jawWedgeRatio ?? 0.78,
  ].join(':');
  const silhouetteSeed = hash32(geometryProfileKey + ':' + String(plan.seed) + ':humanoid-silhouette');
  const variationUnit = (shift: number): number => ((silhouetteSeed >>> shift) & 0xff) / 255;
  const widthVariation = 0.94 + variationUnit(0) * 0.12;
  const heightVariation = 0.97 + variationUnit(8) * 0.06;
  const shoulderVariation = 0.96 + variationUnit(16) * 0.08;
  const headVariation = 0.97 + variationUnit(24) * 0.06;
  const widthScale = (profile.bodyBuild === 'armored' ? 1.16 : profile.bodyBuild === 'slim' ? 0.88 : 1) * widthVariation;
  const heightScale = (profile.bodyBuild === 'chibi' ? 0.84 : profile.bodyBuild === 'tall_mystic' ? 1.08 : 1) * heightVariation;
  const plannedHeadScale = metrics ? 1 + ((7.5 / metrics.headUnits) - 1) * 0.2 : 1;
  const headScale = Math.max(0.9, Math.min(1.45, (profile.bodyBuild === 'chibi' ? 1.2 : 1) * plannedHeadScale * headVariation));
  const shoulderBase = metrics ? metrics.shoulderToPelvisRatio / 1.22 : 1;
  const shoulderScale = Math.max(0.88, Math.min(1.15, shoulderBase * shoulderVariation));
  const jawScale = metrics ? Math.max(0.82, Math.min(1.12, metrics.jawWedgeRatio / 0.78)) : 1;
  const vertices: OfflineMeshVertex[] = [];
  const triangles: OfflineMeshTriangle[] = [];

  appendOfflineLoftedLimb(vertices, triangles, [
    { cx: 0, cy: 0.82 * heightScale, cz: 0, rx: 0.155 * widthScale, rz: 0.105 },
    { cx: 0, cy: 0.96 * heightScale, cz: 0.006, rx: 0.132 * widthScale, rz: 0.095 },
    { cx: 0, cy: 1.15 * heightScale, cz: 0.015, rx: 0.178 * widthScale * shoulderScale, rz: 0.118 },
    { cx: 0, cy: 1.32 * heightScale, cz: 0.012, rx: 0.215 * widthScale * shoulderScale, rz: 0.112 },
    { cx: 0, cy: 1.41 * heightScale, cz: 0, rx: 0.145 * widthScale * shoulderScale, rz: 0.088 },
  ], 8, primary, true);
  appendOfflineLoftedLimb(vertices, triangles, [
    { cx: 0, cy: 0.87 * heightScale, cz: 0.004, rx: 0.152 * widthScale, rz: 0.108 },
    { cx: 0, cy: 0.93 * heightScale, cz: 0.006, rx: 0.148 * widthScale, rz: 0.104 },
  ], 8, metal, true);
  appendOfflineLoftedLimb(vertices, triangles, [
    { cx: 0, cy: 1.4 * heightScale, cz: 0, rx: 0.056, rz: 0.056 },
    { cx: 0, cy: 1.48 * heightScale, cz: 0.005, rx: 0.048, rz: 0.05 },
  ], 6, skin, false);

  const headBase = 1.47 * heightScale;
  appendOfflineLoftedLimb(vertices, triangles, [
    { cx: 0, cy: headBase, cz: 0.01 * headScale, rx: 0.065 * headScale * jawScale, rz: 0.072 * headScale },
    { cx: 0, cy: headBase + 0.055 * headScale, cz: 0.025 * headScale, rx: 0.095 * headScale * jawScale, rz: 0.112 * headScale },
    { cx: 0, cy: headBase + 0.125 * headScale, cz: 0.022 * headScale, rx: 0.112 * headScale, rz: 0.128 * headScale },
    { cx: 0, cy: headBase + 0.195 * headScale, cz: 0.008 * headScale, rx: 0.116 * headScale, rz: 0.132 * headScale },
    { cx: 0, cy: headBase + 0.245 * headScale, cz: -0.004 * headScale, rx: 0.092 * headScale, rz: 0.105 * headScale },
    { cx: 0, cy: headBase + 0.275 * headScale, cz: -0.01 * headScale, rx: 0.042 * headScale, rz: 0.052 * headScale },
  ], 8, skin, true);
  appendOfflineLoftedLimb(vertices, triangles, [
    { cx: 0, cy: headBase + 0.11 * headScale, cz: 0.138 * headScale, rx: 0.016 * headScale, rz: 0.022 * headScale },
    { cx: 0, cy: headBase + 0.165 * headScale, cz: 0.132 * headScale, rx: 0.012 * headScale, rz: 0.014 * headScale },
  ], 4, skin, true);
  appendOfflineLoftedLimb(vertices, triangles, [
    { cx: 0, cy: headBase + 0.165 * headScale, cz: -0.018 * headScale, rx: 0.122 * headScale, rz: 0.134 * headScale },
    { cx: 0, cy: headBase + 0.22 * headScale, cz: -0.014 * headScale, rx: 0.126 * headScale, rz: 0.138 * headScale },
    { cx: 0, cy: headBase + 0.272 * headScale, cz: -0.016 * headScale, rx: 0.098 * headScale, rz: 0.108 * headScale },
    { cx: 0, cy: headBase + 0.296 * headScale, cz: -0.018 * headScale, rx: 0.044 * headScale, rz: 0.048 * headScale },
  ], 8, hair, true);

  if (profile.hairStyle === 'ponytail' || profile.hairStyle === 'long_flowing') {
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: 0, cy: headBase + 0.18 * headScale, cz: -0.14, rx: 0.052 * headScale, rz: 0.045 },
      { cx: 0, cy: headBase + 0.02 * headScale, cz: -0.21, rx: 0.068 * headScale, rz: 0.052 },
      { cx: 0, cy: headBase - 0.14 * headScale, cz: -0.24, rx: 0.028 * headScale, rz: 0.028 },
    ], 6, hair, true);
  } else if (profile.hairStyle === 'twin_tails') {
    for (const side of [-1, 1] as const) appendOfflineLoftedLimb(vertices, triangles, [
      { cx: side * 0.12 * headScale, cy: headBase + 0.18 * headScale, cz: -0.06, rx: 0.036, rz: 0.036 },
      { cx: side * 0.17 * headScale, cy: headBase - 0.02 * headScale, cz: -0.09, rx: 0.042, rz: 0.042 },
      { cx: side * 0.19 * headScale, cy: headBase - 0.16 * headScale, cz: -0.11, rx: 0.018, rz: 0.018 },
    ], 5, hair, true);
  } else if (profile.hairStyle === 'spiky') {
    for (const side of [-1, 0, 1] as const) appendOfflineLoftedLimb(vertices, triangles, [
      { cx: side * 0.075 * headScale, cy: headBase + 0.25 * headScale, cz: -0.015, rx: 0.038, rz: 0.038 },
      { cx: side * 0.095 * headScale, cy: headBase + 0.39 * headScale, cz: -0.02, rx: 0.006, rz: 0.006 },
    ], 5, hair, true);
  }
  if (profile.headgear === 'mage_hat') appendOfflineLoftedLimb(vertices, triangles, [
    { cx: 0, cy: headBase + 0.25 * headScale, cz: 0, rx: 0.24 * headScale, rz: 0.24 * headScale },
    { cx: 0, cy: headBase + 0.28 * headScale, cz: 0, rx: 0.13 * headScale, rz: 0.13 * headScale },
    { cx: 0, cy: headBase + 0.56 * headScale, cz: -0.04, rx: 0.02, rz: 0.02 },
  ], 8, accent, true);
  else if (profile.headgear === 'royal_crown' || profile.headgear === 'knight_visor') appendOfflineLoftedLimb(vertices, triangles, [
    { cx: 0, cy: headBase + 0.24 * headScale, cz: 0, rx: 0.132 * headScale, rz: 0.142 * headScale },
    { cx: 0, cy: headBase + 0.34 * headScale, cz: 0, rx: 0.118 * headScale, rz: 0.128 * headScale },
  ], 6, metal, true);

  for (const side of [-1, 1] as const) {
    const hipX = side * 0.105 * widthScale;
    const footX = side * 0.125 * widthScale;
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: footX, cy: 0.14 * heightScale, cz: 0, rx: 0.052 * widthScale, rz: 0.056 },
      { cx: footX * 0.96, cy: 0.36 * heightScale, cz: -0.01, rx: 0.064 * widthScale, rz: 0.068 },
      { cx: hipX, cy: 0.48 * heightScale, cz: 0.01, rx: 0.058 * widthScale, rz: 0.062 },
      { cx: hipX, cy: 0.72 * heightScale, cz: 0, rx: 0.078 * widthScale, rz: 0.082 },
      { cx: hipX, cy: 0.86 * heightScale, cz: 0, rx: 0.082 * widthScale, rz: 0.085 },
    ], 6, secondary, true);
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: footX, cy: 0, cz: 0.032, rx: 0.064 * widthScale, rz: 0.105 },
      { cx: footX, cy: 0.055 * heightScale, cz: 0.025, rx: 0.062 * widthScale, rz: 0.095 },
      { cx: footX, cy: 0.14 * heightScale, cz: 0.005, rx: 0.056 * widthScale, rz: 0.062 },
    ], 6, metal, true);
  }
  for (const side of [-1, 1] as const) {
    const shoulderX = side * 0.22 * widthScale * shoulderScale;
    const elbowX = side * 0.29 * widthScale * shoulderScale;
    const wristX = side * 0.34 * widthScale * shoulderScale;
    const armZ = side === 1 ? 0.07 : 0.02;
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: shoulderX, cy: 1.34 * heightScale, cz: 0, rx: 0.066 * widthScale, rz: 0.064 },
      { cx: (shoulderX + elbowX) * 0.5, cy: 1.2 * heightScale, cz: armZ * 0.4, rx: 0.056 * widthScale, rz: 0.056 },
      { cx: elbowX, cy: 1.07 * heightScale, cz: armZ * 0.75, rx: 0.048 * widthScale, rz: 0.048 },
    ], 6, primary, true);
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: elbowX, cy: 1.07 * heightScale, cz: armZ * 0.75, rx: 0.045, rz: 0.045 },
      { cx: wristX, cy: 0.9 * heightScale, cz: armZ * 1.4, rx: 0.036, rz: 0.038 },
      { cx: wristX * 1.04, cy: 0.81 * heightScale, cz: armZ * 1.75, rx: 0.042, rz: 0.046 },
    ], 5, skin, true);
  }

  // Layered shoulder pauldrons & belt crest for stronger armor/silhouette read (bounded low-poly budget)
  if (profile.bodyBuild === 'armored' || profile.headgear === 'knight_visor') {
    for (const side of [-1, 1] as const) {
      const px = side * 0.228 * widthScale * shoulderScale;
      appendOfflineLoftedLimb(vertices, triangles, [
        { cx: px, cy: 1.29 * heightScale, cz: 0.006, rx: 0.088 * widthScale, rz: 0.086 },
        { cx: px * 1.05, cy: 1.385 * heightScale, cz: 0.002, rx: 0.094 * widthScale, rz: 0.088 },
      ], 4, metal, false);
    }
  } else if (profile.cloak) {
    // Draped collar/scarf wrap framing the neck & shoulders on cloaked silhouettes
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: 0, cy: 1.375 * heightScale, cz: -0.005, rx: 0.165 * widthScale * shoulderScale, rz: 0.105 },
      { cx: 0, cy: 1.43 * heightScale, cz: 0.002, rx: 0.132 * widthScale * shoulderScale, rz: 0.092 },
    ], 4, cloak, false);
  }
  // Waist belt buckle emblem for unmistakable front/rear orientation
  const beltBase = vertices.length;
  vertices.push(
    { x: -0.048 * widthScale, y: 0.93 * heightScale, z: 0.118, jointIndices: [0, 0, 0, 0], jointWeights: [1, 0, 0, 0] },
    { x: 0.048 * widthScale, y: 0.93 * heightScale, z: 0.118, jointIndices: [0, 0, 0, 0], jointWeights: [1, 0, 0, 0] },
    { x: 0.042 * widthScale, y: 0.875 * heightScale, z: 0.116, jointIndices: [0, 0, 0, 0], jointWeights: [1, 0, 0, 0] },
    { x: -0.042 * widthScale, y: 0.875 * heightScale, z: 0.116, jointIndices: [0, 0, 0, 0], jointWeights: [1, 0, 0, 0] },
  );
  triangles.push(
    { a: beltBase, b: beltBase + 1, c: beltBase + 2, color: metal },
    { a: beltBase, b: beltBase + 2, c: beltBase + 3, color: metal },
  );

  if (profile.cloak) {
    // 2-segment flared cape with subtle center pleat so cloth drapes naturally in 3/4 & side views
    const base = vertices.length;
    const pleatZ = -0.21;
    vertices.push(
      { x: -0.195 * widthScale, y: 1.37 * heightScale, z: -0.105, jointIndices: [0, 0, 0, 0], jointWeights: [1, 0, 0, 0] },
      { x: 0, y: 1.38 * heightScale, z: -0.125, jointIndices: [0, 0, 0, 0], jointWeights: [1, 0, 0, 0] },
      { x: 0.195 * widthScale, y: 1.37 * heightScale, z: -0.105, jointIndices: [0, 0, 0, 0], jointWeights: [1, 0, 0, 0] },
      { x: -0.255 * widthScale, y: 0.94 * heightScale, z: -0.17, jointIndices: [0, 0, 0, 0], jointWeights: [1, 0, 0, 0] },
      { x: 0, y: 0.92 * heightScale, z: pleatZ, jointIndices: [0, 0, 0, 0], jointWeights: [1, 0, 0, 0] },
      { x: 0.255 * widthScale, y: 0.94 * heightScale, z: -0.17, jointIndices: [0, 0, 0, 0], jointWeights: [1, 0, 0, 0] },
      { x: -0.315 * widthScale, y: 0.46 * heightScale, z: -0.24, jointIndices: [0, 0, 0, 0], jointWeights: [1, 0, 0, 0] },
      { x: 0, y: 0.42 * heightScale, z: -0.295, jointIndices: [0, 0, 0, 0], jointWeights: [1, 0, 0, 0] },
      { x: 0.315 * widthScale, y: 0.46 * heightScale, z: -0.24, jointIndices: [0, 0, 0, 0], jointWeights: [1, 0, 0, 0] },
    );
    triangles.push(
      { a: base, b: base + 1, c: base + 4, color: cloak },
      { a: base, b: base + 4, c: base + 3, color: cloak },
      { a: base + 1, b: base + 2, c: base + 5, color: cloak },
      { a: base + 1, b: base + 5, c: base + 4, color: cloak },
      { a: base + 3, b: base + 4, c: base + 7, color: cloak },
      { a: base + 3, b: base + 7, c: base + 6, color: cloak },
      { a: base + 4, b: base + 5, c: base + 8, color: cloak },
      { a: base + 4, b: base + 8, c: base + 7, color: cloak },
    );
  }

  // The mesh uses positive X for the canonical Right-side rig; map prompt handedness to that space.
  const handX = (profile.weaponHand === 'left' ? -1 : 1) * 0.36 * widthScale * shoulderScale;
  const handY = 0.84 * heightScale;
  const handZ = 0.14;
  if (profile.weapon === 'spear') {
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: handX, cy: handY - 0.25, cz: handZ, rx: 0.016, rz: 0.016 },
      { cx: handX, cy: handY + 0.2, cz: handZ, rx: 0.014, rz: 0.014 },
      { cx: handX, cy: handY + 0.68, cz: handZ, rx: 0.014, rz: 0.014 },
      { cx: handX, cy: handY + 0.78, cz: handZ, rx: 0.012, rz: 0.012 },
    ], 5, secondary, true);
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: handX, cy: handY + 0.62, cz: handZ, rx: 0.014, rz: 0.014 },
      { cx: handX, cy: handY + 0.72, cz: handZ, rx: 0.052, rz: 0.052 },
      { cx: handX, cy: handY + 0.82, cz: handZ, rx: 0.006, rz: 0.006 },
    ], 5, metal, true);
  } else if (profile.weapon === 'compass') {
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: handX, cy: handY + 0.12, cz: handZ + 0.02, rx: 0.052, rz: 0.018 },
      { cx: handX, cy: handY + 0.15, cz: handZ + 0.02, rx: 0.082, rz: 0.022 },
      { cx: handX, cy: handY + 0.24, cz: handZ + 0.02, rx: 0.082, rz: 0.022 },
      { cx: handX, cy: handY + 0.27, cz: handZ + 0.02, rx: 0.052, rz: 0.018 },
    ], 7, gold, true);
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: handX, cy: handY + 0.14, cz: handZ + 0.044, rx: 0.006, rz: 0.006 },
      { cx: handX + 0.018, cy: handY + 0.21, cz: handZ + 0.046, rx: 0.004, rz: 0.004 },
      { cx: handX + 0.028, cy: handY + 0.24, cz: handZ + 0.046, rx: 0.002, rz: 0.002 },
    ], 4, danger, true);
  } else if (profile.weapon === 'lantern') {
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: handX, cy: handY + 0.02, cz: handZ, rx: 0.012, rz: 0.012 },
      { cx: handX, cy: handY + 0.26, cz: handZ + 0.01, rx: 0.014, rz: 0.014 },
      { cx: handX, cy: handY + 0.31, cz: handZ + 0.01, rx: 0.045, rz: 0.045 },
    ], 5, metal, true);
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: handX, cy: handY + 0.22, cz: handZ + 0.01, rx: 0.064, rz: 0.052 },
      { cx: handX, cy: handY + 0.29, cz: handZ + 0.01, rx: 0.07, rz: 0.056 },
      { cx: handX, cy: handY + 0.36, cz: handZ + 0.01, rx: 0.064, rz: 0.052 },
    ], 6, gold, true);
  } else if (profile.weapon === 'torch') {
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: handX, cy: handY - 0.04, cz: handZ, rx: 0.018, rz: 0.018 },
      { cx: handX, cy: handY + 0.3, cz: handZ, rx: 0.014, rz: 0.014 },
      { cx: handX, cy: handY + 0.38, cz: handZ, rx: 0.022, rz: 0.022 },
    ], 5, secondary, true);
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: handX, cy: handY + 0.34, cz: handZ, rx: 0.045, rz: 0.045 },
      { cx: handX, cy: handY + 0.43, cz: handZ, rx: 0.032, rz: 0.032 },
      { cx: handX, cy: handY + 0.52, cz: handZ, rx: 0.006, rz: 0.006 },
    ], 5, gold, true);
  } else if (profile.weapon === 'shield') {
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: handX, cy: handY - 0.04, cz: handZ - 0.03, rx: 0.055, rz: 0.035 },
      { cx: handX, cy: handY + 0.08, cz: handZ - 0.035, rx: 0.13, rz: 0.048 },
      { cx: handX, cy: handY + 0.24, cz: handZ - 0.04, rx: 0.15, rz: 0.052 },
      { cx: handX, cy: handY + 0.38, cz: handZ - 0.035, rx: 0.12, rz: 0.045 },
      { cx: handX, cy: handY + 0.47, cz: handZ - 0.025, rx: 0.025, rz: 0.02 },
    ], 6, metal, true);
  } else if (profile.weapon === 'book') {
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: handX, cy: handY + 0.02, cz: handZ, rx: 0.075, rz: 0.025 },
      { cx: handX, cy: handY + 0.12, cz: handZ, rx: 0.1, rz: 0.035 },
      { cx: handX, cy: handY + 0.3, cz: handZ, rx: 0.1, rz: 0.035 },
      { cx: handX, cy: handY + 0.4, cz: handZ, rx: 0.075, rz: 0.025 },
    ], 5, secondary, true);
  } else if (profile.weapon === 'orb') {
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: handX, cy: handY + 0.12, cz: handZ, rx: 0.025, rz: 0.025 },
      { cx: handX, cy: handY + 0.19, cz: handZ, rx: 0.07, rz: 0.07 },
      { cx: handX, cy: handY + 0.28, cz: handZ, rx: 0.088, rz: 0.088 },
      { cx: handX, cy: handY + 0.37, cz: handZ, rx: 0.07, rz: 0.07 },
      { cx: handX, cy: handY + 0.44, cz: handZ, rx: 0.025, rz: 0.025 },
    ], 6, accent, true);
  } else if (profile.weapon === 'staff') {
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: handX, cy: 0.18, cz: handZ + 0.04, rx: 0.024, rz: 0.024 },
      { cx: handX, cy: 1.42 * heightScale, cz: handZ + 0.08, rx: 0.026, rz: 0.026 },
      { cx: handX, cy: 1.56 * heightScale, cz: handZ + 0.08, rx: 0.08, rz: 0.08 },
      { cx: handX, cy: 1.72 * heightScale, cz: handZ + 0.08, rx: 0.01, rz: 0.01 },
    ], 5, accent, true);
  } else if (profile.weapon === 'hammer') {
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: handX, cy: handY - 0.18, cz: handZ, rx: 0.024, rz: 0.024 },
      { cx: handX, cy: handY + 0.52, cz: handZ + 0.14, rx: 0.028, rz: 0.028 },
    ], 4, secondary, true);
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: handX - 0.12, cy: handY + 0.52, cz: handZ + 0.14, rx: 0.09, rz: 0.16 },
      { cx: handX + 0.12, cy: handY + 0.52, cz: handZ + 0.14, rx: 0.09, rz: 0.16 },
    ], 4, metal, true);
  } else if (profile.weapon === 'bow') {
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: handX, cy: handY - 0.22, cz: handZ, rx: 0.018, rz: 0.018 },
      { cx: handX + 0.12, cy: handY + 0.12, cz: handZ + 0.06, rx: 0.05, rz: 0.025 },
      { cx: handX, cy: handY + 0.48, cz: handZ, rx: 0.018, rz: 0.018 },
    ], 5, accent, true);
  } else if (profile.weapon === 'sword') {
    appendOfflineLoftedLimb(vertices, triangles, [
      { cx: handX, cy: handY - 0.14, cz: handZ, rx: 0.024, rz: 0.024 },
      { cx: handX, cy: handY + 0.04, cz: handZ + 0.06, rx: 0.075, rz: 0.032 },
      { cx: handX, cy: handY + 0.42, cz: handZ + 0.2, rx: 0.044, rz: 0.016 },
      { cx: handX, cy: handY + 0.72, cz: handZ + 0.3, rx: 0.008, rz: 0.006 },
    ], 4, accent, true);
  }

  if (triangles.length > 800 || vertices.length > 10_000
    || triangles.some((triangle) => triangle.a < 0 || triangle.b < 0 || triangle.c < 0
      || triangle.a >= vertices.length || triangle.b >= vertices.length || triangle.c >= vertices.length)
    || vertices.some((vertex) => ![vertex.x, vertex.y, vertex.z].every(Number.isFinite))) {
    throw new Error('OFFLINE_HUMANOID_GEOMETRY_BUDGET_OR_TOPOLOGY_INVALID');
  }
  const bones = buildOfflineHumanoidBones(widthScale, heightScale, shoulderScale, headScale);
  const rigValidation = validateOfflineHumanoidRig(bones);
  if (!rigValidation.valid) {
    throw new Error('OFFLINE_HUMANOID_RIG_INVALID:' + rigValidation.issues.join(','));
  }
  applyOfflineHumanoidSkinWeights(vertices, bones);
  // This fingerprint measures geometry/rig identity only. Material colors must not
  // make identical shapes look like different character meshes in turnaround QA.
  const hashInput = vertices.map((vertex) => vertex.x.toFixed(4) + ',' + vertex.y.toFixed(4) + ',' + vertex.z.toFixed(4) + ':' + vertex.jointIndices.join(',') + ':' + vertex.jointWeights.map((weight) => weight.toFixed(4)).join(',')).join(';')
    + '|' + triangles.map((triangle) => triangle.a + ',' + triangle.b + ',' + triangle.c).join(';')
    + '|rig:' + bones.map((bone) => bone.name + ':' + (bone.parent ?? 'ROOT') + ':' + bone.position.map((value) => value.toFixed(5)).join(',')).join(';');
  return { vertices, triangles, bones, hash: hash32(hashInput).toString(16).padStart(8, '0') };
}

function shadeOfflineHexColor(hex: string, lightFactor: number, warmShift = 0): string {
  const clean = /^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : '808080';
  const r0 = Number.parseInt(clean.slice(0, 2), 16);
  const g0 = Number.parseInt(clean.slice(2, 4), 16);
  const b0 = Number.parseInt(clean.slice(4, 6), 16);
  const clampByte = (value: number) => Math.max(0, Math.min(255, Math.round(value)));
  // Notan warm-key / cool-fill split + crisp specular roll-off so planar form turns read cleanly at mobile icon size.
  const specLift = lightFactor > 1.04 ? (lightFactor - 1.04) * 58 : 0;
  const r = clampByte(r0 * lightFactor + (lightFactor > 0.72 ? 16 : -11) + warmShift * 13 + specLift);
  const g = clampByte(g0 * lightFactor + (lightFactor > 0.72 ? 7 : -5) + specLift * 0.92);
  const b = clampByte(b0 * lightFactor + (lightFactor < 0.58 ? 20 : -6) - warmShift * 8 + specLift * 0.78);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function projectOfflineFigureMarkup(
  mesh: OfflineHumanoidMesh,
  study: OfflineFigureStudy,
  centerX: number,
  cellTop: number,
  cellWidth: number,
  cellHeight: number,
  label: string,
  plan?: OfflineGamePlan
): string {
  const yaw = study.yaw * Math.PI / 180;
  const elevation = study.elevation * Math.PI / 180;
  const cosYaw = Math.cos(yaw), sinYaw = Math.sin(yaw);
  const cosElevation = Math.cos(elevation), sinElevation = Math.sin(elevation);
  const cameraDistance = 4.5;
  const metrics = plan?.constructionPlan?.loomisMetrics;
  const keyAzimuth = plan ? (((plan.seed % 90) - 45) * Math.PI) / 180 : 0.55;
  const lxRaw = Math.sin(keyAzimuth) * 0.72 + 0.35;
  const lyRaw = 0.68;
  const lzRaw = Math.cos(keyAzimuth) * 0.72;
  const lLen = Math.hypot(lxRaw, lyRaw, lzRaw) || 1;
  const lx = lxRaw / lLen, ly = lyRaw / lLen, lz = lzRaw / lLen;
  const notanRatio = metrics?.notanTargetLightRatio ?? 0.58;

  const transformed = mesh.vertices.map((vertex) => {
    const xYaw = vertex.x * cosYaw + vertex.z * sinYaw;
    const zYaw = -vertex.x * sinYaw + vertex.z * cosYaw;
    const yCamera = vertex.y * cosElevation + zYaw * sinElevation;
    const depth = -vertex.y * sinElevation + zYaw * cosElevation;
    const perspective = study.projection === 'perspective'
      ? cameraDistance / Math.max(1, cameraDistance - depth)
      : 1;
    return { x: xYaw * perspective, y: yCamera * perspective, rx: xYaw, ry: yCamera, depth };
  });
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const point of transformed) {
    minX = Math.min(minX, point.x); maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y); maxY = Math.max(maxY, point.y);
  }
  const rangeX = Math.max(0.01, maxX - minX);
  const rangeY = Math.max(0.01, maxY - minY);
  const scale = Math.min(cellWidth * 0.68 / rangeX, cellHeight * 0.72 / rangeY);
  const offsetX = centerX - (minX + maxX) * 0.5 * scale;
  const baseline = cellTop + cellHeight * 0.88;
  const offsetY = baseline + minY * scale;

  const projectedTriangles = mesh.triangles
    .map((triangle) => {
      const a = transformed[triangle.a]!, b = transformed[triangle.b]!, c = transformed[triangle.c]!;
      const ux = b.rx - a.rx, uy = b.ry - a.ry, uz = b.depth - a.depth;
      const vx = c.rx - a.rx, vy = c.ry - a.ry, vz = c.depth - a.depth;
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      const nnx = nx / nLen, nny = ny / nLen, nnz = nz / nLen;
      const ndotl = nnx * lx + nny * ly + Math.abs(nnz) * lz;
      const rim = Math.pow(Math.max(0, 1 - Math.abs(nnz)), 2.2) * 0.24;
      const ambient = 0.26 + (notanRatio - 0.5) * 0.25;
      const lightFactor = Math.max(0.32, Math.min(1.28, ambient + Math.max(0, ndotl) * 0.78 + rim));
      const warmShift = ndotl > 0.25 ? 0.6 : -0.35;
      const points = [
        { x: offsetX + a.x * scale, y: offsetY - a.y * scale },
        { x: offsetX + b.x * scale, y: offsetY - b.y * scale },
        { x: offsetX + c.x * scale, y: offsetY - c.y * scale },
      ];
      return {
        points,
        depth: (a.depth + b.depth + c.depth) / 3,
        color: shadeOfflineHexColor(triangle.color, lightFactor, warmShift),
      };
    })
    .sort((a, b) => a.depth - b.depth);

  // Keep every triangle as a compact <path> element while hoisting stroke-width
  // onto the parent group and dropping trailing ".0" coordinates to stay well
  // under MAX_SVG_BYTES and reduce low-end Android DOM/SVG parse memory.
  const fmt = (value: number): string => {
    const rounded = value.toFixed(1);
    return rounded.endsWith('.0') ? rounded.slice(0, -2) : rounded;
  };
  const compactHex = (hex: string): string => {
    if (hex.length === 7 && hex[1] === hex[2] && hex[3] === hex[4] && hex[5] === hex[6]) {
      return `#${hex[1]}${hex[3]}${hex[5]}`;
    }
    return hex;
  };
  const projectedPaths = projectedTriangles.map((triangle) => {
    const color = compactHex(triangle.color);
    return '<path d="M' + triangle.points.map((point) => fmt(point.x) + ' ' + fmt(point.y)).join('L') + 'Z" fill="' + color + '" stroke="' + color + '"/>';
  }).join('');

  // Project Loomis 68-point facial scaffold on front / 3/4 / strict side views so
  // head orientation reads unmistakably; omit on true rear views (135°..225°).
  const normalizedYaw = ((study.yaw % 360) + 360) % 360;
  let faceOverlay = '';
  if (normalizedYaw <= 95 || normalizedYaw >= 265) {
    const headBone = mesh.bones.find((bone) => bone.name === 'Head');
    const headWorldY = headBone
      ? mesh.bones.reduce((sum, bone) => bone.name === 'Root' || bone.name === 'Hips' || bone.name === 'Spine' || bone.name === 'Chest' || bone.name === 'UpperChest' || bone.name === 'Neck' || bone.name === 'Head' ? sum + bone.position[1] : sum, 0)
      : 1.61;
    const faceZ = 0.132;
    const fxYaw = faceZ * sinYaw;
    const fzYaw = faceZ * cosYaw;
    const fyCam = headWorldY * cosElevation + fzYaw * sinElevation;
    const fDepth = -headWorldY * sinElevation + fzYaw * cosElevation;
    const fPersp = study.projection === 'perspective'
      ? cameraDistance / Math.max(1, cameraDistance - fDepth)
      : 1;
    const headRadius = 0.082 * scale * fPersp;
    const headX = offsetX + fxYaw * fPersp * scale;
    const headY = offsetY - fyCam * fPersp * scale;
    const yawRad = normalizedYaw > 180 ? (normalizedYaw - 360) * Math.PI / 180 : normalizedYaw * Math.PI / 180;
    const expression = plan?.archetype === 'arena' ? 'determined' : plan?.archetype === 'puzzle' ? 'neutral' : 'serious';
    const landmarks = generateConstructiveFaceLandmarks68(
      headX,
      headY,
      headRadius,
      Math.max(-1.2, Math.min(1.2, yawRad * 0.72)),
      study.elevation * 0.008,
      expression
    );
    const eyeDots = [landmarks[36], landmarks[39], landmarks[42], landmarks[45]]
      .filter(Boolean)
      .map((pt) => `<circle cx="${fmt(pt!.x)}" cy="${fmt(pt!.y)}" r="${fmt(Math.max(0.8, headRadius * 0.1))}" fill="#0f172a" opacity=".82"/>`)
      .join('');
    const browPath = landmarks.slice(17, 22).map((pt, i) => `${i === 0 ? 'M' : 'L'}${fmt(pt.x)} ${fmt(pt.y)}`).join('') +
      landmarks.slice(22, 27).map((pt, i) => `${i === 0 ? 'M' : 'L'}${fmt(pt.x)} ${fmt(pt.y)}`).join('');
    const noseBridge = landmarks.slice(27, 31).map((pt, i) => `${i === 0 ? 'M' : 'L'}${fmt(pt.x)} ${fmt(pt.y)}`).join('');
    faceOverlay = `<g data-face-landmarks="68" opacity=".78"><path d="${browPath}${noseBridge}" fill="none" stroke="#1e293b" stroke-width="${fmt(Math.max(0.6, headRadius * 0.07))}" stroke-linecap="round"/>${eyeDots}</g>`;
  }

  const labelSize = Math.max(7, cellWidth * 0.055);
  const viewLabel = '<text x="' + centerX + '" y="' + (cellTop + 13) + '" fill="#e2e8f0" font-size="' + labelSize + '" text-anchor="middle" font-family="system-ui,sans-serif">' + label + '</text>';
  const horizonY = cellTop + cellHeight * (study.elevation > 0 ? 0.24 : (study.elevation < 0 ? 0.68 : 0.47));
  const cameraHorizon = study.projection === 'perspective'
    ? '<path d="M' + (centerX - cellWidth * 0.37) + ' ' + horizonY + ' H' + (centerX + cellWidth * 0.37) + '" stroke="#cbd5e1" stroke-width=".8" stroke-dasharray="3 3" opacity=".25"/>'
    : '';
  const shadow = '<ellipse cx="' + centerX + '" cy="' + (baseline + 4) + '" rx="' + (cellWidth * 0.16) + '" ry="' + (cellHeight * 0.018) + '" fill="#020617" opacity=".42"/>';
  return viewLabel + cameraHorizon + '<g data-view="' + study.id + '" data-yaw="' + study.yaw + '" data-projection="' + study.projection + '" data-elevation="' + study.elevation
    + '" data-geometry-source="shared-3d-humanoid" data-shading="notan-lambertian" data-mesh-hash="' + mesh.hash + '" data-projection-triangles="' + projectedTriangles.length + '" stroke-width=".35">'
    + shadow + projectedPaths + faceOverlay + '</g>';
}
function buildOfflineFigureSheet(
  plan: OfflineGamePlan,
  mesh: OfflineHumanoidMesh,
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
  const [background] = plan.palette;
  const cells = studies.map((study, index) => {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const x = col * cellWidth;
    const y = row * cellHeight;
    const center = x + cellWidth / 2;
    const label = study.id + ' · ' + study.yaw + '°';
    return '<g data-cell="' + index + '" data-id="' + study.id + '">' +
      projectOfflineFigureMarkup(mesh, study, center, y, cellWidth, cellHeight, label, plan) +
      '</g>';
  }).join('');
  const separators = studies.map((_study, index) => {
    const col = index % columns;
    const row = Math.floor(index / columns);
    return '<rect x="' + (col * cellWidth) + '" y="' + (row * cellHeight) + '" width="' + cellWidth + '" height="' + cellHeight + '" fill="none" stroke="#cbd5e1" stroke-opacity=".2" stroke-width="1"/>';
  }).join('');
  const width = columns * cellWidth;
  const height = rows * cellHeight;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '" data-methods="Vilppu Loomis Reilly Bridgman Asaro Hampton Bargue Notan" data-geometry-source="shared-3d-humanoid" data-mesh-hash="' + mesh.hash + '">' +
    '<rect width="' + width + '" height="' + height + '" fill="' + background + '"/>' +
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
function buildOfflineCharacterAtlas(plan: OfflineGamePlan, mesh: OfflineHumanoidMesh): BundledGameAsset {
  return buildOfflineFigureSheet(
    plan,
    mesh,
    EIGHT_DIRECTION_VIEWS.map((direction) => ({
      id: direction.direction,
      yaw: direction.azimuthDeg,
      projection: 'orthographic',
      elevation: 0,
    })),
    8,
    128,
    256,
    'offline-8dir-' + plan.fingerprint + '-' + plan.seed.toString(16),
    'Offline 8-Direction Character Atlas ' + plan.fingerprint,
    'assets/offline_character_8dir_' + plan.fingerprint + '.svg',
    (plan.constructionPlan?.loomisMetrics.headUnits ?? 7.5) + '-head Loomis-informed anatomical low-poly mesh projected from one shared 3D source into 8 orthographic yaw views at fixed 45-degree increments. Construction metrics shape head/jaw/shoulder proportions; geometry remains a procedural low-poly approximation, not photorealistic artwork.'
  );
}

/** Separate camera sheet: perspective studies do not alter canonical turnaround views. */
function buildOfflineCameraStudyAtlas(plan: OfflineGamePlan, mesh: OfflineHumanoidMesh): BundledGameAsset {
  return buildOfflineFigureSheet(
    plan,
    mesh,
    OFFLINE_CAMERA_STUDIES,
    4,
    256,
    256,
    'offline-camera-' + plan.fingerprint + '-' + plan.seed.toString(16),
    'Offline Character Camera Study Atlas ' + plan.fingerprint,
    'assets/offline_character_camera_studies_' + plan.fingerprint + '.svg',
    'Separate camera matrix projected from the same anatomical 3D mesh: front/side/rear orthographic, eye-level/high-angle/low-angle perspective, and isometric orthographic. Perspective and elevation use actual 3D vertex projection, not 2D scale-only approximations.'
  );
}


function buildOfflineAudioAsset(plan: OfflineGamePlan, sourcePrompt: string): BundledGameAsset {
  const fallbackMode = plan.archetype === 'puzzle' ? 'ambient' : plan.archetype === 'arena' ? 'soundtrack' : 'bgm';
  const mode = resolveOfflineMusicMode(sourcePrompt, fallbackMode);
  const music = synthesizeOfflineMusicWav({
    prompt: sourcePrompt + ' ' + plan.theme + ' ' + plan.genre + ' ' + plan.archetype + ' game soundtrack',
    seed: hash32(plan.fingerprint + ':' + plan.seed + ':audio:' + plan.theme + ':' + plan.archetype),
    mode,
    sampleRate: 22_050,
    durationSec: plan.archetype === 'puzzle' ? 12 : plan.archetype === 'arena' ? 10 : 9,
  });
  return {
    id: 'offline-audio-' + plan.fingerprint + '-' + plan.seed.toString(16) + '-bgm',
    name: 'Offline ' + plan.theme + ' ' + plan.archetype + ' Music.wav',
    role: 'audio',
    format: 'wav',
    mimeType: 'audio/wav',
    byteLength: music.wavBytes.byteLength,
    dataUrl: music.wavDataUrl,
    godotPath: 'assets/audio/offline_' + plan.fingerprint + '_bgm.wav',
    summary: music.durationSec + '-second seeded offline music: mode=' + music.mode + ', ' + music.bpm + ' BPM, ' + music.styleId + ' timbre=' + music.timbre + ', ' + music.mood + ' mood, key=' + music.keyLabel + ', ' + music.noteCount + ' note events. No external provider or sample library.',
    durationSec: music.durationSec,
  };
}

function buildOfflineSoundEffectAsset(plan: OfflineGamePlan, sourcePrompt: string): BundledGameAsset {
  const explicitFormula = hasPositivePromptMatch(sourcePrompt, /\b(coin|coins|collectible|treasure chest|loot pickup)\b/i)
    ? 'coin'
    : hasPositivePromptMatch(sourcePrompt, /\b(laser|plasma|energy beam|energy bolt|blaster shot)\b/i)
      ? 'laser'
      : hasPositivePromptMatch(sourcePrompt, /\b(menu click|button click|ui click|click sound|tap sound)\b/i)
        ? 'click'
        : hasPositivePromptMatch(sourcePrompt, /\b(impact|collision|explosion|crash|heavy strike)\b/i)
          ? 'impact'
          : undefined;
  const fallbackFormula = plan.archetype === 'runner' ? 'coin' : plan.archetype === 'puzzle' ? 'click' : plan.archetype === 'tower-defense' ? 'arcade-burst' : 'impact';
  const formula = explicitFormula ?? fallbackFormula;
  const effect = synthesizeBytebeatWav({
    formula,
    seed: hash32(plan.fingerprint + ':' + plan.seed + ':sfx:' + plan.theme + ':' + plan.archetype),
    sampleRate: 22_050,
    durationSec: plan.archetype === 'puzzle' ? 0.22 : 0.42,
  });
  return {
    id: 'offline-audio-' + plan.fingerprint + '-' + plan.seed.toString(16) + '-sfx',
    name: 'Offline ' + plan.archetype + ' Sound Effect.wav',
    role: 'audio',
    format: 'wav',
    mimeType: 'audio/wav',
    byteLength: effect.wavBytes.byteLength,
    dataUrl: effect.wavDataUrl,
    godotPath: 'assets/audio/offline_' + plan.fingerprint + '_sfx.wav',
    summary: 'Seeded local ' + effect.formula + ' sound effect, ' + effect.durationSec.toFixed(2) + ' seconds at ' + effect.sampleRate + ' Hz. No external provider or sample library.',
    durationSec: effect.durationSec,
  };
}

type OfflineEulerDegrees = [number, number, number];
type OfflineVector3 = [number, number, number];
interface OfflineHumanoidAnimationTrack {
  bone: string;
  path: 'rotation' | 'translation';
  values: number[];
}
interface OfflineHumanoidAnimationClip {
  name: string;
  loop: boolean;
  category: 'transition' | 'locomotion' | 'combat' | 'reaction' | 'interaction' | 'emote';
  tracks: OfflineHumanoidAnimationTrack[];
}
const OFFLINE_ANIMATION_TIMES = [0, 0.25, 0.5, 0.75, 1] as const;

function offlineEulerToQuaternion(degrees: OfflineEulerDegrees): [number, number, number, number] {
  const x = degrees[0] * Math.PI / 360;
  const y = degrees[1] * Math.PI / 360;
  const z = degrees[2] * Math.PI / 360;
  const sx = Math.sin(x), cx = Math.cos(x);
  const sy = Math.sin(y), cy = Math.cos(y);
  const sz = Math.sin(z), cz = Math.cos(z);
  const quaternion: [number, number, number, number] = [
    sx * cy * cz + cx * sy * sz,
    cx * sy * cz - sx * cy * sz,
    cx * cy * sz + sx * sy * cz,
    cx * cy * cz - sx * sy * sz,
  ];
  const length = Math.hypot(...quaternion) || 1;
  return quaternion.map((value) => value / length) as [number, number, number, number];
}

function buildOfflineHumanoidAnimationLibrary(mesh: OfflineHumanoidMesh): OfflineHumanoidAnimationClip[] {
  const hips = mesh.bones.find((bone) => bone.name === 'Hips')?.position ?? [0, 0.88, 0];
  const rotation = (bone: string, frames: OfflineEulerDegrees[]): OfflineHumanoidAnimationTrack => ({
    bone, path: 'rotation', values: frames.flatMap((frame) => offlineEulerToQuaternion(frame)),
  });
  const translation = (bone: string, frames: OfflineVector3[]): OfflineHumanoidAnimationTrack => ({
    bone, path: 'translation', values: frames.flatMap((frame) => frame),
  });
  const idle = [[0, 0, 0], [1, 0, 0], [0, 0, 0], [-1, 0, 0], [0, 0, 0]] as OfflineEulerDegrees[];
  const idleHead = [[0, 0, 0], [0, 2, 0], [0, 0, 0], [0, -2, 0], [0, 0, 0]] as OfflineEulerDegrees[];
  const idleArmL = [[0, 0, 0], [1, 0, 2], [0, 0, 0], [-1, 0, -2], [0, 0, 0]] as OfflineEulerDegrees[];
  const idleArmR = [[0, 0, 0], [-1, 0, -2], [0, 0, 0], [1, 0, 2], [0, 0, 0]] as OfflineEulerDegrees[];
  const baseHips: OfflineVector3 = [hips[0], hips[1], hips[2]];
  const hipsAt = (x: number, y: number, z: number): OfflineVector3[] => [
    baseHips,
    [baseHips[0] + x, baseHips[1] + y, baseHips[2] + z],
    baseHips,
    [baseHips[0] - x, baseHips[1] + y * 0.5, baseHips[2] - z],
    baseHips,
  ];
  return [
    {
      name: 'Start', loop: false, category: 'transition',
      tracks: [
        rotation('Chest', [[0, 0, 0], [-4, 0, 0], [-2, 0, 0], [0, 0, 0], [0, 0, 0]]),
        rotation('LeftUpperArm', [[0, 0, 0], [-8, 0, 0], [-3, 0, 0], [0, 0, 0], [0, 0, 0]]),
        rotation('RightUpperArm', [[0, 0, 0], [-8, 0, 0], [-3, 0, 0], [0, 0, 0], [0, 0, 0]]),
      ],
    },
    {
      name: 'Idle', loop: true, category: 'transition',
      tracks: [rotation('Chest', idle), rotation('Head', idleHead), rotation('LeftUpperArm', idleArmL), rotation('RightUpperArm', idleArmR)],
    },
    {
      name: 'Walk', loop: true, category: 'locomotion',
      tracks: [
        rotation('LeftUpperLeg', [[25, 0, 0], [0, 0, 0], [-25, 0, 0], [0, 0, 0], [25, 0, 0]]),
        rotation('RightUpperLeg', [[-25, 0, 0], [0, 0, 0], [25, 0, 0], [0, 0, 0], [-25, 0, 0]]),
        rotation('LeftLowerLeg', [[0, 0, 0], [18, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]),
        rotation('RightLowerLeg', [[0, 0, 0], [0, 0, 0], [0, 0, 0], [18, 0, 0], [0, 0, 0]]),
        rotation('LeftUpperArm', [[-15, 0, 0], [0, 0, 0], [15, 0, 0], [0, 0, 0], [-15, 0, 0]]),
        rotation('RightUpperArm', [[15, 0, 0], [0, 0, 0], [-15, 0, 0], [0, 0, 0], [15, 0, 0]]),
      ],
    },
    {
      name: 'Run', loop: true, category: 'locomotion',
      tracks: [
        rotation('Chest', [[-8, 0, 0], [-10, 0, 0], [-8, 0, 0], [-10, 0, 0], [-8, 0, 0]]),
        rotation('LeftUpperLeg', [[42, 0, 0], [0, 0, 0], [-42, 0, 0], [0, 0, 0], [42, 0, 0]]),
        rotation('RightUpperLeg', [[-42, 0, 0], [0, 0, 0], [42, 0, 0], [0, 0, 0], [-42, 0, 0]]),
        rotation('LeftLowerLeg', [[0, 0, 0], [32, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]),
        rotation('RightLowerLeg', [[0, 0, 0], [0, 0, 0], [0, 0, 0], [32, 0, 0], [0, 0, 0]]),
        rotation('LeftUpperArm', [[-28, 0, 0], [0, 0, 0], [28, 0, 0], [0, 0, 0], [-28, 0, 0]]),
        rotation('RightUpperArm', [[28, 0, 0], [0, 0, 0], [-28, 0, 0], [0, 0, 0], [28, 0, 0]]),
      ],
    },
    {
      name: 'StrafeLeft', loop: true, category: 'locomotion',
      tracks: [
        rotation('Hips', [[0, -8, 0], [0, -12, 0], [0, -8, 0], [0, -12, 0], [0, -8, 0]]),
        rotation('Chest', [[0, -4, 0], [0, -6, 0], [0, -4, 0], [0, -6, 0], [0, -4, 0]]),
        rotation('LeftUpperLeg', [[0, 0, -15], [0, 0, -8], [0, 0, 15], [0, 0, 8], [0, 0, -15]]),
        rotation('RightUpperLeg', [[0, 0, 10], [0, 0, 5], [0, 0, -10], [0, 0, -5], [0, 0, 10]]),
      ],
    },
    {
      name: 'StrafeRight', loop: true, category: 'locomotion',
      tracks: [
        rotation('Hips', [[0, 8, 0], [0, 12, 0], [0, 8, 0], [0, 12, 0], [0, 8, 0]]),
        rotation('Chest', [[0, 4, 0], [0, 6, 0], [0, 4, 0], [0, 6, 0], [0, 4, 0]]),
        rotation('LeftUpperLeg', [[0, 0, 10], [0, 0, 5], [0, 0, -10], [0, 0, -5], [0, 0, 10]]),
        rotation('RightUpperLeg', [[0, 0, -15], [0, 0, -8], [0, 0, 15], [0, 0, 8], [0, 0, -15]]),
      ],
    },
    {
      name: 'Jump', loop: false, category: 'locomotion',
      tracks: [
        translation('Hips', [baseHips, [hips[0], hips[1] + 0.08, hips[2]], [hips[0], hips[1] + 0.2, hips[2]], [hips[0], hips[1] + 0.12, hips[2]], baseHips]),
        rotation('LeftUpperLeg', [[0, 0, 0], [12, 0, 0], [28, 0, 0], [16, 0, 0], [0, 0, 0]]),
        rotation('RightUpperLeg', [[0, 0, 0], [12, 0, 0], [28, 0, 0], [16, 0, 0], [0, 0, 0]]),
        rotation('LeftUpperArm', [[0, 0, 0], [-35, 0, -12], [-55, 0, -18], [-35, 0, -12], [0, 0, 0]]),
        rotation('RightUpperArm', [[0, 0, 0], [-35, 0, 12], [-55, 0, 18], [-35, 0, 12], [0, 0, 0]]),
      ],
    },
    {
      name: 'Fall', loop: false, category: 'locomotion',
      tracks: [
        rotation('Chest', [[0, 0, 0], [18, 0, 0], [42, 0, 0], [62, 0, 0], [78, 0, 0]]),
        rotation('LeftUpperArm', [[0, 0, 0], [-35, 0, -35], [-55, 0, -45], [-65, 0, -50], [-70, 0, -55]]),
        rotation('RightUpperArm', [[0, 0, 0], [-35, 0, 35], [-55, 0, 45], [-65, 0, 50], [-70, 0, 55]]),
      ],
    },
    {
      name: 'Land', loop: false, category: 'locomotion',
      tracks: [
        translation('Hips', [baseHips, [hips[0], hips[1] - 0.08, hips[2]], [hips[0], hips[1] - 0.12, hips[2]], [hips[0], hips[1] - 0.04, hips[2]], baseHips]),
        rotation('LeftUpperLeg', [[0, 0, 0], [24, 0, 0], [34, 0, 0], [12, 0, 0], [0, 0, 0]]),
        rotation('RightUpperLeg', [[0, 0, 0], [24, 0, 0], [34, 0, 0], [12, 0, 0], [0, 0, 0]]),
        rotation('Chest', [[0, 0, 0], [12, 0, 0], [8, 0, 0], [2, 0, 0], [0, 0, 0]]),
      ],
    },
    {
      name: 'Attack', loop: false, category: 'combat',
      tracks: [
        rotation('Chest', [[0, 0, 0], [0, -8, 0], [0, 18, 0], [0, 4, 0], [0, 0, 0]]),
        rotation('RightUpperArm', [[0, 0, 0], [-35, 0, 0], [-82, 0, 0], [18, 0, 0], [0, 0, 0]]),
        rotation('RightLowerArm', [[0, 0, 0], [-18, 0, 0], [-32, 0, 0], [0, 0, 0], [0, 0, 0]]),
        rotation('LeftUpperArm', [[0, 0, 0], [12, 0, -8], [18, 0, -12], [4, 0, 0], [0, 0, 0]]),
      ],
    },
    {
      name: 'AttackCombo', loop: false, category: 'combat',
      tracks: [
        rotation('RightUpperArm', [[0, -12, 0], [-48, 0, 0], [28, 18, 0], [-58, -18, 0], [0, 0, 0]]),
        rotation('RightLowerArm', [[0, 0, 0], [-24, 0, 0], [12, 0, 0], [-22, 0, 0], [0, 0, 0]]),
        rotation('Chest', [[0, 0, 0], [0, 16, 0], [0, -14, 0], [0, 18, 0], [0, 0, 0]]),
      ],
    },
    {
      name: 'HitReact', loop: false, category: 'reaction',
      tracks: [
        rotation('Chest', [[0, 0, 0], [0, 0, -18], [14, 0, -10], [6, 0, 0], [0, 0, 0]]),
        rotation('Head', [[0, 0, 0], [8, 0, -8], [4, 0, 4], [0, 0, 0], [0, 0, 0]]),
        rotation('LeftUpperArm', [[0, 0, 0], [-35, 0, -28], [-24, 0, -20], [-8, 0, -8], [0, 0, 0]]),
        rotation('RightUpperArm', [[0, 0, 0], [-35, 0, 28], [-24, 0, 20], [-8, 0, 8], [0, 0, 0]]),
      ],
    },
    {
      name: 'Dodge', loop: false, category: 'reaction',
      tracks: [
        translation('Hips', hipsAt(-0.16, 0.02, 0)),
        rotation('Hips', [[0, 0, 0], [0, 0, -20], [0, 0, 18], [0, 0, 4], [0, 0, 0]]),
        rotation('LeftUpperLeg', [[0, 0, 0], [12, 0, -15], [22, 0, -8], [8, 0, 0], [0, 0, 0]]),
        rotation('RightUpperLeg', [[0, 0, 0], [12, 0, 15], [22, 0, 8], [8, 0, 0], [0, 0, 0]]),
      ],
    },
    {
      name: 'Block', loop: true, category: 'combat',
      tracks: [
        rotation('LeftUpperArm', [[-38, 0, -18], [-42, 0, -18], [-38, 0, -18], [-42, 0, -18], [-38, 0, -18]]),
        rotation('RightUpperArm', [[-38, 0, 18], [-42, 0, 18], [-38, 0, 18], [-42, 0, 18], [-38, 0, 18]]),
        rotation('LeftLowerArm', [[-24, 0, 0], [-28, 0, 0], [-24, 0, 0], [-28, 0, 0], [-24, 0, 0]]),
        rotation('RightLowerArm', [[-24, 0, 0], [-28, 0, 0], [-24, 0, 0], [-28, 0, 0], [-24, 0, 0]]),
      ],
    },
    {
      name: 'Interact', loop: false, category: 'interaction',
      tracks: [
        rotation('RightUpperArm', [[0, 0, 0], [-24, 0, 0], [-42, 0, 0], [-18, 0, 0], [0, 0, 0]]),
        rotation('RightLowerArm', [[0, 0, 0], [-28, 0, 0], [-42, 0, 0], [-18, 0, 0], [0, 0, 0]]),
        rotation('Head', [[0, 0, 0], [4, 0, 0], [8, 0, 0], [4, 0, 0], [0, 0, 0]]),
      ],
    },
    {
      name: 'EmoteWave', loop: true, category: 'emote',
      tracks: [
        rotation('RightUpperArm', [[-72, 0, 18], [-82, 0, 18], [-72, 0, 18], [-82, 0, 18], [-72, 0, 18]]),
        rotation('RightLowerArm', [[0, 0, 0], [0, 0, 32], [0, 0, -32], [0, 0, 32], [0, 0, 0]]),
        rotation('Head', [[0, 0, 0], [0, 8, 0], [0, 0, 0], [0, -8, 0], [0, 0, 0]]),
      ],
    },
    {
      name: 'Turn', loop: false, category: 'transition',
      tracks: [
        rotation('Hips', [[0, 0, 0], [0, 45, 0], [0, 90, 0], [0, 135, 0], [0, 180, 0]]),
        rotation('Chest', [[0, 0, 0], [0, 18, 0], [0, 35, 0], [0, 18, 0], [0, 0, 0]]),
      ],
    },
    {
      name: 'Stop', loop: false, category: 'transition',
      tracks: [
        rotation('LeftUpperLeg', [[-18, 0, 0], [-8, 0, 0], [0, 0, 0], [4, 0, 0], [0, 0, 0]]),
        rotation('RightUpperLeg', [[18, 0, 0], [8, 0, 0], [0, 0, 0], [-4, 0, 0], [0, 0, 0]]),
        rotation('Chest', [[-6, 0, 0], [-3, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]),
      ],
    },
    {
      name: 'Death', loop: false, category: 'reaction',
      tracks: [
        translation('Hips', [baseHips, [hips[0], hips[1] - 0.08, hips[2]], [hips[0], hips[1] - 0.18, hips[2]], [hips[0], hips[1] - 0.28, hips[2]], [hips[0], hips[1] - 0.3, hips[2]]]),
        rotation('Chest', [[0, 0, 0], [16, 0, 0], [42, 0, 0], [68, 0, 0], [82, 0, 0]]),
        rotation('Head', [[0, 0, 0], [12, 0, 0], [28, 0, 0], [38, 0, 0], [42, 0, 0]]),
        rotation('LeftUpperArm', [[0, 0, 0], [-28, 0, -20], [-55, 0, -38], [-70, 0, -45], [-72, 0, -48]]),
        rotation('RightUpperArm', [[0, 0, 0], [-28, 0, 20], [-55, 0, 38], [-70, 0, 45], [-72, 0, 48]]),
      ],
    },
  ];
}

function buildLowPolyCharacterGlb(plan: OfflineGamePlan, mesh: OfflineHumanoidMesh): BundledGameAsset {
  if (mesh.triangles.length === 0 || mesh.triangles.length > 800 || mesh.bones.length !== 29) {
    throw new Error('OFFLINE_HUMANOID_GLB_GEOMETRY_OR_RIG_BUDGET_INVALID');
  }
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const joints: number[] = [];
  const weights: number[] = [];
  const indices: number[] = [];
  for (const triangle of mesh.triangles) {
    const a = mesh.vertices[triangle.a]!, b = mesh.vertices[triangle.b]!, c = mesh.vertices[triangle.c]!;
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
    const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const normalLength = Math.hypot(nx, ny, nz) || 1;
    nx /= normalLength; ny /= normalLength; nz /= normalLength;
    const cleanColor = /^#[0-9a-f]{6}$/i.test(triangle.color) ? triangle.color.slice(1) : '808080';
    const red = Number.parseInt(cleanColor.slice(0, 2), 16) / 255;
    const green = Number.parseInt(cleanColor.slice(2, 4), 16) / 255;
    const blue = Number.parseInt(cleanColor.slice(4, 6), 16) / 255;
    for (const vertex of [a, b, c]) {
      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(nx, ny, nz);
      colors.push(red, green, blue);
      joints.push(...vertex.jointIndices);
      weights.push(...vertex.jointWeights);
      indices.push(indices.length);
    }
  }
  const vertexCount = positions.length / 3;
  const validSkin = vertexCount > 0 && vertexCount <= 2400
    && joints.length === vertexCount * 4 && weights.length === vertexCount * 4
    && weights.every(Number.isFinite)
    && Array.from({ length: vertexCount }, (_unused, index) => {
      const offset = index * 4;
      const sum = weights[offset]! + weights[offset + 1]! + weights[offset + 2]! + weights[offset + 3]!;
      return Math.abs(sum - 1) <= 0.001
        && joints.slice(offset, offset + 4).every((joint) => joint >= 0 && joint < mesh.bones.length);
    }).every(Boolean);
  if (!validSkin || positions.some((value) => !Number.isFinite(value))
    || normals.some((value) => !Number.isFinite(value)) || colors.some((value) => !Number.isFinite(value))) {
    throw new Error('OFFLINE_HUMANOID_GLB_VERTEX_OR_SKIN_ATTRIBUTE_INVALID');
  }
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let index = 0; index < positions.length; index += 3) {
    for (let axis = 0; axis < 3; axis += 1) {
      min[axis] = Math.min(min[axis]!, positions[index + axis]!);
      max[axis] = Math.max(max[axis]!, positions[index + axis]!);
    }
  }
  const worldBones = offlineBoneWorldPositions(mesh.bones);
  const inverseBindMatrices: number[] = [];
  for (const world of worldBones) {
    inverseBindMatrices.push(
      1, 0, 0, 0,
      0, 1, 0, 0,
      0, 0, 1, 0,
      -world[0], -world[1], -world[2], 1,
    );
  }
  const animationClips = buildOfflineHumanoidAnimationLibrary(mesh);
  if (animationClips.length !== 19 || animationClips.some((clip) => clip.tracks.length === 0)) {
    throw new Error('OFFLINE_HUMANOID_ANIMATION_LIBRARY_INVALID');
  }
  const positionBytes = positions.length * 4;
  const normalBytes = normals.length * 4;
  const colorBytes = colors.length * 4;
  const jointBytes = joints.length * 2;
  const weightBytes = weights.length * 4;
  const indexBytes = indices.length * 2;
  const inverseBindBytes = inverseBindMatrices.length * 4;
  const align4 = (value: number) => Math.ceil(value / 4) * 4;
  const normalOffset = align4(positionBytes);
  const colorOffset = align4(normalOffset + normalBytes);
  const jointOffset = align4(colorOffset + colorBytes);
  const weightOffset = align4(jointOffset + jointBytes);
  const indexOffset = align4(weightOffset + weightBytes);
  const inverseBindOffset = align4(indexOffset + indexBytes);
  const animationTimeOffset = align4(inverseBindOffset + inverseBindBytes);
  const animationTimeBytes = OFFLINE_ANIMATION_TIMES.length * 4;
  let animationCursor = align4(animationTimeOffset + animationTimeBytes);
  const animationLayouts = animationClips.map((clip) => ({
    clip,
    tracks: clip.tracks.map((track) => {
      const componentCount = track.path === 'rotation' ? 4 : 3;
      if (track.values.length !== OFFLINE_ANIMATION_TIMES.length * componentCount
        || track.values.some((value) => !Number.isFinite(value))) {
        throw new Error('OFFLINE_HUMANOID_ANIMATION_TRACK_INVALID');
      }
      const offset = animationCursor;
      const byteLength = track.values.length * 4;
      animationCursor = align4(animationCursor + byteLength);
      return { track, offset, byteLength };
    }),
  }));
  const binary = new Uint8Array(align4(animationCursor));
  const binaryView = new DataView(binary.buffer);
  positions.forEach((value, index) => binaryView.setFloat32(index * 4, value, true));
  normals.forEach((value, index) => binaryView.setFloat32(normalOffset + index * 4, value, true));
  colors.forEach((value, index) => binaryView.setFloat32(colorOffset + index * 4, value, true));
  joints.forEach((value, index) => binaryView.setUint16(jointOffset + index * 2, value, true));
  weights.forEach((value, index) => binaryView.setFloat32(weightOffset + index * 4, value, true));
  indices.forEach((value, index) => binaryView.setUint16(indexOffset + index * 2, value, true));
  inverseBindMatrices.forEach((value, index) => binaryView.setFloat32(inverseBindOffset + index * 4, value, true));
  OFFLINE_ANIMATION_TIMES.forEach((value, index) => binaryView.setFloat32(animationTimeOffset + index * 4, value, true));
  for (const layout of animationLayouts) {
    for (const trackLayout of layout.tracks) {
      trackLayout.track.values.forEach((value, index) => binaryView.setFloat32(trackLayout.offset + index * 4, value, true));
    }
  }

  const boneNodeIndices = mesh.bones.map((_bone, index) => index + 1);
  const boneNodeIndexByName = new Map(mesh.bones.map((bone, index) => [bone.name, index + 1]));
  const boneNodes = mesh.bones.map((bone, index) => {
    const children = mesh.bones.flatMap((candidate, childIndex) => candidate.parent === bone.name ? [childIndex + 1] : []);
    return {
      name: bone.name,
      translation: bone.position,
      ...(children.length > 0 ? { children } : {}),
      extras: { humanoidBoneIndex: index },
    };
  });
  const nodeNames = ['QEngine_Offline_Anatomical_Humanoid', ...mesh.bones.map((bone) => bone.name)];
  const bufferViews: Array<Record<string, number>> = [
    { buffer: 0, byteOffset: 0, byteLength: positionBytes, target: 34962 },
    { buffer: 0, byteOffset: normalOffset, byteLength: normalBytes, target: 34962 },
    { buffer: 0, byteOffset: colorOffset, byteLength: colorBytes, target: 34962 },
    { buffer: 0, byteOffset: jointOffset, byteLength: jointBytes, target: 34962 },
    { buffer: 0, byteOffset: weightOffset, byteLength: weightBytes, target: 34962 },
    { buffer: 0, byteOffset: indexOffset, byteLength: indexBytes, target: 34963 },
    { buffer: 0, byteOffset: inverseBindOffset, byteLength: inverseBindBytes },
  ];
  const accessors: Array<Record<string, unknown>> = [
    { bufferView: 0, componentType: 5126, count: vertexCount, type: 'VEC3', min, max },
    { bufferView: 1, componentType: 5126, count: vertexCount, type: 'VEC3' },
    { bufferView: 2, componentType: 5126, count: vertexCount, type: 'VEC3' },
    { bufferView: 3, componentType: 5123, count: vertexCount, type: 'VEC4' },
    { bufferView: 4, componentType: 5126, count: vertexCount, type: 'VEC4' },
    { bufferView: 5, componentType: 5123, count: indices.length, type: 'SCALAR' },
    { bufferView: 6, componentType: 5126, count: mesh.bones.length, type: 'MAT4' },
  ];
  const timeViewIndex = bufferViews.length;
  bufferViews.push({ buffer: 0, byteOffset: animationTimeOffset, byteLength: animationTimeBytes });
  const timeAccessorIndex = accessors.length;
  accessors.push({ bufferView: timeViewIndex, componentType: 5126, count: OFFLINE_ANIMATION_TIMES.length, type: 'SCALAR', min: [0], max: [1] });
  const animations = animationLayouts.map((layout) => {
    const samplers: Array<{ input: number; output: number; interpolation: 'LINEAR' }> = [];
    const channels: Array<{ sampler: number; target: { node: number; path: 'rotation' | 'translation' } }> = [];
    for (const trackLayout of layout.tracks) {
      const boneNode = boneNodeIndexByName.get(trackLayout.track.bone);
      if (boneNode === undefined) throw new Error('OFFLINE_HUMANOID_ANIMATION_BONE_MISSING');
      const outputViewIndex = bufferViews.length;
      bufferViews.push({ buffer: 0, byteOffset: trackLayout.offset, byteLength: trackLayout.byteLength });
      const outputAccessorIndex = accessors.length;
      accessors.push({
        bufferView: outputViewIndex,
        componentType: 5126,
        count: OFFLINE_ANIMATION_TIMES.length,
        type: trackLayout.track.path === 'rotation' ? 'VEC4' : 'VEC3',
      });
      const samplerIndex = samplers.length;
      samplers.push({ input: timeAccessorIndex, output: outputAccessorIndex, interpolation: 'LINEAR' });
      channels.push({ sampler: samplerIndex, target: { node: boneNode, path: trackLayout.track.path } });
    }
    return {
      name: layout.clip.name,
      samplers,
      channels,
      extras: { loop: layout.clip.loop, category: layout.clip.category, duration: 1 },
    };
  });
  const document = {
    asset: { version: '2.0', generator: 'QEngine Offline Anatomical Procedural Generator' },
    scene: 0,
    scenes: [{ nodes: [0, 1] }],
    nodes: [{
      name: 'QEngine_Offline_Anatomical_Humanoid',
      mesh: 0,
      skin: 0,
      extras: {
        meshHash: mesh.hash,
        rigStatus: 'skinned-29-bone-animated',
        triangleCount: mesh.triangles.length,
        normalizedSkinVertices: vertexCount,
        animationClipCount: animationClips.length,
      },
    }, ...boneNodes],
    skins: [{
      name: 'QEngine_29_Bone_Humanoid_Rig',
      inverseBindMatrices: 6,
      skeleton: 1,
      joints: boneNodeIndices,
    }],
    meshes: [{
      name: '7.5-Head Skinned Anatomical Humanoid',
      primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2, JOINTS_0: 3, WEIGHTS_0: 4 }, indices: 5, material: 0, mode: 4 }],
    }],
    materials: [{
      name: 'Vertex-Colored Mobile PBR',
      pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.18, roughnessFactor: 0.68 },
      doubleSided: true,
    }],
    animations,
    buffers: [{ byteLength: binary.byteLength }],
    bufferViews,
    accessors,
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
  const dataUrl = 'data:model/gltf-binary;base64,' + bytesToBase64(glb);
  return {
    id: 'offline-glb-' + plan.fingerprint + '-' + plan.seed.toString(16),
    name: 'Offline Anatomical 29-Bone Animated Humanoid.glb',
    role: 'model-3d',
    format: 'glb',
    mimeType: 'model/gltf-binary',
    byteLength: glb.byteLength,
    dataUrl,
    godotPath: 'assets/models/offline_character_' + plan.fingerprint + '.glb',
    summary: (plan.constructionPlan?.loomisMetrics.headUnits ?? 7.5) + '-head Loomis-proportioned low-poly humanoid with prompt-conditioned head/jaw/shoulder scales, 29-bone skinning, four normalized influences per vertex, vertex colors, computed normals and 19 procedural animation clips.',
    modelInfo: {
      format: 'GLB',
      meshCount: 1,
      materialCount: 1,
      animationCount: animationClips.length,
      nodeNames,
      materialNames: ['Vertex-Colored Mobile PBR'],
      warnings: ['Procedural baseline motion; in-engine retargeting and visual polish remain recommended.'],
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
<div class="stats"><span class="stat">Score <b id="score">0</b></span><span class="stat">Credits <b id="credits">50</b></span><span class="stat">Lives <b id="lives">3</b></span>${plan.shooter ? '<span class="stat">Wave <b id="wave">1</b></span>' : ''}<span class="stat" id="mode">${htmlEscape(plan.genre)}</span></div></header>
<div class="stage"><canvas id="game" aria-label="Interactive offline game canvas"></canvas></div>
<footer><span id="hint">Loading game…</span><button id="restart" type="button">Restart</button></footer>
</div>
<script>
(function(){
'use strict';
const C=${config};
const canvas=document.getElementById('game'),ctx=canvas.getContext('2d',{alpha:false});
const scoreEl=document.getElementById('score'),creditsEl=document.getElementById('credits'),livesEl=document.getElementById('lives'),waveEl=document.getElementById('wave'),hint=document.getElementById('hint');
const [bg,accent,gold,danger]=C.palette;
const sceneImage=new Image();sceneImage.src=C.sceneDataUrl;
let W=360,H=640,D=1,last=0,elapsed=0,score=0,credits=50,lives=3,damageCooldown=0,over=false,paused=false;
let player={x:180,y:500,vy:0,grounded:true};
let enemies=[],shots=[],hostileShots=[],obstacles=[],towers=[],board=[],particles=[],spawn=0,audio=null;
let boss=null,bossSpawned=false,kills=0,wave=1,bossDefeats=0,bossPhasesSeen=new Set(),fireCooldown=0,firing=false,enemyDamageCount=0,hostileDamageCount=0;
const keys=new Set(),rng=(()=>{let n=(C.seed^0x9e3779b9)>>>0;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};})();
const rand=(a,b)=>a+rng()*(b-a),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function resize(){const r=canvas.getBoundingClientRect();D=Math.min(window.devicePixelRatio||1,1.5);W=Math.max(240,r.width);H=Math.max(180,r.height);canvas.width=Math.round(W*D);canvas.height=Math.round(H*D);ctx.setTransform(D,0,0,D,0,0);player.x=clamp(player.x,18,W-18);player.y=clamp(player.y,30,H-25);if(C.archetype==='puzzle'&&!board.length)initBoard();}
function initBoard(){board=Array.from({length:25},()=>Math.floor(rng()*4));}
function sound(freq){try{audio=audio||new(window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();const o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.value=freq;g.gain.setValueAtTime(.045,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.09);o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.1);}catch(_){}}
function updateHud(){scoreEl.textContent=String(score);creditsEl.textContent=String(credits);livesEl.textContent=String(lives);if(waveEl)waveEl.textContent=String(wave);}
function publishRuntimeState(){const target=enemies.find(e=>!e.dead);const flight=target?Math.max(0,(player.y-target.y)/520):0;const targetPhase=target?elapsed*2+target.y*.02:0;const speed=90+C.difficulty*16+Math.min(elapsed*1.7,90);const targetVelocity=target?Math.cos(targetPhase)*(2+speed*.72*.02)*28:0;const bossFlight=boss?Math.max(0,(player.y-boss.y)/520):0;canvas.dataset.qeWave=String(wave);canvas.dataset.qeKills=String(kills);canvas.dataset.qeDifficulty=String(C.difficulty);canvas.dataset.qePlayerX=String(Math.round(player.x));canvas.dataset.qeEnemyDamage=String(enemyDamageCount);canvas.dataset.qeHostileDamage=String(hostileDamageCount);canvas.dataset.qeEnemies=String(enemies.filter(e=>!e.dead).length);canvas.dataset.qeEnemyAimX=target?String(Math.round(clamp(target.x+targetVelocity*flight,18,W-18))):'';canvas.dataset.qePlayerProjectiles=String(shots.length);canvas.dataset.qeHostileProjectiles=String(hostileShots.length);canvas.dataset.qeHostileThreatXs=hostileShots.filter(s=>s.vy>0).map(s=>{const t=(player.y-s.y)/s.vy;return t>=0&&t<=s.life?Math.round(s.x+s.vx*t):null;}).filter(x=>x!==null).join(',');canvas.dataset.qeBossPhase=String(boss?.phase||0);canvas.dataset.qeBossHealth=String(boss?Math.max(0,Math.ceil(boss.hp)):0);canvas.dataset.qeBossAimX=boss?String(Math.round(W*.5+Math.sin((elapsed+bossFlight)*.8)*W*.27)):'';canvas.dataset.qeBossDefeats=String(bossDefeats);canvas.dataset.qeBossPhases=Array.from(bossPhasesSeen).join(',');canvas.dataset.qeLives=String(lives);canvas.dataset.qeGameOver=String(over);}
function reset(){score=0;credits=50;lives=3;damageCooldown=0;over=false;paused=false;elapsed=0;spawn=0;player={x:W*.5,y:H*.76,vy:0,grounded:true};enemies=[];shots=[];hostileShots=[];obstacles=[];towers=[];particles=[];boss=null;bossSpawned=false;kills=0;wave=1;bossDefeats=0;bossPhasesSeen=new Set();enemyDamageCount=0;hostileDamageCount=0;fireCooldown=0;firing=false;initBoard();updateHud();publishRuntimeState();hint.textContent=helpText();}
function helpText(){if(C.shooter)return C.bossShooter?'Move with touch drag / WASD. Hold touch or Space to fire. Survive waves and defeat each multi-phase boss.':'Move with touch drag / WASD. Hold touch or Space to fire. Clear enemy waves.';if(C.archetype==='runner')return 'Tap / Space to jump over obstacles.';if(C.archetype==='puzzle')return 'Tap adjacent tiles of the same color to clear them.';if(C.archetype==='tower-defense')return 'Tap a lane to place a defense tower (cost 10).';return 'Drag to move. Avoid enemies; your pulse attacks automatically.';}
function loseLife(source='unknown'){if(over||damageCooldown>0)return;if(source==='enemy')enemyDamageCount++;else if(source==='hostile-projectile')hostileDamageCount++;lives--;damageCooldown=.85;updateHud();if(lives<=0){over=true;hint.textContent='Game over — press Restart to play again.';sound(110);}}
function burst(x,y,color){for(let i=0;i<8;i++)particles.push({x,y,vx:rand(-70,70),vy:rand(-80,45),life:rand(.2,.55),color});}
function pointer(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
canvas.addEventListener('pointerdown',e=>{e.preventDefault();canvas.setPointerCapture?.(e.pointerId);const p=pointer(e);if(over){reset();return;}if(C.shooter){player.x=clamp(p.x,18,W-18);player.y=clamp(p.y,35,H-24);firing=true;return;}if(C.archetype==='runner'){if(player.grounded){player.vy=-Math.max(330,H*.62);player.grounded=false;sound(420);}return;}if(C.archetype==='puzzle'){const size=Math.min((W-28)/5,(H-50)/5),ox=(W-size*5)/2,oy=(H-size*5)/2,cx=Math.floor((p.x-ox)/size),cy=Math.floor((p.y-oy)/size);if(cx>=0&&cx<5&&cy>=0&&cy<5)clearGroup(cy*5+cx);return;}if(C.archetype==='tower-defense'){const lane=clamp(Math.floor(p.y/(H/4)),0,3);if(credits>=10&&towers.filter(t=>t.lane===lane).length<5){credits-=10;towers.push({lane,x:W*.28+rand(-12,12),y:(lane+.5)*H/4,cool:0});updateHud();sound(520);}return;}player.x=p.x;player.y=p.y;});
canvas.addEventListener('pointermove',e=>{if(e.buttons&&(C.archetype==='arena')){const p=pointer(e);player.x=clamp(p.x,18,W-18);player.y=clamp(p.y,35,H-24);}});
canvas.addEventListener('pointerup',()=>{firing=false;});canvas.addEventListener('pointercancel',()=>{firing=false;});
function clearGroup(index){const color=board[index],stack=[index],seen=new Set(stack),group=[];while(stack.length){const i=stack.pop();group.push(i);const x=i%5,y=Math.floor(i/5);for(const n of [x>0?i-1:-1,x<4?i+1:-1,y>0?i-5:-1,y<4?i+5:-1])if(n>=0&&!seen.has(n)&&board[n]===color){seen.add(n);stack.push(n);}}if(group.length<2){board[index]=(board[index]+1)%4;sound(260);return;}for(const i of group)board[i]=-1;score+=group.length*10;updateHud();sound(660);for(let i=0;i<25;i++)if(board[i]<0)board[i]=Math.floor(rng()*4);}
window.addEventListener('keydown',e=>{keys.add(e.key.toLowerCase());if(e.key===' '){e.preventDefault();if(C.archetype==='runner'&&player.grounded){player.vy=-Math.max(330,H*.62);player.grounded=false;}if(C.shooter)firing=true;}if(e.key.toLowerCase()==='p')paused=!paused;});
window.addEventListener('keyup',e=>{keys.delete(e.key.toLowerCase());if(e.key===' ')firing=false;});
function update(dt){if(over||paused)return;elapsed+=dt;damageCooldown=Math.max(0,damageCooldown-dt);spawn-=dt;const speed=90+C.difficulty*16+Math.min(elapsed*1.7,90);
if(C.archetype==='arena'){const dx=(keys.has('arrowright')||keys.has('d')?1:0)-(keys.has('arrowleft')||keys.has('a')?1:0),dy=(keys.has('arrowdown')||keys.has('s')?1:0)-(keys.has('arrowup')||keys.has('w')?1:0);player.x=clamp(player.x+dx*230*dt,15,W-15);player.y=clamp(player.y+dy*230*dt,45,H-20);if(C.shooter){
  fireCooldown-=dt;
  if(firing&&fireCooldown<=0&&shots.length<36){shots.push({x:player.x,y:player.y-16,vx:0,vy:-520,life:1.5});fireCooldown=.16;sound(520);}
  if(spawn<=0&&!boss){enemies.push({x:rand(24,W-24),y:-18,r:rand(10,16),hp:1+C.difficulty*.35,kind:'raider'});spawn=clamp(.9-C.difficulty*.08,.35,.85);}
  for(const e of enemies){e.y+=speed*.72*dt;e.x+=Math.sin(elapsed*2+e.y*.02)*28*dt;if(e.y>H+20){e.dead=true;continue;}if(Math.hypot(player.x-e.x,player.y-e.y)<e.r+12){e.dead=true;loseLife('enemy');}}
  for(const s of shots){s.x+=s.vx*dt;s.y+=s.vy*dt;s.life-=dt;for(const e of enemies){if(s.life>0&&!e.dead&&Math.hypot(s.x-e.x,s.y-e.y)<e.r+5){e.hp-=1;s.life=0;if(e.hp<=0){e.dead=true;kills++;score+=10;burst(e.x,e.y,gold);updateHud();}break;}}if(s.life>0&&boss&&Math.abs(s.x-boss.x)<boss.w*.5&&Math.abs(s.y-boss.y)<boss.h*.5){boss.hp-=1;s.life=0;if(boss.hp<=0){score+=250;bossDefeats++;boss=null;bossSpawned=false;wave++;credits+=15;updateHud();hint.textContent='WAVE '+wave+' — next enemy formation incoming.';burst(W*.5,H*.2,gold);}}}
  shots=shots.filter(s=>s.life>0&&s.y>-20);enemies=enemies.filter(e=>!e.dead);
  if(kills>=wave*8&&!boss&&!bossSpawned){enemies=[];hostileShots=[];spawn=1;boss={x:W*.5,y:72,w:Math.min(150,W*.48),h:54,hp:36+C.difficulty*12,maxHp:36+C.difficulty*12,phase:1,lastPhase:0,attack:1.1};bossSpawned=true;hint.textContent='BOSS INCOMING — aim and keep firing!';}
  if(boss){boss.x=W*.5+Math.sin(elapsed*.8)*W*.27;boss.phase=boss.hp<boss.maxHp*.3?3:boss.hp<boss.maxHp*.65?2:1;bossPhasesSeen.add(boss.phase);if(boss.phase!==boss.lastPhase){boss.lastPhase=boss.phase;hint.textContent='BOSS PHASE '+boss.phase+' — keep moving and firing!';}boss.attack-=dt;if(boss.attack<=0&&hostileShots.length<24){const count=boss.phase===3?7:boss.phase===2?5:3;for(let i=0;i<count;i++){const angle=(Math.PI*.25)+(Math.PI*.5)*(i/Math.max(1,count-1));hostileShots.push({x:boss.x,y:boss.y+boss.h*.45,vx:Math.cos(angle)*110,vy:Math.sin(angle)*190+70,life:2.4});}boss.attack=boss.phase===3?.55:boss.phase===2?.85:1.2;} }
  for(const s of hostileShots){s.x+=s.vx*dt;s.y+=s.vy*dt;s.life-=dt;if(Math.hypot(s.x-player.x,s.y-player.y)<14){s.life=0;loseLife('hostile-projectile');}}hostileShots=hostileShots.filter(s=>s.life>0&&s.y<H+20);
}else{if(spawn<=0){enemies.push({x:rand(20,W-20),y:-20,r:rand(9,17),hp:1+C.difficulty*.2});spawn=clamp(1.15-C.difficulty*.12,.38,1.1);}for(const e of enemies){const a=Math.atan2(player.y-e.y,player.x-e.x);e.x+=Math.cos(a)*speed*dt;e.y+=Math.sin(a)*speed*dt;if(Math.hypot(player.x-e.x,player.y-e.y)<e.r+13){e.dead=true;loseLife();}}if(elapsed>.25&&(!shots.length||elapsed-(shots[shots.length-1].at||0)>.3)){const target=enemies.filter(e=>!e.dead).sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y))[0];if(target){shots.push({x:player.x,y:player.y,tx:target.x,ty:target.y,at:elapsed,life:.35});target.hp-=1;if(target.hp<=0){target.dead=true;score+=10;updateHud();burst(target.x,target.y,gold);}}}enemies=enemies.filter(e=>!e.dead&&e.y<H+35);shots=shots.filter(s=>elapsed-s.at<s.life);}}
else if(C.archetype==='runner'){if(spawn<=0){obstacles.push({x:W+20,w:rand(18,30),h:rand(28,58)});spawn=rand(.85,1.45)-C.difficulty*.04;}player.y+=player.vy*dt;player.vy+=900*dt;const floor=H*.82;if(player.y>=floor-24){player.y=floor-24;player.vy=0;player.grounded=true;}for(const o of obstacles){o.x-=speed*dt;if(o.x<W*.23+28&&o.x+o.w>W*.23-12&&player.y>floor-o.h-16){o.dead=true;loseLife();}}obstacles=obstacles.filter(o=>!o.dead&&o.x>-40);score=Math.floor(elapsed*10);updateHud();player.x=W*.23;player.y=clamp(player.y,40,floor-20);}
else if(C.archetype==='tower-defense'){if(spawn<=0){enemies.push({x:-15,y:(Math.floor(rand(0,4))+.5)*H/4,r:11,hp:1+C.difficulty*.6});spawn=clamp(1.35-C.difficulty*.16,.45,1.3);}for(const e of enemies){e.x+=speed*.62*dt;if(e.x>W+20){e.dead=true;loseLife();}}for(const t of towers){t.cool-=dt;const target=enemies.find(e=>!e.dead&&Math.abs(e.y-t.y)<H/8&&Math.abs(e.x-t.x)<170);if(target&&t.cool<=0){target.hp--;t.cool=.55;burst(target.x,target.y,accent);if(target.hp<=0){target.dead=true;score+=10;credits+=5;updateHud();}}}enemies=enemies.filter(e=>!e.dead);}
for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;}particles=particles.filter(p=>p.life>0);publishRuntimeState();}
function polygon(x,y,r,n,rotation,color){ctx.fillStyle=color;ctx.beginPath();for(let i=0;i<n;i++){const a=rotation+i*Math.PI*2/n,px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);}ctx.closePath();ctx.fill();}
function render(){ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);if(sceneImage.complete&&sceneImage.naturalWidth>0){ctx.drawImage(sceneImage,0,0,W,H);}for(let i=0;i<C.worldDetail*10;i++){const x=(i*97+C.seed%W)%W,y=(i*151+C.seed%H)%H;ctx.fillStyle='#ffffff18';ctx.fillRect(x,y,2,2);}
if(C.archetype==='puzzle'){const size=Math.min((W-28)/5,(H-50)/5),gap=5,ox=(W-size*5)/2,oy=(H-size*5)/2,cols=[accent,gold,danger,'#a5b4fc'];board.forEach((v,i)=>{const x=ox+(i%5)*size,y=oy+Math.floor(i/5)*size;ctx.fillStyle=cols[v]||'#64748b';ctx.beginPath();ctx.roundRect(x+gap,y+gap,size-gap*2,size-gap*2,9);ctx.fill();});}
else if(C.archetype==='runner'){const floor=H*.82;ctx.fillStyle=accent+'55';ctx.fillRect(0,floor,W,H-floor);for(const o of obstacles){ctx.fillStyle=danger;ctx.fillRect(o.x,floor-o.h,o.w,o.h);}polygon(player.x,player.y,18,4,Math.PI/4,gold);}
else if(C.archetype==='tower-defense'){for(let i=1;i<4;i++){ctx.strokeStyle='#ffffff28';ctx.beginPath();ctx.moveTo(0,i*H/4);ctx.lineTo(W,i*H/4);ctx.stroke();}for(const t of towers){polygon(t.x,t.y,14,6,0,accent);}for(const e of enemies)polygon(e.x,e.y,e.r,5,Math.PI/5,danger);}
else{for(const e of enemies)polygon(e.x,e.y,e.r,6,elapsed,danger);if(C.shooter){for(const s of shots){ctx.fillStyle=gold;ctx.fillRect(s.x-2,s.y-10,4,12);}for(const s of hostileShots){ctx.fillStyle=danger;ctx.beginPath();ctx.arc(s.x,s.y,5,0,Math.PI*2);ctx.fill();}ctx.save();ctx.translate(player.x,player.y);ctx.fillStyle=accent;ctx.beginPath();ctx.moveTo(0,-19);ctx.lineTo(15,14);ctx.lineTo(0,8);ctx.lineTo(-15,14);ctx.closePath();ctx.fill();ctx.restore();if(boss){ctx.fillStyle=danger;ctx.fillRect(boss.x-boss.w/2,boss.y-boss.h/2,boss.w,boss.h);ctx.fillStyle='#0f172a';ctx.fillRect(boss.x-boss.w/2,boss.y-boss.h/2-12,boss.w,6);ctx.fillStyle=gold;ctx.fillRect(boss.x-boss.w/2,boss.y-boss.h/2-12,boss.w*(boss.hp/boss.maxHp),6);ctx.fillStyle='#fff';ctx.font='700 11px system-ui';ctx.textAlign='center';ctx.fillText('BOSS · PHASE '+boss.phase,boss.x,boss.y-boss.h/2-18);}}else{polygon(player.x,player.y,17,4,Math.PI/4,accent);ctx.strokeStyle=gold;ctx.lineWidth=2;ctx.beginPath();ctx.arc(player.x,player.y,25+Math.sin(elapsed*5)*3,0,Math.PI*2);ctx.stroke();}}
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
    buildOfflineAudioAsset(plan, prompt),
    buildOfflineSoundEffectAsset(plan, prompt),
    buildOfflineTileAsset(plan),
  ];
  if (plan.characterAsset) {
    const humanoidMesh = buildOfflineHumanoidMesh(plan, prompt);
    generatedAssets.push(
      buildOfflineCharacterAtlas(plan, humanoidMesh),
      buildOfflineCameraStudyAtlas(plan, humanoidMesh),
      buildLowPolyCharacterGlb(plan, humanoidMesh)
    );
  }
  generatedAssets.push(buildOfflineVfxSpritesheet(plan));
  return {
    id: `offline-${shortHash}-${plan.seed.toString(16)}`,
    title: plan.title,
    dimension: '2D',
    genre: plan.genre,
    summary: plan.bossShooter
      ? `Offline top-down boss shooter: touch/keyboard movement, player-fired projectiles, enemy waves, boss encounters and three escalating boss attack phases. Theme: ${plan.theme}.`
      : `Offline procedural ${plan.archetype} prototype for the ${plan.theme.toLocaleLowerCase('id')} theme. The concept is derived locally from the prompt and variation seed.`, 
    controls: plan.shooter
      ? ['Mobile: drag to steer; hold the playfield to fire', 'Desktop: WASD / Arrow keys to move; hold Space to fire; P to pause', ...(plan.bossShooter ? ['Defeat enemy waves and each multi-phase boss'] : ['Clear enemy waves'])]
      : plan.archetype === 'runner'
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
      ...(plan.characterAsset ? ['Shared anatomical 3D humanoid projected into 8 orthographic directions (45-degree yaw steps)', 'Separate 7-view camera study projected from the same 3D mesh: orthographic, perspective and isometric'] : []),
      'Canvas 2D vector scene rendering',
      'Seeded palette and geometric character/enemy silhouettes',
      'Procedural particles and Web Audio oscillator effects',
      'Responsive HUD and touch interaction layout',
      ...(plan.shooter ? ['Manual player-fired projectile system with bounded projectile pool', 'Enemy wave progression and boss encounter state machine with three attack phases', 'Boss health bar and phase-specific radial attack patterns'] : []),
    ],
    bundledAssets: generatedAssets,
    htmlGame: buildOfflineHtml(plan, toSvgDataUrl(sceneSvg)),
    godotProject: '',
    godotMainScene: '',
    godotMainScript: '',
    godotAssetsScript: '',
    godotShader: '',
    godotExportPreset: '',
    engineeringPrompt: `Offline procedural generation; archetype=${plan.archetype}; gameplay=${plan.bossShooter ? 'boss-shooter' : plan.shooter ? 'shooter' : 'archetype-default'}; theme=${plan.theme}; seed=${plan.seed}; fingerprint=${plan.fingerprint}. This is a lightweight Canvas prototype, not an LLM- or diffusion-generated artifact. Visual Lexicon v2: preset=${plan.visualLexicon.presetId ?? 'scene-adaptive'}; tier=${plan.visualLexicon.tier}; positive tokens=${plan.visualLexicon.positivePrompt}; implementation modes=${JSON.stringify(plan.visualLexicon.implementationModes)}; negative constraints=${plan.visualLexicon.negativePrompt}; runtime terms=${plan.visualLexicon.runtimeTermIds.join(', ')} (${plan.visualLexicon.runtimeCost}/${plan.visualLexicon.runtimeBudget} GPU budget). Runtime terms are a plan, not proof that this lightweight Canvas renderer implements every effect.${plan.characterAsset ? ` Character sheet yaw views are camera projections of one shared ${(plan.constructionPlan?.loomisMetrics.headUnits ?? 7.5)}-head anatomical mesh: front 0°, front-right 45°, right 90°, rear-right 135°, back 180°, rear-left 225°, left 270°, front-left 315°. A separate camera matrix reuses the same geometry for orthographic, eye-level/high-angle/low-angle perspective and isometric views. Constructive drawing plan: ${plan.constructionPlan?.promptGuidance ?? ''}. Photorealism evidence boundary: ${plan.constructionPlan?.photorealismProfile.evidenceBoundary ?? 'not-requested'}.` : ''}`,
    godotModules: [],
    promptUsed: prompt,
  };
}
