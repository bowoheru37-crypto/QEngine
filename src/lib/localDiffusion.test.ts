import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkLocalDiffusionServer,
  createLocalDiffusionSeed,
  generateLocalDiffusionImage,
  normalizeLocalDiffusionBaseUrl,
} from './localDiffusion.ts';

const webp = Uint8Array.from([
  0x52, 0x49, 0x46, 0x46, 0x08, 0, 0, 0,
  0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);
const encoded = Buffer.from(webp).toString('base64');

test('local diffusion accepts loopback and private LAN endpoints only', () => {
  assert.equal(normalizeLocalDiffusionBaseUrl('http://127.0.0.1:8368/'), 'http://127.0.0.1:8368');
  assert.equal(normalizeLocalDiffusionBaseUrl('http://192.168.1.22:8368'), 'http://192.168.1.22:8368');
  assert.equal(normalizeLocalDiffusionBaseUrl('http://qengine.local:8368'), 'http://qengine.local:8368');
  assert.throws(() => normalizeLocalDiffusionBaseUrl('https://api.example.com'), /LOCAL_HOST_REQUIRED/);
  assert.throws(() => normalizeLocalDiffusionBaseUrl('http://fc.example.com:8368'), /LOCAL_HOST_REQUIRED/);
  assert.throws(() => normalizeLocalDiffusionBaseUrl('http://user:pass@127.0.0.1:8368'), /LOCAL_HOST_REQUIRED/);
});

test('local seed uses crypto when available and a fallback when explicitly unavailable', () => {
  assert.equal(createLocalDiffusionSeed({
    getRandomValues<T extends ArrayBufferView | null>(array: T): T {
      (array as unknown as Uint32Array)[0] = 123456;
      return array;
    },
  }), 123456);
  assert.equal(typeof createLocalDiffusionSeed(null), 'number');
});

test('capability check calls only the local stable-diffusion.cpp endpoint', async () => {
  let called = '';
  const result = await checkLocalDiffusionServer('http://127.0.0.1:8368', async (input) => {
    called = String(input);
    return new Response(JSON.stringify({ supported_modes: ['img_gen'] }), { status: 200 });
  });
  assert.equal(called, 'http://127.0.0.1:8368/sdcpp/v1/capabilities');
  assert.deepEqual(result.supported_modes, ['img_gen']);
});

test('image generation sends seed and bounded settings, then validates WebP bytes', async () => {
  let requestUrl = '';
  let requestBody: Record<string, unknown> = {};
  const result = await generateLocalDiffusionImage({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'a photorealistic game hero',
    negativePrompt: 'blurry',
    width: 512,
    height: 512,
    steps: 4,
    seed: 42,
    assetRole: 'character',
    cameraView: 'front-right',
    fetchImpl: async (input, init) => {
      requestUrl = String(input);
      requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(JSON.stringify({ data: [{ b64_json: encoded }] }), { status: 200 });
    },
  });
  assert.equal(requestUrl, 'http://127.0.0.1:8368/v1/images/generations');
  assert.equal(result.seed, 42);
  assert.deepEqual(Array.from(result.bytes), Array.from(webp));
  const prompt = String(requestBody.prompt);
  assert.match(prompt, /a photorealistic game hero/);
  assert.match(prompt, /single full-body game character/);
  assert.match(prompt, /front-right three-quarter view/);
  assert.match(prompt, /"seed":42/);
  assert.match(prompt, /"negative_prompt":"blurry,/);
  assert.equal(requestBody.output_format, 'webp');
  assert.equal(requestBody.output_compression, 65);
});

test('image generation rejects invalid prompt, dimensions, oversized and malformed responses', async () => {
  const base = { baseUrl: 'http://127.0.0.1:8368', prompt: 'hero' };
  await assert.rejects(generateLocalDiffusionImage({ ...base, prompt: ' ' }), /PROMPT_INVALID/);
  await assert.rejects(generateLocalDiffusionImage({ ...base, width: 500 }), /DIMENSIONS_INVALID/);
  await assert.rejects(generateLocalDiffusionImage({
    ...base,
    fetchImpl: async () => new Response(JSON.stringify({ data: [{ b64_json: 'bm90LWltYWdl' }] }), { status: 200 }),
  }), /NOT_WEBP/);
  const largeWebp = Buffer.alloc(360 * 1024);
  largeWebp.set(webp);
  await assert.rejects(generateLocalDiffusionImage({
    ...base,
    fetchImpl: async () => new Response(JSON.stringify({ data: [{ b64_json: largeWebp.toString('base64') }] }), { status: 200 }),
  }), /EXCEEDS_MOBILE_ASSET_LIMIT/);
});


test('local diffusion prompt can request a complete eight-direction character turnaround atlas', async () => {
  let requestBody: Record<string, unknown> = {};
  await generateLocalDiffusionImage({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'same fantasy ranger identity across all views',
    assetRole: 'sprite',
    cameraView: 'front',
    frameCount: 8,
    directional: true,
    seed: 9001,
    fetchImpl: async (_input, init) => {
      requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(JSON.stringify({ data: [{ b64_json: encoded }] }), { status: 200 });
    },
  });
  const prompt = String(requestBody.prompt);
  assert.match(prompt, /DIRECTIONAL TURNAROUND ATLAS/);
  assert.match(prompt, /4-column by 2-row grid/);
  assert.match(prompt, /front 0°.*front-right 45°.*right 90°.*rear-right 135°.*back 180°.*rear-left 225°.*left 270°.*front-left 315°/);
});
