import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDesktopExportFiles,
  buildGodotPbrMaterialPackageEntries,
  bindGodotPbrMaterialToScene,
  buildMobileCapacitorFiles,
  buildPwaExportFiles,
  extractGameWebBundleFiles,
  sanitizeExportSlug,
} from './exportTargets';
import type { GeneratedGame } from '../types/game';
import type { QEngineAssetRecord } from '../types/assets';
import { bakeProceduralTextures, type BakedTextureMapName, type EncodedBakedTextureSet } from './bakeTextures';

const SAMPLE_GAME: GeneratedGame = {
  id: 'game-export-1',
  projectId: 'proj-export-1',
  title: '99 Neon Drift!!',
  genre: 'Arcade Racer',
  summary: 'Fast top-down neon racer.',
  controls: ['Arrow Keys'],
  announcerLine: 'Ready, set, drift!',
  htmlGame: '<!doctype html><html><head><title>Neon</title></head><body><canvas id="c"></canvas></body></html>',
  godotProject: '',
  godotMainScene: '',
  godotMainScript: '',
  godotExportPreset: '',
  engineeringPrompt: '',
  godotModules: [],
  promptUsed: 'neon racer',
};

test('sanitizeExportSlug normalizes special characters safely', () => {
  assert.equal(sanitizeExportSlug('99 Neon Drift!!'), '99-neon-drift');
  assert.equal(sanitizeExportSlug('   ***   ', 'fallback-slug'), 'fallback-slug');
});

test('buildPwaExportFiles outputs manifest, service worker, and SW-registered index.html', () => {
  const files = buildPwaExportFiles(SAMPLE_GAME, { projectId: 'proj-export-1' });
  const paths = files.map((f) => f.path);
  assert.deepEqual(paths, ['index.html', 'manifest.webmanifest', 'sw.js', 'README_PWA.txt']);

  const indexHtml = files[0].content;
  assert.match(indexHtml, /manifest\.webmanifest/);
  assert.match(indexHtml, /navigator\.serviceWorker\.register/);
  assert.match(indexHtml, /__qengineApplyRuntimeState/);

  const manifest = JSON.parse(files[1].content) as { name: string; start_url: string; display: string };
  assert.equal(manifest.name, '99 Neon Drift!!');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.display, 'fullscreen');
});

test('buildDesktopExportFiles includes Electron main, Tauri v2 config, and www/index.html', () => {
  const files = buildDesktopExportFiles(SAMPLE_GAME);
  const byPath = new Map(files.map((f) => [f.path, f.content]));

  assert.ok(byPath.has('www/index.html'));
  assert.ok(byPath.has('package.json'));
  assert.ok(byPath.has('electron-main.cjs'));
  assert.ok(byPath.has('src-tauri/tauri.conf.json'));

  const pkg = JSON.parse(byPath.get('package.json') || '{}') as { main: string };
  assert.equal(pkg.main, 'electron-main.cjs');

  const tauri = JSON.parse(byPath.get('src-tauri/tauri.conf.json') || '{}') as { identifier: string };
  assert.equal(tauri.identifier, 'com.qengine.g99neondrift');
});

test('buildMobileCapacitorFiles emits safe reverse-DNS Android appId and Capacitor config', () => {
  const files = buildMobileCapacitorFiles(SAMPLE_GAME);
  const byPath = new Map(files.map((f) => [f.path, f.content]));

  assert.ok(byPath.has('www/index.html'));
  assert.ok(byPath.has('capacitor.config.json'));
  const cap = JSON.parse(byPath.get('capacitor.config.json') || '{}') as { appId: string; webDir: string };
  assert.equal(cap.appId, 'com.qengine.g99neondrift');
  assert.equal(cap.webDir, 'www');
});

