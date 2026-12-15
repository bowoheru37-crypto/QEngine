import test from 'node:test';
import assert from 'node:assert/strict';
import { getGoogleAuthErrorMessage } from './authErrors';
import { cloudDocToGeneratedGame } from './gameMappers';
import { preparePlayableHtml } from './playableHtml';
import {
  inspectGifAnimation,
  inspectVideoContainer,
  parseBundledGameAssetBytes,
  stripBundledAssetsFromHtml,
} from './gameAssets';
import { compileMungilTypedProgramSource } from './mungilTypedCompiler';
import {
  deserializeTypedProgram,
  runTypedProgram,
  serializeTypedProgram,
} from './mungilTypedFunctions';
import type { CloudGameDoc } from '../types/game';
import type { QEngineWorldDocumentV1 } from './worldDocuments';

test('getGoogleAuthErrorMessage maps Firebase error codes cleanly', () => {
  assert.match(getGoogleAuthErrorMessage({ code: 'auth/unauthorized-domain' }), /Authorized domains/);
  assert.match(getGoogleAuthErrorMessage({ code: 'auth/popup-blocked' }), /Pop-up login diblokir/);
  assert.match(getGoogleAuthErrorMessage(new Error('network down')), /network down/);
});

test('cloudDocToGeneratedGame preserves projectId and assetManifest', () => {
  const doc: CloudGameDoc = {
    id: 'cloud_123',
    projectId: 'project_0123456789abcdef0123456789abcdef',
    ownerId: 'uid_1',
    ownerName: 'Bowo',
    title: 'Sky Runner',
    prompt: 'Make sky runner',
    genre: 'Arcade',
    summary: 'Jump across clouds',
    htmlGame: '<html></html>',
    godotProject: '',
    godotMainScene: '',
    godotMainScript: '',
    godotModules: [],
    announcerLine: 'Ready',
    assetManifest: ['hero.png', 'jump.ogg'],
    isPublic: true,
  };
  const game = cloudDocToGeneratedGame(doc);
  assert.equal(game.id, 'cloud_123');
  assert.equal(game.projectId, 'project_0123456789abcdef0123456789abcdef');
  assert.deepEqual(game.assetManifest, ['hero.png', 'jump.ogg']);
  assert.equal(game.isPublic, true);
});

test('preparePlayableHtml binds QEngineWorld and QEngineDNA safely without </script> breakouts', () => {
  const sceneDoc: QEngineWorldDocumentV1 = {
    schemaVersion: 'qengine.scene/v1',
    id: 'scene_main',
    name: 'Main </script><script>Arena',
    nodes: [
      {
        id: 'root',
        name: 'Root',
        type: 'node',
        position: [0, 0, 0],
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
        visible: true,
      },
    ],
    assetIds: [],
  };
  const html = preparePlayableHtml('<!doctype html><html><head><title>X</title></head><body></body></html>', {
    projectId: 'project_abc',
    worldDocuments: [sceneDoc],
  });
  assert.match(html, /window\.QEngineWorld/);
  assert.match(html, /scene_main/);
  assert.ok(!html.includes('</script><script>Arena'), 'script-breaking sequence must be escaped');
});

test('inspectGifAnimation parses animated GIF89a frames, delays, and Netscape loop count', () => {
  // Minimal 2-frame 1x1 GIF89a with NETSCAPE2.0 infinite loop + two 100ms frames
  const gifBytes = Uint8Array.from([
    // Header: GIF89a
    0x47, 0x49, 0x46, 0x38, 0x39, 0x61,
    // Logical Screen Descriptor: 1x1, no GCT
    0x01, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00,
    // Application Extension: NETSCAPE2.0, loop = 0 (infinite)
    0x21, 0xff, 0x0b,
    0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
    0x03, 0x01, 0x00, 0x00, 0x00,
    // Frame 1 GCE (delay = 10 -> 100ms)
    0x21, 0xf9, 0x04, 0x00, 0x0a, 0x00, 0x00, 0x00,
    // Image Descriptor 1 (1x1) + LZW min code size + 1 subblock + terminator
    0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
    0x02, 0x02, 0x44, 0x01, 0x00,
    // Frame 2 GCE (delay = 15 -> 150ms)
    0x21, 0xf9, 0x04, 0x00, 0x0f, 0x00, 0x00, 0x00,
    // Image Descriptor 2 (1x1)
    0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
    0x02, 0x02, 0x44, 0x01, 0x00,
    // Trailer
    0x3b,
  ]);

  const anim = inspectGifAnimation(gifBytes);
  assert.ok(anim);
  assert.equal(anim.frameCount, 2);
  assert.equal(anim.animated, true);
  assert.equal(anim.durationMs, 250);
  assert.equal(anim.loopCount, 0);

  const asset = parseBundledGameAssetBytes('hero-anim.gif', gifBytes, 0);
  assert.equal(asset.animationInfo?.frameCount, 2);
  assert.match(asset.summary, /GIF Animasi/);
});

