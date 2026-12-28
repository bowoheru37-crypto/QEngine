/**
 * Bounded, browser-local knowledge memory for Prompt Studio.
 *
 * Stores only knowledge explicitly taught by the user. It does not store raw
 * prompts, generated source, credentials, or treat generation success as
 * positive preference feedback.
 */

export type AiLearningNoteKind =
  | 'preference'
  | 'workflow'
  | 'art-technique'
  | 'fact'
  | 'decision'
  | 'pattern'
  | 'pitfall'
  | 'reference'
  | 'skill-note';

export interface AiLearningNote {
  id: string;
  kind: AiLearningNoteKind;
  title: string;
  content: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export interface AiLearningMemory {
  schemaVersion: 1;
  notes: AiLearningNote[];
  lastUpdated: number;
}

export interface AiMemoryStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface AddAiLearningNoteResult {
  memory: AiLearningMemory;
  note: AiLearningNote | null;
  added: boolean;
}

const STORAGE_PREFIX = 'qengine-ai-learning-v1:';
export const AI_LEARNING_MEMORY_MAX_NOTES = 64;
export const AI_LEARNING_NOTE_MAX_CHARS = 480;
export const AI_LEARNING_CONTEXT_MAX_CHARS = 2000;
const MAX_TAGS = 8;
const MAX_STORED_CHARS = 48_000;

/**
 * Compact built-in production skills adapted from the user's MungilEngine
 * knowledge pack. These are immutable reference records, never user memory.
 * They are retrieved only when prompt terms are relevant and are not persisted.
 */
const BUILT_IN_AI_SKILL_NOTES: readonly AiLearningNote[] = [
  {
    id: 'skill-prompt-asset-contract', kind: 'skill-note', title: 'Prompt-to-asset compilation contract',
    content: 'Keep the source brief immutable. Separate hard constraints, positive art direction, inferred hints and negative constraints. Compile one bounded task per modality with subject/action, identity anchors, camera, composition, style, materials, lighting, target platform, format and acceptance checks. Vary only unlocked creative dimensions. A prompt or variation ID is not an artifact; validate returned bytes and provenance.',
    tags: ['prompt', 'compiler', 'constraints', 'multimodal', 'provenance', 'variation'], createdAt: 0, updatedAt: 0,
  },
  {
    id: 'skill-image-artifact-qa', kind: 'skill-note', title: 'Image and game-texture artifact QA',
    content: 'Validate decoded bytes, MIME, dimensions, pixels, alpha, size and checksum. For sprite sheets, check uniform cells, safe-area occupancy, pivot/feet baseline, scale, padding and no dividers or edge clipping; separate action families and assemble atlases only after QC. Test tile seams with a true 2×2 composite and directional transitions; rotate only when lighting/gravity are non-directional. Keep concept art, gameplay sprites, HUD, textures, masks and PBR maps distinct.',
    tags: ['image', 'texture', 'atlas', 'alpha', 'sprite', 'validation', 'seam', 'safe-area', 'pivot', 'foot', '2x2'], createdAt: 0, updatedAt: 0,
  },
  {
    id: 'skill-character-eight-direction', kind: 'skill-note', title: 'Eight-direction character and camera continuity',
    content: 'Render eight actual subject-facing views at 0, 45, 90, 135, 180, 225, 270 and 315 degrees from one identity-locked rig. Track asymmetric markers in viewer-relative side maps; keep held items in the same anatomical hand and verify grip/contact in every view. Separate subject yaw from camera orbit; expose projection, elevation, focal length and framing. Validate face, gear, scale, foot anchors, registration, clipping, silhouette and animation continuity.',
    tags: ['character', 'turnaround', 'eight-direction', 'camera', 'perspective', 'rig', 'identity', 'animation', 'grip', 'asymmetry', 'held-item', 'hand'], createdAt: 0, updatedAt: 0,
  },
  {
    id: 'skill-procedural-scene', kind: 'skill-note', title: 'Procedural scene and level construction',
    content: 'Derive scene layout from gameplay navigation, sightlines, traversal, collision and landmark readability. Use seeded noise or constraint-based placement for terrain, rooms and props; preserve explicit level rules and bounded generation budgets. Separate parallax depth layers from gameplay collision geometry. Validate connectivity, spawn safety, tile seams, bounds and deterministic replay.',
    tags: ['scene', 'environment', 'terrain', 'parallax', 'isometric', 'procedural', 'navigation', 'collision'], createdAt: 0, updatedAt: 0,
  },
  {
    id: 'skill-audio-production', kind: 'skill-note', title: 'Game music, ambience and SFX production',
    content: 'Plan music, ambience, voice and sound effects as separate tasks. Specify tempo, meter, tonal center, timbre, intensity, duration, loop behavior, sample rate and channels. Synthesize real PCM and encode a real audio artifact. Validate container structure, codec, duration, peak/clipping, silence, channel layout and loop seam; a theme label or prompt is not audio output.',
    tags: ['audio', 'music', 'ambience', 'voice', 'sfx', 'wav', 'loop'], createdAt: 0, updatedAt: 0,
  },
  {
    id: 'skill-video-production', kind: 'skill-note', title: 'Video and animation artifact validation',
    content: 'Specify subject identity, action, camera path, framing, duration, aspect ratio, resolution, frame rate and transitions. Preserve identity, materials, lighting and temporal continuity. Decode the actual output and validate codec, dimensions, timestamps, frame count, duration, dropped/corrupt frames, flicker, identity drift, audio sync and loop seams. A storyboard or task ID is not a finished video.',
    tags: ['video', 'animation', 'frame', 'codec', 'temporal', 'continuity', 'sync'], createdAt: 0, updatedAt: 0,
  },
  {
    id: 'skill-source-code-generation', kind: 'skill-note', title: 'Safe source-code asset generation',
    content: 'Start from canonical typed contracts and the declared target runtime. Bound module size, inputs, outputs and dependencies; preserve existing owners instead of creating parallel systems. Treat generated code as untrusted: parse, type-check, reject undeclared imports and privileged operations, compile only in an isolated bounded environment, then run deterministic tests and inspect artifacts.',
    tags: ['source', 'code', 'typescript', 'rust', 'wasm', 'compiler', 'sandbox', 'tests'], createdAt: 0, updatedAt: 0,
  },
  {
    id: 'skill-responsive-hud-web', kind: 'skill-note', title: 'Responsive HUD and web-game layout',
    content: 'Define hierarchy, safe areas, touch targets, contrast, focus/disabled/loading/error states and localization before layout. Prefer responsive constraints and flexible flow over fixed overlapping coordinates. Validate portrait and landscape, narrow and wide screens, keyboard and touch input, text scaling, clipping, occlusion and scroll reachability.',
    tags: ['hud', 'web', 'ui', 'responsive', 'accessibility', 'touch', 'layout'], createdAt: 0, updatedAt: 0,
  },
  {
    id: 'skill-evidence-based-repair', kind: 'skill-note', title: 'Evidence-based local AI self-repair',
    content: 'Diagnose from reproducible failures, source provenance, logs and test evidence. Propose the smallest repair against the canonical owner; never mutate source, user memory, credentials or model weights autonomously. Validate in isolation, run regression and security checks, preserve rollback history, and require explicit approval before applying learned design patterns or promoting code.',
    tags: ['repair', 'diagnostics', 'validation', 'evidence', 'approval', 'rollback', 'tests'], createdAt: 0, updatedAt: 0,
  },
  {
    id: 'skill-local-model-routing', kind: 'skill-note', title: 'Offline-first local model routing',
    content: 'Route by task capability, model availability, device memory and runtime support. Strict offline mode must fail closed: no hosted fallback, remote model download, API key or metered request. Keep model weights user-owned and license-reviewed, run inference off the frame/UI thread, enforce memory/output limits and preserve a deterministic procedural fallback.',
    tags: ['local', 'model', 'runtime', 'offline', 'device', 'memory', 'provider', 'privacy'], createdAt: 0, updatedAt: 0,
  },
  {
    id: 'skill-visual-lexicon-v2', kind: 'skill-note', title: 'Canonical Visual Lexicon v2 integration',
    content: 'Use QEngine Visual Lexicon v2 in src/lib/visualLexicon.ts; never duplicate its terms. Match whole tokens and honor negation before preset/role defaults. Profiles: low-entry-android→potato, mid-mobile→balanced, desktop-ultra→cinematic; Low-RAM may lower tier. Separate promptable/runtime-only terms and fake/baked/real/prompt-only modes. Use role-aware terms; sprite-sheet format alone does not imply a humanoid. Verify runtime/model support before claiming effects.',
    tags: ['visual-lexicon', 'role', 'promptable', 'runtime', 'tier', 'negation', 'pbr', 'asset'], createdAt: 0, updatedAt: 0,
  },
];
const NOTE_KINDS = new Set<AiLearningNoteKind>([
  'preference', 'workflow', 'art-technique', 'fact', 'decision', 'pattern', 'pitfall', 'reference', 'skill-note',
]);

function browserStorage(): AiMemoryStorage | undefined {
  try {
    if (typeof window === 'undefined') return undefined;
    return window.localStorage;
  } catch {
    return undefined;
  }
}

function cleanText(value: unknown, maxChars: number): string {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFC')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim()
    .slice(0, maxChars);
}

const MEMORY_STOP_WORDS = new Set([
  'a', 'an', 'the', 'to', 'for', 'and', 'or', 'with', 'from', 'of', 'in', 'on',
  'use', 'using', 'create', 'build', 'make', 'generate', 'please', 'this', 'that',
  'game', 'games', 'asset', 'assets', 'scene', 'scenes', 'mobile', 'browser',
  'character', 'characters', 'portrait', 'image', 'visual', 'qengine',
  'dan', 'yang', 'untuk', 'dengan', 'dari', 'atau', 'buat', 'buatkan', 'gambar',
]);

function tokens(value: string, limit = 48): string[] {
  return [...new Set(
    (value.toLocaleLowerCase('id').match(/[\p{L}\p{N}]{2,}/gu) ?? [])
      .filter((token) => !MEMORY_STOP_WORDS.has(token))
  )].slice(0, limit);
}

const RETRIEVAL_TOKEN_ALIASES: Readonly<Record<string, string>> = {
  arah: 'direction',
  delapan: 'eight',
  kamera: 'camera',
  perspektif: 'perspective',
  tangan: 'hand',
  kiri: 'left',
  kanan: 'right',
  konsisten: 'consistent',
  siluet: 'silhouette',
  pencahayaan: 'lighting',
  tekstur: 'texture',
  ubin: 'tile',
  lembar: 'sheet',
  jahitan: 'seam',
  bayangan: 'shadow',
  musik: 'music',
  suara: 'sound',
  animasi: 'animation',
  lingkungan: 'environment',
};

function retrievalTokenSequence(value: string, limit = 128): string[] {
  return (value.toLocaleLowerCase('id').match(/[\p{L}\p{N}]{2,}/gu) ?? [])
    .map((token) => RETRIEVAL_TOKEN_ALIASES[token] ?? token)
    .filter((token) => !MEMORY_STOP_WORDS.has(token))
    .slice(0, limit);
}

function frequencyVector(values: readonly string[]): Map<string, number> {
  const vector = new Map<string, number>();
  for (let index = 0; index < values.length; index += 1) {
    const token = values[index]!;
    vector.set(token, (vector.get(token) ?? 0) + 1);
    if (index + 1 < values.length) {
      const bigram = token + '_' + values[index + 1]!;
      vector.set(bigram, (vector.get(bigram) ?? 0) + 0.6);
    }
    if (token.length >= 4) {
      const prefix = 'p:' + token.slice(0, 4);
      vector.set(prefix, (vector.get(prefix) ?? 0) + 0.2);
    }
  }
  return vector;
}

function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0;
  let magnitudeA = 0;
  let magnitudeB = 0;
  for (const [key, value] of a) {
    magnitudeA += value * value;
    dot += value * (b.get(key) ?? 0);
  }
  for (const value of b.values()) magnitudeB += value * value;
  if (!magnitudeA || !magnitudeB) return 0;
  return dot / (Math.sqrt(magnitudeA) * Math.sqrt(magnitudeB));
}

