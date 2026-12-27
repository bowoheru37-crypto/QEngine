const NEGATION_PREFIX = /\b(?:no|not|without|exclude|excluding|avoid|avoiding|never|don't|do not|tidak|tanpa|bukan|jangan|hindari)\s+(?:[\p{L}\p{N}_-]+\s+){0,3}$/iu;
const NOT_ONLY_PREFIX = /\bnot\s+(?:only|just)\s+(?:[\p{L}\p{N}_-]+\s+){0,2}$/iu;

export function isPromptClauseNegatedAt(prompt: string, matchIndex: number, maxLookbehind = 96): boolean {
  if (!Number.isInteger(matchIndex) || matchIndex < 0 || matchIndex > prompt.length) return false;
  if (!Number.isInteger(maxLookbehind) || maxLookbehind < 1 || maxLookbehind > 512) {
    throw new Error('PROMPT_LOOKBEHIND_INVALID');
  }
  const prefix = prompt.slice(Math.max(0, matchIndex - maxLookbehind), matchIndex);
  if (NOT_ONLY_PREFIX.test(prefix)) return false;
  return NEGATION_PREFIX.test(prefix);
}

export function collectPositivePromptMatches(
  prompt: string,
  pattern: RegExp,
  maxMatches = 64
): RegExpExecArray[] {
  if (!Number.isInteger(maxMatches) || maxMatches < 1 || maxMatches > 256) {
    throw new Error('PROMPT_MATCH_LIMIT_INVALID');
  }
  const flags = pattern.flags.replace(/[gy]/g, '') + 'g';
  const matcher = new RegExp(pattern.source, flags);
  const matches: RegExpExecArray[] = [];
  for (const match of prompt.matchAll(matcher)) {
    if (!isPromptClauseNegatedAt(prompt, match.index ?? 0)) {
      matches.push(match as RegExpExecArray);
      if (matches.length >= maxMatches) break;
    }
  }
  return matches;
}

export function hasNegatedPromptMatch(
  prompt: string,
  pattern: RegExp,
  maxMatches = 64,
): boolean {
  if (!Number.isInteger(maxMatches) || maxMatches < 1 || maxMatches > 256) {
    throw new Error('PROMPT_MATCH_LIMIT_INVALID');
  }
  const flags = pattern.flags.replace(/[gy]/g, '') + 'g';
  const matcher = new RegExp(pattern.source, flags);
  let checked = 0;
  for (const match of prompt.matchAll(matcher)) {
    if (isPromptClauseNegatedAt(prompt, match.index ?? 0)) return true;
    checked += 1;
    if (checked >= maxMatches) break;
  }
  return false;
}

export function positivePromptMatch(prompt: string, pattern: RegExp): RegExpExecArray | null {
  return collectPositivePromptMatches(prompt, pattern, 1)[0] ?? null;
}

export function hasPositivePromptMatch(prompt: string, pattern: RegExp): boolean {
  return positivePromptMatch(prompt, pattern) !== null;
}
