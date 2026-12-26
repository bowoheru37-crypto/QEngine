import vm from 'node:vm';

const MAX_GAME_HTML_CHARS = 1_500_000;
const URL_ATTRIBUTE_PATTERN = /\b(src|href|poster|data|action|formaction|xlink:href|manifest|background)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
const CSS_URL_PATTERN = /\burl\(\s*(["']?)(.*?)\1\s*\)/gi;
const NETWORK_API_PATTERN = /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|importScripts)\b|\bnavigator\s*\.\s*sendBeacon\b|\bnavigator\s*\.\s*serviceWorker\b/i;

function isAllowedInlineReference(attribute: string, value: string): boolean {
  const normalized = value.trim();
  if (!normalized) return true;
  if (/^(?:data|blob):/i.test(normalized)) return true;
  if ((attribute === 'href' || attribute === 'xlink:href') && normalized.startsWith('#')) return true;
  if (attribute === 'href' && /^(?:mailto|tel):/i.test(normalized)) return true;
  return false;
}

export function sanitizeHtmlGame(raw: string): string {
  if (typeof raw !== 'string' || raw.length > MAX_GAME_HTML_CHARS) {
    throw new Error('GENERATED_HTML_TOO_LARGE');
  }

  const trimmed = raw.trim();
  const fence = String.fromCharCode(96).repeat(3);
  const fenced = trimmed.match(new RegExp('^' + fence + '(?:html)?\\s*\\n([\\s\\S]*?)\\n' + fence + '$', 'i'));
  const cleaned = fenced ? fenced[1].trim() : trimmed;

  if (
    !/^<!doctype html>/i.test(cleaned)
    || !/<html[\s>]/i.test(cleaned)
    || !/<\/html>/i.test(cleaned)
    || !/<body[\s>]/i.test(cleaned)
    || !/<meta\b(?=[^>]*\bname\s*=\s*["']viewport["'])(?=[^>]*\bcontent\s*=\s*["'][^"']*width\s*=\s*device-width)[^>]*>/i.test(cleaned)
  ) {
    throw new Error('GENERATED_HTML_INVALID');
  }

  if (
    /<link\b[^>]*\brel\s*=\s*["']?stylesheet/i.test(cleaned)
    || /<(?:iframe|object|embed|base)\b/i.test(cleaned)
    || /<meta\b[^>]*\bhttp-equiv\s*=\s*["']?refresh/i.test(cleaned)
    || /\bsrcset\s*=|\bping\s*=|@import\b/i.test(cleaned)
    || NETWORK_API_PATTERN.test(cleaned)
  ) {
    throw new Error('GENERATED_HTML_EXTERNAL_DEPENDENCY');
  }

  const markupWithoutScriptBodies = cleaned.replace(
    /(<script\b[^>]*>)[\s\S]*?(<\/script>)/gi,
    '$1$2'
  );
  URL_ATTRIBUTE_PATTERN.lastIndex = 0;
  let attributeMatch: RegExpExecArray | null;
  while ((attributeMatch = URL_ATTRIBUTE_PATTERN.exec(markupWithoutScriptBodies)) !== null) {
    const value = attributeMatch[2] ?? attributeMatch[3] ?? attributeMatch[4] ?? '';
    if (!isAllowedInlineReference(attributeMatch[1].toLowerCase(), value)) {
      throw new Error('GENERATED_HTML_EXTERNAL_DEPENDENCY');
    }
  }

  CSS_URL_PATTERN.lastIndex = 0;
  let cssUrlMatch: RegExpExecArray | null;
  while ((cssUrlMatch = CSS_URL_PATTERN.exec(cleaned)) !== null) {
    const value = cssUrlMatch[2].trim();
    if (value && !/^(?:data|blob):/i.test(value) && !value.startsWith('#')) {
      throw new Error('GENERATED_HTML_EXTERNAL_DEPENDENCY');
    }
  }

  const scriptRegex = /<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  let scriptMatch: RegExpExecArray | null;
  let scriptCount = 0;
  while ((scriptMatch = scriptRegex.exec(cleaned)) !== null) {
    const code = scriptMatch[1].trim();
    if (!code) continue;
    scriptCount++;
    try {
      new vm.Script(code);
    } catch {
      throw new Error('GENERATED_HTML_INVALID');
    }
  }

  if (scriptCount === 0) throw new Error('GENERATED_HTML_INVALID');
  return cleaned;
}