function normalizeScope(scope: string): string {
  const value = typeof scope === 'string' ? scope.trim() : '';
  const safe = value.replace(/[^A-Za-z0-9._:-]/g, '_').slice(0, 96);
  return safe || 'guest';
}

export function getAiLearningMemoryStorageKey(scope: string): string {
  return STORAGE_PREFIX + normalizeScope(scope);
}

export function createEmptyAiLearningMemory(now = Date.now()): AiLearningMemory {
  return { schemaVersion: 1, notes: [], lastUpdated: now };
}

function normalizeNote(value: unknown): AiLearningNote | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const item = value as Partial<AiLearningNote>;
  const id = cleanText(item.id, 80);
  const title = cleanText(item.title, 80);
  const content = cleanText(item.content, AI_LEARNING_NOTE_MAX_CHARS);
  const kind = item.kind;
  const createdAt = Number(item.createdAt);
  const updatedAt = Number(item.updatedAt);
  if (
    !/^[A-Za-z0-9_-]{1,80}$/.test(id) ||
    !title ||
    !content ||
    !kind ||
    !NOTE_KINDS.has(kind) ||
    !Number.isFinite(createdAt) ||
    !Number.isFinite(updatedAt) ||
    createdAt < 0 ||
    updatedAt < createdAt
  ) return null;
  const tags = Array.isArray(item.tags)
    ? [...new Set(item.tags.map((tag) => cleanText(tag, 24).toLocaleLowerCase('id')).filter(Boolean))].slice(0, MAX_TAGS)
    : tokens(title + ' ' + content, MAX_TAGS);
  return { id, kind, title, content, tags, createdAt, updatedAt };
}