test('inspectVideoContainer detects WebM VP9 video track vs audio-only WebM and MP4 container', () => {
  const webmAudioOnly = Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01]);
  const webmVideo = Uint8Array.from([
    0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01,
    ...new TextEncoder().encode('V_VP9....A_OPUS'),
  ]);
  const mp4Bytes = Uint8Array.from([
    0x00, 0x00, 0x00, 0x18,
    0x66, 0x74, 0x79, 0x70, // ftyp
    0x69, 0x73, 0x6f, 0x6d, // isom
    0x00, 0x00, 0x02, 0x00,
    0x76, 0x69, 0x64, 0x65, // vide
    0x61, 0x76, 0x63, 0x31, // avc1
  ]);

  const audioParsed = parseBundledGameAssetBytes('fx.webm', webmAudioOnly, 0);
  assert.equal(audioParsed.role, 'audio');
  assert.equal(audioParsed.videoInfo?.hasVideoTrack, false);

  const videoParsed = parseBundledGameAssetBytes('intro.webm', webmVideo, 0);
  assert.equal(videoParsed.role, 'video');
  assert.equal(videoParsed.mimeType, 'video/webm');
  assert.equal(videoParsed.videoInfo?.videoCodec, 'V_VP9');

  const mp4Info = inspectVideoContainer(mp4Bytes, 'mp4');
  assert.equal(mp4Info.hasVideoTrack, true);
  assert.equal(mp4Info.brand, 'isom');
  const mp4Parsed = parseBundledGameAssetBytes('cutscene.mp4', mp4Bytes, 0);
  assert.equal(mp4Parsed.role, 'video');
  assert.equal(mp4Parsed.mimeType, 'video/mp4');
});

test('stripBundledAssetsFromHtml removes injected asset comment blocks cleanly', () => {
  const raw = '<html><body>Hi</body><!-- QENGINE_BUNDLED_ASSETS_START --><script>window.__A=1;</script><!-- QENGINE_BUNDLED_ASSETS_END -->\n</html>';
  assert.equal(stripBundledAssetsFromHtml(raw), '<html><body>Hi</body></html>');
});

test('Typed Program JSON IR serialization/deserialization validates roundtrip and rejects malformed payloads', () => {
  const compiled = compileMungilTypedProgramSource(`{
    fn double_val(x: f64) -> f64 { x * 2 }
    double_val(19) + 4
  }`);
  assert.equal(compiled.ok, true);
  assert.ok(compiled.optimizedProgram);

  const json = serializeTypedProgram(compiled.optimizedProgram);
  const decoded = deserializeTypedProgram(json);
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    const res = runTypedProgram(decoded.program);
    assert.equal(res.value, 42);
    assert.equal(res.type, 'f64');
  }

  const badSchema = deserializeTypedProgram(JSON.stringify({ schemaVersion: 'wrong/v0', program: {} }));
  assert.equal(badSchema.ok, false);
  const badJson = deserializeTypedProgram('{not valid json');
  assert.equal(badJson.ok, false);
});

test('Typed Program compiler and runtime enforce division-by-zero trap and type validation', () => {
  const divZero = compileMungilTypedProgramSource(`{
    fn div_test(z: f64) -> f64 { 10 / z }
    div_test(0)
  }`);
  assert.equal(divZero.ok, true);
  if (divZero.ok && divZero.optimizedProgram) {
    assert.throws(() => runTypedProgram(divZero.optimizedProgram!), /zero|divide|MUNGIL_DIV_ZERO/i);
  }

  const badType = compileMungilTypedProgramSource(`{
    fn add_ints(a: i64, b: i64) -> i64 { a + b }
    add_ints(true, 2)
  }`);
  assert.equal(badType.ok, false);
});
