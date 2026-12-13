import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACCEPTED_ASSET_EXTENSIONS,
  buildSampleMidiBuffer,
  detectFormatAndRole,
  parse3DModelSummary,
  parseBundledGameAssetBytes,
  parseImageDimensionsFromBytes,
  parseMidiSmf,
  parseSpriteAtlasFrames,
} from '../src/lib/gameAssets.ts';
import {
  buildGeminiAssetPromptContext,
  injectBundledAssetsIntoHtml,
  sanitizeIncomingAssets,
  stripBundledAssetsFromHtml,
} from './assetPipeline.ts';
import { sanitizeHtmlGame } from './gameArtifact.ts';

function makeMinimalPng(width = 64, height = 32): Uint8Array {
  const buf = new Uint8Array(33);
  buf.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const view = new DataView(buf.buffer);
  view.setUint32(8, 13, false);
  buf.set([0x49, 0x48, 0x44, 0x52], 12);
  view.setUint32(16, width, false);
  view.setUint32(20, height, false);
  buf[24] = 8;
  buf[25] = 6;
  return buf;
}

function makeMinimalWebpVp8x(width = 128, height = 64): Uint8Array {
  const buf = new Uint8Array(30);
  buf.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  buf.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
  buf.set([0x56, 0x50, 0x38, 0x58], 12); // VP8X
  const wMinus1 = width - 1;
  const hMinus1 = height - 1;
  buf[24] = wMinus1 & 0xff;
  buf[25] = (wMinus1 >> 8) & 0xff;
  buf[26] = (wMinus1 >> 16) & 0xff;
  buf[27] = hMinus1 & 0xff;
  buf[28] = (hMinus1 >> 8) & 0xff;
  buf[29] = (hMinus1 >> 16) & 0xff;
  return buf;
}

function makeMinimalGlb(): Uint8Array {
  const json = JSON.stringify({
    asset: { version: '2.0' },
    nodes: [{ name: 'StarFighter', mesh: 0 }],
    meshes: [{ name: 'FighterHullMesh' }],
    materials: [{ name: 'AlloyNeon' }],
    animations: [{ name: 'ThrusterIdle' }],
  });
  const enc = new TextEncoder().encode(json);
  const pad = (4 - (enc.byteLength % 4)) % 4;
  const chunkLen = enc.byteLength + pad;
  const out = new Uint8Array(12 + 8 + chunkLen);
  const view = new DataView(out.buffer);
  out.set([0x67, 0x6c, 0x54, 0x46], 0);
  view.setUint32(4, 2, true);
  view.setUint32(8, out.byteLength, true);
  view.setUint32(12, chunkLen, true);
  view.setUint32(16, 0x4e4f534a, true);
  out.set(enc, 20);
  for (let i = 0; i < pad; i += 1) out[20 + enc.byteLength + i] = 0x20;
  return out;
}

function makeMinimalWav(durationBytes = 44100): Uint8Array {
  const out = new Uint8Array(44 + 4410);
  const view = new DataView(out.buffer);
  out.set([0x52, 0x49, 0x46, 0x46], 0);
  view.setUint32(4, out.byteLength - 8, true);
  out.set([0x57, 0x41, 0x56, 0x45], 8);
  out.set([0x66, 0x6d, 0x74, 0x20], 12);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 22050, true);
  view.setUint32(28, durationBytes, true);
  out.set([0x64, 0x61, 0x74, 0x61], 36);
  view.setUint32(40, 4410, true);
  return out;
}

test('detectFormatAndRole covers all 15 requested asset types and extensions', () => {
  const sampleFiles = [
    'hero.png',
    'hero_spritesheet.png',
    'boss.webp',
    'badge.svg',
    'atlas.json',
    'ui.atlas',
    'godot.tpsheet',
    'ship.glb',
    'drone.gltf',
    'mech.fbx',
    'bgm.ogg',
    'sfx.webm',
    'theme.mp3',
    'hit.aac',
    'chiptune.mid',
    'fanfare.midi',
    'laser.wav',
  ];

  for (const name of sampleFiles) {
    const info = detectFormatAndRole(name);
    assert.ok(info, `Expected supported detection for ${name}`);
  }
  assert.ok(ACCEPTED_ASSET_EXTENSIONS.includes('.fbx'));
  assert.ok(ACCEPTED_ASSET_EXTENSIONS.includes('.midi'));
  assert.ok(ACCEPTED_ASSET_EXTENSIONS.includes('.aac'));
  assert.equal(detectFormatAndRole('hero_spritesheet.png')?.role, 'spritesheet');
  assert.equal(detectFormatAndRole('hero.png')?.role, 'sprite');
});

test('image dimension parsers work for PNG, WebP VP8X, and SVG viewBox', () => {
  assert.deepEqual(parseImageDimensionsFromBytes(makeMinimalPng(96, 48), 'png'), { width: 96, height: 48 });
  assert.deepEqual(parseImageDimensionsFromBytes(makeMinimalWebpVp8x(128, 64), 'webp'), { width: 128, height: 64 });
  const svgBytes = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 128"></svg>');
  assert.deepEqual(parseImageDimensionsFromBytes(svgBytes, 'svg'), { width: 256, height: 128 });
});

