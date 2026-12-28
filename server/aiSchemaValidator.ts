import { collectPositivePromptMatches, hasPositivePromptMatch } from '../src/lib/promptSemantics.ts';

export interface ValidatedGeneratedGamePayload {
  title: string;
  dimension: '2D' | '3D';
  genre: string;
  summary: string;
  controls: string[];
  announcerLine: string;
  assetManifest: string[];
  htmlGame: string;
  godotMainScene: string;
  godotMainScript: string;
  godotAssetsScript: string;
  godotShader: string;
  engineeringPrompt: string;
}

export interface ValidatedRefinedGamePayload {
  title: string;
  summary: string;
  changeNotes: string;
  htmlGame: string;
  godotMainScene: string;
  godotMainScript: string;
}

export interface ValidatedAiAssistPayload {
  recommendedDimension: '2D' | '3D';
  prototypeHook: string;
  sceneNodes: string[];
  assetMetadata: string[];
  engineeringBrief: string;
}

/**
 * Strips markdown fences and extracts the outermost balanced JSON object when
 * an AI model wraps structured JSON in prose or code blocks.
 */
export function extractJsonObjectString(raw: string): string {
  if (typeof raw !== 'string') {
    throw new Error('AI_OUTPUT_INVALID_JSON');
  }
  let text = raw.trim();
  if (!text) {
    throw new Error('AI_OUTPUT_INVALID_JSON');
  }

  // Strip ```json ... ``` or ``` ... ``` fences if present
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    text = fenceMatch[1].trim();
  }

  if (text.startsWith('{') && text.endsWith('}')) {
    return text;
  }

  const start = text.indexOf('{');
  if (start === -1) {
    throw new Error('AI_OUTPUT_INVALID_JSON');
  }

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }

  throw new Error('AI_OUTPUT_INVALID_JSON');
}

export function parseStructuredJsonObject(raw: string): Record<string, unknown> {
  const extracted = extractJsonObjectString(raw);
  try {
    const parsed = JSON.parse(extracted) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('AI_OUTPUT_SCHEMA_INVALID');
    }
    return parsed as Record<string, unknown>;
  } catch (err) {
    if (err instanceof Error && err.message === 'AI_OUTPUT_SCHEMA_INVALID') {
      throw err;
    }
    throw new Error('AI_OUTPUT_INVALID_JSON');
  }
}

function readCleanString(
  obj: Record<string, unknown>,
  key: string,
  maxLength: number,
  fallback = '',
): string {
  const value = obj[key];
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLength);
}

function readCleanStringArray(
  obj: Record<string, unknown>,
  key: string,
  maxItems: number,
  itemMaxLength: number,
): string[] {
  const value = obj[key];
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  for (const entry of value) {
    if (typeof entry !== 'string') continue;
    const clean = entry.trim().slice(0, itemMaxLength);
    if (clean) result.push(clean);
    if (result.length >= maxItems) break;
  }
  return result;
}

