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

export interface MungilAvExportBundleInput {
  title: string;
  files: Record<string, string>;
}

/**
 * Split a self-contained generated HTML5 game into clean multi-file Web Audiovisual
 * deliverables (index.html, styles.css, app.js, assets/visual-*.svg, manifest.webmanifest).
 */
export function extractGameWebBundleFiles(
  game: GeneratedGame,
  bindingOptions?: PlayableRuntimeBindingOptions,
): ExportFileEntry[] {
  const title = (game.title || 'QEngine Web AV Game').trim().slice(0, 80) || 'QEngine Web AV Game';
  const rawHtml = preparePlayableHtml(game.htmlGame, bindingOptions);

  const styleChunks: string[] = [];
  let html = rawHtml.replace(/<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/gi, (_match, css: string) => {
    const trimmed = css.trim();
    if (trimmed) styleChunks.push(trimmed);
    return '';
  });

  const scriptChunks: string[] = [];
  html = html.replace(/<script([^>]*)>([\s\S]*?)<\/script>/gi, (full, attrs: string, code: string) => {
    if (/\bsrc\s*=/i.test(attrs)) return full;
    if (/\btype\s*=\s*["'](?:application\/json|application\/ld\+json|importmap)["']/i.test(attrs)) return full;
    const trimmed = code.trim();
    if (trimmed) scriptChunks.push(trimmed);
    return '';
  });

  const svgAssets: ExportFileEntry[] = [];
  const svgRegex = /<svg\b[^>]*>[\s\S]*?<\/svg>/gi;
  let svgMatch: RegExpExecArray | null;
  while ((svgMatch = svgRegex.exec(html)) !== null && svgAssets.length < 4) {
    const markup = svgMatch[0].trim();
    if (markup.length >= 64) {
      const idx = svgAssets.length + 1;
      const withXmlns = /\bxmlns\s*=/i.test(markup)
        ? markup
        : markup.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
      svgAssets.push({ path: `assets/visual-${idx}.svg`, content: withXmlns });
    }
  }

  const headLinks = [
    '<link rel="manifest" href="./manifest.webmanifest" />',
    styleChunks.length ? '<link rel="stylesheet" href="./styles.css" />' : '',
  ]
    .filter(Boolean)
    .join('\n');

  if (headLinks) {
    if (/<\/head>/i.test(html)) {
      html = html.replace(/<\/head>/i, `${headLinks}\n</head>`);
    } else {
      html = `${headLinks}\n${html}`;
    }
  }

  if (scriptChunks.length) {
    const scriptTag = '<script src="./app.js" defer></script>';
    if (/<\/body>/i.test(html)) {
      html = html.replace(/<\/body>/i, `${scriptTag}\n</body>`);
    } else {
      html = `${html}\n${scriptTag}`;
    }
  }

  const stylesCss = styleChunks.length
    ? styleChunks.join('\n\n')
    : '/* QEngine Web AV Styles */\n:root { color-scheme: dark; }\nhtml, body { margin: 0; height: 100%; background: #070b14; }\n';
  const appJs = scriptChunks.length
    ? scriptChunks.join('\n\n')
    : '// QEngine Web AV Entry Script\n';

  const manifest = {
    name: title,
    short_name: title.slice(0, 24),
    description: (game.summary || `QEngine Web Audiovisual Package: ${title}`).slice(0, 180),
    start_url: './index.html',
    scope: './',
    display: 'standalone',
    background_color: '#070b14',
    theme_color: '#a4f36c',
    categories: ['games', 'multimedia'],
    ...(svgAssets.length
      ? { icons: [{ src: `./${svgAssets[0].path}`, sizes: 'any', type: 'image/svg+xml' }] }
      : {}),
  };

  const hasWebGl = /getContext\(['"](?:webgl2?|experimental-webgl)['"]\)|\bgl_Position\b|\bgl_FragColor\b/i.test(rawHtml);
  const hasWebGl2 = /getContext\(['"]webgl2['"]\)/i.test(rawHtml);
  const hasCanvas2d = /getContext\(['"]2d['"]\)/i.test(rawHtml);
  const hasWebAudio = /AudioContext|webkitAudioContext|AudioWorklet/i.test(rawHtml);
  const hasAudioWorklet = /AudioWorklet/i.test(rawHtml);
  const hasSpatialAudio3d = /createPanner\(|panningModel\s*=\s*['"]HRTF['"]|PannerNode/i.test(rawHtml);
  const hasConvolverReverb = /createConvolver\(|ConvolverNode/i.test(rawHtml);
  const hasAudioStreamDestination = /createMediaStreamDestination\(/i.test(rawHtml);
  const hasImageSnapshot = /toDataURL\(|toBlob\(|new Image\(|<img\b|<svg\b/i.test(rawHtml);
  const hasWebpSupport = /image\/webp/i.test(rawHtml);
  const hasVideoCapture = /captureStream\(|MediaRecorder|<video\b|\.vtt\b/i.test(rawHtml);
  const hasWebmMuxSupport = /video\/webm/i.test(rawHtml) && (hasAudioStreamDestination || /opus/i.test(rawHtml));
  const mediaManifest = {
    schema: 'qengine-web-media-manifest/v2',
    title,
    dimension: game.dimension,
    capabilities: {
      webAudio: hasWebAudio,
      audioWorklet: hasAudioWorklet,
      spatialAudio3d: hasSpatialAudio3d,
      convolverReverb: hasConvolverReverb,
      audioStreamDestination: hasAudioStreamDestination,
      webImageSvg: svgAssets.length > 0 || /<svg\b/i.test(rawHtml),
      webImageRasterSnapshot: hasImageSnapshot,
      webpSupport: hasWebpSupport,
      webVideoCapture: hasVideoCapture,
      webmMuxSupport: hasWebmMuxSupport,
      canvas2d: hasCanvas2d,
      webgl: hasWebGl,
      webgl2: hasWebGl2,
      contextLossRecovery: /webglcontextlost/i.test(rawHtml),
    },
    extractedAssets: svgAssets.map((asset) => asset.path),
  };

  const entries: ExportFileEntry[] = [
    { path: 'index.html', content: html.trim() },
    { path: 'styles.css', content: stylesCss },
    { path: 'app.js', content: appJs },
    { path: 'manifest.webmanifest', content: JSON.stringify(manifest, null, 2) },
    { path: 'media-manifest.json', content: JSON.stringify(mediaManifest, null, 2) },
    ...svgAssets,
    {
      path: 'README_WEB_AV.txt',
      content: [
        `QEngine Web Audiovisual Multi-File Bundle — ${title}`,
        '',
        'Struktur paket:',
        '- index.html           (entry point HTML5)',
        '- styles.css           (styling responsif & motion CSS)',
        '- app.js               (logika game, Canvas/WebGL 2D/3D & Web Audio)',
        '- manifest.webmanifest (metadata PWA)',
        '- media-manifest.json  (deklarasi kapabilitas Audio, Image, Video & WebGL)',
        ...(svgAssets.length ? [`- assets/visual-*.svg  (${svgAssets.length} aset vektor diekstrak)`] : []),
        '',
        'Jalankan lokal dengan HTTP static server:',
        '  npx serve .   atau   python3 -m http.server 8080',
      ].join('\n'),
    },
  ];
  return entries;
}

export async function downloadWebAudiovisualZip(
  game: GeneratedGame,
  bindingOptions?: PlayableRuntimeBindingOptions,
): Promise<void> {
  const slug = sanitizeExportSlug(game.title, 'qengine-web-av');
  await downloadExportZip(extractGameWebBundleFiles(game, bindingOptions), `${slug}-web-av.zip`);
}

export async function downloadMungilWebAvZip(
  bundle: MungilAvExportBundleInput,
  extraBinaries?: {
    wasm?: Uint8Array;
    mgb2?: Uint8Array;
    c99Header?: string;
    wav?: Uint8Array;
    surroundWav?: Uint8Array;
    png?: Uint8Array;
    webp?: Uint8Array;
  },
): Promise<void> {
  const slug = sanitizeExportSlug(bundle.title, 'mungil-web-av');
  const zip = new JSZip();
  for (const [path, content] of Object.entries(bundle.files)) {
    zip.file(path, content);
  }
  if (extraBinaries?.wasm?.byteLength) {
    zip.file('logic.wasm', extraBinaries.wasm);
  }
  if (extraBinaries?.mgb2?.byteLength) {
    zip.file('logic.mgb2', extraBinaries.mgb2);
  }
  if (extraBinaries?.c99Header) {
    zip.file('mungil_kernel.h', extraBinaries.c99Header);
  }
  if (extraBinaries?.wav?.byteLength) {
    zip.file('sample.wav', extraBinaries.wav);
  }
  if (extraBinaries?.surroundWav?.byteLength) {
    zip.file('surround-3d.wav', extraBinaries.surroundWav);
  }
  if (extraBinaries?.png?.byteLength) {
    zip.file('visual.png', extraBinaries.png);
  }
  if (extraBinaries?.webp?.byteLength) {
    zip.file('visual.webp', extraBinaries.webp);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  triggerZipDownload(blob, `${slug}-mungil-web-av.zip`);
}
