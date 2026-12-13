import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildUniversalGameDNAFromGame,
  buildWorkspaceFiles,
  compileAndRunMungilWasm,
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
  htmlGame: '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>const dpr=Math.min(devicePixelRatio,1.5);window.parent.postMessage({type:"qengine-score",score:10},"*");</script></body></html>',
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

test('workspaceAdapter compiles Mungil MGB1 + WebAssembly MVP with exact parity and validates virtual workspace', async () => {
  const res = await compileAndRunMungilWasm('fn main() -> f64 { return (100 + 35) * 1; }');
  assert.equal(res.compiled.result, 135);
  assert.equal(res.vmResult, 135);
  if (res.wasmSupported) {
    assert.equal(res.wasmResult, 135);
  }

  const files = buildWorkspaceFiles(sample3DGame);
  assert.ok(files.some((f) => f.path === 'index.html'));
  assert.ok(files.some((f) => f.path === 'game.dna.json'));
  const diagnostics = runStaticDiagnostics(sample3DGame);
  assert.ok(diagnostics.every((d) => d.severity === 'ok'));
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
});