const PRIMARY_GENRE_CONTRACTS = [
  { id: 'shooter', request: /\b(shooter\b(?![\s-]+(?:mechanics?|style|like|inspired|hud|theme))|shoot[ -]?em[ -]?up|bullet[ -]?hell|shmup|penembak(?: game)?|game menembak)\b/iu, output: /\b(shooter|shmup|bullet hell)\b/iu },
  { id: 'puzzle', request: /\b(puzzle game|match[ -]?3 game|tile[ -]?matching game|logic game|teka[ -]?teki)\b/iu, output: /\b(puzzle|match[ -]?3|logic)\b/iu },
  { id: 'runner', request: /\b(endless runner|runner game|game pelari)\b/iu, output: /\b(runner|endless run)\b/iu },
  { id: 'tower-defense', request: /\b(tower[ -]?defen[cs]e\b(?!\s+(?:hud|theme|inspired|mechanics?|style|assets?))|pertahanan menara)\b/iu, output: /\b(tower[ -]?defen[cs]e)\b/iu },
  { id: 'survival-arena', request: /\b(survival arena|arena survival|action arena)\b/iu, output: /\b(survival arena|arena survival|action arena)\b/iu },
  { id: 'action-rpg', request: /\b(action[ -]?rpg|rpg game|role[ -]?playing game)\b/iu, output: /\b(rpg|role[ -]?playing)\b/iu },
  { id: 'roguelike', request: /\b(roguelike game|roguelite game|roguelite)\b/iu, output: /\b(roguelike|roguelite)\b/iu },
  { id: 'metroidvania', request: /\b(metroidvania game|metroidvania)\b/iu, output: /\b(metroidvania|metroidvania platformer)\b/iu },
  { id: 'sandbox', request: /\b(sandbox game|creative sandbox)\b/iu, output: /\b(sandbox|creative)\b/iu },
  { id: 'mmo', request: /\b(mmo game|mmorpg|massively multiplayer online)\b/iu, output: /\b(mmo|mmorpg|massively multiplayer)\b/iu },
  { id: 'co-op', request: /\b(co[ -]?op game|cooperative game|multiplayer co[ -]?op)\b/iu, output: /\b(co[ -]?op|cooperative|multiplayer)\b/iu },
  { id: 'educational', request: /\b(educational game|learning game|game edukasi)\b/iu, output: /\b(educational|learning|edutainment)\b/iu },
  { id: 'platformer', request: /\b(platformer game|platform game)\b/iu, output: /\b(platformer|platform game)\b/iu },
  { id: 'racing', request: /\b(racing game|race game|kart racer)\b/iu, output: /\b(racing|racer)\b/iu },
  { id: 'sports', request: /\b(sports game|football game|soccer game|basketball game|tennis game)\b/iu, output: /\b(sports|football|soccer|basketball|tennis)\b/iu },
  { id: 'fighting', request: /\b(fighting game|arena fighter|beat[ -]?em[ -]?up)\b/iu, output: /\b(fighting|fighter|beat[ -]?em[ -]?up)\b/iu },
  { id: 'stealth', request: /\b(stealth game|stealth action game|infiltration game)\b/iu, output: /\b(stealth|infiltration)\b/iu },
  { id: 'horror', request: /\b(horror game|survival horror game|game horor)\b/iu, output: /\b(horror|horor)\b/iu },
  { id: 'adventure', request: /\b(adventure game|point[ -]?and[ -]?click adventure|game petualangan)\b/iu, output: /\b(adventure|petualangan)\b/iu },
  { id: 'strategy', request: /\b(strategy game|real[ -]?time strategy|rts game|turn[ -]?based strategy)\b/iu, output: /\b(strategy|strategi|rts|tactics)\b/iu },
  { id: 'city-builder', request: /\b(city[ -]?builder game|tycoon game|base[ -]?building game)\b/iu, output: /\b(city[ -]?builder|tycoon|management)\b/iu },
  { id: 'card-battler', request: /\b(card battler|deck[ -]?builder|collectible card game)\b/iu, output: /\b(card|deck[ -]?builder)\b/iu },
  { id: 'visual-novel', request: /\b(visual novel|interactive fiction)\b/iu, output: /\b(visual novel|interactive fiction|narrative)\b/iu },
  { id: 'rhythm', request: /\b(rhythm game|music game|game ritme)\b/iu, output: /\b(rhythm|music)\b/iu },
  { id: 'moba', request: /\b(moba game|multiplayer online battle arena)\b/iu, output: /\b(moba|multiplayer online battle arena)\b/iu },
  { id: 'battle-royale', request: /\b(battle royale game)\b/iu, output: /\b(battle royale)\b/iu },
  { id: 'party', request: /\b(party game|social deduction game)\b/iu, output: /\b(party|social deduction)\b/iu },
  { id: 'idle', request: /\b(idle game|incremental game|clicker game)\b/iu, output: /\b(idle|incremental|clicker)\b/iu },
  { id: 'simulation', request: /\b(simulation game|simulator game|game simulasi)\b/iu, output: /\b(simulation|simulator)\b/iu },
] as const;

