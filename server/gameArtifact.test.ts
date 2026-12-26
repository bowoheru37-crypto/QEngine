import assert from 'node:assert/strict';
import test from 'node:test';
import { sanitizeHtmlGame } from './gameArtifact.ts';

const validGame = [
  '<!doctype html>',
  '<html lang="id">',
  '<head><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}</style></head>',
  '<body><main id="game">Play</main><script>document.querySelector("#game").textContent = "Ready";</script></body>',
  '</html>',
].join('\n');

test('accepts a self-contained HTML5 game with inline CSS and JavaScript', () => {
  assert.equal(sanitizeHtmlGame(validGame), validGame);
});

test('unwraps a complete HTML document returned inside a Markdown fence', () => {
  const fence = String.fromCharCode(96).repeat(3);
  assert.equal(sanitizeHtmlGame(fence + 'html\n' + validGame + '\n' + fence), validGame);
});

test('accepts viewport metadata regardless of attribute order and enforces artifact size', () => {
  const reordered = validGame.replace('name="viewport" content="width=device-width, initial-scale=1"', 'content="width=device-width, initial-scale=1" name="viewport"');
  assert.equal(sanitizeHtmlGame(reordered), reordered);
  assert.throws(() => sanitizeHtmlGame('x'.repeat(1_500_001)), /GENERATED_HTML_TOO_LARGE/);
});

test('rejects incomplete documents and documents without executable game logic', () => {
  assert.throws(() => sanitizeHtmlGame('<html><body><script>start()</script></body></html>'), /GENERATED_HTML_INVALID/);
  assert.throws(() => sanitizeHtmlGame('<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body>missing script</body></html>'), /GENERATED_HTML_INVALID/);
  assert.throws(() => sanitizeHtmlGame(validGame.replace('name="viewport" content="width=device-width, initial-scale=1"', '')), /GENERATED_HTML_INVALID/);
  assert.throws(() => sanitizeHtmlGame('<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body><script>function {</script></body></html>'), /GENERATED_HTML_INVALID/);
});

test('rejects remote executable, stylesheet, CSS and media dependencies', () => {
  const cases = [
    validGame.replace('<script>', '<script src="https://cdn.example/game.js"></script><script>'),
    validGame.replace('</head>', '<link rel="stylesheet" href="https://cdn.example/game.css"></head>'),
    validGame.replace('</style>', '@import url("https://cdn.example/theme.css");</style>'),
    validGame.replace('</style>', 'body{background:url(https://cdn.example/bg.png)}</style>'),
    validGame.replace('<main', '<img src="https://cdn.example/sprite.png"><main'),
    validGame.replace('<main', '<video poster="//cdn.example/poster.png"></video><main'),
    validGame.replace('<main', '<iframe src="https://example.com"></iframe><main'),
    validGame.replace('<main', '<a href="https://example.com">External</a><main'),
    validGame.replace('<main', '<img src=https://cdn.example/sprite.png><main'),
    validGame.replace('<main', '<img src="javascript:alert(1)"><main'),
    validGame.replace('<main', '<img srcset="https://cdn.example/1.png 1x"><main'),
  ];
  for (const html of cases) {
    assert.throws(() => sanitizeHtmlGame(html), /GENERATED_HTML_EXTERNAL_DEPENDENCY/);
  }
});

test('rejects relative asset dependencies but permits embedded data URLs and in-page anchors', () => {
  assert.throws(
    () => sanitizeHtmlGame(validGame.replace('<main', '<img src="./sprite.png"><main')),
    /GENERATED_HTML_EXTERNAL_DEPENDENCY/,
  );
  const embedded = validGame.replace('<main', '<img src="data:image/png;base64,AAAA"><a href="#game">Jump</a><main');
  assert.equal(sanitizeHtmlGame(embedded), embedded);
});

test('permits local SVG fragment references without allowing external CSS assets', () => {
  const svg = validGame.replace('</style>', 'body{filter:url(#local-filter)}</style>');
  assert.equal(sanitizeHtmlGame(svg), svg);
});

test('rejects active network APIs that make a standalone game depend on remote services', () => {
  const networked = validGame.replace('</script>', 'fetch("https://example.com/score");</script>');
  assert.throws(() => sanitizeHtmlGame(networked), /GENERATED_HTML_EXTERNAL_DEPENDENCY/);
});

test('allows harmless JS identifiers named src/href/data inside inline scripts while blocking external script src attributes', () => {
  const audioAndBlob = validGame.replace(
    '</script>',
    'const src = { buffer: null }; const data = [1,2]; const a = {}; a.href = URL.createObjectURL(new Blob());</script>',
  );
  assert.equal(sanitizeHtmlGame(audioAndBlob), audioAndBlob);
  assert.throws(
    () => sanitizeHtmlGame(validGame.replace('<script>', '<script src="https://evil.example/x.js">')),
    /GENERATED_HTML_EXTERNAL_DEPENDENCY/,
  );
});