test('parseSpriteAtlasFrames extracts regions from JSON hash, Godot .tpsheet, and LibGDX .atlas', () => {
  const tpFrames = parseSpriteAtlasFrames(
    JSON.stringify({
      frames: {
        walk_0: { frame: { x: 0, y: 0, w: 32, h: 32 } },
        walk_1: { frame: { x: 32, y: 0, w: 32, h: 32 } },
      },
    })
  );
  assert.equal(tpFrames.length, 2);
  assert.equal(tpFrames[1].x, 32);

  const godotFrames = parseSpriteAtlasFrames(
    JSON.stringify({
      textures: [{ sprites: [{ filename: 'coin.png', region: { x: 64, y: 16, w: 16, h: 16 } }] }],
    })
  );
  assert.equal(godotFrames.length, 1);
  assert.equal(godotFrames[0].name, 'coin.png');

  const libgdxFrames = parseSpriteAtlasFrames(`hero.png
size: 128,64
idle_0
  xy: 0, 0
  size: 32, 32
jump_0
  xy: 32, 0
  size: 32, 32`);
  assert.equal(libgdxFrames.length, 2);
  assert.equal(libgdxFrames[1].name, 'jump_0');
});

test('parse3DModelSummary supports GLB, glTF, Binary FBX, and ASCII FBX', () => {
  const glbSummary = parse3DModelSummary(makeMinimalGlb(), 'glb');
  assert.equal(glbSummary.format, 'GLB');
  assert.equal(glbSummary.meshCount, 1);
  assert.equal(glbSummary.materialCount, 1);
  assert.equal(glbSummary.animationCount, 1);

  const asciiFbx = `; FBX 7.4.0 project file
Objects:  {
  Geometry:: "Geometry::MechTorso", "Mesh" {}
  Model:: "Model::MechRoot", "Mesh" {}
  Material:: "Material::TitaniumMat", "" {}
  AnimStack:: "AnimStack::RunCycle", "" {}
}`;
  const fbxSummary = parse3DModelSummary(new TextEncoder().encode(asciiFbx), 'fbx');
  assert.equal(fbxSummary.format, 'FBX');
  assert.equal(fbxSummary.version, '7.4.0');
  assert.equal(fbxSummary.meshCount, 1);
  assert.equal(fbxSummary.materialCount, 1);
  assert.equal(fbxSummary.animationCount, 1);

  const binFbxPrefix = new TextEncoder().encode('Kaydara FBX Binary  \x00\x1a\x00');
  const binFbxBuf = new Uint8Array(64);
  binFbxBuf.set(binFbxPrefix, 0);
  new DataView(binFbxBuf.buffer).setUint32(23, 7400, true);
  const binSummary = parse3DModelSummary(binFbxBuf, 'fbx');
  assert.equal(binSummary.format, 'FBX');
  assert.ok(binSummary.version, 'binary FBX parser should expose its version');
  assert.match(binSummary.version, /7\.4/);
});

test('parseMidiSmf parses buildSampleMidiBuffer BPM, tracks, and playable note tuples', () => {
  const midiBytes = buildSampleMidiBuffer();
  const parsed = parseMidiSmf(midiBytes);
  assert.ok(parsed);
  assert.equal(parsed.trackCount, 1);
  assert.equal(parsed.bpm, 135);
  assert.equal(parsed.noteCount, 4);
  assert.equal(parsed.events.length, 4);
  assert.equal(parsed.events[0][1], 60);
});

test('sanitizeIncomingAssets, buildGeminiAssetPromptContext, and injectBundledAssetsIntoHtml integrate safely', () => {
  const pngAsset = parseBundledGameAssetBytes('player_spritesheet.png', makeMinimalPng(128, 32), 0);
  pngAsset.cols = 4;
  pngAsset.rows = 1;
  const midiAsset = parseBundledGameAssetBytes('bgm.mid', buildSampleMidiBuffer(), 1);
  const wavAsset = parseBundledGameAssetBytes('laser.wav', makeMinimalWav(), 2);
  const oggAsset = parseBundledGameAssetBytes('ambience.ogg', new Uint8Array([0x4f, 0x67, 0x67, 0x53]), 3);
  const mp3Asset = parseBundledGameAssetBytes('coin.mp3', new Uint8Array([0x49, 0x44, 0x33, 0x03]), 4);
  const aacAsset = parseBundledGameAssetBytes('hit.aac', new Uint8Array([0xff, 0xf1, 0x50, 0x80]), 5);
  const webmAsset = parseBundledGameAssetBytes('blast.webm', new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]), 6);

  const sanitized = sanitizeIncomingAssets([
    pngAsset,
    midiAsset,
    wavAsset,
    oggAsset,
    mp3Asset,
    aacAsset,
    webmAsset,
    { name: 'bad.png', dataUrl: 'https://evil.example/a.png' },
  ]);
  assert.equal(sanitized.length, 7);
  assert.equal(sanitized[0].role, 'spritesheet');
  assert.equal(sanitized[0].cols, 4);

  const ctx = buildGeminiAssetPromptContext(sanitized);
  assert.match(ctx.promptSection, /window\.QEngineAssets/);
  assert.match(ctx.promptSection, /res:\/\/assets\/sprites\/player_spritesheet\.png/);
  assert.ok(ctx.inlineParts.some((p) => p.inlineData.mimeType === 'image/png'));
  assert.ok(ctx.inlineParts.some((p) => p.inlineData.mimeType === 'audio/wav'));

  const baseHtml = `<!doctype html>
<html>
<head>
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Asset Test Game</title>
</head>
<body>
  <canvas id="c" width="320" height="480"></canvas>
  <script>
    const list = window.QEngineAssets ? window.QEngineAssets.list() : [];
    window.parent.postMessage({ type: 'qengine-score', score: list.length }, '*');
  </script>
</body>
</html>`;

  const injected = injectBundledAssetsIntoHtml(baseHtml, sanitized);
  assert.match(injected, /QENGINE_BUNDLED_ASSETS_START/);
  assert.match(injected, /window\.QEngineAssets/);

  const verified = sanitizeHtmlGame(injected);
  assert.match(verified, /QENGINE_BUNDLED_ASSETS_START/);

  const stripped = stripBundledAssetsFromHtml(verified);
  assert.doesNotMatch(stripped, /QENGINE_BUNDLED_ASSETS_START/);
});

