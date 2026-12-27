import { hasPositivePromptMatch } from '../src/lib/promptSemantics.ts';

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

function validateRequestedGameplayIntent(
  prompt: string,
  output: { genre: string; summary: string; controls: string[]; htmlGame: string },
): void {
  const requestsShooter = hasPositivePromptMatch(
    prompt,
    /\b(shooter|shoot[ -]?em[ -]?up|bullet[ -]?hell|shmup|tembak|menembak)\b/iu,
  );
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

  const explicitGenreSwitch = /\b(?:change|switch)\s+(?:(?:the|this|current)\s+)?(?:primary\s+)?(?:(?:game\s+)?genre|game(?:play)?(?:\s+type)?)\s+(?:to|into)\s+(?:(?:a|an)\s+)?(?:game\s+)?(?:top[ -]?down shooter|shooter|shmup|bullet[ -]?hell|penembak|menembak|puzzle|match[ -]?3|teka[ -]?teki|platformer|platform game|racing|balapan|balap|endless runner|runner|pelari|tower[ -]?defen[cs]e|pertahanan menara|survival arena|arena survival|action arena|horror|horor|adventure|petualangan|open world|simulator|strategy|strategi)\b|\b(?:change|switch|convert|transform|turn)\s+(?:(?:this|the|current)\s+)?game\s+(?:into|to)\s+(?:(?:a|an)\s+)?(?:game\s+)?(?:top[ -]?down shooter|shooter|shmup|bullet[ -]?hell|penembak|menembak|puzzle|match[ -]?3|teka[ -]?teki|platformer|platform game|racing|balapan|balap|endless runner|runner|pelari|tower[ -]?defen[cs]e|pertahanan menara|survival arena|arena survival|action arena|horror|horor|adventure|petualangan|open world|simulator|strategy|strategi)\b|\b(?:ubah|ganti)\s+(?:(?:genre|jenis(?:\s+permainan)?|game(?:play)?(?:\s+utama)?)\s+)(?:ke|menjadi|jadi)\s+(?:game\s+)?(?:top[ -]?down shooter|shooter|shmup|bullet[ -]?hell|penembak|menembak|puzzle|match[ -]?3|teka[ -]?teki|platformer|platform game|racing|balapan|balap|endless runner|runner|pelari|tower[ -]?defen[cs]e|pertahanan menara|survival arena|arena survival|action arena|horror|horor|adventure|petualangan|open world|simulator|strategy|strategi)\b|\b(?:ubah|ganti|jadikan|konversi)\s+(?:(?:game|permainan)(?:\s+ini)?|genre(?:\s+game)?)\s+(?:ke|menjadi|jadi)\s+(?:game\s+)?(?:top[ -]?down shooter|shooter|shmup|bullet[ -]?hell|penembak|menembak|puzzle|match[ -]?3|teka[ -]?teki|platformer|platform game|racing|balapan|balap|endless runner|runner|pelari|tower[ -]?defen[cs]e|pertahanan menara|survival arena|arena survival|action arena|horror|horor|adventure|petualangan|open world|simulator|strategy|strategi)\b/iu.test(requested);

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
