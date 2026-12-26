import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildUniversalGameDNAFromGame,
  buildWorkspaceFiles,
  compileAndRunMungilWasm,
  prepareMungilWasmRunner,
  parseGlbOrGltfInfo,
  parseGodotSceneNodes,
  runStaticDiagnostics,
  updateGodotSceneNodeProperty,
} from '../src/lib/workspaceAdapter.ts';
import { serializeUniversalGameDNA, validateUniversalGameDNA } from './universalGameDNA.ts';
import type { GeneratedGame } from '../src/types/game.ts';

const sample3DGame: GeneratedGame = {
  title: 'Nebula Runner 3D',
  dimension: '3D',
  genre: '3D Arcade',
  summary: 'Steer across orbital lanes and collect cores.',
  controls: ['Arrow keys', 'Touch drag'],
  announcerLine: 'Launch engaged!',
  assetManifest: ['Orbital Ship Mesh', 'GL Compatibility Rim Shader'],
  htmlGame: '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>:root{--a:#a4f36c}@media (prefers-reduced-motion: reduce){*{animation:none}}</style></head><body><canvas id="c"></canvas><button id="mute-btn">Mute</button><script>const dpr=Math.min(devicePixelRatio,1.5);const AC=window.AudioContext;window.parent.postMessage({type:"qengine-score",score:10},"*");</script></body></html>',
  godotProject: 'config_version=5\n[rendering]\nrenderer/rendering_method="gl_compatibility"\nanti_aliasing/quality/msaa_3d=0\n',
  godotMainScene: '[gd_scene format=3]\n[node name="Main" type="Node3D"]\n[node name="Camera3D" type="Camera3D" parent="."]\nfov = 70\n[node name="WorldEnvironment" type="WorldEnvironment" parent="."]\n[node name="DirectionalLight3D" type="DirectionalLight3D" parent="."]\n',
  godotMainScript: 'extends Node3D\n',
  godotAssetsScript: 'extends Node\n',
  godotShader: 'shader_type spatial;\nuniform vec3 tint_color = vec3(0.64, 0.95, 0.42);\n',
  godotExportPreset: '[preset.0]\nplatform="Web"\n[preset.0.options]\ninclude_filter=""\nexclude_filter=""\n',
  engineeringPrompt: '3D test',
  godotModules: [],
  promptUsed: 'Create a 3D orbital runner',
};

test('workspaceAdapter generates canonical Universal Game DNA v1 passing authoritative validator', () => {
  const dna = buildUniversalGameDNAFromGame(sample3DGame);
  const validation = validateUniversalGameDNA(dna);
  assert.equal(validation.valid, true, JSON.stringify(validation.issues));
  const canonical = serializeUniversalGameDNA(dna);
  assert.ok(canonical.includes('"schema":"qengine.universal-game-dna/v1"'));
});

test('workspaceAdapter parses and updates Godot .tscn nodes cleanly', () => {
  const nodes = parseGodotSceneNodes(sample3DGame.godotMainScene);
  assert.equal(nodes.length, 4);
  const cam = nodes.find((n) => n.name === 'Camera3D');
  assert.ok(cam);
  assert.equal(cam.properties.fov, '70');

  const updated = updateGodotSceneNodeProperty(sample3DGame.godotMainScene, cam.id, 'fov', '80');
  const reParsed = parseGodotSceneNodes(updated);
  assert.equal(reParsed.find((n) => n.name === 'Camera3D')?.properties.fov, '80');
});

