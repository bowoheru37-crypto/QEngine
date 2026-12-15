import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeSvgBytes, sanitizeSvgText } from './svgSanitizer.ts';
import { parseBundledGameAssetBytes } from './gameAssets.ts';

describe('svgSanitizer (DOMPurify + linkedom Node runtime)', () => {
  it('preserves clean vector geometry and gradient defs', () => {
    const cleanInput = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">',
      '<defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#a4f36c"/></linearGradient></defs>',
      '<rect width="64" height="64" fill="url(#g1)"/>',
      '<use href="#g1"/>',
      '</svg>',
    ].join('');

    const sanitized = sanitizeSvgText(cleanInput);
    assert.match(sanitized, /^<svg\b/i);
    assert.match(sanitized, /<rect\b/i);
    assert.match(sanitized, /url\(#g1\)/i);
  });

  it('strips script tags, event handlers, foreignObject, and unsafe URIs', () => {
    const malicious = [
      '<?xml version="1.0"?>',
      '<!DOCTYPE svg [ <!ENTITY xxe SYSTEM "file:///etc/passwd"> ]>',
      '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" onload="alert(1)">',
      '<script>fetch("https://evil.example")</script>',
      '<foreignObject width="64" height="64"><body xmlns="http://www.w3.org/1999/xhtml"><img src="x" onerror="alert(2)"/></body></foreignObject>',
      '<a href="javascript:alert(3)"><rect width="32" height="32" fill="url(https://evil.example/a.png)" onclick="alert(4)"/></a>',
      '<image href="https://evil.example/tracker.png" width="16" height="16"/>',
      '</svg>',
    ].join('');

    const sanitized = sanitizeSvgText(malicious);
    assert.doesNotMatch(sanitized, /<script/i);
    assert.doesNotMatch(sanitized, /onload=/i);
    assert.doesNotMatch(sanitized, /onclick=/i);
    assert.doesNotMatch(sanitized, /onerror=/i);
    assert.doesNotMatch(sanitized, /foreignObject/i);
    assert.doesNotMatch(sanitized, /javascript:/i);
    assert.doesNotMatch(sanitized, /evil\.example/i);
    assert.doesNotMatch(sanitized, /<!DOCTYPE|<!ENTITY/i);
  });

  it('sanitizes SVG bytes inside parseBundledGameAssetBytes before building dataUrl', () => {
    const payload = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" onload="evil()"><script>bad()</script><circle cx="16" cy="16" r="10" fill="#38bdf8"/></svg>';
    const parsed = parseBundledGameAssetBytes('ship.svg', new TextEncoder().encode(payload), 0);
    assert.equal(parsed.format, 'svg');
    const b64 = parsed.dataUrl.split(',')[1] || '';
    const decodedSvg = Buffer.from(b64, 'base64').toString('utf-8');
    assert.doesNotMatch(decodedSvg, /<script/i);
    assert.doesNotMatch(decodedSvg, /onload/i);
    assert.match(decodedSvg, /<circle/i);
  });

  it('rejects non-SVG or empty inputs cleanly', () => {
    assert.throws(() => sanitizeSvgBytes(new TextEncoder().encode('<div>not svg</div>')), /ASSET_SVG_UNSAFE_OR_EMPTY/);
    assert.throws(() => sanitizeSvgText('   '), /ASSET_SVG_SIZE_INVALID/);
  });

  it('sanitizes dangerous CSS inside <style> tags and whitespace-obfuscated URIs while keeping url(#id)', () => {
    const svgWithStyle = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">',
      '<defs><linearGradient id="okGrad"><stop offset="0%" stop-color="#38bdf8"/></linearGradient></defs>',
      '<style>@import url("https://evil.example/a.css"); rect { fill: url(#okGrad); filter: url(https://evil.example/f); width: expression(alert(1)); }</style>',
      '<a href="  java&#x09;script:alert(1)"><rect width="64" height="64" style="fill: url(#okGrad); background: url(https://evil.example/bg.png)"/></a>',
      '</svg>',
    ].join('');

    const sanitized = sanitizeSvgText(svgWithStyle);
    assert.doesNotMatch(sanitized, /@import/i);
    assert.doesNotMatch(sanitized, /expression\s*\(/i);
    assert.doesNotMatch(sanitized, /evil\.example/i);
    assert.doesNotMatch(sanitized, /javascript:/i);
    assert.match(sanitized, /url\(#okGrad\)/i);
  });
});