test('extractGameWebBundleFiles splits inline style, script, and SVG into multi-file Web AV deliverables', () => {
  const richGame: GeneratedGame = {
    ...SAMPLE_GAME,
    htmlGame: [
      '<!doctype html><html><head><title>AV</title><style>:root{--a:#a4f36c}body{margin:0}</style></head>',
      '<body><svg viewBox="0 0 64 64" width="64" height="64"><rect width="64" height="64" fill="#070b14"/><circle cx="32" cy="32" r="20" fill="#a4f36c"/></svg>',
      '<canvas id="c"></canvas><script>const ac = window.AudioContext;</script></body></html>',
    ].join(''),
  };
  const files = extractGameWebBundleFiles(richGame);
  const byPath = new Map(files.map((f) => [f.path, f.content]));

  assert.ok(byPath.has('index.html'));
  assert.ok(byPath.has('styles.css'));
  assert.ok(byPath.has('app.js'));
  assert.ok(byPath.has('manifest.webmanifest'));
  assert.ok(byPath.has('media-manifest.json'));
  assert.ok(byPath.has('assets/visual-1.svg'));
  assert.match(byPath.get('index.html') || '', /href="\.\/styles\.css"/);
  assert.match(byPath.get('index.html') || '', /src="\.\/app\.js"/);
  assert.match(byPath.get('styles.css') || '', /--a:#a4f36c/);
  assert.match(byPath.get('app.js') || '', /AudioContext/);
  assert.match(byPath.get('assets/visual-1.svg') || '', /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);

  const mediaManifest = JSON.parse(byPath.get('media-manifest.json') || '{}') as {
    schema: string;
    capabilities: {
      webAudio: boolean;
      spatialAudio3d: boolean;
      convolverReverb: boolean;
      webImageSvg: boolean;
      webpSupport: boolean;
      webmMuxSupport: boolean;
    };
  };
  assert.equal(mediaManifest.schema, 'qengine-web-media-manifest/v2');
  assert.equal(mediaManifest.capabilities.webAudio, true);
  assert.equal(mediaManifest.capabilities.spatialAudio3d, false);
  assert.equal(mediaManifest.capabilities.convolverReverb, false);
  assert.equal(mediaManifest.capabilities.webImageSvg, true);
  assert.equal(mediaManifest.capabilities.webpSupport, false);
  assert.equal(mediaManifest.capabilities.webmMuxSupport, false);

  const surroundGame: GeneratedGame = {
    ...richGame,
    htmlGame:
      '<!doctype html><html><body><canvas id="c"></canvas><script>const ac = new AudioContext(); const p = ac.createPanner(); p.panningModel = "HRTF"; ac.createConvolver(); ac.createMediaStreamDestination(); c.toBlob(()=>{}, "image/webp"); new MediaRecorder(c.captureStream(30), { mimeType: "video/webm;codecs=vp9,opus" });</script></body></html>',
  };
  const surroundFiles = extractGameWebBundleFiles(surroundGame);
  const surroundManifestRaw = surroundFiles.find((f) => f.path === 'media-manifest.json')?.content || '{}';
  const surroundManifest = JSON.parse(surroundManifestRaw) as {
    capabilities: {
      spatialAudio3d: boolean;
      convolverReverb: boolean;
      audioStreamDestination: boolean;
      webpSupport: boolean;
      webmMuxSupport: boolean;
    };
  };
  assert.equal(surroundManifest.capabilities.spatialAudio3d, true);
  assert.equal(surroundManifest.capabilities.convolverReverb, true);
  assert.equal(surroundManifest.capabilities.audioStreamDestination, true);
  assert.equal(surroundManifest.capabilities.webpSupport, true);
  assert.equal(surroundManifest.capabilities.webmMuxSupport, true);
});

test('Godot PBR package includes every lossless map and a correctly wired StandardMaterial3D resource', () => {
  const baked = bakeProceduralTextures({ seed: 31, width: 16, height: 16, material: 'stone' });
  const names: BakedTextureMapName[] = ['albedo', 'normal', 'orm', 'curvature', 'weathering', 'height'];
  const blobs = Object.fromEntries(names.map((name) => [
    name,
    new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/png' }),
  ])) as EncodedBakedTextureSet['blobs'];
  const formats = Object.fromEntries(names.map((name) => [name, 'png'])) as EncodedBakedTextureSet['formats'];
  const assets = Object.fromEntries(names.map((name, index) => {
    const prefix = (index + 1).toString(16).padStart(32, '0');
    const digest = `${prefix}${'a'.repeat(32)}`;
    const id = `asset_${prefix}`;
    const asset: QEngineAssetRecord = {
      id,
      name: `${name}.png`,
      path: `assets/image/${id}.png`,
      kind: 'image',
      format: 'png',
      mimeType: 'image/png',
      sizeBytes: 4,
      sha256: digest,
      importedAt: '2026-12-28T00:00:00.000Z',
      source: 'generated',
      validation: 'validated',
      preview: { available: true, mode: 'image' },
      dependencies: [],
      width: 16,
      height: 16,
    };
    return [name, asset];
  })) as Record<BakedTextureMapName, QEngineAssetRecord>;
  const encoded: EncodedBakedTextureSet = { blobs, formats, totalBytes: 24 };
  const entries = buildGodotPbrMaterialPackageEntries({ baked, encoded, assets });
  const byPath = new Map(entries.map((entry) => [entry.path, entry.content]));
  assert.equal(entries.length, 9);
  assert.ok(byPath.has(assets.albedo.path));
  assert.ok(byPath.has(assets.normal.path));
  assert.ok(byPath.has(assets.orm.path));
  const material = String(byPath.get('materials/qengine-stone-31.tres'));
  assert.match(material, /type="StandardMaterial3D"/);
  assert.match(material, /metallic_texture_channel = 2/);
  assert.match(material, /roughness_texture_channel = 1/);
  assert.match(material, /ao_texture_channel = 0/);
  assert.match(material, new RegExp(assets.albedo.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  const manifest = JSON.parse(String(byPath.get('qengine-pbr-material.json'))) as {
    schema: string; seamless: boolean; maps: Record<string, { format: string }>;
  };
  assert.equal(manifest.schema, 'qengine.pbr-material-package/v1');
  assert.equal(manifest.seamless, true);
  assert.equal(manifest.maps.normal?.format, 'png');
});

test('Godot PBR package rejects lossy data maps and unsafe asset paths', () => {
  const baked = bakeProceduralTextures({ seed: 32, width: 16, height: 16, material: 'metal' });
  const names: BakedTextureMapName[] = ['albedo', 'normal', 'orm', 'curvature', 'weathering', 'height'];
  const blobs = Object.fromEntries(names.map((name) => [
    name,
    new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/png' }),
  ])) as EncodedBakedTextureSet['blobs'];
  const formats = Object.fromEntries(names.map((name) => [name, 'png'])) as EncodedBakedTextureSet['formats'];
  const assets = Object.fromEntries(names.map((name, index) => {
    const prefix = (index + 101).toString(16).padStart(32, '0');
    const digest = `${prefix}${'b'.repeat(32)}`;
    const id = `asset_${prefix}`;
    return [name, {
      id, name: `${name}.png`, path: `assets/image/${id}.png`, kind: 'image', format: 'png',
      mimeType: 'image/png', sizeBytes: 4, sha256: digest, importedAt: '2026-12-28T00:00:00.000Z',
      source: 'generated', validation: 'validated', preview: { available: true, mode: 'image' },
      dependencies: [], width: 16, height: 16,
    } as QEngineAssetRecord];
  })) as Record<BakedTextureMapName, QEngineAssetRecord>;
  const encoded: EncodedBakedTextureSet = { blobs, formats, totalBytes: 24 };
  const lossy = {
    ...encoded,
    blobs: { ...encoded.blobs, normal: new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/webp' }) },
    formats: { ...encoded.formats, normal: 'webp' as const },
  };
  const lossyAssets = {
    ...assets,
    normal: { ...assets.normal, format: 'webp' as const, mimeType: 'image/webp', path: `assets/image/${assets.normal.id}.webp` },
  };
  assert.throws(() => buildGodotPbrMaterialPackageEntries({ baked, encoded: lossy, assets: lossyAssets }), /ASSET_RECORD_INVALID/);
  const unsafeAssets = {
    ...assets,
    albedo: { ...assets.albedo, path: 'assets/image/../../escape.png' },
  };
  assert.throws(() => buildGodotPbrMaterialPackageEntries({ baked, encoded, assets: unsafeAssets }), /ASSET_RECORD_INVALID/);
});


test('Godot PBR binding attaches a material to unassigned 3D mesh nodes and preserves explicit overrides', () => {
  const scene = [
    '[gd_scene load_steps=2 format=3]',
    '',
    '[ext_resource type="Script" path="res://scripts/main.gd" id="1_main"]',
    '',
    '[node name="Root" type="Node3D"]',
    '',
    '[node name="Body" type="MeshInstance3D" parent="."]',
    'mesh = SubResource("Box")',
    '',
    '[node name="Weapon" type="MeshInstance3D" parent="."]',
    'material_override = SubResource("WeaponMaterial")',
    '',
    '[node name="Crowd" type="MultiMeshInstance3D" parent="."]',
  ].join('\\n');
  const result = bindGodotPbrMaterialToScene(scene, 'materials/qengine-stone-31.tres');
  assert.equal(result.boundNodeCount, 2);
  assert.equal(result.skippedNodeCount, 1);
  assert.equal(result.resourceId, 'qengine_pbr_1');
  assert.match(result.scene, /\\[gd_scene load_steps=3 format=3\\]/);
  assert.match(result.scene, /\\[ext_resource type="Material" path="res:\\/\\/materials\\/qengine-stone-31\\.tres" id="qengine_pbr_1"\\]/);
  assert.match(result.scene, /material_override = ExtResource\\("qengine_pbr_1"\\)/);
  assert.match(result.scene, /material_override = SubResource\\("WeaponMaterial"\\)/);
});

test('Godot PBR scene binding is idempotent and uses a collision-free resource ID', () => {
  const scene = [
    '[gd_scene load_steps=3 format=3]',
    '[ext_resource type="Script" path="res://scripts/main.gd" id="qengine_pbr_1"]',
    '[node name="Root" type="Node3D"]',
    '[node name="Mesh" type="MeshInstance3D" parent="."]',
  ].join('\\n');
  const first = bindGodotPbrMaterialToScene(scene, 'materials/qengine-stone-32.tres');
  assert.equal(first.resourceId, 'qengine_pbr_2');
  assert.equal(first.boundNodeCount, 1);
  const replay = bindGodotPbrMaterialToScene(first.scene, 'materials/qengine-stone-32.tres');
  assert.equal(replay.resourceId, 'qengine_pbr_2');
  assert.equal(replay.boundNodeCount, 1);
  assert.equal(replay.scene, first.scene);
});

test('Godot PBR scene binding rejects malformed scene headers and unsafe material paths', () => {
  assert.throws(() => bindGodotPbrMaterialToScene('[node name="Root" type="Node3D"]', 'materials/a.tres'), /GODOT_PBR_SCENE_HEADER_INVALID/);
  assert.throws(() => bindGodotPbrMaterialToScene('[gd_scene load_steps=1 format=3]', '../escape.tres'), /GODOT_PBR_MATERIAL_PATH_INVALID/);
  assert.throws(() => bindGodotPbrMaterialToScene('[gd_scene format=3]', 'materials/a.tres'), /GODOT_PBR_SCENE_LOAD_STEPS_INVALID/);
});