test('workspaceAdapter compiles Mungil MGB1 + MGB2 Compact + WebAssembly MVP with exact parity and validates virtual workspace', async () => {
  const res = await compileAndRunMungilWasm('fn main() -> f64 { return (100 + 35) * 1; }');
  assert.equal(res.compiled.result, 135);
  assert.equal(res.vmResult, 135);
  if (res.wasmSupported) {
    assert.equal(res.wasmResult, 135);
  }

  const resV2 = await compileAndRunMungilWasm('cap time.dt;\nfn main(dt: f64) -> f64 { return clamp(10 + 40 * dt, 0, 50); }', {
    compact: true,
    optimize: true,
    format: 'mgb2',
    params: [0.5],
  });
  assert.equal(resV2.inspection.magic, 'MGB2');
  assert.equal(resV2.vmResult, 30);
  if (resV2.wasmSupported) {
    assert.equal(resV2.wasmResult, 30);
  }

  const files = buildWorkspaceFiles(sample3DGame);
  assert.ok(files.some((f) => f.path === 'index.html'));
  assert.ok(files.some((f) => f.path === 'game.dna.json'));
  const diagnostics = runStaticDiagnostics(sample3DGame);
  assert.ok(diagnostics.every((d) => d.severity === 'ok'), JSON.stringify(diagnostics));

  const bareDiagnostics = runStaticDiagnostics({
    ...sample3DGame,
    htmlGame: '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>const x=1;</script></body></html>',
  });
  const byId = new Map(bareDiagnostics.map((d) => [d.id, d.severity]));
  assert.equal(byId.get('html-audio'), 'warn');
  assert.equal(byId.get('html-visual-stack'), 'warn');
  assert.equal(byId.get('html-css-motion'), 'warn');
  assert.equal(byId.get('html-webgl-safety'), 'ok');

  const webglUnsafe = runStaticDiagnostics({
    ...sample3DGame,
    htmlGame: '<!doctype html><html><body><canvas id="c"></canvas><script>c.getContext("webgl2");</script></body></html>',
  });
  const webglUnsafeById = new Map(webglUnsafe.map((d) => [d.id, d.severity]));
  assert.equal(webglUnsafeById.get('html-webgl-safety'), 'warn');

  assert.equal(byId.get('html-spatial-audio'), 'warn');
  const spatialDiagnostics = runStaticDiagnostics({
    ...sample3DGame,
    htmlGame:
      '<!doctype html><html><body><canvas id="c"></canvas><script>const ac = new AudioContext(); const p = ac.createPanner(); p.panningModel = "HRTF"; ac.createConvolver(); c.toBlob(()=>{}, "image/webp"); new MediaRecorder(c.captureStream(30), { mimeType: "video/webm;codecs=vp9,opus" });</script></body></html>',
  });
  const spatialCheck = spatialDiagnostics.find((d) => d.id === 'html-spatial-audio');
  const visualCheck = spatialDiagnostics.find((d) => d.id === 'html-visual-stack');
  assert.equal(spatialCheck?.severity, 'ok');
  assert.match(spatialCheck?.detail || '', /HRTF.*ConvolverNode/);
  assert.match(visualCheck?.detail || '', /WebP/);
  assert.match(visualCheck?.detail || '', /WebM/);
});

test('prepared Mungil WASM runner reuses one compiled program across changing tick parameters', async () => {
  const runner = await prepareMungilWasmRunner(
    'cap time.dt;\nfn main(dt: f64) -> f64 { return clamp(10 + 40 * dt, 0, 50); }',
    { compact: true, optimize: true, format: 'mgb2', params: [0.5] }
  );

  const first = runner.run([0.5]);
  const second = runner.run([0.25]);
  const third = runner.run([0]);

  assert.equal(runner.compiled.bytecodeVersion, 2);
  assert.equal(first.vmResult, 30);
  assert.equal(second.vmResult, 20);
  assert.equal(third.vmResult, 10);
  assert.equal(first.inspection.magic, 'MGB2');
  assert.equal(second.inspection.magic, 'MGB2');
  if (runner.wasmSupported) {
    assert.equal(first.wasmResult, 30);
    assert.equal(second.wasmResult, 20);
    assert.equal(third.wasmResult, 10);
  }
});

test('workspaceAdapter parses binary GLB header and JSON chunk cleanly', () => {
  const json = JSON.stringify({
    asset: { version: '2.0', generator: 'TestGen' },
    scenes: [{ name: 'S' }],
    nodes: [{ name: 'Ship' }],
    meshes: [{ name: 'Hull' }],
    materials: [{ name: 'Mat' }],
    textures: [],
  });
  const jsonBytes = new TextEncoder().encode(json);
  const pad = (4 - (jsonBytes.byteLength % 4)) % 4;
  const chunkLen = jsonBytes.byteLength + pad;
  const buf = new ArrayBuffer(12 + 8 + chunkLen);
  const view = new DataView(buf);
  const u8 = new Uint8Array(buf);
  u8.set([0x67, 0x6c, 0x54, 0x46], 0);
  view.setUint32(4, 2, true);
  view.setUint32(8, buf.byteLength, true);
  view.setUint32(12, chunkLen, true);
  view.setUint32(16, 0x4e4f534a, true);
  u8.set(jsonBytes, 20);
  for (let i = 0; i < pad; i += 1) u8[20 + jsonBytes.byteLength + i] = 0x20;

  const info = parseGlbOrGltfInfo(buf, 'ship.glb');
  assert.equal(info.format, 'GLB');
  assert.equal(info.meshCount, 1);
  assert.equal(info.materialCount, 1);
  assert.equal(info.warnings.length, 0);
  assert.equal(info.hasRealGeometry, false);
});