function normalizeMemory(value: unknown): AiLearningMemory {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return createEmptyAiLearningMemory();
  const item = value as Partial<AiLearningMemory>;
  if (item.schemaVersion !== 1 || !Array.isArray(item.notes)) return createEmptyAiLearningMemory();
  const seen = new Set<string>();
  const notes = item.notes
    .slice(-AI_LEARNING_MEMORY_MAX_NOTES)
    .map(normalizeNote)
    .filter((note): note is AiLearningNote => {
      if (!note || seen.has(note.id)) return false;
      seen.add(note.id);
      return true;
    });
  const lastUpdated = Number(item.lastUpdated);
  return {
    schemaVersion: 1,
    notes,
    lastUpdated: Number.isFinite(lastUpdated) && lastUpdated >= 0 ? lastUpdated : Date.now(),
  };
}

export function loadAiLearningMemory(
  scope: string,
  storage: AiMemoryStorage | undefined = browserStorage()
): AiLearningMemory {
  if (!storage) return createEmptyAiLearningMemory();
  try {
    const raw = storage.getItem(getAiLearningMemoryStorageKey(scope));
    if (!raw || raw.length > MAX_STORED_CHARS) return createEmptyAiLearningMemory();
    return normalizeMemory(JSON.parse(raw) as unknown);
  } catch {
    return createEmptyAiLearningMemory();
  }
}

