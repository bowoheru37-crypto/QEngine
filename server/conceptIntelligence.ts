import { createHash } from 'node:crypto';
import { collectPositivePromptMatches, hasPositivePromptMatch, positivePromptMatch } from '../src/lib/promptSemantics';
import {
  createEmptyUniversalGameDNA,
  validateUniversalGameDNA,
  type UniversalGameDNA,
} from './universalGameDNA';

/**
 * Adapted from the user-authored MungilEngine conceptIntelligence module.
 * QEngine owns this server-side adaptation; the Mungil bytecode/runtime dependency
 * is intentionally not imported.
 */
function computeChecksum(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export const CONCEPT_SCHEMA_VERSION = '1.0' as const;
export const MAX_CONCEPT_PROMPT_LENGTH = 4000;

export type ConceptIntent = 'game' | 'character' | 'hybrid' | 'unknown';
export type ConceptDimension = '2D' | '2.5D' | '3D';

export interface ConceptSignal {
  id: string;
  label: string;
  matchedTerms: string[];
}

export interface ConceptConstraints {
  platforms: string[];
  dimensions: ConceptDimension[];
  gameDimension: ConceptDimension | 'mixed' | null;
  sceneDimensions: ConceptDimension[];
  modelDimensions: ConceptDimension[];
  offlineRequired: boolean | null;
  targetFps: number | null;
}

export interface ConceptAnalysis {
  schemaVersion: typeof CONCEPT_SCHEMA_VERSION;
  sourcePrompt: string;
  sourceTruncated: boolean;
  normalizedPrompt: string;
  intent: ConceptIntent;
  signals: {
    game: ConceptSignal[];
    character: ConceptSignal[];
    genre: ConceptSignal[];
    visualStyle: ConceptSignal[];
    mechanics: ConceptSignal[];
    objectives: ConceptSignal[];
    scenes: ConceptSignal[];
    audio: ConceptSignal[];
    camera: ConceptSignal[];
    physics: ConceptSignal[];
    ai: ConceptSignal[];
    hud: ConceptSignal[];
    ui: ConceptSignal[];
    io: ConceptSignal[];
  };
  constraints: ConceptConstraints;
  ambiguities: string[];
  conflicts: string[];
  missingInformation: string[];
  completenessScore: number;
  qualityScore: number;
  checksum: string;
}

type LexiconEntry = { id: string; label: string; terms: string[] };

const GAME_TERMS: LexiconEntry[] = [
  { id: 'gameplay', label: 'Gameplay', terms: ['gameplay', 'permainan', 'game', 'video game'] },
  { id: 'world', label: 'World and environment', terms: ['world', 'dunia', 'environment', 'lingkungan', 'map', 'level', 'open world'] },
  { id: 'quest', label: 'Quest and narrative', terms: ['quest', 'misi', 'mission', 'cerita', 'story', 'narrative', 'dialogue', 'dialog'] },
  { id: 'combat', label: 'Combat', terms: ['combat', 'pertarungan', 'battle', 'boss', 'musuh', 'enemy'] },
  { id: 'progression', label: 'Progression', terms: ['progression', 'level up', 'skill tree', 'upgrade', 'crafting', 'survival'] },
];

const CHARACTER_TERMS: LexiconEntry[] = [
  { id: 'character', label: 'Character', terms: ['character', 'karakter', 'tokoh', 'hero', 'pahlawan', 'protagonis', 'antagonis', 'pendekar', 'gadis', 'ksatria', 'kesatria', 'prajurit', 'petualang', 'penyihir', 'penjaga', 'raja', 'ratu', 'putri', 'pangeran', 'warrior', 'guardian', 'fighter', 'mage', 'wizard', 'adventurer'] },
  { id: 'humanoid', label: 'Humanoid', terms: ['humanoid', 'manusia', 'human', 'robot', 'cyborg'] },
  { id: 'creature', label: 'Creature', terms: ['creature', 'makhluk', 'monster', 'beast', 'hewan', 'dragon', 'naga'] },
  { id: 'npc', label: 'NPC and companion', terms: ['npc', 'companion', 'pendamping', 'ally', 'teman', 'villager', 'penduduk'] },
  { id: 'equipment', label: 'Equipment and costume', terms: ['armor', 'zirah', 'costume', 'kostum', 'outfit', 'pakaian', 'weapon', 'senjata', 'sword', 'pedang', 'jubah', 'berjubah', 'kuncir', 'ponytail', 'cape', 'robe', 'helm', 'perisai', 'tombak', 'busur', 'tongkat', 'lentera', 'lantern'] },
];

const GENRE_TERMS: LexiconEntry[] = [
  { id: 'action_rpg', label: 'Action RPG', terms: ['action rpg', 'action-rpg', 'rpg', 'role playing'] },
  { id: 'platformer', label: 'Platformer', terms: ['platformer', 'platform game', 'platform'] },
  { id: 'shooter', label: 'Shooter', terms: ['shooter', 'first-person shooter', 'first person shooter', 'third-person shooter', 'third person shooter', 'top-down shooter', 'twin-stick shooter', 'bullet hell', 'tembak'] },
  { id: 'strategy', label: 'Strategy', terms: ['strategy', 'strategi', 'tactical', 'taktik'] },
  { id: 'simulation', label: 'Simulation', terms: ['simulation', 'simulasi', 'simulator'] },
  { id: 'horror', label: 'Horror', terms: ['horror', 'horor', 'survival horror'] },
  { id: 'metroidvania', label: 'Metroidvania', terms: ['metroidvania'] },
  { id: 'roguelike', label: 'Roguelike / roguelite', terms: ['roguelike', 'roguelite', 'rogue-like', 'rogue-lite'] },
  { id: 'adventure', label: 'Adventure', terms: ['adventure', 'petualangan', 'point and click adventure'] },
  { id: 'rhythm', label: 'Rhythm', terms: ['rhythm', 'ritme', 'music game', 'game musik', 'rhythm action'] },
  { id: 'tower_defense', label: 'Tower defense', terms: ['tower defense', 'tower defence'] },
  { id: 'puzzle', label: 'Puzzle', terms: ['puzzle', 'match three', 'match-3', 'match 3', 'tile matching', 'logic game', 'teka-teki'] },
  { id: 'racing', label: 'Racing', terms: ['racing', 'race game', 'balapan', 'kart racer', 'driving game'] },
  { id: 'sports', label: 'Sports', terms: ['sports', 'sports game', 'football game', 'soccer game', 'basketball game', 'tennis game', 'sports simulation'] },
  { id: 'fighting', label: 'Fighting', terms: ['fighting', 'fighting game', 'fighter game', 'arena fighter', 'beat em up', 'beat-em-up', 'duel combat'] },
  { id: 'stealth', label: 'Stealth', terms: ['stealth', 'stealth game', 'stealth action', 'infiltration game'] },
  { id: 'survival', label: 'Survival', terms: ['survival', 'survival game', 'survival crafting', 'survive waves', 'bertahan hidup'] },
  { id: 'sandbox', label: 'Sandbox', terms: ['sandbox', 'sandbox game', 'creative sandbox', 'open-ended sandbox'] },
  { id: 'city_builder', label: 'City builder / management', terms: ['city builder', 'city-builder', 'base building', 'management game', 'tycoon'] },
  { id: 'rts', label: 'Real-time strategy', terms: ['rts', 'real-time strategy', 'real time strategy', 'rts game'] },
  { id: 'turn_based_strategy', label: 'Turn-based strategy', terms: ['turn-based strategy', 'turn based strategy', '4x strategy', 'tactical rpg'] },
  { id: 'card_battler', label: 'Card battler / deckbuilder', terms: ['card battler', 'deckbuilder', 'deck builder', 'collectible card game', 'ccg'] },
  { id: 'visual_novel', label: 'Visual novel', terms: ['visual novel', 'interactive fiction', 'branching narrative'] },
  { id: 'moba', label: 'MOBA', terms: ['moba', 'multiplayer online battle arena'] },
  { id: 'battle_royale', label: 'Battle royale', terms: ['battle royale', 'battle-royale'] },
  { id: 'party', label: 'Party / social game', terms: ['party', 'party game', 'social deduction', 'deduction game'] },
  { id: 'idle', label: 'Idle / incremental', terms: ['idle game', 'incremental game', 'clicker game', 'idle clicker'] },
];

const STYLE_TERMS: LexiconEntry[] = [
  { id: 'pixel_art', label: 'Pixel art', terms: ['pixel art', 'pixel-art', 'pixel'] },
  { id: 'anime', label: 'Anime', terms: ['anime', 'manga', 'cel shading', 'cel-shaded'] },
  { id: 'low_poly', label: 'Low-poly 3D', terms: ['low poly', 'low-poly', 'lowpoly'] },
  { id: 'realistic', label: 'Realistic', terms: ['realistic', 'realistis', 'photorealistic', 'pbr'] },
  { id: 'watercolor', label: 'Watercolor', terms: ['watercolor', 'cat air'] },
  { id: 'cyberpunk', label: 'Cyberpunk', terms: ['cyberpunk', 'neon'] },
  { id: 'stylized', label: 'Stylized', terms: ['stylized', 'stylised', 'semi-realistic', 'semi realistic', 'kartun', 'cartoon', 'hand-painted', 'hand painted', 'gaya anime'] },
];

const MECHANIC_TERMS: LexiconEntry[] = [
  { id: 'movement', label: 'Movement', terms: ['movement', 'gerakan', 'dash', 'lompatan', 'jump', 'parkour'] },
  { id: 'combat', label: 'Combat mechanics', terms: ['attack', 'serangan', 'parry', 'dodge', 'menghindar', 'combo', 'skill', 'ability'] },
  { id: 'ai', label: 'AI behavior', terms: ['ai', 'artificial intelligence', 'behavior tree', 'fsm', 'perilaku', 'pathfinding'] },
  { id: 'interaction', label: 'Interaction', terms: ['interaction', 'interaksi', 'dialogue', 'dialog', 'interact'] },
  { id: 'cooperative', label: 'Multiplayer/co-op', terms: ['multiplayer', 'co-op', 'coop', 'online', 'local co-op'] },
  { id: 'exploration', label: 'Exploration', terms: ['exploration', 'explore', 'eksplorasi', 'menjelajah'] },
  { id: 'stealth', label: 'Stealth', terms: ['stealth', 'menyelinap', 'sneak'] },
  { id: 'inventory', label: 'Inventory and crafting', terms: ['inventory', 'inventori', 'crafting', 'kerajinan'] },
];

const OBJECTIVE_TERMS: LexiconEntry[] = [
  { id: 'survive', label: 'Survival objective', terms: ['survive', 'survival', 'bertahan hidup', 'bertahan'] },
  { id: 'defeat', label: 'Defeat objective', terms: ['defeat', 'kalahkan', 'eliminate', 'hancurkan', 'boss fight'] },
  { id: 'collect', label: 'Collection objective', terms: ['collect', 'gather', 'kumpulkan', 'ambil item', 'treasure hunt'] },
  { id: 'race', label: 'Race objective', terms: ['race', 'finish line', 'finish first', 'balapan', 'garis finish'] },
  { id: 'explore', label: 'Exploration objective', terms: ['discover', 'explore', 'temukan', 'jelajahi'] },
  { id: 'build', label: 'Construction objective', terms: ['build', 'construct', 'bangun', 'rancang'] },
  { id: 'solve', label: 'Problem-solving objective', terms: ['solve', 'pecahkan', 'match', 'susun puzzle'] },
];
const SCENE_TERMS: LexiconEntry[] = [
  { id: 'multi_scene', label: 'Multiple scenes', terms: ['multiple scenes', 'scene transition', 'beberapa scene', 'pindah scene'] },
  { id: 'open_world', label: 'Open world', terms: ['open world', 'dunia terbuka'] },
  { id: 'dungeon', label: 'Dungeon scene', terms: ['dungeon', 'ruang bawah tanah', 'labyrinth', 'labirin'] },
  { id: 'arena', label: 'Arena scene', terms: ['arena', 'battlefield', 'medan perang'] },
  { id: 'village', label: 'Village scene', terms: ['village', 'desa', 'town', 'kota'] },
  { id: 'forest', label: 'Forest scene', terms: ['forest', 'hutan', 'jungle', 'rimba'] },
  { id: 'space', label: 'Space scene', terms: ['space', 'outer space', 'galaxy', 'luar angkasa', 'antariksa'] },
  { id: 'underwater', label: 'Underwater scene', terms: ['underwater', 'bawah laut', 'ocean', 'samudra'] },
];
const AUDIO_TERMS: LexiconEntry[] = [
  { id: 'music', label: 'Music', terms: ['music', 'soundtrack', 'musik', 'lagu', 'background music', 'bpm'] },
  { id: 'ambience', label: 'Ambient audio', terms: ['ambience', 'ambient sound', 'suasana suara', 'environmental audio'] },
  { id: 'sfx', label: 'Sound effects', terms: ['sound effect', 'sfx', 'efek suara', 'footstep', 'explosion sound', 'weapon sound'] },
  { id: 'voice', label: 'Voice and dialogue audio', terms: ['voice over', 'voice acting', 'dialogue audio', 'voice', 'dubbing', 'suara karakter'] },
  { id: 'spatial', label: 'Spatial audio', terms: ['spatial audio', 'positional audio', '3d audio', 'binaural'] },
];
const CAMERA_TERMS: LexiconEntry[] = [
  { id: 'first_person', label: 'First-person camera', terms: ['first person', 'first-person', 'fps camera', 'kamera orang pertama'] },
  { id: 'third_person', label: 'Third-person camera', terms: ['third person', 'third-person', 'kamera orang ketiga', 'over the shoulder'] },
  { id: 'top_down', label: 'Top-down camera', terms: ['top down', 'top-down', 'bird eye', 'bird-eye', 'isometric top'] },
  { id: 'isometric', label: 'Isometric camera', terms: ['isometric', 'isometrik'] },
  { id: 'side_view', label: 'Side-view camera', terms: ['side view', 'side-view', 'side scrolling', 'side-scrolling', 'tampak samping'] },
  { id: 'fixed', label: 'Fixed camera', terms: ['fixed camera', 'static camera', 'kamera tetap'] },
  { id: 'cinematic', label: 'Cinematic camera', terms: ['cinematic camera', 'camera cut', 'kamera sinematik', 'cutscene camera'] },
  { id: 'camera_follow', label: 'Camera follow', terms: ['follow camera', 'camera follow', 'tracking camera', 'kamera mengikuti'] },
  { id: 'camera_shake', label: 'Camera shake', terms: ['camera shake', 'screen shake', 'getaran kamera'] },
  { id: 'camera_orbit', label: 'Orbit camera', terms: ['orbit camera', 'camera orbit', 'orbital camera'] },
  { id: 'camera_zoom', label: 'Camera zoom', terms: ['camera zoom', 'zoom in', 'zoom out', 'dynamic zoom'] },
  { id: 'camera_dolly', label: 'Dolly camera', terms: ['dolly camera', 'dolly zoom', 'camera dolly'] },
];
const PHYSICS_TERMS: LexiconEntry[] = [
  { id: 'platform_physics', label: 'Platform physics', terms: ['platform physics', 'gravity', 'gravitasi', 'jump physics', 'air control'] },
  { id: 'rigid_body', label: 'Rigid-body physics', terms: ['rigid body', 'rigid-body', 'ragdoll', 'mass physics', 'physics simulation'] },
  { id: 'vehicle', label: 'Vehicle physics', terms: ['vehicle physics', 'driving physics', 'handling', 'drift', 'kendaraan'] },
  { id: 'fluid', label: 'Fluid physics', terms: ['fluid simulation', 'water physics', 'buoyancy', 'simulasi air'] },
  { id: 'collision', label: 'Collision system', terms: ['collision', 'hitbox', 'hurtbox', 'tabrakan'] },
  { id: 'arcade', label: 'Arcade physics', terms: ['arcade physics', 'arcade movement', 'fisika arcade'] },
];
const AI_TERMS: LexiconEntry[] = [
  { id: 'npc', label: 'NPC behavior', terms: ['npc', 'non-player character', 'villager', 'pedagang', 'penduduk'] },
  { id: 'enemy_ai', label: 'Enemy AI', terms: ['enemy ai', 'musuh cerdas', 'enemy behavior', 'boss ai', 'pathfinding', 'perilaku musuh'] },
  { id: 'companion', label: 'Companion AI', terms: ['companion ai', 'ally ai', 'companion', 'teman seperjalanan'] },
  { id: 'dialogue_ai', label: 'Dialogue AI', terms: ['dialogue system', 'dynamic dialogue', 'ai dialogue', 'dialog adaptif'] },
  { id: 'director', label: 'Director AI', terms: ['director ai', 'adaptive difficulty', 'dynamic difficulty', 'game director'] },
  { id: 'behavior_tree', label: 'Behavior tree', terms: ['behavior tree', 'behaviour tree', 'behavior-tree'] },
  { id: 'goap', label: 'Goal-oriented planning', terms: ['goap', 'goal oriented action planning'] },
];
const HUD_TERMS: LexiconEntry[] = [
  { id: 'health', label: 'Health HUD', terms: ['health bar', 'health', 'hp bar', 'nyawa', 'darah'] },
  { id: 'score', label: 'Score HUD', terms: ['score', 'skor', 'high score'] },
  { id: 'objective', label: 'Objective HUD', terms: ['objective marker', 'quest tracker', 'objective tracker', 'penanda misi'] },
  { id: 'minimap', label: 'Minimap HUD', terms: ['minimap', 'mini map', 'radar'] },
  { id: 'inventory', label: 'Inventory HUD', terms: ['inventory ui', 'inventory hud', 'quick slot', 'hotbar'] },
  { id: 'boss', label: 'Boss HUD', terms: ['boss health', 'boss health bar', 'boss phase', 'bar nyawa boss'] },
];
const UI_TERMS: LexiconEntry[] = [
  { id: 'menu', label: 'Menus', terms: ['main menu', 'pause menu', 'settings menu', 'menu utama', 'menu jeda'] },
  { id: 'inventory', label: 'Inventory interface', terms: ['inventory', 'inventori', 'backpack', 'tas item'] },
  { id: 'dialogue', label: 'Dialogue interface', terms: ['dialogue box', 'dialogue choice', 'dialog pilihan', 'dialog'] },
  { id: 'map', label: 'Map interface', terms: ['world map', 'map screen', 'peta dunia'] },
  { id: 'crafting', label: 'Crafting interface', terms: ['crafting menu', 'crafting ui', 'menu crafting'] },
  { id: 'settings', label: 'Settings interface', terms: ['settings', 'pengaturan', 'accessibility menu'] },
];
const IO_TERMS: LexiconEntry[] = [
  { id: 'keyboard', label: 'Keyboard input', terms: ['keyboard', 'keyboard controls', 'wasd', 'tombol keyboard'] },
  { id: 'pointer', label: 'Pointer input', terms: ['mouse', 'pointer', 'click', 'drag'] },
  { id: 'touch', label: 'Touch input', terms: ['touch', 'touchscreen', 'sentuh', 'tap', 'swipe', 'virtual joystick'] },
  { id: 'gamepad', label: 'Gamepad input', terms: ['gamepad', 'controller', 'joystick', 'kontroler'] },
  { id: 'voice', label: 'Voice input', terms: ['voice command', 'voice input', 'perintah suara'] },
  { id: 'haptics', label: 'Haptic output', terms: ['haptic', 'vibration', 'getar', 'rumble'] },
];

const PLATFORM_TERMS: Array<{ term: string; platform: string }> = [
  { term: 'android', platform: 'android' },
  { term: 'web', platform: 'web' },
  { term: 'browser', platform: 'web' },
  { term: 'desktop', platform: 'desktop' },
  { term: 'windows', platform: 'windows' },
  { term: 'linux', platform: 'linux' },
  { term: 'macos', platform: 'macos' },
  { term: 'mac os', platform: 'macos' },
  { term: 'ios', platform: 'ios' },
  { term: 'iphone', platform: 'ios' },
  { term: 'console', platform: 'console' },
  { term: 'playstation', platform: 'playstation' },
  { term: 'xbox', platform: 'xbox' },
  { term: 'nintendo switch', platform: 'switch' },
];

function matchSignals(prompt: string, entries: LexiconEntry[]): ConceptSignal[] {
  return entries.flatMap((entry) => {
    const matchedTerms = entry.terms.filter((term) => {
      const escaped = Array.from(term, (character) => '.+?^$|()[]{}\\*'.includes(character) ? '\\' + character : character).join('');
      const pattern = new RegExp('(?<![\\p{L}\\p{N}])' + escaped + '(?![\\p{L}\\p{N}])', 'iu');
      return hasPositivePromptMatch(prompt, pattern);
    });
    return matchedTerms.length > 0 ? [{ id: entry.id, label: entry.label, matchedTerms }] : [];
  });
}
function unique<T>(items: T[]): T[] {
  return [...new Set(items)];
}

function scoreCompleteness(input: {
  prompt: string;
  intent: ConceptIntent;
  gameSignals: ConceptSignal[];
  characterSignals: ConceptSignal[];
  genreSignals: ConceptSignal[];
  styleSignals: ConceptSignal[];
  mechanicSignals: ConceptSignal[];
  platforms: string[];
}): number {
  const checks = [
    input.prompt.trim().length >= 12,
    input.intent !== 'unknown',
    input.platforms.length > 0,
  ];
  if (input.intent === 'game' || input.intent === 'hybrid') {
    checks.push(input.gameSignals.length > 0, input.genreSignals.length > 0, input.mechanicSignals.length > 0);
  }
  if (input.intent === 'character' || input.intent === 'hybrid') {
    checks.push(input.characterSignals.length > 0, input.styleSignals.length > 0);
  }
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

/**
 * Deterministic, offline-first prompt analysis. This is a transparent heuristic compiler,
 * not an LLM: it never invents missing facts and reports uncertainty explicitly.
 */
function exceedsCodePointLimit(value: string, maxCodePoints: number): boolean {
  let count = 0;
  for (const _codePoint of value) {
    count += 1;
    if (count > maxCodePoints) return true;
  }
  return false;
}

function truncateCodePoints(value: string, maxCodePoints: number): string {
  let result = '';
  let count = 0;
  for (const codePoint of value) {
    if (count >= maxCodePoints) break;
    result += codePoint;
    count += 1;
  }
  return result;
}

export function analyzeConceptPrompt(rawPrompt: string): ConceptAnalysis {
  const input = typeof rawPrompt === 'string' ? rawPrompt : '';
  const sourceTruncated = exceedsCodePointLimit(input, MAX_CONCEPT_PROMPT_LENGTH);
  const sourcePrompt = truncateCodePoints(input, MAX_CONCEPT_PROMPT_LENGTH);
  const normalizedPrompt = sourcePrompt.normalize('NFKC').trim().replace(/\s+/g, ' ');
  const boundedPrompt = truncateCodePoints(normalizedPrompt, MAX_CONCEPT_PROMPT_LENGTH);
  const game = matchSignals(boundedPrompt, GAME_TERMS);
  const character = matchSignals(boundedPrompt, CHARACTER_TERMS);
  const genre = matchSignals(boundedPrompt, GENRE_TERMS);
  const visualStyle = matchSignals(boundedPrompt, STYLE_TERMS);
  const mechanics = matchSignals(boundedPrompt, MECHANIC_TERMS);
  const objectives = matchSignals(boundedPrompt, OBJECTIVE_TERMS);
  const scenes = matchSignals(boundedPrompt, SCENE_TERMS);
  const audio = matchSignals(boundedPrompt, AUDIO_TERMS);
  const camera = matchSignals(boundedPrompt, CAMERA_TERMS);
  const physics = matchSignals(boundedPrompt, PHYSICS_TERMS);
  const ai = matchSignals(boundedPrompt, AI_TERMS);
  const hud = matchSignals(boundedPrompt, HUD_TERMS);
  const ui = matchSignals(boundedPrompt, UI_TERMS);
  const io = matchSignals(boundedPrompt, IO_TERMS);

  const characterScore = character.length;
  const gameScore = game.length + (characterScore === 0 ? genre.length + mechanics.length : 0);
  const intent: ConceptIntent =
    gameScore > 0 && characterScore > 0 ? 'hybrid' :
      gameScore > 0 ? 'game' :
        characterScore > 0 ? 'character' : 'unknown';

  const platforms = unique(PLATFORM_TERMS.filter(({ term }) => hasPositivePromptMatch(boundedPrompt, new RegExp('\\b' + term + '\\b', 'iu'))).map(({ platform }) => platform));
  const dimensionToken = /\b(2[.,]5d|2d|3d)\b/iu;
  const toDimension = (token: string): ConceptDimension =>
    /^2[.,]5d$/iu.test(token) ? '2.5D' : /^2d$/iu.test(token) ? '2D' : '3D';
  const dimensions = unique(collectPositivePromptMatches(boundedPrompt, dimensionToken, 32).map((match) => toDimension(match[1]!)));
  const gameDimensionTokens = [
    ...collectPositivePromptMatches(boundedPrompt, /\b(2[.,]5d|2d|3d)\s+(?:[\p{L}\p{N}-]+\s+){0,2}(?:game|gameplay|world|level|environment|experience|permainan|dunia)\b/giu, 32).map((match) => match[1]!),
    ...collectPositivePromptMatches(boundedPrompt, /\b(?:game|gameplay|world|level|environment|experience|permainan|dunia)\s+(?:(?:in|as|mode|berdimensi|dalam)\s+)?(2[.,]5d|2d|3d)\b/giu, 32).map((match) => match[1]!),
  ];
  const gameDimensionPair = collectPositivePromptMatches(boundedPrompt, /\b(2[.,]5d|2d|3d)\s*(?:and|or|dan|atau|\/)\s*(2[.,]5d|2d|3d)\s+(?:[\p{L}\p{N}-]+\s+){0,2}(?:game|gameplay|world|level|environment)\b/giu, 16);
  for (const match of gameDimensionPair) gameDimensionTokens.push(match[1]!, match[2]!);
  const reverseGameDimensionPairs = collectPositivePromptMatches(boundedPrompt, /\b(?:game|gameplay|world|level|environment)\s+(2[.,]5d|2d|3d)\s*(?:and|or|dan|atau|\/)\s*(2[.,]5d|2d|3d)\b/giu, 16);
  for (const match of reverseGameDimensionPairs) gameDimensionTokens.push(match[1]!, match[2]!);
  const sceneDimensionTokens = collectPositivePromptMatches(boundedPrompt, /\b(2[.,]5d|2d|3d)\s+(?:[\p{L}\p{N}-]+\s+){0,2}(?:scene|map|room|area|dungeon|stage|environment)\b/giu, 32).map((match) => match[1]!);
  const sceneDimensionPairs = collectPositivePromptMatches(boundedPrompt, /\b(2[.,]5d|2d|3d)\s*(?:and|or|dan|atau|\/)\s*(2[.,]5d|2d|3d)\s+(?:scenes|maps|rooms|areas|dungeons|stages)\b/giu, 16);
  for (const match of sceneDimensionPairs) sceneDimensionTokens.push(match[1]!, match[2]!);
  const sceneDimensions = unique(sceneDimensionTokens.map(toDimension));
  const modelDimensionTokens = collectPositivePromptMatches(boundedPrompt, /\b(2[.,]5d|2d|3d)\s+(?:model|mesh|character|asset|sprite|rig|prop|object|avatar|creature|npc|humanoid)\b/giu, 32).map((match) => match[1]!);
  const modelDimensionPairs = collectPositivePromptMatches(boundedPrompt, /\b(2[.,]5d|2d|3d)\s*(?:and|or|dan|atau|\/)\s*(2[.,]5d|2d|3d)\s+(?:models|meshes|characters|assets|sprites)\b/giu, 16);
  for (const match of modelDimensionPairs) modelDimensionTokens.push(match[1]!, match[2]!);
  const modelDimensions = unique(modelDimensionTokens.map(toDimension));
  const uniqueGameDimensions = unique(gameDimensionTokens.map(toDimension));
  const gameDimension: ConceptDimension | 'mixed' | null = uniqueGameDimensions.length > 1 ? 'mixed' :
    uniqueGameDimensions[0] ?? (dimensions.length === 1 && (intent === 'game' || intent === 'hybrid') && sceneDimensions.length === 0 && modelDimensions.length === 0 ? dimensions[0]! :
      dimensions.length > 1 && sceneDimensions.length === 0 && modelDimensions.length === 0 ? 'mixed' : null);

  const fpsMatch = positivePromptMatch(boundedPrompt, /\b(24|30|60|90|120|144|165|240)\s*fps\b/i);
  const offlineRequired = hasPositivePromptMatch(boundedPrompt, /\boffline\b|tanpa internet|tanpa koneksi/i)
    ? true
    : hasPositivePromptMatch(boundedPrompt, /\bonline only\b|wajib online|always online/i) ? false : null;

  const ambiguities: string[] = [];
  const conflicts: string[] = [];
  const missingInformation: string[] = [];
  if (intent === 'unknown') ambiguities.push('Prompt belum cukup jelas untuk mengidentifikasi apakah yang diminta game atau karakter.');
  if (gameDimension === 'mixed') conflicts.push(`Dimensi game utama ambigu: ${dimensions.join(', ')}. Tentukan apakah game menggunakan satu dimensi atau target multi-dimensi.`);
  if (hasPositivePromptMatch(boundedPrompt, /\b(offline|tanpa internet)\b/i) && hasPositivePromptMatch(boundedPrompt, /\b(online only|wajib online|always online)\b/i)) {
    conflicts.push('Persyaratan offline dan online-only saling bertentangan.');
  }
  if (intent === 'game' || intent === 'hybrid') {
    if (genre.length === 0) missingInformation.push('Genre atau bentuk pengalaman permainan.');
    if (mechanics.length === 0) missingInformation.push('Core gameplay mechanic atau interaction.');
  }
  if (intent === 'character' || intent === 'hybrid') {
    if (visualStyle.length === 0) missingInformation.push('Visual style atau art direction karakter.');
    if (character.length === 0) missingInformation.push('Tipe atau peran karakter.');
  }
  if (platforms.length === 0) missingInformation.push('Target platform belum ditentukan; gunakan default proyek hanya jika telah dikonfirmasi.');

  const completenessScore = scoreCompleteness({
    prompt: boundedPrompt, intent, gameSignals: game, characterSignals: character,
    genreSignals: genre, styleSignals: visualStyle, mechanicSignals: mechanics, platforms,
  });
  const qualityScore = Math.max(0, Math.min(100, completenessScore - conflicts.length * 20 - ambiguities.length * 8));
  const checksum = computeChecksum(JSON.stringify({
    schemaVersion: CONCEPT_SCHEMA_VERSION,
    normalizedPrompt: boundedPrompt,
    sourceTruncated,
    intent,
    signals: { game, character, genre, visualStyle, mechanics, objectives, scenes, audio, camera, physics, ai, hud, ui, io },
    constraints: {
      platforms,
      dimensions,
      gameDimension,
      sceneDimensions,
      modelDimensions,
      offlineRequired,
      targetFps: fpsMatch ? Number(fpsMatch[1]) : null,
    },
    ambiguities,
    conflicts,
    missingInformation,
    completenessScore,
    qualityScore,
  }));

  return {
    schemaVersion: CONCEPT_SCHEMA_VERSION,
    sourcePrompt,
    sourceTruncated,
    normalizedPrompt: boundedPrompt,
    intent,
    signals: { game, character, genre, visualStyle, mechanics, objectives, scenes, audio, camera, physics, ai, hud, ui, io },
    constraints: {
      platforms,
      dimensions,
      gameDimension,
      sceneDimensions,
      modelDimensions,
      offlineRequired,
      targetFps: fpsMatch ? Number(fpsMatch[1]) : null,
    },
    ambiguities,
    conflicts,
    missingInformation,
    completenessScore,
    qualityScore,
    checksum,
  };
}


/**
 * Compile transparent prompt-analysis evidence into the canonical Universal Game DNA.
 * This maps only observed positive prompt signals; it does not invent assets, scenes,
 * neural embeddings, runtime behavior or provider capabilities.
 */
export function compileConceptToUniversalGameDNA(analysis: ConceptAnalysis): {
  dna: UniversalGameDNA;
  validation: ReturnType<typeof validateUniversalGameDNA>;
  coverage: { observed: string[]; unresolved: string[]; analyzer: 'heuristic' };
} {
  const id = `concept-${analysis.checksum.slice(0, 16)}`;
  const dna = createEmptyUniversalGameDNA(id, analysis.sourcePrompt.slice(0, 80) || 'Unspecified game', analysis.checksum);
  const signals = analysis.signals;
  const weight = (count: number) => count ? Number((1 / count).toFixed(6)) : 0;
  dna.identity.summary = analysis.normalizedPrompt.slice(0, 500);
  dna.identity.pillars = [
    ...signals.genre.map((item) => item.label),
    ...signals.mechanics.map((item) => item.label),
    ...signals.objectives.map((item) => item.label),
  ].slice(0, 24);
  dna.experience.genres = signals.genre.map((item) => ({ id: item.id, weight: weight(signals.genre.length) }));
  dna.experience.moods = signals.visualStyle.map((item) => ({ id: item.id, weight: weight(signals.visualStyle.length) }));
  dna.art.style = signals.visualStyle.map((item) => ({ id: item.id, weight: weight(signals.visualStyle.length) }));
  if (analysis.constraints.modelDimensions.length) {
    dna.art.modelDimensions = analysis.constraints.modelDimensions.map((dimension, index) => ({
      id: `model-${index + 1}`,
      role: signals.character.length ? 'character-model' : 'game-model-asset',
      dimension,
    }));
  }
  dna.world.themes = signals.scenes.map((item) => item.id);
  dna.world.spatialScale = signals.scenes.some((item) => item.id === 'open_world') ? 'open-world' :
    signals.scenes.some((item) => item.id === 'arena' || item.id === 'dungeon') ? 'level' : undefined;

  const cameraSignal = signals.camera[0]?.id;
  const cameraMap: Record<string, UniversalGameDNA['camera']['view']> = {
    first_person: 'first-person', third_person: 'third-person', top_down: 'top-down',
    isometric: 'isometric', side_view: 'side-view', fixed: 'fixed',
  };
  if (cameraSignal && cameraMap[cameraSignal]) {
    dna.camera.view = cameraMap[cameraSignal]!;
    dna.camera.projection = cameraSignal === 'isometric' ? 'orthographic' :
      cameraSignal === 'top_down' || cameraSignal === 'side_view' ? 'orthographic' : 'perspective';
  }
  const cameraBehaviors = signals.camera.filter((item) => ['cinematic', 'camera_follow', 'camera_shake', 'camera_orbit', 'camera_zoom', 'camera_dolly'].includes(item.id)).map((item) => item.id);
  if (cameraBehaviors.length) dna.camera.behaviors = cameraBehaviors;
  if (signals.camera.some((item) => item.id === 'camera_follow')) dna.camera.follow = 'target';

  const dimensions = analysis.constraints.dimensions;
  const gameDimension = analysis.constraints.gameDimension;
  dna.runtime.dimension = gameDimension ?? 'unspecified';
  const platform = analysis.constraints.platforms;
  dna.runtime.platform = platform.some((item) => ['android', 'ios'].includes(item)) ? 'mobile' :
    platform.some((item) => ['windows', 'linux', 'macos', 'desktop'].includes(item)) ? 'desktop' :
    platform.includes('web') ? 'web' : platform.some((item) => ['console', 'playstation', 'xbox', 'switch'].includes(item)) ? 'console' : 'unspecified';
  if (analysis.constraints.targetFps) dna.runtime.performance = { targetFps: analysis.constraints.targetFps };
  if (analysis.constraints.offlineRequired !== null) {
    dna.runtime.capabilities.push({ id: 'offline', status: analysis.constraints.offlineRequired ? 'required' : 'unsupported' });
  }

  const mechanics = [
    ...signals.mechanics.map((item) => ({ id: item.id, type: item.id, parameters: { source: 'prompt-signal' as const } })),
    ...signals.objectives.map((item) => ({ id: `objective-${item.id}`, type: 'objective', parameters: { objective: item.id } })),
  ];
  dna.gameplay.mechanics = mechanics.slice(0, 48);
  dna.gameplay.coreLoop = signals.mechanics.map((item) => item.label).slice(0, 12);
  dna.gameplay.goals = signals.objectives.map((item) => item.label).slice(0, 12);

  const npcSignal = signals.ai.some((item) => ['npc', 'companion', 'dialogue_ai'].includes(item.id));
  if (npcSignal || signals.ai.length) {
    const actorSignals = signals.ai.filter((item) => ['npc', 'enemy_ai', 'companion', 'director'].includes(item.id));
    const approach = signals.ai.some((item) => item.id === 'behavior_tree') ? 'behavior-tree' as const :
      signals.ai.some((item) => item.id === 'goap') ? 'goap' as const : 'scripted' as const;
    dna.ai = actorSignals.slice(0, 16).map((item) => ({
      id: item.id,
      actor: item.id === 'enemy_ai' ? 'enemy' as const :
        item.id === 'companion' ? 'companion' as const :
        item.id === 'director' ? 'director' as const : 'npc' as const,
      approach,
      fallback: 'bounded-deterministic-local',
    }));
  }
  if (signals.physics.length || signals.character.length) {
    const physicsMode = signals.physics.some((item) => item.id === 'rigid_body') ? 'rigid-body' as const :
      signals.physics.some((item) => item.id === 'platform_physics' || item.id === 'vehicle') ? 'kinematic' as const :
      signals.physics.some((item) => item.id === 'fluid' || item.id === 'collision') ? 'custom' as const : 'arcade' as const;
    const modelDimension = signals.character.length ? (analysis.constraints.modelDimensions.length > 1 ? 'mixed' :
      analysis.constraints.modelDimensions[0]) : undefined;
    dna.characters = [{
      id: signals.character.length ? 'primary-character' : 'player',
      ...(signals.character.length ? { archetype: signals.character.map((item) => item.id).join('+') } : {}),
      ...(modelDimension ? { modelDimension } : {}),
      ...(signals.physics.length ? { physics: { mode: physicsMode, determinism: 'best-effort' } } : {}),
    }];
  }
  if (signals.audio.length) {
    dna.audioVisual.music = signals.audio.some((item) => item.id === 'music') ? { mood: [] } : undefined;
    dna.audioVisual.ambience = signals.audio.filter((item) => item.id === 'ambience').map((item) => item.label);
    dna.audioVisual.soundEffects = signals.audio.filter((item) => item.id === 'sfx').map((item) => item.label);
    dna.audioVisual.voice = signals.audio.some((item) => item.id === 'voice') ? { enabled: true } : undefined;
    dna.audioVisual.spatialAudio = signals.audio.some((item) => item.id === 'spatial') ? 'positional' : undefined;
  }
  if (signals.scenes.length) {
    dna.world.scenes = signals.scenes.slice(0, 32).map((item) => ({
      id: item.id,
      name: item.label,
      purpose: 'prompt-inferred-scene',
      environment: item.id,
      ...(analysis.constraints.sceneDimensions.length === 1 ? { dimension: analysis.constraints.sceneDimensions[0] } :
        analysis.constraints.sceneDimensions.length === 0 && gameDimension && gameDimension !== 'mixed' ? { dimension: gameDimension } : {}),
    }));
  }
  const hud = signals.hud.map((item, index) => ({ id: item.id, purpose: item.label, priority: index + 1, adaptive: true }));
  const surfaces = signals.ui.map((item) => ({ id: item.id, purpose: item.label }));
  const inputDevices = signals.io.flatMap((item) => {
    const device = item.id === 'keyboard' ? 'keyboard' : item.id === 'pointer' ? 'pointer' :
      item.id === 'touch' ? 'touch' : item.id === 'gamepad' ? 'gamepad' : item.id === 'voice' ? 'voice' : null;
    return device ? [{ action: item.id, devices: [device as 'keyboard' | 'pointer' | 'touch' | 'gamepad'] }] : [];
  });
  const outputDevices = signals.io.flatMap((item) => {
    const channel = item.id === 'haptics' ? 'haptics' : null;
    return channel ? [{ channel: channel as 'voice' | 'haptics', action: item.label }] : [];
  });
  if (hud.length || surfaces.length || inputDevices.length || outputDevices.length) {
    dna.interface = { hud, surfaces, input: inputDevices, output: outputDevices };
  }
  const observed = [
    ...signals.genre.map((item) => `genre:${item.id}`),
    ...signals.mechanics.map((item) => `mechanic:${item.id}`),
    ...signals.objectives.map((item) => `objective:${item.id}`),
    ...signals.scenes.map((item) => `scene:${item.id}`),
    ...signals.audio.map((item) => `audio:${item.id}`),
    ...signals.camera.map((item) => `camera:${item.id}`),
    ...signals.physics.map((item) => `physics:${item.id}`),
    ...signals.ai.map((item) => `ai:${item.id}`),
    ...signals.hud.map((item) => `hud:${item.id}`),
    ...signals.ui.map((item) => `ui:${item.id}`),
    ...signals.io.map((item) => `io:${item.id}`),
    ...(gameDimension ? [`game-dimension:${gameDimension}`] : []),
    ...analysis.constraints.sceneDimensions.map((item) => `scene-dimension:${item}`),
    ...analysis.constraints.modelDimensions.map((item) => `model-dimension:${item}`),
    ...(dimensions.length ? [`dimension-mentions:${dimensions.join('+')}`] : []),
  ];
  const unresolved = [
    ...analysis.ambiguities,
    ...analysis.conflicts,
    ...analysis.missingInformation,
  ];
  const validation = validateUniversalGameDNA(dna);
  return { dna, validation, coverage: { observed, unresolved, analyzer: 'heuristic' } };
}
