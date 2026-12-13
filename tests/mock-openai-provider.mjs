const originalFetch = globalThis.fetch.bind(globalThis);

globalThis.fetch = async (input, init = {}) => {
  if (String(input) !== 'https://api.openai.com/v1/responses') return originalFetch(input, init);
  const request = JSON.parse(String(init.body || '{}'));
  const prompt = String(request.input || '');
  if (!prompt.includes('QENGINE_E2E_DNA_GENERATION')) {
    return new Response(JSON.stringify({ error: { message: 'Unexpected mock provider request.' } }), {
      status: 400,
      headers: { 'content-type': 'application/json' },
    });
  }
  const htmlGame = '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Universal DNA Browser Fixture</title></head><body><main><h1>Universal DNA Browser Fixture</h1><canvas id="game" width="360" height="640"></canvas><p>Score: <output id="score">0</output></p><button id="start" type="button">Start</button><button id="collect" type="button">Collect</button></main><script>let score = 0; document.getElementById("start").addEventListener("click", () => { document.body.dataset.started = "true"; }); document.getElementById("collect").addEventListener("click", () => { score += 1; document.getElementById("score").textContent = String(score); });</script></body></html>';
  const game = {
    title: 'Universal DNA Browser Fixture',
    dimension: '2D',
    genre: 'adventure',
    summary: 'A deterministic browser-playable acceptance fixture generated from Universal Game DNA.',
    controls: ['Start to begin', 'Collect to increase score'],
    announcerLine: 'Ready to play.',
    assetManifest: [],
    htmlGame,
    engineeringPrompt: 'Self-contained HTML5 fixture; no external dependencies.',
  };
  return new Response(JSON.stringify({
    status: 'completed',
    output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(game) }] }],
  }), { status: 200, headers: { 'content-type': 'application/json' } });
};