export function saveAiLearningMemory(
  scope: string,
  memory: AiLearningMemory,
  storage: AiMemoryStorage | undefined = browserStorage()
): boolean {
  if (!storage) return false;
  try {
    const safe = normalizeMemory(memory);
    const serialized = JSON.stringify(safe);
    if (serialized.length > MAX_STORED_CHARS) return false;
    storage.setItem(getAiLearningMemoryStorageKey(scope), serialized);
    return true;
  } catch {
    return false;
  }
}

export function addAiLearningNote(
  memory: AiLearningMemory,
  input: { kind: AiLearningNoteKind; content: string },
  now = Date.now()
): AddAiLearningNoteResult {
  const content = cleanText(input?.content, AI_LEARNING_NOTE_MAX_CHARS);
  if (!content || !NOTE_KINDS.has(input.kind) || !Number.isFinite(now) || now < 0) {
    return { memory, note: null, added: false };
  }
  const duplicate = memory.notes.find((note) =>
    note.kind === input.kind && note.content.toLocaleLowerCase('id') === content.toLocaleLowerCase('id')
  );
  if (duplicate) return { memory, note: duplicate, added: false };

  const firstLine = content.split(/[.!?\n]/, 1)[0] || content;
  const title = cleanText(firstLine, 80) || 'Catatan lokal';
  const note: AiLearningNote = {
    id: `learn-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    kind: input.kind,
    title,
    content,
    tags: tokens(title + ' ' + content, MAX_TAGS),
    createdAt: now,
    updatedAt: now,
  };
  const notes = [...memory.notes, note].slice(-AI_LEARNING_MEMORY_MAX_NOTES);
  return {
    memory: { schemaVersion: 1, notes, lastUpdated: now },
    note,
    added: true,
  };
}

export function removeAiLearningNote(
  memory: AiLearningMemory,
  id: string,
  now = Date.now()
): AiLearningMemory {
  const notes = memory.notes.filter((note) => note.id !== id);
  return notes.length === memory.notes.length
    ? memory
    : { schemaVersion: 1, notes, lastUpdated: now };
}

/**
 * Returns bounded, prompt-relevant context from built-in skills and user-taught notes.
 * Generation exposure is never treated as a positive rating or learned preference.
 */
export interface AiLearningRetrievalMatch {
  note: AiLearningNote;
  score: number;
  reason: 'global-preference' | 'prompt-match';
}

/**
 * Hybrid lexical retrieval adapted from the supplied GenQ semanticSearch:
 * weighted token/bigram/prefix cosine similarity, with a bounded global
 * preference channel. This is deterministic local retrieval, not embeddings.
 */
export function rankAiLearningNotes(
  memory: AiLearningMemory,
  prompt: string
): AiLearningRetrievalMatch[] {
  const queryTerms = retrievalTokenSequence(cleanText(prompt, 12_000), 96);
  const queryTokens = [...new Set(queryTerms)];
  if (!queryTokens.length) {
    return memory.notes
      .filter((note) => note.kind === 'preference')
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 2)
      .map((note) => ({ note, score: 0.25, reason: 'global-preference' }));
  }

  const queryVector = frequencyVector(queryTokens);
  const knowledgeNotes = [...BUILT_IN_AI_SKILL_NOTES, ...memory.notes];
  const documents = knowledgeNotes.map((note) => {
    const terms = retrievalTokenSequence(
      note.tags.join(' ') + ' ' + note.title + ' ' + note.content,
      192,
    );
    const frequencies = new Map<string, number>();
    for (const term of terms) frequencies.set(term, (frequencies.get(term) ?? 0) + 1);
    return { note, terms, frequencies, uniqueTerms: new Set(terms) };
  });
  const documentFrequency = new Map<string, number>();
  let totalDocumentTerms = 0;
  for (const document of documents) {
    totalDocumentTerms += document.terms.length;
    for (const term of document.uniqueTerms) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }

  const documentCount = Math.max(1, documents.length);
  const averageDocumentLength = Math.max(1, totalDocumentTerms / documentCount);
  const preferences: AiLearningRetrievalMatch[] = [];
  const relevant: AiLearningRetrievalMatch[] = [];
  const k1 = 1.2;
  const b = 0.75;

  for (const document of documents) {
    let bm25 = 0;
    for (const term of queryTokens) {
      const termFrequency = document.frequencies.get(term) ?? 0;
      if (!termFrequency) continue;
      const frequency = documentFrequency.get(term) ?? 0;
      const inverseDocumentFrequency = Math.log(
        1 + (documentCount - frequency + 0.5) / (frequency + 0.5),
      );
      const lengthNormalization = k1 * (
        1 - b + b * document.terms.length / averageDocumentLength
      );
      bm25 += inverseDocumentFrequency
        * (termFrequency * (k1 + 1))
        / (termFrequency + lengthNormalization);
    }

    const cosine = cosineSimilarity(
      queryVector,
      frequencyVector([...document.uniqueTerms]),
    );
    const normalizedBm25 = bm25 / (1 + bm25);
    const score = 0.55 * cosine + 0.45 * normalizedBm25;
    if (document.note.kind === 'preference') {
      preferences.push({
        note: document.note,
        score: Math.max(score, 0.25),
        reason: 'global-preference',
      });
    } else if (score >= 0.12) {
      relevant.push({ note: document.note, score, reason: 'prompt-match' });
    }
  }

  preferences.sort((a, b) => b.score - a.score || b.note.updatedAt - a.note.updatedAt);
  relevant.sort((a, b) => b.score - a.score || b.note.updatedAt - a.note.updatedAt);
  return [...preferences.slice(0, 2), ...relevant.slice(0, 3)];
}

/**
 * Returns bounded prompt-relevant context from built-in skill references and user-taught notes.
 * Generation exposure is not treated as a positive rating or learned preference.
 */
export function buildAiLearningContext(
  memory: AiLearningMemory,
  prompt: string,
  maxChars = AI_LEARNING_CONTEXT_MAX_CHARS
): string {
  if (!Number.isFinite(maxChars) || maxChars < 1) return '';
  const selected = rankAiLearningNotes(memory, prompt);
  const lines: string[] = [];
  let context = 'LOCAL AI KNOWLEDGE (built-in reference and user-taught notes; advisory only; explicit prompt constraints take priority):';
  for (const { note } of selected) {
    const source = note.id.startsWith('skill-') ? 'built-in skill' : note.kind;
    const line = `- [${source}] ${note.title}: ${note.content}`;
    if (context.length + line.length + 1 > Math.min(maxChars, AI_LEARNING_CONTEXT_MAX_CHARS)) continue;
    lines.push(line);
    context += `\n${line}`;
  }
  return lines.length ? context : '';
}