test('parseBundledGameAssetBytes rejects extension/content mismatches and accepts matching signatures', () => {
  const invalidGlb = makeMinimalGlb();
  new DataView(invalidGlb.buffer, invalidGlb.byteOffset, invalidGlb.byteLength).setUint32(4, 1, true);

  const validBinaryFbx = new Uint8Array(64);
  validBinaryFbx.set(new TextEncoder().encode('Kaydara FBX Binary  \\x00\\x1a\\x00'), 0);
  new DataView(validBinaryFbx.buffer).setUint32(23, 7400, true);
  const invalidBinaryFbx = validBinaryFbx.slice();
  invalidBinaryFbx[21] = 0x00;

  const invalidCases: Array<[string, Uint8Array]> = [
    ['spoof.png', new TextEncoder().encode('not a PNG image')],
    ['spoof.webp', new TextEncoder().encode('RIFF0000NOPE')],
    ['spoof.svg', new TextEncoder().encode('<html><body>not svg</body></html>')],
    ['spoof.json', new TextEncoder().encode('{')],
    ['spoof.atlas', new TextEncoder().encode('\u0000\u0000')],
    ['spoof.glb', invalidGlb],
    ['spoof.gltf', new TextEncoder().encode(JSON.stringify({ asset: { version: '1.0' } }))],
    ['spoof.fbx', new TextEncoder().encode('not an FBX document')],
    ['bad-header.fbx', invalidBinaryFbx],
    ['spoof.ogg', new TextEncoder().encode('NOgg')],
    ['spoof.webm', new Uint8Array([0, 0, 0, 0])],
    ['spoof.mp3', new Uint8Array([0, 0, 0, 0])],
    ['spoof.aac', new Uint8Array([0, 0, 0, 0])],
    ['spoof.mid', new TextEncoder().encode('MThd')],
    ['spoof.wav', new Uint8Array(44)],
  ];

  for (const [name, bytes] of invalidCases) {
    assert.throws(
      () => parseBundledGameAssetBytes(name, bytes),
      /ASSET_SIGNATURE_MISMATCH/,
      name,
    );
  }

  const validSvg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h1v1z"/></svg>');
  const validAsciiFbx = new TextEncoder().encode('; FBX 7.4.0 project file\nObjects: {}');
  const validAtlasJson = new TextEncoder().encode(JSON.stringify({ frames: {} }));
  const validAtlasText = new TextEncoder().encode('hero.png\nsize: 16,16\nidle_0\n  xy: 0, 0\n  size: 16, 16');

  assert.doesNotThrow(() => parseBundledGameAssetBytes('valid.png', makeMinimalPng()));
  assert.doesNotThrow(() => parseBundledGameAssetBytes('valid.webp', makeMinimalWebpVp8x()));
  assert.doesNotThrow(() => parseBundledGameAssetBytes('valid.svg', validSvg));
  assert.doesNotThrow(() => parseBundledGameAssetBytes('valid.json', validAtlasJson));
  assert.doesNotThrow(() => parseBundledGameAssetBytes('valid.atlas', validAtlasText));
  assert.doesNotThrow(() => parseBundledGameAssetBytes('valid.glb', makeMinimalGlb()));
  assert.doesNotThrow(() => parseBundledGameAssetBytes('valid.fbx', validAsciiFbx));
  assert.doesNotThrow(() => parseBundledGameAssetBytes('valid-binary.fbx', validBinaryFbx));
  assert.doesNotThrow(() => parseBundledGameAssetBytes('valid.mid', buildSampleMidiBuffer()));
  assert.doesNotThrow(() => parseBundledGameAssetBytes('valid.wav', makeMinimalWav()));
});

