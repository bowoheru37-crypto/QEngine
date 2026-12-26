import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDesktopExportFiles,
  buildMobileCapacitorFiles,
  buildPwaExportFiles,
  extractGameWebBundleFiles,
  sanitizeExportSlug,
} from './exportTargets';
import type { GeneratedGame } from '../types/game';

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