const GAMEPLAY_RUNTIME_CONTRACTS: Record<string, { runtime: RegExp[]; controls: RegExp[]; minimumRuntimeSignals: number; minimumControlSignals: number }> = {
  puzzle: { runtime: [/grid|board/iu, /tile|match|swap/iu, /moves?|goal|solve/iu], controls: [/tap|select|swap|drag/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  runner: { runtime: [/obstacle/iu, /jump|slide/iu, /lane|runner|score/iu], controls: [/jump|slide|move|lane/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  'tower-defense': { runtime: [/tower/iu, /enemy|wave/iu, /path|place|upgrade/iu], controls: [/place|build|select|upgrade/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  'survival-arena': { runtime: [/wave|enemy/iu, /survive|health/iu, /experience|loot|level/iu], controls: [/move|attack|shoot|dash/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  'action-rpg': { runtime: [/quest|mission/iu, /inventory|equipment/iu, /health|combat|level/iu], controls: [/move|attack|interact|select/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  roguelike: { runtime: [/run|permadeath/iu, /procedural|random/iu, /upgrade|loot|relic/iu], controls: [/move|attack|select/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  metroidvania: { runtime: [/ability|unlock/iu, /backtrack|map/iu, /boss|enemy/iu], controls: [/move|jump|attack/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  sandbox: { runtime: [/build|craft/iu, /world|explor/iu, /resource|block/iu], controls: [/place|build|interact/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  mmo: { runtime: [/player|multiplayer/iu, /quest|guild/iu, /world|server/iu], controls: [/move|interact|chat/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  'co-op': { runtime: [/player|team/iu, /shared|co[ -]?op/iu, /revive|assist/iu], controls: [/move|interact|assist/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  educational: { runtime: [/lesson|question/iu, /answer|quiz/iu, /score|progress/iu], controls: [/answer|select|submit/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  platformer: { runtime: [/platform/iu, /jump|gravity/iu, /ground|collision/iu], controls: [/jump|move/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  racing: { runtime: [/track/iu, /lap|checkpoint/iu, /steer|accelerate|brake|vehicle/iu], controls: [/steer|accelerate|brake|drive/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  sports: { runtime: [/ball/iu, /goal|score/iu, /team|match|timer/iu], controls: [/kick|shoot|pass|move/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  fighting: { runtime: [/attack/iu, /block|defend/iu, /combo|opponent|health/iu], controls: [/attack|block|defend/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  stealth: { runtime: [/patrol/iu, /vision|detection/iu, /hide|alert|sneak/iu], controls: [/hide|sneak|move/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  horror: { runtime: [/fear|sanity/iu, /chase|enemy/iu, /flashlight|darkness|survive/iu], controls: [/move|hide|interact/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  adventure: { runtime: [/quest|objective/iu, /dialog|story/iu, /explor|inventory|interact/iu], controls: [/interact|move|select/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  strategy: { runtime: [/unit/iu, /resource/iu, /turn|command|territory|build/iu], controls: [/select|command|end turn|move/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  'city-builder': { runtime: [/building/iu, /resource/iu, /population|place|upgrade/iu], controls: [/build|place|select/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  'card-battler': { runtime: [/deck/iu, /card|hand/iu, /turn|energy/iu], controls: [/play|draw|select/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  'visual-novel': { runtime: [/dialog/iu, /choice|branch/iu, /story|scene/iu], controls: [/choose|continue|select/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  rhythm: { runtime: [/beat/iu, /timing|note/iu, /music|score/iu], controls: [/tap|press|hit/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  moba: { runtime: [/hero/iu, /lane|tower/iu, /team|ability/iu], controls: [/move|attack|ability/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  'battle-royale': { runtime: [/loot/iu, /zone|shrink/iu, /survive|players|last/iu], controls: [/move|shoot|loot/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  party: { runtime: [/round/iu, /vote|role/iu, /player|deduction/iu], controls: [/vote|choose|select/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  idle: { runtime: [/idle|increment/iu, /resource|currency/iu, /tick|upgrade/iu], controls: [/click|tap|upgrade/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
  simulation: { runtime: [/simulation|simulator/iu, /resource|vehicle|physics/iu, /world|environment/iu], controls: [/interact|select|move/iu], minimumRuntimeSignals: 2, minimumControlSignals: 1 },
};

function validateRequestedGameplayIntent(
  prompt: string,
  output: { genre: string; summary: string; controls: string[]; htmlGame: string },
): void {
  const explicitGenreMatches = PRIMARY_GENRE_CONTRACTS.flatMap((contract) =>
    collectPositivePromptMatches(prompt, contract.request, 1).map((match) => ({
      contract,
      index: match.index ?? Number.MAX_SAFE_INTEGER,
    })),
  ).sort((left, right) => left.index - right.index);
  const primaryGenreContract = explicitGenreMatches[0]?.contract;
  if (primaryGenreContract && !primaryGenreContract.output.test(output.genre)) {
    throw new Error('GENERATED_GAMEPLAY_GENRE_MISMATCH');
  }

  const gameplayContract = primaryGenreContract ? GAMEPLAY_RUNTIME_CONTRACTS[primaryGenreContract.id] : undefined;
  if (gameplayContract) {
    const runtimeText = `${output.summary} ${output.htmlGame}`;
    const runtimeSignals = gameplayContract.runtime.filter((pattern) => pattern.test(runtimeText)).length;
    const controlText = output.controls.join(' ').toLocaleLowerCase('id');
    const controlSignals = gameplayContract.controls.filter((pattern) => pattern.test(controlText)).length;
    if (runtimeSignals < gameplayContract.minimumRuntimeSignals) throw new Error('GENERATED_GAMEPLAY_MECHANICS_MISSING');
    if (controlSignals < gameplayContract.minimumControlSignals) throw new Error('GENERATED_GAMEPLAY_CONTROLS_MISSING');
  }

  const requestsShooter = primaryGenreContract?.id === 'shooter';
  if (!requestsShooter) return;

  const controlText = output.controls.join(' ').toLocaleLowerCase('id');
  const runtime = output.htmlGame.toLocaleLowerCase('id');
  const genre = output.genre.toLocaleLowerCase('id');
  if (!/\b(shooter|shmup|bullet hell)\b/iu.test(genre) && /\b(puzzle|endless runner|racing|tower defense)\b/iu.test(genre)) {
    throw new Error('GENERATED_GAMEPLAY_GENRE_MISMATCH');
  }
  if (!/\b(fire|shoot|shooting|tembak|menembak)\b/iu.test(controlText)) {
    throw new Error('GENERATED_SHOOTER_CONTROLS_MISSING');
  }
  if (!/(projectile|bullet|shots?\s*\.\s*push|firecooldown)/iu.test(runtime)) {
    throw new Error('GENERATED_SHOOTER_PROJECTILE_SYSTEM_MISSING');
  }

  const requestsBoss = hasPositivePromptMatch(prompt, /\b(boss|bosses|boss fight|multi[ -]?phase|bos)\b/iu);
  if (requestsBoss && (!/boss/iu.test(runtime) || !/phase/iu.test(runtime) || !/wave/iu.test(runtime))) {
    throw new Error('GENERATED_BOSS_SHOOTER_CONTRACT_MISSING');
  }
}

export function validateGeneratedGamePayload(
  raw: string,
  options: { includeGodot: boolean; defaultDimension?: '2D' | '3D'; prompt?: string },
): ValidatedGeneratedGamePayload {
  const parsed = parseStructuredJsonObject(raw);
  const htmlGame = typeof parsed.htmlGame === 'string' ? parsed.htmlGame.trim() : '';
  if (!htmlGame || (!/<html/i.test(htmlGame) && !/<!doctype/i.test(htmlGame) && !/<canvas/i.test(htmlGame))) {
    throw new Error('GENERATED_HTML_INVALID');
  }

  const rawDim = typeof parsed.dimension === 'string' ? parsed.dimension.trim().toUpperCase() : '';
  const dimension: '2D' | '3D' =
    rawDim === '3D' || (!rawDim && options.defaultDimension === '3D') ? '3D' : '2D';

  const title = readCleanString(parsed, 'title', 120, 'QEngine Game');
  const genre = readCleanString(parsed, 'genre', 60, dimension === '3D' ? '3D Arcade' : 'Arcade');
  const summary = readCleanString(parsed, 'summary', 1000, 'Playable HTML5 game generated by QEngine.');
  const controls = readCleanStringArray(parsed, 'controls', 8, 80);
  const announcerLine = readCleanString(parsed, 'announcerLine', 400, '');
  const assetManifest = readCleanStringArray(parsed, 'assetManifest', 12, 120);
  const engineeringPrompt = readCleanString(parsed, 'engineeringPrompt', 2000, 'Browser-first HTML5 build.');

  if (typeof options.prompt === 'string' && options.prompt.trim()) {
    validateRequestedGameplayIntent(options.prompt, { genre, summary, controls, htmlGame });
  }

  const godotMainScene = options.includeGodot ? readCleanString(parsed, 'godotMainScene', 80_000, '') : '';
  const godotMainScript = options.includeGodot ? readCleanString(parsed, 'godotMainScript', 120_000, '') : '';
  const godotAssetsScript = options.includeGodot ? readCleanString(parsed, 'godotAssetsScript', 80_000, '') : '';
  const godotShader = options.includeGodot ? readCleanString(parsed, 'godotShader', 40_000, '') : '';

  if (options.includeGodot && (!godotMainScene || !godotMainScript)) {
    throw new Error('GENERATED_GODOT_INVALID');
  }

  return {
    title,
    dimension,
    genre,
    summary,
    controls: controls.length ? controls : ['Keyboard / Mouse', 'Mobile Touch Controls'],
    announcerLine,
    assetManifest,
    htmlGame,
    godotMainScene,
    godotMainScript,
    godotAssetsScript,
    godotShader,
    engineeringPrompt,
  };
}


/**
 * Keep the original game brief as the refinement contract unless the user
 * explicitly asks to switch to a different genre. Merely mentioning another
 * genre as a theme or mechanic must not silently replace the original loop.
 */
export function resolveRefinementValidationPrompt(originalPrompt: string, instruction: string): string {
  const original = originalPrompt.trim();
  const requested = instruction.trim();
  if (!requested) return original;

  const explicitGenreSwitch = /\b(?:change|switch)\s+(?:(?:the|this|current)\s+)?(?:primary\s+)?(?:(?:game\s+)?genre|game(?:play)?(?:\s+type)?)\s+(?:to|into)\s+(?:(?:a|an)\s+)?(?:game\s+)?(?:top[ -]?down shooter|shooter|shmup|bullet[ -]?hell|penembak|menembak|puzzle|match[ -]?3|teka[ -]?teki|platformer|platform game|racing|balapan|balap|endless runner|runner|pelari|tower[ -]?defen[cs]e|pertahanan menara|survival arena|arena survival|action arena|horror|horor|adventure|petualangan|open world|simulator|strategy|strategi|action[ -]?rpg|rpg|roguelike|roguelite|metroidvania|sandbox|mmorpg|mmo|co[ -]?op|cooperative|educational)\b|\b(?:change|switch|convert|transform|turn)\s+(?:(?:this|the|current)\s+)?game\s+(?:into|to)\s+(?:(?:a|an)\s+)?(?:game\s+)?(?:top[ -]?down shooter|shooter|shmup|bullet[ -]?hell|penembak|menembak|puzzle|match[ -]?3|teka[ -]?teki|platformer|platform game|racing|balapan|balap|endless runner|runner|pelari|tower[ -]?defen[cs]e|pertahanan menara|survival arena|arena survival|action arena|horror|horor|adventure|petualangan|open world|simulator|strategy|strategi|action[ -]?rpg|rpg|roguelike|roguelite|metroidvania|sandbox|mmorpg|mmo|co[ -]?op|cooperative|educational)\b|\b(?:ubah|ganti)\s+(?:(?:genre|jenis(?:\s+permainan)?|game(?:play)?(?:\s+utama)?)\s+)(?:ke|menjadi|jadi)\s+(?:game\s+)?(?:top[ -]?down shooter|shooter|shmup|bullet[ -]?hell|penembak|menembak|puzzle|match[ -]?3|teka[ -]?teki|platformer|platform game|racing|balapan|balap|endless runner|runner|pelari|tower[ -]?defen[cs]e|pertahanan menara|survival arena|arena survival|action arena|horror|horor|adventure|petualangan|open world|simulator|strategy|strategi|action[ -]?rpg|rpg|roguelike|roguelite|metroidvania|sandbox|mmorpg|mmo|co[ -]?op|cooperative|educational)\b|\b(?:ubah|ganti|jadikan|konversi)\s+(?:(?:game|permainan)(?:\s+ini)?|genre(?:\s+game)?)\s+(?:ke|menjadi|jadi)\s+(?:game\s+)?(?:top[ -]?down shooter|shooter|shmup|bullet[ -]?hell|penembak|menembak|puzzle|match[ -]?3|teka[ -]?teki|platformer|platform game|racing|balapan|balap|endless runner|runner|pelari|tower[ -]?defen[cs]e|pertahanan menara|survival arena|arena survival|action arena|horror|horor|adventure|petualangan|open world|simulator|strategy|strategi|action[ -]?rpg|rpg|roguelike|roguelite|metroidvania|sandbox|mmorpg|mmo|co[ -]?op|cooperative|educational)\b/iu.test(requested);

  return explicitGenreSwitch ? requested : original || requested;
}

export function validateRefinedGamePayload(
  raw: string,
  options: {
    includeGodot: boolean;
    fallbackTitle?: string;
    fallbackSummary?: string;
    prompt?: string;
    genre?: string;
    controls?: string[];
  },
): ValidatedRefinedGamePayload {
  const parsed = parseStructuredJsonObject(raw);
  const htmlGame = typeof parsed.htmlGame === 'string' ? parsed.htmlGame.trim() : '';
  if (!htmlGame) {
    throw new Error('GENERATED_HTML_INVALID');
  }

  const title = readCleanString(parsed, 'title', 120, options.fallbackTitle || 'QEngine Game');
  const summary = readCleanString(parsed, 'summary', 1000, options.fallbackSummary || '');
  if (typeof options.prompt === 'string' && options.prompt.trim()) {
    validateRequestedGameplayIntent(options.prompt, {
      genre: typeof options.genre === 'string' ? options.genre : '',
      summary,
      controls: Array.isArray(options.controls) ? options.controls : [],
      htmlGame,
    });
  }

  return {
    title,
    summary,
    changeNotes: readCleanString(parsed, 'changeNotes', 400, 'Game updated.'),
    htmlGame,
    godotMainScene: options.includeGodot ? readCleanString(parsed, 'godotMainScene', 80_000, '') : '',
    godotMainScript: options.includeGodot ? readCleanString(parsed, 'godotMainScript', 120_000, '') : '',
  };
}

export function validateAiAssistPayload(
  raw: string,
  defaultDimension: '2D' | '3D' = '2D',
): ValidatedAiAssistPayload {
  const parsed = parseStructuredJsonObject(raw);
  const rawDim = typeof parsed.recommendedDimension === 'string'
    ? parsed.recommendedDimension.trim().toUpperCase()
    : '';
  const recommendedDimension: '2D' | '3D' =
    rawDim === '3D' || rawDim === '2D' ? (rawDim as '2D' | '3D') : defaultDimension;

  const prototypeHook = readCleanString(parsed, 'prototypeHook', 500, '');
  const sceneNodes = readCleanStringArray(parsed, 'sceneNodes', 12, 120);
  const assetMetadata = readCleanStringArray(parsed, 'assetMetadata', 12, 160);
  const engineeringBrief = readCleanString(parsed, 'engineeringBrief', 2000, '');

  if (!prototypeHook || !sceneNodes.length || !engineeringBrief) {
    throw new Error('AI_OUTPUT_SCHEMA_INVALID');
  }

  return {
    recommendedDimension,
    prototypeHook,
    sceneNodes,
    assetMetadata,
    engineeringBrief,
  };
}