test('workspaceAdapter rejects glTF accessors that escape declared bufferView bounds', () => {
  const positions = new Float32Array([
    0, 0, 0,
    1, 0, 0,
    0, 1, 0,
  ]);
  const positionBytes = Buffer.from(positions.buffer);
  const payload = {
    asset: { version: '2.0' },
    buffers: [{ byteLength: positionBytes.byteLength, uri: `data:application/octet-stream;base64,${positionBytes.toString('base64')}` }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 8 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
  };

  const info = parseGlbOrGltfInfo(JSON.stringify(payload), 'truncated-accessor.gltf');
  assert.equal(info.hasRealGeometry, false);
  assert.ok(info.warnings.some((warning) => /POSITION.*bufferView.*buffer/i.test(warning)));
});

test('workspaceAdapter decodes real GLB BIN chunk geometry and embedded glTF base64 buffers', () => {
  const positions = new Float32Array([
    0, 2, 0,
    -2, 0, 0,
    2, 0, 0,
    0, 0, 2,
  ]);
  const indices = new Uint16Array([
    0, 1, 2,
    0, 2, 3,
  ]);
  const binRawLen = positions.byteLength + indices.byteLength;
  const binPad = (4 - (binRawLen % 4)) % 4;
  const binChunkLen = binRawLen + binPad;

  const json = JSON.stringify({
    asset: { version: '2.0', generator: 'QEngine Test' },
    meshes: [{ name: 'Prism', primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    buffers: [{ byteLength: binRawLen }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: positions.byteLength },
      { buffer: 0, byteOffset: positions.byteLength, byteLength: indices.byteLength },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 4, type: 'VEC3' },
      { bufferView: 1, componentType: 5123, count: 6, type: 'SCALAR' },
    ],
  });
  const jsonBytes = new TextEncoder().encode(json);
  const jsonPad = (4 - (jsonBytes.byteLength % 4)) % 4;
  const jsonChunkLen = jsonBytes.byteLength + jsonPad;
  const buf = new ArrayBuffer(12 + 8 + jsonChunkLen + 8 + binChunkLen);
  const view = new DataView(buf);
  const u8 = new Uint8Array(buf);
  u8.set([0x67, 0x6c, 0x54, 0x46], 0);
  view.setUint32(4, 2, true);
  view.setUint32(8, buf.byteLength, true);
  view.setUint32(12, jsonChunkLen, true);
  view.setUint32(16, 0x4e4f534a, true);
  u8.set(jsonBytes, 20);
  for (let i = 0; i < jsonPad; i += 1) u8[20 + jsonBytes.byteLength + i] = 0x20;
  const binHdr = 20 + jsonChunkLen;
  view.setUint32(binHdr, binChunkLen, true);
  view.setUint32(binHdr + 4, 0x004e4942, true);
  u8.set(new Uint8Array(positions.buffer), binHdr + 8);
  u8.set(new Uint8Array(indices.buffer), binHdr + 8 + positions.byteLength);

  const info = parseGlbOrGltfInfo(buf, 'prism.glb');
  assert.equal(info.hasRealGeometry, true);
  assert.ok(info.decodedMesh);
  assert.equal(info.decodedMesh.vertexCount, 4);
  assert.equal(info.decodedMesh.triangleCount, 2);
  assert.equal(info.warnings.length, 0);

  // Embedded base64 .gltf check
  const gltfBufBytes = new Uint8Array(binRawLen);
  gltfBufBytes.set(new Uint8Array(positions.buffer), 0);
  gltfBufBytes.set(new Uint8Array(indices.buffer), positions.byteLength);
  const b64 = Buffer.from(gltfBufBytes).toString('base64');
  const gltfJson = JSON.stringify({
    asset: { version: '2.0' },
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    buffers: [{ uri: `data:application/octet-stream;base64,${b64}`, byteLength: binRawLen }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: positions.byteLength },
      { buffer: 0, byteOffset: positions.byteLength, byteLength: indices.byteLength },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 4, type: 'VEC3' },
      { bufferView: 1, componentType: 5123, count: 6, type: 'SCALAR' },
    ],
  });
  const gltfInfo = parseGlbOrGltfInfo(gltfJson, 'prism.gltf');
  assert.equal(gltfInfo.hasRealGeometry, true);
  assert.equal(gltfInfo.decodedMesh?.triangleCount, 2);

  // Missing external .bin dependency reports explicit warning
  const missingExt = parseGlbOrGltfInfo(
    JSON.stringify({
      asset: { version: '2.0' },
      buffers: [{ uri: 'external.bin', byteLength: 64 }],
      images: [{ uri: 'albedo.png' }],
      meshes: [],
    }),
    'external.gltf'
  );
  assert.equal(missingExt.hasRealGeometry, false);
  assert.deepEqual(missingExt.externalDependencies, ['albedo.png', 'external.bin']);
  assert.ok(missingExt.warnings.some((w) => /external\.bin/.test(w)));
});

