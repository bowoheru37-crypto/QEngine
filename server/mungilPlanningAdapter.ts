import { createHash } from 'node:crypto';

export const QENGINE_PLANNING_SCHEMA = 'qengine.mungil-adapter/v1' as const;
export const MAX_PLANNING_PROMPT_CHARS = 12_000;
const MAX_HINT_CHARS = 2_400;

export type PlanningDimension = '2D' | '2.5D' | '3D' | 'unspecified';

export interface BrowserPlanningResult {
  schemaVersion: typeof QENGINE_PLANNING_SCHEMA;
  enabled: true;
  promptChecksum: string;
  promptLength: number;
  dimension: PlanningDimension;
  eligible: boolean;
  eligibilityReason: 'supported-dimension' | 'dimension-unspecified' | 'unsupported-2d5d' | 'unsupported-3d' | 'ambiguous-dimension';
  genres: string[];
  mechanics: string[];
  constraints: string[];
  ambiguities: string[];
  guidance: string;
}

const GENRES: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['platformer', ['platformer', 'platform']],
  ['action-rpg', ['action rpg', 'action-rpg', 'rpg']],
  ['shooter', ['shooter', 'shooting']],
  ['strategy', ['strategy', 'strategi']],
  ['simulation', ['simulation', 'simulasi']],
  ['puzzle', ['puzzle', 'teka-teki']],
  ['horror', ['horror', 'horor']],
  ['racing', ['racing', 'balapan']],
  ['rhythm', ['rhythm', 'ritme']],
  ['tower-defense', ['tower defense', 'tower defence']],
  ['adventure', ['adventure', 'petualangan']],
];

const MECHANICS: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['movement', ['movement', 'gerakan', 'move', 'bergerak', 'dash', 'jump', 'lompat']],
  ['combat', ['combat', 'pertarungan', 'attack', 'serang', 'dodge', 'parry']],
  ['exploration', ['exploration', 'eksplorasi', 'explore', 'menjelajah']],
  ['inventory', ['inventory', 'inventori', 'item', 'crafting']],
  ['dialogue', ['dialogue', 'dialog', 'percakapan']],
  ['progression', ['progression', 'upgrade', 'level up', 'skill tree']],
  ['multiplayer', ['multiplayer', 'co-op', 'coop', 'pemain bersama']],
  ['stealth', ['stealth', 'menyelinap', 'sneak']],
];

function containsTerm(text: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}([^\\p{L}\\p{N}]|$)`, 'iu').test(text);
}

function matches(text: string, entries: ReadonlyArray<readonly [string, readonly string[]]>): string[] {
  return entries.filter(([, terms]) => terms.some((term) => containsTerm(text, term))).map(([id]) => id);
}

export function createBrowserPlanningResult(rawPrompt: string): BrowserPlanningResult {
  if (typeof rawPrompt !== 'string') throw new TypeError('PROMPT_MUST_BE_STRING');
  if (rawPrompt.length < 3 || rawPrompt.length > MAX_PLANNING_PROMPT_CHARS) {
    throw new RangeError('PROMPT_OUT_OF_BOUNDS');
  }

  const normalized = rawPrompt.normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (normalized.length < 3) {
    throw new RangeError('PROMPT_OUT_OF_BOUNDS');
  }
  const genres = matches(normalized, GENRES);
  const mechanics = matches(normalized, MECHANICS);
  const dimensions = (['2D', '2.5D', '3D'] as const).filter((dimension) =>
    new RegExp(`(^|[^\\p{L}\\p{N}])${dimension.replace('.', '\\.')}([^\\p{L}\\p{N}]|$)`, 'iu').test(normalized)
  );
  const dimension: PlanningDimension = dimensions.length === 1 ? dimensions[0] : 'unspecified';
  const eligible = dimensions.length === 1 && dimensions[0] === '2D';
  const eligibilityReason: BrowserPlanningResult['eligibilityReason'] =
    dimensions.length > 1
      ? 'ambiguous-dimension'
      : dimensions[0] === '3D'
        ? 'unsupported-3d'
        : dimensions[0] === '2.5D'
          ? 'unsupported-2d5d'
          : dimensions.length === 0
          ? 'dimension-unspecified'
          : 'supported-dimension';
  const constraints: string[] = [];
  const ambiguities: string[] = [];

  if (/\b(offline|tanpa internet|tanpa koneksi)\b/i.test(normalized)) constraints.push('offline');
  if (/\b(online only|wajib online|always online)\b/i.test(normalized)) constraints.push('online-only');
  if (constraints.includes('offline') && constraints.includes('online-only')) {
    ambiguities.push('offline and online-only requirements conflict; preserve the original request and do not guess.');
  }
  if (dimensions.length > 1) {
    ambiguities.push(`multiple dimensions were mentioned (${dimensions.join(', ')}); keep the requested target unchanged.`);
  }
  if (genres.length === 0) ambiguities.push('genre is not explicit; do not invent one.');
  if (mechanics.length === 0) ambiguities.push('core mechanic is not explicit; do not invent one.');

  const guidance = eligible
    ? [
        'QENGINE INTERNAL PLANNING HINTS (advisory only; user prompt remains authoritative):',
        `- Detected genre signals: ${genres.join(', ') || 'none'}.`,
        `- Detected gameplay mechanics: ${mechanics.join(', ') || 'none'}.`,
        `- Explicit dimension signals: ${dimensions.join(', ') || 'none'}.`,
        `- Constraints: ${constraints.join(', ') || 'none detected'}.`,
        ...ambiguities.map((item) => `- Ambiguity: ${item}`),
        '- Do not change the selected target platform, infer missing requirements, or add unsupported capabilities.',
        '- This is planning metadata only: it does not represent executed tasks, generated assets, validated files, or a playable artifact.',
        '- QEngine remains responsible for generation, output validation, preview, refinement, and export.',
      ].join('\n').slice(0, MAX_HINT_CHARS)
    : '';

  return {
    schemaVersion: QENGINE_PLANNING_SCHEMA,
    enabled: true,
    promptChecksum: createHash('sha256').update(rawPrompt, 'utf8').digest('hex'),
    promptLength: rawPrompt.length,
    dimension,
    eligible,
    eligibilityReason,
    genres,
    mechanics,
    constraints,
    ambiguities,
    guidance,
  };
}


/**
 * Returns optional advisory text for the existing QEngine browser generation path.
 * Unsupported dimensions, disabled configuration, Godot requests and malformed input
 * must never block or alter the canonical QEngine generation workflow.
 */
export function getOptionalBrowserPlanningGuidance(
  rawPrompt: string,
  options: { enabled: boolean; includeGodot: boolean }
): string | null {
  if (!options.enabled || options.includeGodot) return null;
  try {
    const result = createBrowserPlanningResult(rawPrompt);
    return result.eligible && result.guidance ? result.guidance : null;
  } catch {
    return null;
  }
}
