import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDesktopExportFiles,
  buildMobileCapacitorFiles,
  buildPwaExportFiles,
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
