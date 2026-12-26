/**
 * Bounded, browser-local knowledge memory for Prompt Studio.
 *
 * Stores only knowledge explicitly taught by the user. It does not store raw
 * prompts, generated source, credentials, or treat generation success as
 * positive preference feedback.
 */

export type AiLearningNoteKind = 'preference' | 'workflow' | 'art-technique';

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
export const AI_LEARNING_MEMORY_MAX_NOTES = 40;
export const AI_LEARNING_NOTE_MAX_CHARS = 280;
export const AI_LEARNING_CONTEXT_MAX_CHARS = 1600;
const MAX_TAGS = 8;
const MAX_STORED_CHARS = 24_000;
const NOTE_KINDS = new Set<AiLearningNoteKind>(['preference', 'workflow', 'art-technique']);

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

function tokens(value: string): string[] {
  return [...new Set(
    (value.toLocaleLowerCase('id').match(/[\p{L}\p{N}]{2,}/gu) ?? [])
      .filter((token) => !MEMORY_STOP_WORDS.has(token))
  )].slice(0, MAX_TAGS);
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
    : tokens(title + ' ' + content);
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
    tags: tokens(title + ' ' + content),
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
 * Returns a small, prompt-relevant context made only from user-taught notes.
 * Generation exposure is not treated as a positive rating or learned preference.
 */
export function buildAiLearningContext(
  memory: AiLearningMemory,
  prompt: string,
  maxChars = AI_LEARNING_CONTEXT_MAX_CHARS
): string {
  if (!memory.notes.length || !Number.isFinite(maxChars) || maxChars < 1) return '';
  const safePrompt = cleanText(prompt, 12_000).toLocaleLowerCase('id');
  const queryTokens = new Set(tokens(safePrompt));
  const ranked = memory.notes.map((note, index) => {
    const noteTokens = new Set([...note.tags, ...tokens(note.title + ' ' + note.content)]);
    // Explicit user preferences are global advisory defaults; techniques and workflows
    // must match the current prompt so unrelated memories do not leak into generation.
    let score = note.kind === 'preference' ? 1 : 0;
    for (const token of queryTokens) if (noteTokens.has(token)) score += 1;
    return { note, index, score };
  });
  const relevant = ranked.filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || b.note.updatedAt - a.note.updatedAt || b.index - a.index);
  const selected = relevant.slice(0, 5);
  const lines: string[] = [];
  let context = 'USER-TAUGHT LOCAL KNOWLEDGE (advisory context; explicit prompt constraints take priority):';
  for (const { note } of selected) {
    const line = `- [${note.kind}] ${note.title}: ${note.content}`;
    if (context.length + line.length + 1 > Math.min(maxChars, AI_LEARNING_CONTEXT_MAX_CHARS)) continue;
    lines.push(line);
    context += `\n${line}`;
  }
  return lines.length ? context : '';
}
