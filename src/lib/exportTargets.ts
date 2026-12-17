import JSZip from 'jszip';
import { preparePlayableHtml, type PlayableRuntimeBindingOptions } from './playableHtml';
import type { GeneratedGame } from '../types/game';

export interface ExportFileEntry {
  path: string;
  content: string;
}

export function sanitizeExportSlug(title: string, fallback = 'qengine-game'): string {
  const cleaned = (title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

function sanitizePackageName(slug: string): string {
  const normalized = slug.replace(/[^a-z0-9-]/g, '-').replace(/^-|-$/g, '');
  return normalized || 'qengine-game';
}

function sanitizeJavaIdentifier(slug: string): string {
  const compact = slug.replace(/[^a-z0-9]/gi, '').toLowerCase();
  if (!compact) return 'qenginegame';
  return /^[0-9]/.test(compact) ? `g${compact}` : compact;
}

function renderPlayableIndexHtml(
  game: GeneratedGame,
  bindingOptions?: PlayableRuntimeBindingOptions,
  injectPwaHead?: boolean,
): string {
  const baseHtml = preparePlayableHtml(game.htmlGame, bindingOptions);
  if (!injectPwaHead) return baseHtml;

  const pwaHeadBlock = [
    '<link rel="manifest" href="./manifest.webmanifest" />',
    '<meta name="theme-color" content="#090d18" />',
    '<script>',
    "if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {",
    "  window.addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () {}); });",
    '}',
    '</script>',
  ].join('\n');

  if (/<\/head>/i.test(baseHtml)) {
    return baseHtml.replace(/<\/head>/i, `${pwaHeadBlock}\n</head>`);
  }
  return `${pwaHeadBlock}\n${baseHtml}`;
}

export function buildPwaExportFiles(
  game: GeneratedGame,
  bindingOptions?: PlayableRuntimeBindingOptions,
): ExportFileEntry[] {
  const slug = sanitizeExportSlug(game.title, 'qengine-pwa-game');
  const title = (game.title || 'QEngine Game').trim().slice(0, 80) || 'QEngine Game';
  const manifest = {
    name: title,
    short_name: title.slice(0, 24),
    description: (game.summary || `Playable QEngine HTML5/PWA game: ${title}`).slice(0, 180),
    start_url: './index.html',
    scope: './',
    display: 'fullscreen',
    orientation: 'any',
    background_color: '#090d18',
    theme_color: '#a4f36c',
    categories: ['games'],
  };

  const serviceWorker = [
    `const CACHE_NAME = 'qengine-${slug}-v1';`,
    "const CORE_ASSETS = ['./', './index.html', './manifest.webmanifest'];",
    "self.addEventListener('install', (event) => {",
    '  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)));',
    '  self.skipWaiting();',
    '});',
    "self.addEventListener('activate', (event) => {",
    '  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))));',
    '  self.clients.claim();',
    '});',
    "self.addEventListener('fetch', (event) => {",
    "  if (event.request.method !== 'GET') return;",
    '  event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request)));',
    '});',
    '',
  ].join('\n');

  return [
    { path: 'index.html', content: renderPlayableIndexHtml(game, bindingOptions, true) },
    { path: 'manifest.webmanifest', content: JSON.stringify(manifest, null, 2) },
    { path: 'sw.js', content: serviceWorker },
    {
      path: 'README_PWA.txt',
      content: [
        `QEngine PWA Package — ${title}`,
        '',
        'Cara menjalankan lokal:',
        '1. Ekstrak seluruh isi folder ini.',
        '2. Jalankan static HTTP server, mis. `npx serve .` atau `python3 -m http.server 8080`.',
        '3. Buka di browser/Android Chrome untuk bermain & install ke Home Screen.',
      ].join('\n'),
    },
  ];
}

export function buildDesktopExportFiles(
  game: GeneratedGame,
  bindingOptions?: PlayableRuntimeBindingOptions,
): ExportFileEntry[] {
  const slug = sanitizeExportSlug(game.title, 'qengine-desktop-game');
  const pkgName = sanitizePackageName(slug);
  const title = (game.title || 'QEngine Game').trim().slice(0, 80) || 'QEngine Game';
  const appId = `com.qengine.${sanitizeJavaIdentifier(slug)}`;

  const packageJson = {
    name: pkgName,
    version: '1.0.0',
    private: true,
    description: (game.summary || title).slice(0, 160),
    main: 'electron-main.cjs',
    scripts: {
      start: 'electron .',
    },
    devDependencies: {
      electron: '^34.0.0',
    },
  };

  const electronMain = [
    "const { app, BrowserWindow } = require('electron');",
    "const path = require('node:path');",
    '',
    'function createWindow() {',
    '  const win = new BrowserWindow({',
    '    width: 1280,',
    '    height: 760,',
    '    minWidth: 480,',
    '    minHeight: 360,',
    `    title: ${JSON.stringify(title)},`,
    '    backgroundColor: "#090d18",',
    '    autoHideMenuBar: true,',
    '    webPreferences: {',
    '      contextIsolation: true,',
    '      nodeIntegration: false,',
    '      sandbox: true,',
    '    },',
    '  });',
    "  win.loadFile(path.join(__dirname, 'www', 'index.html'));",
    '}',
    '',
    'app.whenReady().then(createWindow);',
    "app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });",
    '',
  ].join('\n');

  const tauriConf = {
    $schema: 'https://schema.tauri.app/config/2',
    productName: title,
    version: '1.0.0',
    identifier: appId,
    build: {
      frontendDist: '../www',
    },
    app: {
      windows: [
        {
          title,
          width: 1280,
          height: 760,
          resizable: true,
        },
      ],
    },
  };

  return [
    { path: 'www/index.html', content: renderPlayableIndexHtml(game, bindingOptions, false) },
    { path: 'package.json', content: JSON.stringify(packageJson, null, 2) },
    { path: 'electron-main.cjs', content: electronMain },
    { path: 'src-tauri/tauri.conf.json', content: JSON.stringify(tauriConf, null, 2) },
    {
      path: 'README_DESKTOP.txt',
      content: [
        `QEngine Desktop Package (Electron & Tauri v2) — ${title}`,
        '',
        'Menjalankan dengan Electron:',
        '  npm install',
        '  npm start',
        '',
        'Atau bungkus memakai Tauri CLI:',
        '  npm install -D @tauri-apps/cli',
        '  npx tauri build',
      ].join('\n'),
    },
  ];
}

export function buildMobileCapacitorFiles(
  game: GeneratedGame,
  bindingOptions?: PlayableRuntimeBindingOptions,
): ExportFileEntry[] {
  const slug = sanitizeExportSlug(game.title, 'qengine-mobile-game');
  const pkgName = sanitizePackageName(slug);
  const title = (game.title || 'QEngine Game').trim().slice(0, 80) || 'QEngine Game';
  const appId = `com.qengine.${sanitizeJavaIdentifier(slug)}`;

  const packageJson = {
    name: pkgName,
    version: '1.0.0',
    private: true,
    description: (game.summary || title).slice(0, 160),
    scripts: {
      'android:sync': 'npx cap sync android',
      'android:open': 'npx cap open android',
    },
    dependencies: {
      '@capacitor/core': '^7.0.0',
    },
    devDependencies: {
      '@capacitor/cli': '^7.0.0',
      '@capacitor/android': '^7.0.0',
    },
  };

  const capacitorConfig = {
    appId,
    appName: title,
    webDir: 'www',
    backgroundColor: '#090d18',
    android: {
      allowMixedContent: false,
      webContentsDebuggingEnabled: false,
    },
  };

  return [
    { path: 'www/index.html', content: renderPlayableIndexHtml(game, bindingOptions, false) },
    { path: 'package.json', content: JSON.stringify(packageJson, null, 2) },
    { path: 'capacitor.config.json', content: JSON.stringify(capacitorConfig, null, 2) },
    {
      path: 'README_ANDROID_CAPACITOR.txt',
      content: [
        `QEngine Mobile Package (Capacitor Android) — ${title}`,
        `App ID: ${appId}`,
        '',
        'Langkah build APK/AAB:',
        '1. npm install',
        '2. npx cap add android',
        '3. npx cap sync android',
        '4. npx cap open android  (lalu Build APK/AAB di Android Studio)',
      ].join('\n'),
    },
  ];
}

function triggerZipDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function downloadExportZip(entries: ExportFileEntry[], filename: string): Promise<void> {
  const zip = new JSZip();
  for (const entry of entries) {
    zip.file(entry.path, entry.content);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  triggerZipDownload(blob, filename);
}

export async function downloadPwaExportZip(
  game: GeneratedGame,
  bindingOptions?: PlayableRuntimeBindingOptions,
): Promise<void> {
  const slug = sanitizeExportSlug(game.title, 'qengine-game');
  await downloadExportZip(buildPwaExportFiles(game, bindingOptions), `${slug}-pwa.zip`);
}

export async function downloadDesktopExportZip(
  game: GeneratedGame,
  bindingOptions?: PlayableRuntimeBindingOptions,
): Promise<void> {
  const slug = sanitizeExportSlug(game.title, 'qengine-game');
  await downloadExportZip(buildDesktopExportFiles(game, bindingOptions), `${slug}-desktop.zip`);
}

export async function downloadMobileCapacitorZip(
  game: GeneratedGame,
  bindingOptions?: PlayableRuntimeBindingOptions,
): Promise<void> {
  const slug = sanitizeExportSlug(game.title, 'qengine-game');
  await downloadExportZip(buildMobileCapacitorFiles(game, bindingOptions), `${slug}-android-capacitor.zip`);
}
